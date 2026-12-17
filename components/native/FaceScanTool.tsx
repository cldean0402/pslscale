"use client";

// The PSL face scan: one photo, measured on the visitor's own device. The
// engine (lib/face-engine) runs MediaPipe's face landmarker in the browser;
// nothing uploads. States: idle (choose) -> working (progress + stages) ->
// success (gauge, score, tier, measurements) or error (what happened + the fix).
import { useCallback, useEffect, useRef, useState } from "react";
import { Dropzone, PrimaryAction, ToolFrame } from "@/components/Layout";
import { OfferCard, PaywallMoments, type PaywallOffer } from "@/components/Paywall";
import {
  loadPhotoCanvas,
  loadSampleCanvas,
  scanCanvas,
  warmEngine,
  type DimensionKey,
  type ScanResult,
} from "@/lib/face-engine";
import type { UiStrings } from "@/lib/ui-strings";

type Phase = "idle" | "working" | "success" | "error";
type ToolError = { code: string; title: string; fix: string };

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const STAGE_PCT = [8, 45, 82, 100];

export type FaceScanToolProps = {
  strings: UiStrings;
  offer: PaywallOffer | null;
  /** The tier label for each score 0..8, from the page's own tier chart. */
  tiers: readonly string[];
  /** Camera preset: the file picker opens the camera first on devices with one. */
  camera?: boolean;
};

/** Tell the site's counter one scan started: the free day is capped at 30 per
 * visitor, the server keeps only a hash of the visitor's stored id — never the
 * photo — and a refused count never blocks the on-device measurement. */
async function reportScanStart(onLimit: () => void): Promise<void> {
  try {
    let stored = localStorage.getItem("psl_vid");
    if (!stored) {
      stored = crypto.randomUUID();
      localStorage.setItem("psl_vid", stored);
    }
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(stored));
    const visitorHash = Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
    const answer = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visitor_hash: visitorHash }),
    });
    if (answer.status === 429) onLimit();
  } catch {
    // Offline or blocked: the measurement runs entirely on the device anyway.
  }
}

