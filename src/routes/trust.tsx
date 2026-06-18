import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/trust")({
  head: () => ({
    meta: [
      { title: "Trust & Security — অনুশীলন" },
      {
        name: "description",
        content:
          "অনুশীলন প্ল্যাটফর্মের নিরাপত্তা, গোপনীয়তা এবং ডেটা ব্যবস্থাপনা সম্পর্কে তথ্য।",
      },
      { property: "og:title", content: "Trust & Security — অনুশীলন" },
      {
        property: "og:description",
        content:
          "অনুশীলন প্ল্যাটফর্মের নিরাপত্তা, গোপনীয়তা এবং ডেটা ব্যবস্থাপনা সম্পর্কে তথ্য।",
      },
    ],
  }),
  component: TrustPage,
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-border bg-card p-6 shadow-sm">
      <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      <div className="mt-3 space-y-2 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </section>
  );
}

function TrustPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-10">
      <header className="mb-8">
        <h1 className="text-3xl font-bold text-foreground">Trust & Security</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This page is maintained by the Anushilan team to answer common security
          and privacy questions about the Anushilan platform. It is editable
          project content, not an independent certification or audit report.
        </p>
      </header>

      <div className="space-y-4">
        <Section title="Shared responsibility">
          <p>
            Anushilan is built on the Lovable Cloud platform. Platform-level
            infrastructure, hosting, and managed authentication services are
            provided by Lovable and its underlying providers. Application logic,
            content, user communications, and how user data is used inside the
            product are the responsibility of the Anushilan team.
          </p>
        </Section>

        <Section title="Authentication & accounts">
          <p>
            User accounts are managed through the platform's managed
            authentication service. Sign-in supports email/password and
            third-party providers configured by the team.
          </p>
          <p>
            Leaked-password protection is enabled: new and updated passwords are
            checked against the public Have I Been Pwned database and rejected
            if they appear in known breaches.
          </p>
          <p>
            Each user can sign out at any time from their profile. Session tokens
            are stored in the browser and refreshed automatically by the
            authentication client.
          </p>
        </Section>

        <Section title="Data access controls">
          <p>
            User-owned data (such as exam history, progress, and profile
            information) is stored in a managed database and protected by
            row-level security policies scoped to the authenticated user's
            account. Privileged maintenance operations are restricted to
            server-side code and are not reachable from the browser.
          </p>
        </Section>

        <Section title="Data we collect">
          <p>
            Account information you provide during sign-up (such as name and
            email), profile fields you choose to fill in, and product usage
            generated as you use the app (exam attempts, scores, progress,
            preferences). We do not sell personal information.
          </p>
        </Section>

        <Section title="Subprocessors & integrations">
          <p>
            We rely on Lovable Cloud for hosting, database, authentication, and
            file storage. Outbound email is delivered through a third-party
            email provider. Additional integrations may be added over time; this
            page will be updated when that happens.
          </p>
        </Section>

        <Section title="Retention & deletion">
          <p>
            Account and product data is retained while your account is active.
            If you would like your account and associated data deleted, contact
            the team through the in-app support page and we will action the
            request.
          </p>
        </Section>

        <Section title="Reporting a security issue">
          <p>
            If you believe you have found a security vulnerability in Anushilan,
            please report it through the in-app{" "}
            <Link to="/support" className="text-primary underline">
              Support
            </Link>{" "}
            page. Please do not publicly disclose the issue until we have had a
            reasonable opportunity to investigate and respond.
          </p>
        </Section>

        <Section title="Compliance">
          <p>
            Anushilan does not currently hold independent compliance
            certifications (such as SOC 2, ISO 27001, HIPAA, or PCI DSS). The
            statements on this page describe the controls currently enabled in
            the product and should not be read as a certification or legal
            commitment.
          </p>
        </Section>
      </div>

      <footer className="mt-8 text-center text-xs text-muted-foreground">
        <Link to="/" className="underline">
          ← Back to home
        </Link>
      </footer>
    </main>
  );
}
