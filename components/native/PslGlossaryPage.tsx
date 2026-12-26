// The PSL glossary: the copy agent's words (content/psl-glossary.json)
// rendered exactly as written, in the same family as /how-it-works/ — the
// site's header, footer, type, palette and section components. No new look,
// no new tool, no sign-in, no price: this page is content.
import type { ReactNode } from "react";
import { Closing, Faq, Points, Section } from "@/components/Layout";
import { PageShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { formatDay } from "./blocks";
import type { NativeRouteProps } from "./registry";

/** The site's own paths the copy's `[label](path)` markdown links may point
    at, plus the `**bold**` term marks, as one alternation. */
const INLINE_MARKS =
  /(\[[^\]]+\]\((?:\/|\/(?:camera-psl|free-psl-rating|how-it-works|how-to-improve-psl|psl-scale-chart)\/)\)|\*\*[^*]+\*\*)/g;

/**
 * Body prose as the copy wrote it: one paragraph per blank-line block (the
 * kit's own string rendering), with the copy's markdown links and **term**
 * bolds rendered as their real elements — the words themselves untouched.
 */
function prose(text: string): ReactNode[] {
  return text
    .split(/\n{2,}/)
    .filter((part) => part.trim())
    .map((part, index) => (
      <p key={index}>
        {part.split(INLINE_MARKS).map((token, tokenIndex) => {
          const md = typeof token === "string" ? token.match(/^\[([^\]]+)\]\((\/[^)]*)\)$/) : null;
          if (md) {
            return (
              <a key={tokenIndex} href={md[2]}>
                {md[1]}
              </a>
            );
          }
          const bold = typeof token === "string" ? token.match(/^\*\*([^*]+)\*\*$/) : null;
          if (bold) {
            return <strong key={tokenIndex}>{bold[1]}</strong>;
          }
          return token;
        })}
      </p>
    ));
}

export function PslGlossaryPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  const primaryCta = content.ctas.find((cta) => cta.primary);
  return (
    <PageShell config={config} path={route.path}>
      <Section id="psl-glossary-intro" level={1} className="psl-display-head" title={content.h1}>
        {/* The lede names a live link ([run the free PSL scan](/)), so it goes
            through the same prose rendering as every body, not lead. */}
        {content.heroText ? prose(content.heroText) : null}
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
          {section.items?.length ? (
            <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
          ) : null}
        </Section>
      ))}
      {content.faq?.length ? (
        <Section id="faq" title={t.faqTitle}>
          <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
        </Section>
      ) : null}
      {content.ctas?.length ? (
        /* The kit's cluster: one wrapping row with gaps, so the three
           in-copy actions never touch (rendered-layout floor). */
        <p className="ss-cluster">
          {content.ctas.map((cta) => (
            <a key={cta.href} href={cta.href} className={cta.primary ? "ss-primary" : undefined}>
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

export default PslGlossaryPage;
