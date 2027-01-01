// The PSL Test page: the copy agent's words (content/psl-test.json) rendered
// exactly as written, in the same family as /how-it-works/ — the site's
// header, footer, type, palette and section components. The page's own tool
// is the site's existing on-device engine (FaceScanTool), embedded in the
// "take-the-test" section the copy promises, fed this page's own input and
// result. No new tool, no sign-in, no upload, no price: this page is content
// plus the one scanner every rating page already ships.
import type { ReactNode } from "react";
import { Closing, Faq, Points, Section } from "@/components/Layout";
import { PageShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import cameraJson from "../../content/camera-psl.json";
import { formatDay, tiersOfTable } from "./blocks";
import { FaceScanTool } from "./FaceScanTool";
import type { NativeRouteProps } from "./registry";
import type { PageTable as PageTableShape } from "@/lib/content";

/** The site's own paths the body names, as live links (same visible words). */
const SITE_PATHS =
  /(\[[^\]]+\]\((?:\/(?:free-psl-rating|psl-scale-chart|psl-score-meaning|psl-test|how-it-works)\/)\)|(\/(?:free-psl-rating|psl-scale-chart|psl-score-meaning|psl-test|how-it-works)\/))/g;

const SITE_PATH_LIST = [
  "/free-psl-rating/",
  "/psl-scale-chart/",
  "/psl-score-meaning/",
  "/psl-test/",
  "/how-it-works/",
];

function linkToken(token: string, key: number): ReactNode {
  const md = token.match(/^\[([^\]]+)\]\((\/[^)]+)\)$/);
  if (md) {
    return (
      <a key={key} href={md[2]}>
        {md[1]}
      </a>
    );
  }
  return SITE_PATH_LIST.includes(token) ? (
    <a key={key} href={token}>
      {token}
    </a>
  ) : (
    token
  );
}

/**
 * Body prose as the copy wrote it: one paragraph per blank-line block (the
 * kit's own string rendering), with a site path the sentence names wrapped in
 * its <a>, so the in-copy links exist, not only the CTAs.
 */
function prose(text: string): ReactNode[] {
  return text
    .split(/\n{2,}/)
    .filter((part) => part.trim())
    .map((part, index) => (
      <p key={index}>
        {part
          .split(SITE_PATHS)
          .map((token, tokenIndex) => (typeof token === "string" ? linkToken(token, tokenIndex) : null))}
      </p>
    ));
}

/** A FAQ answer is one paragraph; the same path linking, inline. */
function linkedAnswer(answer: string): ReactNode {
  return answer.split(SITE_PATHS).map((token, tokenIndex) =>
    typeof token === "string" ? linkToken(token, tokenIndex) : null,
  );
}

export function PslTestPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  // The tier chart lives on the Camera PSL guide page; this page's tool needs
  // its tier labels to name each score, so they are read from there, never duplicated.
  const tiers = tiersOfTable(
    (cameraJson.sections?.find((section) => section.id === "tier-chart")?.table ?? null) as PageTableShape | null,
  );
  return (
    <PageShell config={config} path={route.path}>
      <Section id="psl-test-intro" level={1} className="psl-display-head" title={content.h1}>
        {route.lastModified ? (
          <p className="psl-date">
            Last updated <time dateTime={route.lastModified}>{formatDay(route.lastModified)}</time>
          </p>
        ) : null}
        {/* The page's heroText once, in the body prose — never in the header slot. */}
        {content.heroText ? prose(content.heroText) : null}
      </Section>
      {content.sections.map((section) => (
        <Section key={section.id} id={section.id} title={section.title}>
          {section.body ? prose(section.body) : null}
          {section.steps?.length ? (
            <Points items={section.steps.map((step) => ({ title: step.title, text: step.body }))} ordered />
          ) : null}
          {section.items?.length ? (
            <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
          ) : null}
          {section.id === "take-the-test" ? (
            /* The test itself: the site's existing on-device scanner, at the
               section the copy points to, so the closing action lands here. */
            <div id="psl-test-scan">
              <FaceScanTool strings={t} offer={null} tiers={tiers} camera />
            </div>
          ) : null}
        </Section>
      ))}
      {content.faq?.length ? (
        <Section id="faq" title={t.faqTitle}>
          <Faq
            items={content.faq.map((entry) => ({
              question: entry.question,
              answer: linkedAnswer(entry.answer),
            }))}
          />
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
        // Free-qualified phrasing: the home page owns the shared closing
        // heading, so this page never repeats it (growth strat-2026-12-22).
        title="Take a PSL test free in your browser"
        line="One photo in, the 0–8 score, its tier and every ratio out — measured on your device, nothing uploaded."
        action={
          <a className="ss-primary" href="#psl-test-scan">
            Take the PSL test
          </a>
        }
      />
    </PageShell>
  );
}

export default PslTestPage;