export function FaceScanTool({ strings: t, offer, tiers, camera }: FaceScanToolProps) {
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [sampleUsed, setSampleUsed] = useState(false);
  const [phase, setPhase] = useState<Phase>("idle");
  const [stage, setStage] = useState(0);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [error, setError] = useState<ToolError | null>(null);
  const [over, setOver] = useState(false);
  const [limitHit, setLimitHit] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const chooseFile = useCallback(
    (chosen: File | undefined | null) => {
      if (!chosen || phase === "working") return;
      if (!ACCEPTED.includes(chosen.type)) {
        setError({ code: "unsupported_format", title: t.errorFileType, fix: t.toolInputHelp });
        setFile(null);
        setPreviewUrl(null);
        setResult(null);
        setSampleUsed(false);
        setPhase("error");
        return;
      }
      if (chosen.size > MAX_FILE_BYTES) {
        setError({ code: "too_large", title: t.errorTooLarge, fix: t.toolInputHelp });
        setFile(null);
        setPreviewUrl(null);
        setResult(null);
        setSampleUsed(false);
        setPhase("error");
        return;
      }
      setError(null);
      setResult(null);
      setSampleUsed(false);
      setFile(chosen);
      setPreviewUrl(URL.createObjectURL(chosen));
      setPhase("idle");
    },
    [phase, t.errorFileType, t.errorTooLarge, t.toolInputHelp],
  );

  const onDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setOver(false);
      chooseFile(event.dataTransfer.files?.[0]);
    },
    [chooseFile],
  );

  const scan = useCallback(
    async (source: File | null) => {
      setPhase("working");
      setStage(0);
      setError(null);
      setResult(null);
      void reportScanStart(() => setLimitHit(true));
      try {
        await warmEngine();
        setStage(1);
        const canvas = source ? await loadPhotoCanvas(source) : await loadSampleCanvas();
        setStage(2);
        const measured = await scanCanvas(canvas);
        setStage(3);
        setResult(measured);
        setPhase("success");
      } catch (cause) {
        const err = cause as { code?: string; fix?: string };
        const code = typeof err?.code === "string" ? err.code : "unknown";
        const known: ToolError =
          code === "no-face"
            ? { code, title: t.errorNoFace, fix: typeof err.fix === "string" && err.fix ? err.fix : t.errorNoFaceFix }
            : code === "model-load" || code === "engine" || code === "wasm"
              ? { code: "engine", title: t.errorEngine, fix: t.retry }
              : { code: "unknown", title: t.errorUnknown, fix: t.toolInputHelp };
        setError(known);
        setPhase("error");
      }
    },
    [t],
  );

  const start = useCallback(() => {
    if (phase === "working") return;
    if (!file) {
      if (sampleUsed) {
        void scan(null);
        return;
      }
      inputRef.current?.click();
      return;
    }
    void scan(file);
  }, [file, phase, sampleUsed, scan]);

  const runSample = useCallback(() => {
    if (phase === "working") return;
    setFile(null);
    setPreviewUrl("/sample/face-sample.jpg");
    setSampleUsed(true);
    void scan(null);
  }, [phase, scan]);

  const reset = useCallback(() => {
    setFile(null);
    setPreviewUrl(null);
    setSampleUsed(false);
    setResult(null);
    setError(null);
    setLimitHit(false);
    setPhase("idle");
    if (inputRef.current) inputRef.current.value = "";
  }, []);

  const dimensionCopy: Record<DimensionKey, { name: string; desc: string; ideal: string | null; verdicts: [string, string, string]; decimals: number; unit: string }> = {
    eyeSpacing: { name: t.dimensionEyeSpacing, desc: t.descEyeSpacing, ideal: t.idealEyeSpacing, verdicts: [t.verdictEyeNarrow, t.verdictNearIdeal, t.verdictEyeWide], decimals: 2, unit: "" },
    canthalTilt: { name: t.dimensionCanthal, desc: t.descCanthal, ideal: null, verdicts: [t.verdictTiltNegative, t.verdictTiltNeutral, t.verdictTiltPositive], decimals: 1, unit: "°" },
    midface: { name: t.dimensionMidface, desc: t.descMidface, ideal: t.idealMidface, verdicts: [t.verdictMidfaceLong, t.verdictMidfaceBalanced, t.verdictMidfaceShort], decimals: 2, unit: "" },
    jawline: { name: t.dimensionJawline, desc: t.descJawline, ideal: null, verdicts: [t.verdictJawSharp, t.verdictJawTypical, t.verdictJawSoft], decimals: 1, unit: "°" },
  };

  const formatValue = (value: number, decimals: number, unit: string): string => `${value.toFixed(decimals)}${unit}`;

  const downloadCard = useCallback(() => {
    if (!result) return;
    const canvas = document.createElement("canvas");
    canvas.width = 1000;
    canvas.height = 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const sans = "'IBM Plex Sans', Arial, sans-serif";
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#14212B";
    ctx.font = `700 40px ${sans}`;
    ctx.fillText("Pslscale", 60, 92);
    ctx.fillStyle = "#465E6D";
    ctx.font = `400 24px ${sans}`;
    ctx.fillText("PSL scale score", 62, 132);
    ctx.fillStyle = "#0E6D8C";
    ctx.font = `700 120px ${sans}`;
    ctx.fillText(String(result.score), 58, 296);
    ctx.fillStyle = "#465E6D";
    ctx.font = `400 30px ${sans}`;
    ctx.fillText(t.scoreUnit, 236, 292);
    ctx.fillStyle = "#14212B";
    ctx.font = `600 30px ${sans}`;
    ctx.fillText(`${t.tierLabel}: ${tiers[result.score] ?? ""}`, 60, 366);
    let y = 440;
    ctx.font = `400 24px ${sans}`;
    ctx.fillStyle = "#14212B";
    for (const dimension of result.dimensions) {
      const copy = dimensionCopy[dimension.key];
      ctx.fillText(`${copy.name}: ${formatValue(dimension.value, copy.decimals, copy.unit)} — ${copy.verdicts[dimension.verdict]}`, 60, y);
      y += 42;
    }
    ctx.fillStyle = "#465E6D";
    ctx.font = `400 20px ${sans}`;
    ctx.fillText(
      `${t.symmetryLabel} ${Math.round(result.symmetry)}/100 · ${t.harmonyLabel} ${Math.round(result.harmony)}/100 · ${new Date().toISOString().slice(0, 10)}`,
      60,
      y + 16,
    );
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "psl-score.png";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
    }, "image/png");
  }, [dimensionCopy, result, t.harmonyLabel, t.scoreUnit, t.symmetryLabel, t.tierLabel, tiers]);

  const stageNames = [t.stageEngine, t.stageMeasure, t.stageScore];

  const workingOutput = (
    <div data-tool-output className="psl-progress">
      <div
        className="psl-progress-track"
        role="progressbar"
        aria-label={t.progressLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={STAGE_PCT[Math.min(stage, 3)]}
      >
        <div className="psl-progress-fill" style={{ width: `${STAGE_PCT[Math.min(stage, 3)]}%` }} />
      </div>
      <ol className="psl-stages">
        {stageNames.map((name, index) => (
          <li key={name} data-current={stage === index ? "true" : undefined} data-done={stage > index ? "true" : undefined}>
            {name}
          </li>
        ))}
      </ol>
    </div>
  );

  const successOutput = result ? (
    <div data-tool-output className="psl-result">
      <div className="psl-score-row">
        <div className="psl-gauge-block">
          <Gauge score={result.score} ariaLabel={t.scoreAria} />
        </div>
        <div className="psl-score-block">
          <span className="psl-score-value">{result.score}</span> <span className="psl-score-unit">{t.scoreUnit}</span>
        </div>
        <span className="psl-tier">
          {t.tierLabel}: {tiers[result.score] ?? ""}
        </span>
      </div>
      <div className="psl-meters">
        <div className="psl-meter">
          <span>{t.symmetryLabel}</span>
          <span className="psl-meter-track">
            <span className="psl-meter-fill" style={{ width: `${Math.max(0, Math.min(100, result.symmetry))}%` }} />
          </span>
          <span className="psl-meter-value">{Math.round(result.symmetry)}/100</span>
        </div>
        <div className="psl-meter">
          <span>{t.harmonyLabel}</span>
          <span className="psl-meter-track">
            <span className="psl-meter-fill" style={{ width: `${Math.max(0, Math.min(100, result.harmony))}%` }} />
          </span>
          <span className="psl-meter-value">{Math.round(result.harmony)}/100</span>
        </div>
      </div>
      <div>
        <h3 className="ss-h3">{t.dimensionsHeading}</h3>
        <div className="psl-dims">
          {result.dimensions.map((dimension) => {
            const copy = dimensionCopy[dimension.key];
            return (
              <div className="psl-dim" data-dimension={dimension.key} key={dimension.key}>
                <div className="psl-dim-head">
                  <span className="psl-dim-name">{copy.name}</span>
                  <span className="psl-dim-flag">{copy.verdicts[dimension.verdict]}</span>
                  <span className="psl-dim-value">{formatValue(dimension.value, copy.decimals, copy.unit)}</span>
                </div>
                <p className="psl-dim-desc">{copy.desc}</p>
                {copy.ideal ? <p className="psl-dim-ideal">{copy.ideal}</p> : null}
              </div>
            );
          })}
        </div>
      </div>
      {sampleUsed ? <p className="psl-privacy">{t.sampleCredit}</p> : null}
      <div className="psl-quiet-row">
        <button type="button" className="psl-quiet" data-shipsite-export="png" onClick={downloadCard}>
          {t.downloadCard}
        </button>
        <button type="button" className="psl-quiet" onClick={reset}>
          {t.rescan}
        </button>
      </div>
      {offer ? (
        <OfferCard
          moment="result"
          offer={offer}
          title={t.offerTitle}
          bullets={[t.offerBullet1, t.offerBullet2, t.offerBullet3]}
          workaround={t.offerWorkaround}
        />
      ) : null}
    </div>
  ) : null;

  const errorOutput = error ? (
    <div data-tool-output className="psl-error">
      <p className="psl-error-title">{error.title}</p>
      <p className="psl-error-fix">{error.fix}</p>
      {file || sampleUsed ? (
        <div className="psl-quiet-row">
          <button type="button" className="psl-quiet" onClick={start}>
            {t.retry}
          </button>
        </div>
      ) : null}
    </div>
  ) : null;

  const output = phase === "working" ? workingOutput : phase === "success" ? successOutput : phase === "error" ? errorOutput : null;

  return (
    <PaywallMoments>
      <ToolFrame
        id="psl-scan-tool"
        label={t.toolFrameLabel}
        state={phase === "working" ? "working" : phase === "success" ? "success" : phase === "error" ? "error" : "idle"}
        error={error?.code}
        input={
          <>
            <div
              onDragOver={(event) => {
                event.preventDefault();
                setOver(true);
              }}
              onDragLeave={() => setOver(false)}
              onDrop={onDrop}
            >
              <Dropzone
                over={over}
                choose={file ? t.uploadChange : t.uploadChoose}
                file={
                  <input
                    ref={inputRef}
                    type="file"
                    name="photo"
                    accept="image/jpeg,image/png,image/webp"
                    capture={camera ? "user" : undefined}
                    onChange={(event) => chooseFile(event.target.files?.[0])}
                  />
                }
              >
                <div
                  className="psl-well"
                  onClick={() => inputRef.current?.click()}
                  role="presentation"
                >
                  {previewUrl ? (
                    <img className="psl-file-preview" src={previewUrl} alt={t.toolInputLabel} />
                  ) : (
                    <WellIcon />
                  )}
                  {file ? (
                    <span className="psl-file-name">{file.name}</span>
                  ) : sampleUsed ? (
                    <span className="psl-file-name">{t.sampleFileName}</span>
                  ) : (
                    <span className="psl-well-text">{t.uploadWellEmpty}</span>
                  )}
                </div>
              </Dropzone>
            </div>
            <div className="psl-quiet-row">
              <button type="button" className="psl-quiet" data-sample-photo onClick={runSample} disabled={phase === "working"}>
                {t.sampleButton}
              </button>
            </div>
            <p className="psl-privacy">{t.sampleHint}</p>
            {phase !== "success" ? (
              <PrimaryAction onClick={start} aria-disabled={!file || phase === "working"}>
                {phase === "working" ? t.scanWorking : file ? t.scanReady : t.scanNotReady}
              </PrimaryAction>
            ) : null}
            <p className="psl-privacy">{t.privacyNote}</p>
            {limitHit ? (
              <p className="psl-privacy" data-limit-note>
                {t.scanLimitNote}
              </p>
            ) : null}
          </>
        }
        result={output}
      />
    </PaywallMoments>
  );
}

