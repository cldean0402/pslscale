// The home page: the tool first, then the questions a visitor asks in order.
import { Closing, Faq, HeroTool, inline, Points, Section } from "@/components/Layout";
import { PageShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { PageTable, formatDay, tiersOfTable } from "./blocks";
import { FaceScanTool } from "./FaceScanTool";
import type { NativeRouteProps } from "./registry";

export function HomePage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const tiers = tiersOfTable(content.sections.find((section) => section.id === "tier-chart")?.table);
  const schema = content.schema as { dateModified?: unknown } | undefined;
  const updated = typeof schema?.dateModified === "string" ? schema.dateModified : null;
  return (
    <PageShell config={config} path={route.path}>
      <HeroTool id="psl-scan" title={content.h1} intro={content.heroText}>
        <FaceScanTool strings={t} offer={null} tiers={tiers} />
      </HeroTool>
      {updated ? (
        <p className="psl-date">
          Last updated <time dateTime={updated}>{formatDay(updated)}</time>
        </p>
      ) : null}
      {content.sections.map((section) => (
        <Section key={section.id} id={section.id} title={section.title} lead={section.id === "tool" ? undefined : section.body}>
          {section.id === "tool" ? <p>{inline(section.body)}</p> : null}
          {section.steps?.length ? (
            <Points items={section.steps.map((step) => ({ title: step.title, text: step.body }))} ordered />
          ) : null}
          {section.id === "how-it-works" ? (
            <figure className="psl-figure">
              <img
                src="/images/psl-range-figure.png"
                width={640}
                height={400}
                loading="lazy"
                alt="Abstract ranging geometry: the measured points on a face outline and the lines between them"
              />
              <figcaption>The ranging geometry the score is measured from: points on the face, and the lines between them.</figcaption>
            </figure>
          ) : null}
          {section.items?.length ? (
            <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
          ) : null}
          {section.table ? <PageTable table={section.table} /> : null}
          {section.id === "faq" && content.faq?.length ? (
            <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          ) : null}
        </Section>
      ))}
      <Closing
        id="closing-echo"
        title={t.closingTitle}
        line={t.closingLine}
        action={
          <a className="ss-primary" href="#psl-scan">
            {t.closingAction}
          </a>
        }
      />
    </PageShell>
  );
}

export default HomePage;
