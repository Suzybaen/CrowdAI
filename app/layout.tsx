import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CrowdGuard AI",
  description: "Municipal crowd-density monitoring and emergency decision-support dashboard"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
