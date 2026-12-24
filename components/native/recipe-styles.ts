// The site's own visual recipe, written by the design stage and owned by the
// site's engineer from then on. PageRenderer links it in every page's <head>.
// The page's geometry is the platform's layout kit (app/frame.css); the site's
// look is this recipe and the styles its engineer writes. Rules that fetch,
// execute or cover the page are not allowed in it.
export const recipeStyles: string = ":root{--background:#E9EDEF;--surface:#FFFFFF;--surface-alt:#F5F7F8;--text:#14212B;--text-muted:#465E6D;--text-quiet:#465E6D;--accent:#0E6D8C;--accent-soft:#E2EDF1;--accent-line:#B7D2DB;--on-accent:#FFFFFF;--line:#C6D0D6;--bad:#9A3B2E;--bad-soft:#F7E9E6;--ok:#1F6B48;--radius:6px;--radius-control:8px;--radius-card:10px;--focus-ring:0 0 0 2px #FFFFFF,0 0 0 4px #0E6D8C;}html{background:var(--background);color:var(--text);font-family:'IBM Plex Sans','Helvetica Neue',Arial,sans-serif;}h1,h2,h3{font-weight:600;letter-spacing:-0.01em;}a{color:var(--accent);text-decoration-thickness:1px;}.ss-primary{background:var(--accent);color:var(--on-accent);border:0;border-radius:var(--radius);height:52px;font-weight:600;cursor:pointer;}.ss-primary:hover{background:#0A5C77;}.ss-primary:active{background:#094F66;}.ss-primary:focus-visible{box-shadow:var(--focus-ring);outline:none;}.ss-primary[aria-disabled=\"true\"],.ss-primary:disabled{opacity:1;background:var(--accent-soft);color:var(--accent);cursor:not-allowed;}.ss-secondary{background:var(--surface);color:var(--text);border:1.5px solid var(--text);border-radius:var(--radius);height:52px;font-weight:600;cursor:pointer;}.ss-secondary:hover{border-color:var(--accent);color:var(--accent);}.ss-secondary:focus-visible{box-shadow:var(--focus-ring);outline:none;}.ss-tool{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius-card);}.ss-drop{border:1.5px solid var(--line);border-radius:var(--radius);background:var(--surface-alt);}.ss-drop.is-drag,.ss-drop[data-over=\"true\"]{border-color:var(--accent);border-width:2px;}.ss-file{text-decoration:underline;text-underline-offset:2px;color:var(--accent);}input,select,textarea{border:1px solid var(--line);border-radius:var(--radius);background:var(--surface);color:var(--text);}input:focus-visible,select:focus-visible,textarea:focus-visible{box-shadow:var(--focus-ring);outline:none;border-color:var(--accent);}input[type=range]{appearance:none;height:4px;border-radius:2px;background:var(--line);}input[type=range]::-webkit-slider-thumb{appearance:none;width:16px;height:16px;border-radius:50%;background:var(--accent);}.psl-gauge{--tick:#C6D0D6;--needle:var(--accent);}.psl-gauge [data-needle]{transition:transform .4s cubic-bezier(.3,0,.2,1);}@media (prefers-reduced-motion: reduce){.psl-gauge [data-needle]{transition:none;}}"

// --- The site's own components, on the recipe's tokens. ---
+ ":root{--ss-related:0.75rem;--ss-group:1.25rem;}"

// Skip link: the first focusable element on every page.
+ ".psl-skip{position:absolute;top:0;left:0;z-index:200;clip-path:inset(50%);white-space:nowrap;background:var(--surface);color:var(--accent);font-weight:600;padding:12px 20px;border-radius:0 0 var(--radius) 0;text-decoration:none;}"
+ ".psl-skip:focus{clip-path:none;position:fixed;top:12px;left:12px;margin:0;}"

// Plan-comparison tables: a column header and a row label keep room for their words at phone width
// (the page's .ss-scroll wrapper takes the overflow as horizontal scrolling).
+ ".ss-table thead th:not(:empty),.ss-table tbody th[scope=row]{min-inline-size:8.5rem;}"

