import { ClipboardPaste, Download, SlidersHorizontal } from "lucide-react";
import {
  createPageMetadata,
  PageShell,
} from "@/components/layout/page-shell";

export const metadata = createPageMetadata({
  title: "How It Works",
  description: "Paste a link, choose your format, and save the media.",
  path: "/how-it-works",
});

const STEPS = [
  {
    icon: ClipboardPaste,
    title: "1. Paste a public link",
    text: "Copy the URL of a video or audio post you own or have permission to save, and paste it into the box on the home page.",
  },
  {
    icon: SlidersHorizontal,
    title: "2. Pick your format",
    text: "Use the quick modes for Video, Audio, or Muted, or open Advanced settings for quality, codec, container, bitrate, subtitles, and filename style.",
  },
  {
    icon: Download,
    title: "3. Fetch and save",
    text: "MediaForge asks your self-hosted Cobalt instance to prepare the file, then gives you a direct download button. Recent results stay in your browser history.",
  },
];

export default function HowItWorksPage() {
  return (
    <PageShell
      title="How It Works"
      description="Three simple steps from a public link to a clean file on your device."
    >
      <div className="space-y-4">
        {STEPS.map(({ icon: Icon, title, text }) => (
          <div
            key={title}
            className="flex gap-4 rounded-3xl border border-border bg-surface p-6"
          >
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-accent/10 text-accent">
              <Icon className="size-5" aria-hidden />
            </span>
            <div>
              <h2 className="text-base font-semibold text-foreground">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="rounded-3xl border border-accent/25 bg-accent/5 p-6 text-sm leading-relaxed text-muted">
        <p className="font-semibold text-foreground">A note on permissions</p>
        <p className="mt-2">
          Only download content you created, own, or have explicit permission to
          save. Respect copyright law and each platform&apos;s terms of service.
        </p>
      </div>
    </PageShell>
  );
}
