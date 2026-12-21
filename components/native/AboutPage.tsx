// The about page: who is behind Pslscale and how to reach the team.
// The copy agent's words (content/about.json) render as written — the same
// kit, sections and type as /pricing/ and the other content pages. No new
// look, no tool, no sign-in: this is a content page.
import { Closing, Faq, Section } from "@/components/Layout";
import { PageShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { formatDay } from "./blocks";
import type { NativeRouteProps } from "./registry";

export function AboutPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const tryCta = content.ctas.find((cta) => cta.href === "/")?.label ?? t.closingAction;
  // The strategy commits to show_last_updated: the date the page was last
  // reviewed, from content.schema.dateModified, rendered like the legal pages'.
  const schema = content.schema as { dateModified?: unknown } | undefined;
  const updated = typeof schema?.dateModified === "string" ? schema.dateModified : null;
  return (
    <PageShell config={config} path={route.path}>
      <Section id="about" level={1} className="psl-display-head" title={content.h1} lead={content.heroText}>
        {updated ? (
          <p className="psl-date">
            Last updated <time dateTime={updated}>{formatDay(updated)}</time>
          </p>
        ) : null}
      </Section>
      {content.sections.map((section) => (
        <Section key={section.id} id={section.id} title={section.title} lead={section.body} />
      ))}
      {content.faq?.length ? (
        <Section id="faq" title={t.faqTitle}>
          <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
        </Section>
      ) : null}
      <Closing
        id="closing-echo"
        title={t.closingTitle}
        line={t.closingLine}
        action={
          <a className="ss-primary" href="/#psl-scan">
            {tryCta}
          </a>
        }
      />
    </PageShell>
  );
}

export default AboutPage;
