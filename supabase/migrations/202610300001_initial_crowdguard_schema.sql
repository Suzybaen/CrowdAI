-- CrowdGuard AI initial operational schema (Supabase/Postgres)
create extension if not exists pgcrypto;

create type public.member_role as enum ('admin', 'coordinator', 'field_officer', 'venue_manager', 'viewer');
create type public.camera_status as enum ('online', 'offline', 'degraded');
create type public.risk_tier as enum ('safe', 'moderate', 'high', 'critical');
create type public.alert_status as enum ('active', 'acknowledged', 'resolved');
create type public.motion_state as enum ('normal_flow', 'elevated_motion', 'abnormal_motion');
create type public.route_status as enum ('standby', 'recommended', 'activated');
create type public.report_type as enum ('peak_density_summary', 'full_incident_log', 'capacity_compliance');

create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  organization_type text not null default 'municipality',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role public.member_role not null default 'viewer',
  created_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create table public.venues (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  short_name text,
  description text,
  address text,
  latitude double precision,
  longitude double precision,
  area_m2 numeric(12,2) check (area_m2 is null or area_m2 > 0),
  capacity integer check (capacity is null or capacity >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, name)
);

create table public.cameras (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  camera_code text not null,
  location text not null,
  zone text,
  status public.camera_status not null default 'offline',
  model_name text,
  stream_url text,
  last_heartbeat_at timestamptz,
  map_x numeric(5,2) check (map_x is null or map_x between 0 and 100),
  map_y numeric(5,2) check (map_y is null or map_y between 0 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, camera_code),
  unique (id, venue_id)
);

-- Store anonymous aggregate outputs only. Do not persist frames, faces, or identities.
create table public.density_readings (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  venue_id uuid not null,
  camera_id uuid,
  observed_at timestamptz not null default now(),
  density_per_m2 numeric(8,3) not null check (density_per_m2 >= 0),
  estimated_people integer check (estimated_people is null or estimated_people >= 0),
  risk public.risk_tier not null,
  motion public.motion_state not null default 'normal_flow',
  motion_score numeric(5,2) check (motion_score is null or motion_score between 0 and 100),
  model_name text,
  metadata jsonb not null default '{}'::jsonb,
  foreign key (venue_id) references public.venues(id) on delete cascade,
  foreign key (camera_id) references public.cameras(id) on delete set null
);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  camera_id uuid,
  created_at timestamptz not null default now(),
  risk public.risk_tier not null,
  density_per_m2 numeric(8,3) not null check (density_per_m2 >= 0),
  summary text not null,
  recommendation text,
  status public.alert_status not null default 'active',
  assigned_to uuid references public.profiles(id) on delete set null,
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  foreign key (camera_id) references public.cameras(id) on delete set null
);

create table public.route_plans (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  venue_id uuid not null references public.venues(id) on delete cascade,
  name text not null,
  origin text not null,
  exit_name text not null,
  capacity_per_minute integer check (capacity_per_minute is null or capacity_per_minute >= 0),
  status public.route_status not null default 'standby',
  notes text,
  activated_by uuid references public.profiles(id) on delete set null,
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  venue_id uuid references public.venues(id) on delete set null,
  report_type public.report_type not null,
  range_start timestamptz not null,
  range_end timestamptz not null,
  incident_count integer not null default 0 check (incident_count >= 0),
  generated_by uuid references public.profiles(id) on delete set null,
  generated_at timestamptz not null default now(),
  file_path text,
  metadata jsonb not null default '{}'::jsonb,
  check (range_end >= range_start)
);

create index venues_org_idx on public.venues (organization_id);
create index cameras_venue_idx on public.cameras (venue_id);
create index readings_venue_time_idx on public.density_readings (venue_id, observed_at desc);
create index readings_org_time_idx on public.density_readings (organization_id, observed_at desc);
create index alerts_org_status_time_idx on public.alerts (organization_id, status, created_at desc);
create index alerts_venue_time_idx on public.alerts (venue_id, created_at desc);
create index routes_venue_status_idx on public.route_plans (venue_id, status);
create index reports_org_generated_idx on public.reports (organization_id, generated_at desc);

