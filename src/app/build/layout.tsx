import type { Metadata } from "next";

// DRAFT (2026-11-28): live but hidden from search until Mike says it's ready.
// When launching: set index/follow to true and add /build to src/app/sitemap.ts.
export const metadata: Metadata = {
  title: "Build — 400 acres, open for ideas",
  description:
    "Download a detailed 3D map of a real golf & RV resort on 400 acres, surrounded by Wells Gray Park in Clearwater, BC, Canada. Invent what happens there.",
  robots: { index: false, follow: false },
  openGraph: {
    title: "Build — 400 acres, open for ideas",
    description:
      "A real place, a detailed 3D map of it, and an open call. Invent what happens there.",
    images: [{ url: "/images/build/map-valley.webp", width: 1200, height: 750, alt: "3D map of the Wells Gray site" }],
  },
};

export default function BuildLayout({ children }: { children: React.ReactNode }) {
  return children;
}
