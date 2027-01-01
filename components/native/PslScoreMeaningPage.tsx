// The score-meaning guide: the copy agent's words (content/psl-score-meaning.json)
// rendered exactly as written, in the same family as /how-it-works/ — the site's
// header, footer, type, palette and section components. No new look, no new
// tool, no sign-in, no price: this page is content.
import type { ReactNode } from "react";
import { Closing, Faq, Points, Section } from "@/components/Layout";
import { PageShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { formatDay } from "./blocks";
import type { NativeRouteProps } from "./registry";

/** The site pages the copy names in prose, wrapped as live links on their
    first occurrence each (same visible words; the copy promises the chart
    link once, so it is not repeated at every mention). */
const PHRASE_LINKS: Array<{ phrase: string; href: string }> = [
  { phrase: "PSL scale chart", href: "/psl-scale-chart/" },
  { phrase: "free PSL rating tool", href: "/free-psl-rating/" },
  { phrase: "How It Works page", href: "/how-it-works/" },
];

/**
 * Body prose as the copy wrote it: one paragraph per blank-line block, with a
 * page the sentence names wrapped in its <a> so the in-copy link to the tier
 * chart and the free rating exists, not only the CTAs.
 */
function linkedNodes(text: string, linked: Record<string, boolean>, keyBase: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let rest = text;
  let token = 0;
  while (rest) {
    let best: { phrase: string; href: string; index: number } | null = null;
    for (const { phrase, href } of PHRASE_LINKS) {
      if (linked[phrase]) continue;
      const at = rest.indexOf(phrase);
      if (at !== -1 && (!best || at < best.index)) best = { phrase, href, index: at };
    }
    if (!best) {
      nodes.push(rest);
      break;
    }
    if (best.index > 0) nodes.push(rest.slice(0, best.index));
    linked[best.phrase] = true;
    nodes.push(
      <a key={`${keyBase}-${token++}`} href={best.href}>
        {best.phrase}
      </a>,
    );
    rest = rest.slice(best.index + best.phrase.length);
  }
  return nodes;
}

function prose(text: string, linked: Record<string, boolean>): ReactNode[] {
  return text
    .split(/\n{2,}/)
    .filter((part) => part.trim())
    .map((part, index) => <p key={index}>{linkedNodes(part, linked, `p${index}`)}</p>);
}

export function PslScoreMeaningPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const primaryCta = content.ctas.find((cta) => cta.primary);
  const linked: Record<string, boolean> = {};
  return (
    <PageShell config={config} path={route.path}>
      <Section id="psl-score-meaning-intro" level={1} className="psl-display-head" title={content.h1} lead={content.heroText}>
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
          {section.body ? prose(section.body, linked) : null}
          {section.items?.length ? (
            <Points items={section.items.map((item, itemIndex) => ({ title: item.title, text: item.body ? linkedNodes(item.body, linked, `i${itemIndex}`) : item.body }))} />
          ) : null}
        </Section>
      ))}
      {content.faq?.length ? (
        <Section id="faq" title={t.faqTitle}>
          <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          {/* The reader who just learned what the tiers mean gets the one page
              that measures them (route contract: the navigation alone does
              not count), inside a body section so it stays with the copy. */}
          <p>
            Ready to place yourself on the ladder? Take the <a href="/psl-test/">PSL test</a> free —
            one photo, one 0–8 score with its tier.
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
        title={t.closingTitle}
        line={t.closingLine}
        action={
          <a className="ss-primary" href="/#psl-scan">
            {primaryCta?.label ?? t.closingAction}
          </a>
        }
      />
    </PageShell>
  );
}

export default PslScoreMeaningPage;
