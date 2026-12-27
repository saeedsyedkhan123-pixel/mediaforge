import { Download, LockKeyhole, ShieldCheck, Sparkles } from "lucide-react";
import { DownloaderForm } from "@/components/downloader/downloader-form";
import { createPageMetadata } from "@/components/layout/page-shell";

export const metadata = createPageMetadata({
  title: "MediaForge — Private, open-source media downloader",
  description:
    "A private, free, open-source downloader for public media, powered by your own self-hosted Cobalt instance.",
  path: "/",
});

const HIGHLIGHTS = [
  {
    icon: ShieldCheck,
    title: "Private by default",
    text: "No accounts, no tracking, no ads. Your links stay between you and your own instance.",
  },
  {
    icon: Sparkles,
    title: "Quality you choose",
    text: "Pick 4K, 1080p, audio-only, codecs, containers, subtitles and filename styles.",
  },
  {
    icon: LockKeyhole,
    title: "Self-hosted core",
    text: "Powered by the open-source Cobalt API running on infrastructure you control.",
  },
];

export default function HomePage() {
  return (
    <div className="relative overflow-hidden">
      <div className="pointer-events-none absolute left-1/2 top-24 -z-10 h-96 w-[42rem] -translate-x-1/2 rounded-full bg-accent/[0.07] blur-[110px]" />

      <section className="mx-auto max-w-4xl px-4 pb-8 pt-14 text-center sm:px-6 sm:pt-20">
        <div className="mf-fade-in inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent/10 px-3.5 py-1.5 text-xs font-medium text-accent">
          <Download className="size-3.5" aria-hidden />
          Free · Private · Open source
        </div>

        <h1 className="mf-rise mt-6 text-balance text-4xl font-bold tracking-tight text-foreground sm:text-6xl">
          Save public media,{" "}
          <span className="text-accent">without the clutter.</span>
        </h1>

        <p className="mx-auto mt-5 max-w-2xl text-pretty text-base leading-relaxed text-muted sm:text-lg">
          Paste a link to download video or audio in the quality you want. No
          sign-ups, no ads, no third-party trackers — just a clean downloader
          backed by your own Cobalt instance.
        </p>
      </section>

      <section className="mx-auto max-w-3xl px-4 pb-16 sm:px-6">
        <div className="rounded-[2rem] border border-border-strong bg-surface/85 p-5 shadow-[0_24px_90px_-30px_rgba(201,255,61,0.16)] backdrop-blur-xl sm:p-8">
          <DownloaderForm />
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-4 pb-20 sm:px-6">
        <div className="grid gap-4 sm:grid-cols-3">
          {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
            <div
              key={title}
              className="rounded-3xl border border-border bg-surface/60 p-6 transition-colors hover:border-accent/30"
            >
              <span className="flex size-10 items-center justify-center rounded-2xl bg-accent/10 text-accent">
                <Icon className="size-5" aria-hidden />
              </span>
              <h2 className="mt-4 text-sm font-semibold text-foreground">
                {title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
