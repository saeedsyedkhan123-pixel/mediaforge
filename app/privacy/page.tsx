import { createPageMetadata, PageShell } from "@/components/layout/page-shell";
import { siteConfig } from "@/lib/site-config";

export const metadata = createPageMetadata({
  title: "Privacy Policy",
  description: "How MediaForge handles your data.",
  path: "/privacy",
});

export default function PrivacyPage() {
  return (
    <PageShell
      title="Privacy Policy"
      description="MediaForge is designed to keep your activity on your own device and infrastructure."
    >
      <div className="space-y-5 rounded-3xl border border-border bg-surface p-6 text-sm leading-relaxed text-muted">
        <section>
          <h2 className="font-semibold text-foreground">No accounts or tracking</h2>
          <p className="mt-2">
            MediaForge does not require an account and does not use advertising
            or analytics trackers. There is no user profile tied to your
            downloads.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-foreground">Local browser storage</h2>
          <p className="mt-2">
            Download history and interface preferences (such as language and
            format settings) are stored locally in your browser. You can clear
            them at any time using your browser&apos;s site-data controls.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-foreground">Processing backend</h2>
          <p className="mt-2">
            Links are sent to the self-hosted Cobalt instance configured by the
            site operator to fetch and prepare the requested media. That
            instance follows its own privacy practices.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-foreground">Contact</h2>
          <p className="mt-2">Privacy questions: {siteConfig.copyrightEmail}</p>
        </section>
      </div>
    </PageShell>
  );
}
