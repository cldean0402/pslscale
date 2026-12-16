// MEASURE: the PSL engine on the deployed site — determinism, physical
// bounds, and the verdict chips recomputed independently from the thresholds
// in lib/face-engine.ts (eyeSpacing <0.9 low / >1.1 high; canthalTilt <-2 / >2;
// midface <0.92 / >1.08; jawline <98 / >118), plus the gauge needle angle.
import { chromium } from "playwright";

const BASE = (process.env.SHIPSITE_URL ?? "http://localhost:4173").replace(/\/$/, "");
const CHIP = {
  eyeSpacing: ["Narrow-set", "Near ideal", "Wide-set"],
  canthalTilt: ["Negative tilt", "Neutral", "Positive tilt"],
  midface: ["Long midface", "Balanced", "Short midface"],
  jawline: ["Sharp taper", "Typical", "Soft taper"],
};
const BOUNDS = { eyeSpacing: [0.6, 1.5], canthalTilt: [-25, 25], midface: [0.6, 1.4], jawline: [70, 140] };

const line = (name, ok, value, unit, detail) =>
  console.log("MEASURE " + JSON.stringify({ name, ok, value, unit, detail }));

async function scanSample(page) {
  await page.locator('[data-sample-photo]').click();
  await page.waitForSelector('[data-tool-output].psl-result', { timeout: 180000 });
  return page.evaluate(() => {
    const dims = {};
    for (const row of document.querySelectorAll(".psl-dim[data-dimension]")) {
      dims[row.getAttribute("data-dimension")] = {
        value: parseFloat(row.querySelector(".psl-dim-value")?.textContent ?? "NaN"),
        verdict: row.querySelector(".psl-dim-flag")?.textContent?.trim() ?? "",
      };
    }
    const needle = document.querySelector("[data-needle]");
    const transform = needle ? getComputedStyle(needle).transform : "";
    let angle = null;
    const m = transform.match(/matrix\(([-\d.]+),\s*([-\d.]+)/);
    if (m) angle = (Math.atan2(parseFloat(m[2]), parseFloat(m[1])) * 180) / Math.PI;
    return {
      score: parseInt(document.querySelector(".psl-score-value")?.textContent ?? "NaN", 10),
      symmetry: parseFloat(document.querySelector(".psl-meter-value")?.textContent ?? "NaN"),
      dims, needleAngle: angle,
    };
  });
}

const browser = await chromium.launch();
try {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.goto(BASE + "/", { waitUntil: "load" });
  const first = await scanSample(page);
  await page.getByRole("button", { name: "Scan another photo" }).click();
  const second = await scanSample(page);

  const deterministic = first.score === second.score && JSON.stringify(first.dims) === JSON.stringify(second.dims);
  line("sample scan deterministic", deterministic, first.score, "score", `run2 score ${second.score}`);

  const inBounds = Object.entries(BOUNDS).every(([key, [lo, hi]]) =>
    Number.isFinite(first.dims[key]?.value) && first.dims[key].value >= lo && first.dims[key].value <= hi);
  line("dimension values in physical bounds", inBounds,
    Object.fromEntries(Object.entries(first.dims).map(([k, d]) => [k, Math.round(d.value * 1000) / 1000])), "",
    Object.entries(BOUNDS).map(([k, [lo, hi]]) => `${k} ${lo}..${hi}`).join(", "));

  const recompute = (key, v) => {
    const t = { eyeSpacing: [0.9, 1.1], canthalTilt: [-2, 2], midface: [0.92, 1.08], jawline: [98, 118] }[key];
    return v < t[0] ? 0 : v > t[1] ? 2 : 1;
  };
  const verdictsOk = Object.keys(BOUNDS).every((key) =>
    first.dims[key]?.verdict === CHIP[key][recompute(key, first.dims[key].value)]);
  line("verdict chips match recomputed thresholds", verdictsOk,
    Object.fromEntries(Object.keys(BOUNDS).map((k) => [k, first.dims[k].verdict])), "",
    "thresholds from lib/face-engine.ts");

  const scoreOk = Number.isInteger(first.score) && first.score >= 0 && first.score <= 8 &&
    Number.isFinite(first.symmetry) && first.symmetry >= 0 && first.symmetry <= 100;
  line("score 0-8 integer, symmetry 0-100", scoreOk, first.score, "", `symmetry ${first.symmetry}`);

  const expected = (first.score / 8) * 180 - 90;
  const needleOk = first.needleAngle !== null && Math.abs(first.needleAngle - expected) <= 2;
  line("gauge needle turns to the score", needleOk, Math.round(first.needleAngle ?? NaN), "deg", `expected ${Math.round(expected)} deg for score ${first.score}`);

  const passed = deterministic && inBounds && verdictsOk && scoreOk && needleOk;
  process.exitCode = passed ? 0 : 1;
} finally {
  await browser.close();
}
