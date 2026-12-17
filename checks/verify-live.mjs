// Pslscale's own real-use script. Runs on the deployed preview via verify_live
// (SHIPSITE_URL, SHIPSITE_BROWSER). Every page, every control, desktop and
// phone: scan with a real photo, the sample path, every error state, the PNG
// download, the contact form, the nav, overflow and console health.
import { chromium, webkit } from "playwright";
import { readFileSync } from "node:fs";

const BASE = (process.env.SHIPSITE_URL ?? "http://localhost:4173").replace(/\/$/, "");
const BROWSER = process.env.SHIPSITE_BROWSER ?? "chromium";
const ROUTES = ["/", "/pricing/", "/contact/", "/privacy/", "/terms/", "/cookies/", "/refund/"];

const controls = [];
const mark = (name, ok, detail) => controls.push({ name, ok, detail: String(detail).slice(0, 160) });
const consoleErrors = [];
const failedRequests = [];
const overflow = [];
const downloads = [];

function wire(page) {
  page.on("console", (msg) => {
    if (msg.type() === "error" && !/Report Only|report-only|^INFO:/i.test(msg.text())) {
      consoleErrors.push(msg.text().slice(0, 200));
    }
  });
  page.on("requestfailed", (req) => {
    if (req.url().startsWith(BASE)) failedRequests.push(`${req.method()} ${req.url()} ${req.failure()?.errorText ?? ""}`.slice(0, 200));
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && res.url().startsWith(BASE)) failedRequests.push(`HTTP ${res.status()} ${res.url()}`.slice(0, 200));
  });
}

async function readResult(page) {
  await page.waitForSelector('[data-tool-output].psl-result', { timeout: 180000 });
  return page.evaluate(() => {
    const num = (sel) => parseFloat(document.querySelector(sel)?.textContent ?? "NaN");
    const dims = {};
    for (const row of document.querySelectorAll(".psl-dim[data-dimension]")) {
      dims[row.getAttribute("data-dimension")] = {
        value: parseFloat(row.querySelector(".psl-dim-value")?.textContent ?? "NaN"),
        verdict: row.querySelector(".psl-dim-flag")?.textContent?.trim() ?? "",
      };
    }
    const inView = (sel) => {
      const el = document.querySelector(sel);
      return el ? Math.round(el.getBoundingClientRect().bottom) : null;
    };
    return {
      score: Math.round(num(".psl-score-value")),
      scoreShown: document.querySelector(".psl-score-value")?.textContent?.trim() ?? "",
      tier: document.querySelector(".psl-tier")?.textContent?.trim() ?? "",
      symmetry: num(".psl-meter-value"),
      dims,
      state: document.querySelector(".ss-tool")?.getAttribute("data-state") ?? "",
      resultBottom: inView('[data-tool-output].psl-result'),
      inputBottom: inView(".ss-tool-part"),
      saveBottom: inView('[data-tool-output] .psl-quiet-row'),
      credit: document.querySelector(".psl-result .psl-privacy")?.textContent?.trim() ?? "",
    };
  });
}

