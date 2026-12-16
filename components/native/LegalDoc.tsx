// The legal pages' shared renderer: the policy, its sections, its update date.
import { Faq, Points, Section } from "@/components/Layout";
import { PageShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { PageTable, formatDay } from "./blocks";
import type { NativeRouteProps } from "./registry";

export function LegalDoc({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const schema = content.schema as { dateModified?: unknown } | undefined;
  const updated = typeof schema?.dateModified === "string" ? schema.dateModified : null;
  return (
    <PageShell config={config} path={route.path}>
      <Section id="policy-head" level={1} title={content.h1} lead={content.heroText}>
        {updated ? (
          <p className="psl-date">
            Last updated <time dateTime={updated}>{formatDay(updated)}</time>
          </p>
        ) : null}
      </Section>
      {content.sections.map((section) => (
        <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
          {section.steps?.length ? (
            <Points items={section.steps.map((step) => ({ title: step.title, text: step.body }))} ordered />
          ) : null}
          {section.items?.length ? (
            <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
          ) : null}
          {section.table ? <PageTable table={section.table} /> : null}
        </Section>
      ))}
      {content.faq?.length ? (
        <Section id="faq" title={t.faqTitle}>
          <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
        </Section>
      ) : null}
    </PageShell>
  );
}
