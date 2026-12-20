// The contact page: the form where the eye lands, then what to include and the limits.
import { Section } from "@/components/Layout";
import { PageShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { ContactForm } from "./ContactForm";
import { PageTable } from "./blocks";
import type { NativeRouteProps } from "./registry";

export function ContactPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const write = content.sections.find((section) => section.id === "write");
  const limits = content.sections.find((section) => section.id === "limits");
  return (
    <PageShell config={config} path={route.path}>
      <Section id="contact-form" level={1} className="psl-display-head" title={content.h1} lead={content.heroText}>
        <ContactForm strings={t} />
      </Section>
      {write ? (
        <Section id="write" title={write.title} lead={write.body}>
          {write.table ? <PageTable table={write.table} /> : null}
        </Section>
      ) : null}
      {limits ? (
        <Section id="limits" title={limits.title} lead={limits.body}>
          <p className="psl-free-note">
            <a href="/about/">{t.aboutRelated}</a>
          </p>
        </Section>
      ) : null}
    </PageShell>
  );
}

export default ContactPage;
