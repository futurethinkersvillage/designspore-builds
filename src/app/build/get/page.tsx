import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "@phosphor-icons/react/dist/ssr";
import { BuildSignupForm } from "./BuildSignupForm";

export const metadata: Metadata = {
  title: "Get the map",
  description: "Sign up to get the Wells Gray 3D map launcher and hear first about competitions.",
  robots: { index: false, follow: false },
};

export default function GetTheMapPage() {
  return (
    <div className="min-h-[100svh] bg-[#0C0B0F] text-white">
      <div className="mx-auto max-w-xl px-6 pb-24 pt-28 sm:pt-36">
        <Link href="/build" className="inline-flex items-center gap-2 text-sm text-white/50 hover:text-white">
          <ArrowLeft /> Back to Build
        </Link>
        <p className="mt-8 text-xs font-medium uppercase tracking-[0.3em] text-amber">Get the map</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight sm:text-5xl">Sign up. It&apos;s free.</h1>
        <p className="mt-5 text-lg leading-relaxed text-white/65">
          The download opens when the map is packaged. Sign up and we&apos;ll email
          you the launcher first, plus news when competitions open.
        </p>
        <div className="mt-10">
          <BuildSignupForm />
        </div>
      </div>
    </div>
  );
}
