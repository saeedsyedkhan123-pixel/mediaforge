import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  createPageMetadata,
  PageShell,
} from "@/components/layout/page-shell";

export const metadata = createPageMetadata({
  title: "FAQ",
  description: "Common questions about MediaForge and Cobalt.",
  path: "/faq",
});

const FAQS = [
  {
    q: "Is MediaForge free to use?",
    a: "Yes. MediaForge is free and open source, with no accounts, ads, or tracking. You host the Cobalt processing instance yourself.",
  },
  {
    q: "Do my links get stored on a server?",
    a: "MediaForge does not keep an account-based database of your downloads. Your recent download history is saved locally in your browser and can be cleared at any time.",
  },
  {
    q: "Why does a link fail to process?",
    a: "The link may point to private, region-locked, deleted, or unsupported content, or the platform may require authentication. The service may also be rate limiting requests — wait a moment and try again.",
  },
  {
    q: "Why is video quality shown as 1080p by default?",
    a: "1080p Full HD is the default balance of quality and compatibility. Open Advanced settings to choose Highest available, 4K, 8K, or any other supported resolution.",
  },
  {
    q: "Can I download audio only?",
    a: "Yes. Choose Audio in the quick mode bar, then pick your audio format (MP3, OGG, WAV, Opus, or best available) and bitrate under Advanced settings.",
  },
  {
    q: "What am I allowed to download?",
    a: "Only media you own, created, or have explicit permission to save. You are responsible for following copyright law and each platform's terms of service.",
  },
];

export default function FaqPage() {
  return (
    <PageShell
      title="Frequently Asked Questions"
      description="Everything you need to know about using MediaForge."
    >
      <div className="rounded-3xl border border-border bg-surface px-6">
        <Accordion type="single" collapsible>
          {FAQS.map((item, index) => (
            <AccordionItem key={item.q} value={`item-${index}`}>
              <AccordionTrigger>{item.q}</AccordionTrigger>
              <AccordionContent className="leading-relaxed">
                {item.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </div>
    </PageShell>
  );
}