/** The score gauge: a half circle 0..8 with a needle that turns to the score. */
function Gauge({ score, ariaLabel }: { score: number; ariaLabel: string }) {
  const clamped = Math.max(0, Math.min(8, score));
  const angle = (clamped / 8) * 180 - 90;
  const ticks = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  return (
    <svg className="psl-gauge" viewBox="0 0 220 126" width={220} height={126} role="img" aria-label={ariaLabel}>
      <path d="M 30 112 A 80 80 0 0 1 190 112" fill="none" stroke="var(--line)" strokeWidth="3" strokeLinecap="round" />
      {ticks.map((tick) => {
        const a = Math.PI * (1 - tick / 8);
        return (
          <line
            key={tick}
            x1={110 + 80 * Math.cos(a)}
            y1={112 - 80 * Math.sin(a)}
            x2={110 + 68 * Math.cos(a)}
            y2={112 - 68 * Math.sin(a)}
            stroke="var(--tick)"
            strokeWidth="2"
          />
        );
      })}
      {ticks.map((tick) => {
        const a = Math.PI * (1 - tick / 8);
        return (
          <text key={tick} x={110 + 54 * Math.cos(a)} y={112 - 54 * Math.sin(a)} textAnchor="middle" dominantBaseline="middle">
            {tick}
          </text>
        );
      })}
      <g data-needle style={{ transform: `rotate(${angle}deg)`, transformOrigin: "110px 112px" }}>
        <line x1="110" y1="112" x2="110" y2="42" stroke="var(--needle)" strokeWidth="3.5" strokeLinecap="round" />
      </g>
      <circle cx="110" cy="112" r="5" fill="var(--needle)" />
    </svg>
  );
}

/** The upload glyph for the empty photo well. */
function WellIcon() {
  return (
    <svg className="psl-well-icon" viewBox="0 0 48 48" width={44} height={44} aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M8 32v6a4 4 0 0 0 4 4h24a4 4 0 0 0 4-4v-6" />
      <path d="M24 30V10" />
      <path d="M15 19l9-9 9 9" />
    </svg>
  );
}

export default FaceScanTool;
