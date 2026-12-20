// The pricing page: conventional tiers side by side, one comparison table, FAQ.
// The site launches free first: the plans are named with their prices, but no
// checkout is on sale yet — each paid card answers "Coming soon" and the page
// says what is free today, which is the whole scan.
import { Closing, Faq, PlanCard, Plans, Section } from "@/components/Layout";
import { PageShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { PageTable, formatDay } from "./blocks";
import type { NativeRouteProps } from "./registry";

export function PricingPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const plans = content.sections.find((section) => section.id === "plans");
  const comparison = content.sections.find((section) => section.id === "comparison");
  const faqSection = content.sections.find((section) => section.id === "faq");
  const freeCta = content.ctas.find((cta) => cta.href === "/")?.label ?? "Start a free scan";
  const schema = content.schema as { dateModified?: unknown } | undefined;
  const updated = typeof schema?.dateModified === "string" ? schema.dateModified : null;
  return (
    <PageShell config={config} path={route.path}>
      <Section id="plans" level={1} className="psl-display-head" title={content.h1} lead={content.heroText}>
        {updated ? (
          <p className="psl-date">
            Last updated <time dateTime={updated}>{formatDay(updated)}</time>
          </p>
        ) : null}
      </Section>
      <Section id="plans-cards" title={plans?.title} lead={plans?.body}>
        <Plans periods={{ month: "Monthly", year: "Yearly" }} defaultPeriod="month">
          <PlanCard
            name={plans?.items?.[0]?.title ?? "Free"}
            price="$0"
            period="forever"
            features={[
              "The full on-device scan: 0–8 score, tier label and per-dimension ratios.",
              "No account, and your photo never uploads.",
            ]}
            action={
              <a className="ss-secondary" href="/#psl-scan">
                {freeCta}
              </a>
            }
          />
          <PlanCard
            name={plans?.items?.[1]?.title ?? "Deep Reports"}
            price="$1"
            period="first month"
            billing="month"
            featured
            terms="Then $6 a month, cancel anytime. New customers only."
            features={[
              "A written Deep Report on what your measurements mean, dimension by dimension.",
              "An improvement plan and before-and-after comparison across re-tests.",
              "30 reports a month.",
            ]}
            action={
              <span className="psl-comingsoon">
                {t.comingSoon}
              </span>
            }
          />
          <PlanCard
            name={plans?.items?.[2]?.title ?? "Deep Reports yearly"}
            price="$5"
            period="per month"
            billing="year"
            terms="Billed $60 a year — two months free. Cancel anytime."
            features={[
              "The same 30 reports a month at $5 a month.",
              "A year of Deep Reports on one invoice.",
            ]}
            action={
              <span className="psl-comingsoon">
                {t.comingSoon}
              </span>
            }
          />
          <PlanCard
            name={plans?.items?.[3]?.title ?? "12-Report Pack"}
            price="$9"
            period="one time"
            terms="Never expire."
            features={[
              "12 Deep Reports for $9, once.",
              "Spend them on any scan, any month.",
            ]}
            action={
              <span className="psl-comingsoon">
                {t.comingSoon}
              </span>
            }
          />
        </Plans>
        <p className="psl-free-note">{t.plansFreeNote}</p>
      </Section>
      {comparison ? (
        <Section id="comparison" title={comparison.title} lead={comparison.body}>
          <PageTable table={comparison.table} />
        </Section>
      ) : null}
      {faqSection ? (
        <Section id="faq" title={faqSection.title} lead={faqSection.body}>
          {faqSection.table ? <PageTable table={faqSection.table} /> : null}
          {content.faq?.length ? <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} /> : null}
        </Section>
      ) : null}
      <Closing
        id="closing-echo"
        title={t.closingTitle}
        line={t.closingLine}
        action={
          <a className="ss-primary" href="/#psl-scan">
            {freeCta}
          </a>
        }
      />
    </PageShell>
  );
}

export default PricingPage;
