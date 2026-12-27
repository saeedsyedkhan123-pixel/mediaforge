import { createPageMetadata, PageShell } from "@/components/layout/page-shell";
import { siteConfig } from "@/lib/site-config";

export const metadata = createPageMetadata({
  title: "Terms of Use",
  description: "Terms governing the use of MediaForge.",
  path: "/terms",
});

export default function TermsPage() {
  return (
    <PageShell
      title="Terms of Use"
      description="Please read these terms before using MediaForge."
    >
      <div className="space-y-5 rounded-3xl border border-border bg-surface p-6 text-sm leading-relaxed text-muted">
        <section>
          <h2 className="font-semibold text-foreground">Permitted use</h2>
          <p className="mt-2">
            MediaForge is provided for saving public media that you own, created,
            or have explicit permission to download. You are solely responsible
            for complying with copyright law and the terms of service of the
            source platform.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-foreground">No abuse</h2>
          <p className="mt-2">
            Do not use this service to infringe rights, harass others, bypass
            access controls, or overwhelm the processing instance. Request
            limits apply to protect availability.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-foreground">As-is software</h2>
          <p className="mt-2">
            MediaForge is free and open-source software provided &ldquo;as is&rdquo;,
            without warranties of any kind. Availability depends on your
            configured Cobalt instance and third-party platforms.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-foreground">Contact</h2>
          <p className="mt-2">
            Questions about these terms: {siteConfig.copyrightEmail}
          </p>
        </section>
      </div>
    </PageShell>
  );
}
