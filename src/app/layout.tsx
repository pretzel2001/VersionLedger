import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "VersionLedger — Technical Documentation Intelligence",
  description:
    "Commit-pinned repository analysis, verification, immutable snapshots, and Teams distribution.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
