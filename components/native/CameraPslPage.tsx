// The Camera PSL page: the same on-device scanner as the home page, given the
// camera preset, with the copy agent's words rendered exactly as written
// (content/camera-psl.json). Built from the same kit and sections as /.
import { Closing, Faq, HeroTool, Points, Section } from "@/components/Layout";
import { PageShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { PageTable, formatDay, tiersOfTable } from "./blocks";
import { FaceScanTool } from "./FaceScanTool";
import type { NativeRouteProps } from "./registry";
import type { PageTable as PageTableShape } from "@/lib/content";
import homeJson from "../../content/home.json";

export function CameraPslPage({ route, content, config }: NativeRouteProps) {
  const t = uiStringsFor(config.language);
  // The tier chart now lives on the home page; this page carries a short
  // camera-angle summary that links back to it, and the tool's tier labels are
  // read from the home chart, never duplicated.
  const tiers = tiersOfTable(
    (homeJson.sections?.find((section) => section.id === "tier-chart")?.table ?? null) as PageTableShape | null,
  );
  return (
    <PageShell config={config} path={route.path}>
      <HeroTool id="psl-scan" title={content.h1} intro={content.heroText}>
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
      {content.ctas?.length ? (
        <p>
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
          <a className="ss-primary" href="#psl-scan">
            {t.closingAction}
          </a>
        }
      />
    </PageShell>
  );
}

export default CameraPslPage;
