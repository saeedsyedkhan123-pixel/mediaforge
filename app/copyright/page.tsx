import { createPageMetadata, PageShell } from "@/components/layout/page-shell";
import { siteConfig } from "@/lib/site-config";

export const metadata = createPageMetadata({
  title: "Copyright Policy",
  description: "Copyright and takedown information for MediaForge.",
  path: "/copyright",
});

export default function CopyrightPage() {
  return (
    <PageShell
      title="Copyright Policy"
      description="Respect creators and the platforms that host their work."
    >
      <div className="space-y-5 rounded-3xl border border-border bg-surface p-6 text-sm leading-relaxed text-muted">
        <section>
          <h2 className="font-semibold text-foreground">Your responsibility</h2>
          <p className="mt-2">
            {siteConfig.legalNotice} Download only what you own or have
            permission to save.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-foreground">No content hosting</h2>
          <p className="mt-2">
            MediaForge does not host, index, or redistribute media. It relays
            requests to a self-hosted Cobalt instance that prepares a download
            from the public URL you supply.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-foreground">Reports</h2>
          <p className="mt-2">
            Copyright or abuse reports: {siteConfig.copyrightEmail}
          </p>
        </section>
      </div>
    </PageShell>
  );
}