// The photo well inside the kit's Dropzone.
+ ".psl-well{display:grid;justify-items:center;gap:0.625rem;padding:0.75rem;text-align:center;}"
+ ".psl-well-icon{color:var(--text-muted);}"
+ ".psl-well-text{font-weight:600;}"
+ ".psl-file-name{font-size:0.875rem;color:var(--text-muted);overflow-wrap:anywhere;}"
+ ".psl-file-preview{max-inline-size:100%;max-block-size:8.5rem;border-radius:var(--radius);}"

// The planned ranging-geometry figure beside the how-it-works steps.
+ ".psl-figure{margin:var(--ss-group) 0 0;}"
+ ".psl-figure img{display:block;max-inline-size:100%;height:auto;border:1px solid var(--line);border-radius:var(--radius-card);}"
+ ".psl-figure figcaption{font-size:0.875rem;color:var(--text-muted);margin-top:0.5rem;}"

// The quiet sample control and the result's quiet actions (44px target).
+ ".psl-quiet{display:inline-flex;align-items:center;min-block-size:44px;padding:0.25rem 0.25rem;background:none;border:none;color:var(--accent);font:inherit;font-weight:600;text-decoration:underline;text-underline-offset:3px;cursor:pointer;}"
+ ".psl-quiet:hover{color:#0A5C77;}"
+ ".psl-quiet:focus-visible{box-shadow:var(--focus-ring);outline:none;}"
+ ".psl-quiet:disabled{opacity:.5;cursor:not-allowed;text-decoration:none;}"
+ ".psl-quiet-row{display:flex;flex-wrap:wrap;gap:0.25rem 1.25rem;align-items:center;}"

// Privacy note and small print.
+ ".psl-privacy{margin:0;font-size:0.875rem;color:var(--text-muted);}"
+ ".psl-comingsoon{display:inline-flex;align-items:center;min-block-size:40px;padding:0 1rem;border:1px solid var(--line);border-radius:999px;background:none;color:var(--text-muted);font:inherit;font-weight:600;}"
+ ".psl-free-note{margin:0.75rem 0 0;font-size:0.9375rem;color:var(--text-muted);}"
+ ".psl-checked{margin:0;font-size:0.875rem;color:var(--text-muted);}"
+ ".psl-date{margin:0;font-size:0.875rem;color:var(--text-muted);}"

// The working state: one bar for the whole job, three stage chips that tick off.
+ ".psl-progress{display:grid;gap:0.625rem;}"
+ ".psl-progress-track{block-size:8px;border-radius:999px;background:var(--line);overflow:hidden;}"
+ ".psl-progress-fill{display:block;block-size:100%;background:var(--accent);border-radius:999px;transition:inline-size .35s ease;}"
+ ".psl-stages{display:flex;flex-wrap:wrap;gap:0.375rem 1.25rem;font-size:0.875rem;color:var(--text-muted);margin:0;padding:0;list-style:none;}"
+ ".psl-stages li{display:flex;align-items:center;gap:0.4rem;}"
+ ".psl-stages li::before{content:\"\";inline-size:9px;block-size:9px;border-radius:50%;background:var(--line);flex:none;}"
+ ".psl-stages li[data-current=\"true\"]::before{background:var(--surface);border:2px solid var(--accent);animation:psl-pulse 1.1s ease-in-out infinite;}"
+ ".psl-stages li[data-done=\"true\"]::before{background:var(--accent);}"
+ "@keyframes psl-pulse{50%{transform:scale(1.3);opacity:.5;}}"
+ "@media (prefers-reduced-motion: reduce){.psl-stages li[data-current=\"true\"]::before{animation:none;}}"

