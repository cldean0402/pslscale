// The Free PSL Rating page: the same on-device scanner as the home page, in
// the free rating flow (no account, no upload, no price), with the copy
// agent's words rendered exactly as written (content/free-psl-rating.json).
// Same kit and sections as / and /camera-psl/ — no new tool, no new look.
import { Closing, Faq, HeroTool, Points, Section } from "@/components/Layout";
import { PageShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import cameraJson from "../../content/camera-psl.json";
import { PageTable, formatDay, tiersOfTable } from "./blocks";
import { FaceScanTool } from "./FaceScanTool";
import type { NativeRouteProps } from "./registry";
import type { PageTable as PageTableShape } from "@/lib/content";

export function FreePslRatingPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  // The tier chart lives on the Camera PSL guide page; this page's tool needs
  // its tier labels to name each score, so they are read from there, never duplicated.
  const tiers = tiersOfTable(
    (cameraJson.sections?.find((section) => section.id === "tier-chart")?.table ?? null) as PageTableShape | null,
  );
  return (
    <PageShell config={config} path={route.path}>
      <HeroTool id="free-psl-scan" title={content.h1} intro={content.heroText}>
        <FaceScanTool strings={t} offer={null} tiers={tiers} camera />
      </HeroTool>
      {route.lastModified ? (
        <p className="psl-date">
          Last updated <time dateTime={route.lastModified}>{formatDay(route.lastModified)}</time>
        </p>
      ) : null}
      {content.sections.map((section) => (
        <Section key={section.id} id={section.id} title={section.title} lead={section.body}>
          {section.steps?.length ? (
            <Points items={section.steps.map((step) => ({ title: step.title, text: step.body }))} ordered />
          ) : null}
          {/* This page's frozen copy must all render visible: section items
              (the Q&A pair included) come out as points, never as collapsed
              answers. content.faq is empty here. */}
          {section.items?.length ? (
            <Points items={section.items.map((item) => ({ title: item.title, text: item.body }))} />
          ) : null}
          {section.table ? <PageTable table={section.table} /> : null}
          {section.id === "faq" && content.faq?.length ? (
            <Faq items={content.faq.map((entry) => ({ question: entry.question, answer: entry.answer }))} />
          ) : null}
        </Section>
      ))}
      {content.ctas?.length ? (
        <p>
          {content.ctas.map((cta) => (
            <a key={cta.href} href={cta.href}>
              {cta.label}
            </a>
          ))}
        </p>
      ) : null}
      {/* The reader who just saw what the score measures gets the one page
          that explains the method and the limits in full (route contract:
          the navigation alone does not count). */}
      <p>
        Want the method behind the score before you rate? Read{" "}
        <a href="/how-it-works/">how Pslscale works: rating methodology and limits</a>. Or run the
        whole check as one test on the{" "}
        <a href="/psl-test/">PSL test page</a> — the same engine, one score with its tier and ratios.
      </p>
      <Closing
        id="closing-echo"
        // Free-qualified phrasing: the home page owns the shared closing
        // heading, so this page never repeats it (growth strat-2026-12-22).
        title="Rate a photo free in your browser"
        line="The free rating keeps everything on your device — one photo in, the 0–8 score, the tier and every ratio out."
        action={
          <a className="ss-primary" href="#free-psl-scan">
            Rate a photo free
          </a>
        }
      />
    </PageShell>
  );
}

export default FreePslRatingPage;
