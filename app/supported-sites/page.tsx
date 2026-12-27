import { ExternalLink } from "lucide-react";
import {
  createPageMetadata,
  PageShell,
} from "@/components/layout/page-shell";
import { PLATFORM_CATALOG } from "@/lib/platforms";

export const metadata = createPageMetadata({
  title: "Supported Sites",
  description: "Public platforms supported by the Cobalt processing backend.",
  path: "/supported-sites",
});

const PLATFORMS = Object.values(PLATFORM_CATALOG);

export default function SupportedSitesPage() {
  return (
    <PageShell
      title="Supported Sites"
      description="The exact set of enabled services depends on your self-hosted Cobalt instance. These are the platforms in the default catalog."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        {PLATFORMS.map((platform) => (
          <div
            key={platform.id}
            className="flex items-start justify-between gap-3 rounded-2xl border border-border bg-surface p-4"
          >
            <div>
              <p className="text-sm font-semibold text-foreground">
                {platform.name}
              </p>
              {platform.note ? (
                <p className="mt-1 text-xs leading-relaxed text-muted">
                  {platform.note}
                </p>
              ) : null}
            </div>
            {platform.url ? (
              <a
                href={platform.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-0.5 text-muted transition-colors hover:text-accent"
                aria-label={`Visit ${platform.name}`}
              >
                <ExternalLink className="size-4" aria-hidden />
              </a>
            ) : null}
          </div>
        ))}
      </div>
    </PageShell>
  );
}