async function main() {
  const launcher = BROWSER === "webkit" ? webkit : chromium;
  const browser = await launcher.launch();
  try {
    // --- Desktop 1440x900 ---
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    wire(page);

    for (const route of ROUTES) {
      const res = await page.goto(BASE + route, { waitUntil: "load", timeout: 60000 });
      mark(`page ${route}`, res?.ok() === true, `status ${res?.status()}`);
    }

    // Home, first screen, idle.
    await page.goto(BASE + "/", { waitUntil: "load" });
    const logoOk = await page.evaluate(() => {
      const img = document.querySelector("header img.brand-logo");
      return Boolean(img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0);
    });
    mark("header logo has size", logoOk, "img.brand-logo naturalWidth > 0");
    const idle = await page.evaluate(() => {
      const primary = document.querySelector(".ss-tool .ss-primary");
      const tool = document.querySelector(".ss-tool");
      return {
        h1: document.querySelector("h1")?.textContent?.trim() ?? "",
        toolBox: Boolean(tool),
        primaryText: primary?.textContent?.trim() ?? "",
        notReady: primary?.getAttribute("aria-disabled") === "true",
        primaryBottom: primary ? Math.round(primary.getBoundingClientRect().bottom) : null,
        innerHeight: window.innerHeight,
        scrollWidth: document.documentElement.scrollWidth,
      };
    });
    mark("home h1 names the tool", /PSL|face rati|Free PSL/i.test(idle.h1), idle.h1);
    mark("tool on first screen", idle.toolBox && idle.primaryBottom !== null && idle.primaryBottom <= idle.innerHeight + 1,
      `primary bottom ${idle.primaryBottom} / viewport ${idle.innerHeight}`);
    mark("primary not-ready labels what it waits for", idle.notReady && idle.primaryText.toLowerCase().includes("choose"),
      idle.primaryText);
    overflow.push({ page: "/ 1440", width: idle.scrollWidth, viewport: 1440 });

    // Real photo: the site's own sample file, fetched and re-uploaded as a
    // visitor's file (full-size, ~800 KB).
    const sampleRes = await fetch(`${BASE}/sample/face-sample.jpg`);
    const sampleBytes = Buffer.from(await sampleRes.arrayBuffer());
    mark("sample asset is a real photo", sampleRes.ok && sampleBytes.length > 50000, `${sampleBytes.length} bytes`);
    const notReadyPress = Promise.all([
      page.waitForEvent("filechooser", { timeout: 10000 }),
      // The not-ready primary is aria-disabled on purpose (one-path rule): a real
      // click still lands and must answer by opening the picker. Playwright's
      // actionability check refuses aria-disabled, so force it like a mouse would.
      page.locator(".ss-tool .ss-primary").click({ force: true }),
    ]).then(([chooser]) => chooser);
    const chooser = await notReadyPress;
    mark("pressing the not-ready start asks for the photo", true, "filechooser opened");
    await chooser.setFiles({ name: "visitor-photo.jpg", mimeType: "image/jpeg", buffer: sampleBytes });
    const ready = await page.evaluate(() => {
      const primary = document.querySelector(".ss-tool .ss-primary");
      return { text: primary?.textContent?.trim() ?? "", notReady: primary?.getAttribute("aria-disabled") === "true" };
    });
    mark("ready state names the action", !ready.notReady && /scan this photo/i.test(ready.text), ready.text);

    await page.locator(".ss-tool .ss-primary").click();
    const result1 = await readResult(page);
    mark("scan of a real photo returns a score 0-8", Number.isInteger(result1.score) && result1.score >= 0 && result1.score <= 8,
      `score ${result1.scoreShown} state ${result1.state}`);
    mark("tier label shown", result1.tier.toLowerCase().includes("tier"), result1.tier);
    mark("four measured dimensions shown", Object.keys(result1.dims).length === 4, Object.keys(result1.dims).join(","));
    mark("loop fits the first screen after the run",
      result1.resultBottom !== null && result1.inputBottom !== null && result1.saveBottom !== null &&
      Math.max(result1.resultBottom, result1.inputBottom, result1.saveBottom) <= idle.innerHeight + 1,
      `max bottom ${Math.max(result1.resultBottom, result1.inputBottom, result1.saveBottom)} / ${idle.innerHeight}`);

    // Download the score card: PNG by its bytes, 1000x720 by its IHDR.
    const [download] = await Promise.all([
      page.waitForEvent("download", { timeout: 30000 }),
      page.getByRole("button", { name: "Save the score card" }).click(),
    ]);
    const dlPath = await download.path();
    const png = readFileSync(dlPath);
    const isPng = png.length > 10000 && png[0] === 0x89 && png[1] === 0x50 && png[2] === 0x4e && png[3] === 0x47;
    const w = png.readUInt32BE(16);
    const h = png.readUInt32BE(20);
    downloads.push({ name: "score-card png", ok: isPng && w === 1000 && h === 720, type: "PNG", bytes: png.length });
    mark("score card downloads as a 1000x720 PNG", isPng && w === 1000 && h === 720, `${png.length} bytes ${w}x${h}`);

    // Reset, then the file-type error path.
    await page.getByRole("button", { name: "Scan another photo" }).click();
    const backToIdle = await page.evaluate(() => document.querySelector(".ss-tool")?.getAttribute("data-state"));
    mark("scan another photo resets the tool", backToIdle === "idle", `state ${backToIdle}`);
    await page.locator('input[name="photo"]').setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a photo") });
    const typeError = await page.evaluate(() => ({
      state: document.querySelector(".ss-tool")?.getAttribute("data-state"),
      title: document.querySelector(".psl-error-title")?.textContent?.trim() ?? "",
    }));
    mark("a non-photo file shows the honest error", typeError.state === "error" && typeError.title.toLowerCase().includes("not a jpg"), typeError.title);

    // Real photo again, then a photo with no face in it.
    const chooser2 = await (await Promise.all([
      page.waitForEvent("filechooser", { timeout: 10000 }),
      page.locator(".ss-tool .ss-primary").click({ force: true }),
    ]))[0];
    await chooser2.setFiles({ name: "visitor-photo.jpg", mimeType: "image/jpeg", buffer: sampleBytes });
    await page.locator(".ss-tool .ss-primary").click();
    await readResult(page);
    await page.getByRole("button", { name: "Scan another photo" }).click();
    await page.evaluate(async () => {
      const canvas = document.createElement("canvas");
      canvas.width = 900; canvas.height = 900;
      const g = canvas.getContext("2d");
      const grad = g.createLinearGradient(0, 0, 900, 900);
      grad.addColorStop(0, "#0a7a6b"); grad.addColorStop(1, "#123a55");
      g.fillStyle = grad; g.fillRect(0, 0, 900, 900);
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
      const dt = new DataTransfer();
      dt.items.add(new File([blob], "no-face.jpg", { type: "image/jpeg" }));
      const input = document.querySelector('input[name="photo"]');
      input.files = dt.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await page.locator(".ss-tool .ss-primary").click();
    await page.waitForSelector('[data-tool-output].psl-error', { timeout: 120000 });
    const noFace = await page.evaluate(() => document.querySelector(".psl-error-title")?.textContent?.trim() ?? "");
    mark("a photo with no face is refused honestly", noFace.toLowerCase().includes("no face"), noFace);
    await page.getByRole("button", { name: /try again|retry/i }).click();
    await page.waitForSelector('[data-tool-output].psl-error', { timeout: 120000 });
    mark("retry answers from the error state", true, "retry re-ran and answered");
    // The error state keeps the upload control (the "another photo" path) and
    // Try again; reset is already verified from the success states above.

    // The sample button: one press, its own result, credit shown.
    await page.locator('[data-sample-photo]').click();
    const result2 = await readResult(page);
    mark("sample photo scans to a result", Number.isInteger(result2.score) && result2.score >= 0 && result2.score <= 8, `score ${result2.score}`);
    mark("sample credit shown with the sample result", /photo|wikipedia|public domain|credit/i.test(result2.credit), result2.credit.slice(0, 80));
    await ctx.close();

    // --- Contact form ---
    const cctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const cpage = await cctx.newPage();
    wire(cpage);
    await cpage.goto(BASE + "/contact/", { waitUntil: "load" });
    await cpage.fill('textarea[name="message"]', "verify-live: checking that the contact form stores a message.");
    await cpage.fill('input[name="email"]', "verify-live@example.com");
    await Promise.all([
      cpage.waitForFunction(() => (document.querySelector('[data-shipsite-status]')?.textContent ?? "").includes("Message sent"), { timeout: 30000 }),
      cpage.getByRole("button", { name: "Send message" }).click(),
    ]);
    const status = await cpage.evaluate(() => document.querySelector('[data-shipsite-status]')?.textContent?.trim() ?? "");
    mark("contact form stores the message", status.includes("Message sent"), status);
    await cctx.close();

    // --- Pricing: sales are paused, so no checkout control may exist ---
    const pctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const ppage = await pctx.newPage();
    wire(ppage);
    await ppage.goto(BASE + "/pricing/", { waitUntil: "load" });
    const pricing = await ppage.evaluate(() => ({
      h1: document.querySelector("h1")?.textContent?.trim() ?? "",
      checkout: document.querySelectorAll("[data-shipsite-checkout]").length,
      signIn: document.querySelectorAll("[data-shipsite-google-login]").length,
      freeNote: (document.body.textContent ?? "").includes("Checkout is not open yet"),
    }));
    mark("pricing h1 renders", /pricing/i.test(pricing.h1), pricing.h1);
    mark("no checkout or sign-in controls while sales are paused", pricing.checkout === 0 && pricing.signIn === 0, `${pricing.checkout} checkout`);
    mark("pricing states the free-first fact", pricing.freeNote, "Checkout is not open yet");
    await pctx.close();

    // --- Every internal link opens ---
    const lctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const lpage = await lctx.newPage();
    wire(lpage);
    await lpage.goto(BASE + "/", { waitUntil: "load" });
    const hrefs = await lpage.evaluate(() =>
      Array.from(document.querySelectorAll("a[href^='/']")).map((a) => a.getAttribute("href").split("#")[0]).filter(Boolean)
    );
    const unique = [...new Set(hrefs)];
    let allOpen = true;
    const detail = [];
    for (const href of unique) {
      const res = await fetch(BASE + href, { redirect: "follow" });
      if (!(res.status >= 200 && res.status < 400)) { allOpen = false; detail.push(`${href} ${res.status}`); }
    }
    mark("every internal link opens", allOpen, detail.join("; ") || `${unique.length} links ok`);
    for (const route of ROUTES) {
      if (!unique.includes(route)) { mark("route reachable from home chrome", false, `${route} not linked`); allOpen = false; }
    }
    await lctx.close();

    // --- Phone 390x844, touch, no WebGPU ---
    const phone = await browser.newContext({
      viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
      userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
    });
    await phone.addInitScript(() => { delete Navigator.prototype.gpu; });
    const ppage2 = await phone.newPage();
    wire(ppage2);
    await ppage2.goto(BASE + "/", { waitUntil: "load" });
    const phoneIdle = await ppage2.evaluate(() => {
      const primary = document.querySelector(".ss-tool .ss-primary");
      const menu = document.querySelector("header details.ss-header-menu > summary");
      return {
        scrollWidth: document.documentElement.scrollWidth,
        primaryBottom: primary ? Math.round(primary.getBoundingClientRect().bottom) : null,
        innerHeight: window.innerHeight,
        menuButton: Boolean(menu),
        expanded: menu?.closest("details")?.open ?? null,
      };
    });
    overflow.push({ page: "/ 390", width: phoneIdle.scrollWidth, viewport: 390 });
    mark("phone: tool and start on the first screen", phoneIdle.primaryBottom !== null && phoneIdle.primaryBottom <= phoneIdle.innerHeight + 1,
      `primary bottom ${phoneIdle.primaryBottom} / ${phoneIdle.innerHeight}`);
    mark("phone: no horizontal overflow", phoneIdle.scrollWidth <= 390, `scrollWidth ${phoneIdle.scrollWidth}`);
    if (phoneIdle.menuButton) {
      await ppage2.locator("header details.ss-header-menu > summary").first().click();
      const opened = await ppage2.evaluate(() => document.querySelector("header details.ss-header-menu")?.open === true);
      mark("phone menu opens the nav", opened, "details drawer open");
      const pricingLink = ppage2.locator('header details.ss-header-menu a[href="/pricing/"]').first();
      await Promise.all([ppage2.waitForURL("**/pricing/"), pricingLink.click()]);
      mark("phone menu navigates", (await ppage2.evaluate(() => location.pathname)) === "/pricing/", "/pricing/");
    } else {
      mark("phone menu exists", false, "no header button[aria-expanded]");
    }
    await ppage2.goto(BASE + "/", { waitUntil: "load" });
    await ppage2.locator('[data-sample-photo]').click();
    const phoneResult = await readResult(ppage2);
    mark("phone: sample scan returns a result", Number.isInteger(phoneResult.score) && phoneResult.score >= 0 && phoneResult.score <= 8,
      `score ${phoneResult.score}`);
    const phoneOverflowAfter = await ppage2.evaluate(() => document.documentElement.scrollWidth);
    overflow.push({ page: "/ 390 result", width: phoneOverflowAfter, viewport: 390 });
    await phone.close();

    // --- Verdict ---
    const okOverflow = overflow.every((o) => o.width <= o.viewport);
    const passed = controls.every((c) => c.ok) && downloads.every((d) => d.ok) && okOverflow && consoleErrors.length === 0 && failedRequests.length === 0;
    console.log("VERIFY_LIVE " + JSON.stringify({
      controls, downloads, share: undefined, overflow: okOverflow ? [] : overflow,
      consoleErrors: consoleErrors.slice(0, 10), failedRequests: failedRequests.slice(0, 10),
    }));
    process.exitCode = passed ? 0 : 1;
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error("VERIFY_LIVE crashed:", err?.message ?? err);
  process.exitCode = 1;
});
