/** @type {import('next').NextConfig} */
const nextConfig = {
  // Keep production builds separate from an active development server's cache.
  distDir: ".next-build",
  outputFileTracingRoot: new URL(".", import.meta.url).pathname
};

export default nextConfig;
