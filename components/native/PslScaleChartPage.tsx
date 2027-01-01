// The PSL scale chart guide: the copy agent's words (content/psl-scale-chart.json)
// rendered exactly as written, in the same family as /how-it-works/ — the site's
// header, footer, type, palette and section components. The chart section's
// items ("Score 0 — Floor" + reading) become the one 0–8 lookup table the page
// promises; every other section keeps its prose and points. No new look, no
// new tool, no sign-in, no price: this page is content.
import type { ReactNode } from "react";
import { Closing, Faq, Points, Section } from "@/components/Layout";
import { PageShell } from "@/components/site/SiteChrome";
import { PageTable, formatDay } from "./blocks";
import type { NativeRouteProps } from "./registry";
import type { PageTable as PageTableShape } from "@/lib/content";

/** The site's own paths the body names, as live links (same visible words). */
const SITE_PATHS =
  /(\[[^\]]+\]\((?:\/(?:free-psl-rating|camera-psl|how-it-works|psl-glossary|psl-score-meaning)\/)\)|(\/(?:free-psl-rating|camera-psl|how-it-works|psl-glossary|psl-score-meaning)\/))/g;

/**
 * Body prose as the copy wrote it: one paragraph per blank-line block (the
 * kit's own string rendering), with a site path the sentence names wrapped in
 * its <a>, so the in-copy links to the free rating, the camera variant and the
 * methodology page exist, not only the CTAs.
 */
function prose(text: string): ReactNode[] {
  return text
    .split(/\n{2,}/)
    .filter((part) => part.trim())
    .map((part, index) => (
      <p key={index}>
        {part.split(SITE_PATHS).map((token, tokenIndex) => {
          const md =
            typeof token === "string" ? token.match(/^\[([^\]]+)\]\((\/[^)]+)\)$/) : null;
          if (md) {
            return (
              <a key={tokenIndex} href={md[2]}>
                {md[1]}
              </a>
            );
          }
          return token === "/free-psl-rating/" ||
            token === "/camera-psl/" ||
            token === "/how-it-works/" ||
            token === "/psl-glossary/" ||
            token === "/psl-score-meaning/" ? (
            <a key={tokenIndex} href={token}>
              {token}
            </a>
          ) : (
            token
          );
        })}
      </p>
    ));
}

/** "Score 4 — Middle" → ["Score 4", "Middle"]; any other title passes whole. */
function splitTierTitle(title: string): [string, string] {
  const match = /^(Score \d+) — (.+)$/.exec(title.trim());
  return match ? [match[1], match[2]] : [title, ""];
}

export function PslScaleChartPage({ route, content, config }: NativeRouteProps) {
  const primaryCta = content.ctas.find((cta) => cta.primary);
  return (
    <PageShell config={config} path={route.path}>
      <Section id="psl-scale-chart-intro" level={1} className="psl-display-head" title={content.h1} lead={content.heroText}>
        {route.lastModified ? (
          <p className="psl-date">
            Last updated <time dateTime={route.lastModified}>{formatDay(route.lastModified)}</time>
          </p>
        ) : null}
      </Section>
      {content.sections.map((section) => (
        <Section key={section.id} id={section.id} title={section.title}>
          {/* The body goes through the kit's string rendering so its blank-line
              paragraph breaks survive; lead would collapse them into one <p>. */}
          {section.body ? prose(section.body) : null}
          {/* The chart itself: the section's nine tier items as the one
              0–8 lookup table, score first, so the row is findable at a glance. */}
          {section.id === "the-chart" && section.items?.length ? (
            <PageTable
              table={
                {
                  columns: ["Score", "Tier", "What it reads as"],
                  rows: section.items.map((item) => {
                    const [score, tier] = splitTierTitle(item.title);
                    return { cells: [score, tier, item.body] };
                  }),
                } as PageTableShape
              }
            />
          ) : null}
          {section.items?.length && section.id !== "the-chart" ? (
            <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
          ) : null}
        </Section>
      ))}
      {content.faq?.length ? (
        <Section id="faq" title="PSL scale chart FAQ">
          <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          {/* The reader who just finished the tier list gets the one page that
              measures the score (route contract: the navigation alone does
              not count), inside a body section so it stays with the copy. */}
          <p>
            Looked up your row? Take the <a href="/psl-test/">PSL test</a> free in your browser — one
            photo, one 0–8 score with its tier.
          </p>
        </Section>
      ) : null}
      {content.ctas?.length ? (
        /* The kit's cluster: one wrapping row with gaps, so the two
           in-copy actions never touch (rendered-layout floor). */
        <p className="ss-cluster">
          {content.ctas.map((cta) => (
            <a key={cta.href} href={cta.href}>
              {cta.label}
            </a>
          ))}
        </p>
      ) : null}
      <Closing
        id="closing-echo"
        // This page owns its closing heading: the home page's shared closing
        // never repeats here (same rule the free rating page follows).
        title="Look up your score, then measure it"
        line="The chart is the map; the scan is the measurement — one on-device photo gives you the row that is yours."
        action={
          <a className="ss-primary" href={primaryCta?.href ?? "/free-psl-rating/"}>
            {primaryCta?.label ?? "Scan your score now"}
          </a>
        }
      />
    </PageShell>
  );
}

export default PslScaleChartPage;