create or replace function public.is_organization_member(target_organization_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = target_organization_id and m.user_id = (select auth.uid())
  );
$$;

create or replace function public.has_organization_role(target_organization_id uuid, allowed_roles public.member_role[])
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.organization_members m
    where m.organization_id = target_organization_id
      and m.user_id = (select auth.uid())
      and m.role = any(allowed_roles)
  );
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_auth_user();

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger organizations_set_updated_at before update on public.organizations
for each row execute function public.set_updated_at();
create trigger profiles_set_updated_at before update on public.profiles
for each row execute function public.set_updated_at();
create trigger venues_set_updated_at before update on public.venues
for each row execute function public.set_updated_at();
create trigger cameras_set_updated_at before update on public.cameras
for each row execute function public.set_updated_at();
create trigger routes_set_updated_at before update on public.route_plans
for each row execute function public.set_updated_at();

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.organization_members enable row level security;
alter table public.venues enable row level security;
alter table public.cameras enable row level security;
alter table public.density_readings enable row level security;
alter table public.alerts enable row level security;
alter table public.route_plans enable row level security;
alter table public.reports enable row level security;

create policy "Members can read their organizations" on public.organizations
for select to authenticated using (public.is_organization_member(id));
create policy "Users can read their own profile" on public.profiles
for select to authenticated using (id = (select auth.uid()));
create policy "Users can update their own profile" on public.profiles
for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "Members can read organization membership" on public.organization_members
for select to authenticated using (public.is_organization_member(organization_id));
create policy "Members can read venues" on public.venues
for select to authenticated using (public.is_organization_member(organization_id));
create policy "Members can manage venues" on public.venues
for all to authenticated using (public.has_organization_role(organization_id, array['admin', 'coordinator', 'venue_manager']::public.member_role[])) with check (public.has_organization_role(organization_id, array['admin', 'coordinator', 'venue_manager']::public.member_role[]));
create policy "Members can read cameras" on public.cameras
for select to authenticated using (public.is_organization_member(organization_id));
create policy "Members can manage cameras" on public.cameras
for all to authenticated using (public.has_organization_role(organization_id, array['admin', 'coordinator', 'venue_manager']::public.member_role[])) with check (public.has_organization_role(organization_id, array['admin', 'coordinator', 'venue_manager']::public.member_role[]));
create policy "Members can read density readings" on public.density_readings
for select to authenticated using (public.is_organization_member(organization_id));
create policy "Members can insert density readings" on public.density_readings
for insert to authenticated with check (public.is_organization_member(organization_id));
create policy "Members can read alerts" on public.alerts
for select to authenticated using (public.is_organization_member(organization_id));
create policy "Members can manage alerts" on public.alerts
for all to authenticated using (public.has_organization_role(organization_id, array['admin', 'coordinator', 'field_officer', 'venue_manager']::public.member_role[])) with check (public.has_organization_role(organization_id, array['admin', 'coordinator', 'field_officer', 'venue_manager']::public.member_role[]));
create policy "Members can read route plans" on public.route_plans
for select to authenticated using (public.is_organization_member(organization_id));
create policy "Members can manage route plans" on public.route_plans
for all to authenticated using (public.has_organization_role(organization_id, array['admin', 'coordinator', 'venue_manager']::public.member_role[])) with check (public.has_organization_role(organization_id, array['admin', 'coordinator', 'venue_manager']::public.member_role[]));
create policy "Members can read reports" on public.reports
for select to authenticated using (public.is_organization_member(organization_id));
create policy "Members can create reports" on public.reports
for insert to authenticated with check (public.is_organization_member(organization_id));