// The result: gauge, score, tier, meters, dimensions.
+ ".psl-result{display:grid;gap:var(--ss-group);}"
+ ".psl-score-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:0.25rem 1rem;}"
+ ".psl-gauge-block{display:grid;justify-items:center;gap:0.25rem;}"
+ ".psl-gauge text{font-size:13px;fill:var(--text-muted);}"
+ ".psl-score-value{font-size:clamp(2.5rem,6vw,3.25rem);font-weight:700;line-height:1;font-variant-numeric:tabular-nums;}"
+ ".psl-score-unit{font-size:0.875rem;color:var(--text-muted);font-weight:600;}"
+ ".psl-tier{display:inline-flex;align-items:center;min-block-size:32px;padding:0.25rem 0.875rem;border-radius:999px;background:var(--accent-soft);font-weight:700;}"
+ ".psl-meters{display:grid;gap:0.625rem;}"
+ ".psl-meter{display:grid;grid-template-columns:minmax(7.5rem,42%) 1fr auto;align-items:center;gap:0.75rem;}"
+ ".psl-meter-track{block-size:8px;border-radius:999px;background:var(--line);overflow:hidden;}"
+ ".psl-meter-fill{display:block;block-size:100%;background:var(--accent);}"
+ ".psl-meter-value{font-variant-numeric:tabular-nums;font-weight:600;}"
+ ".psl-dims{display:grid;margin:0;}"
+ ".psl-dim{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:0.125rem 1rem;padding-block:0.75rem;border-block-start:1px solid var(--line);}"
+ ".psl-dim:first-child{border-block-start:none;padding-block-start:0.25rem;}"
+ ".psl-dim-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:0.25rem 0.75rem;}"
+ ".psl-dim-name{font-weight:600;}"
+ ".psl-dim-value{font-variant-numeric:tabular-nums;font-weight:700;}"
+ ".psl-dim-flag{display:inline-flex;align-items:center;padding:0.125rem 0.625rem;border-radius:999px;background:var(--surface-alt);border:1px solid var(--line);font-size:0.8125rem;font-weight:600;}"
+ ".psl-dim-desc{grid-column:1/-1;font-size:0.875rem;color:var(--text-muted);}"
+ ".psl-dim-ideal{grid-column:1/-1;font-size:0.8125rem;color:var(--text-muted);font-variant-numeric:tabular-nums;}"

// Error state.
+ ".psl-error{display:grid;gap:0.375rem;justify-items:start;}"
+ ".psl-error-title{margin:0;font-weight:700;color:var(--bad);}"
+ ".psl-error-fix{margin:0;color:var(--text-muted);}"

// Footer columns and the contact form.
+ ".psl-footer-title{margin:0;font-size:0.9375rem;font-weight:700;}"
+ ".psl-form{display:grid;gap:1rem;}"
+ ".psl-form-field{display:grid;gap:0.375rem;}"
+ ".psl-form-field>label{font-weight:600;}"
+ ".psl-form textarea{min-block-size:9rem;resize:vertical;}"
+ ".psl-status{margin:0;min-block-size:1.5em;font-size:0.9375rem;color:var(--text-muted);}"
+ ".psl-status[data-ok=\"true\"]{color:var(--ok);font-weight:600;}"
+ ".psl-status[data-ok=\"false\"]{color:var(--bad);font-weight:600;}"

// Tables: real tabular data (the tier chart, the plan comparison).
+ ".ss-table{border-collapse:collapse;width:100%;font-variant-numeric:tabular-nums;}"
+ ".ss-table th,.ss-table td{border:1px solid var(--line);padding:0.5rem 0.75rem;text-align:start;vertical-align:top;}"
+ ".ss-table thead th{background:var(--surface-alt);font-weight:600;}"
+ ".ss-table tbody th[scope=row]{font-weight:600;background:var(--surface-alt);}"
+ ".ss-table caption{caption-side:top;text-align:start;font-weight:600;padding-block:0.5rem;}"

// Section rhythm: one token between every pair of sections. The pairing rule in
// frame.css zero-pads section-after-section but skips what follows the hero and
// the updated-date line — zero those starts too, so every gap between plain
// sections comes from the previous section's own bottom padding. The closing
// band keeps its own start padding: with the blanket zero its heading sat 0px
// under the band's top background edge (post-launch re-check, 2026-12-17).
+ ":is(.ss-hero,.ss-section.ss-band) + .ss-section:not(.ss-band),"
+ ":is(.ss-hero,.ss-section.ss-band) + .psl-date + .ss-section:not(.ss-band)"
+ "{ padding-block-start: 0; }"
+ ".ss-closing { padding-block-start: var(--space-l-xl); }";
