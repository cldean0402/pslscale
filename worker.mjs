// CSP script-src (CSP_SCRIPT_SRC wrangler var):
//   unset / anything else -> no script-src of either kind (the default). The
//                            enforced header still carries base-uri,
//                            object-src, frame-src, frame-ancestors and
//                            form-action on every response.
//   "enforce"             -> script-src joins the enforced header, by an
//                            explicit per-site decision.
// The default used to be Content-Security-Policy-Report-Only with no report
// endpoint: it enforced nothing, reported nowhere, and every browser logged a
// console error about it on every page, which the QA tester reported as the
// site's defect (Mashup Creator run_0a7bd2d5-2e9-infra-qa, 2026-11-14).
// Enforcing by default is not safe yet: the sites' ad and analytics tags load
// scripts the allowlist cannot foresee, and a blocked script is a broken tool
// or lost revenue that nothing on the page reports.
// The enforce allowlist comes from dist/__shipsite/csp.json (written by the
// postbuild generate-csp-manifest.mjs): per-route sha256 hashes for inline
// scripts plus the sanctioned external script hosts, with 'wasm-unsafe-eval'
// and blob: for the in-browser tools (WebAssembly decoders, blob-URL workers
// and audio worklets). A missing manifest or an unmapped route fails open: no
// script-src is sent for that response, with a console note so the gap is
// observable.
const cspManifestCache = new WeakMap();

// The site's analytics report through its own Content-Security-Policy. A
// feature that reaches another host (sign-in, payments, a model download)
// adds that host to the header's connect-src or script-src; the measurement
// hosts stay beside it, whatever else the header names. Pitch Changer
// (2026-12-10): the build that turned sign-in on wrote `connect-src 'self'`
// plus Google's sign-in hosts, and every GA4 and Plausible hit was refused
// while the page still carried both tags. withMeasurementHosts runs on the
// final header, so the header can grow anywhere above it. A directive the
// header leaves out allows everything already; with default-src only, the
// directive is spelled out from it. Must stay a superset of what
// shared/measurement-csp.ts reads on the live page.
const MEASUREMENT_SCRIPT_HOSTS = [
  "https://www.googletagmanager.com", "https://*.googletagmanager.com",
  "https://www.google-analytics.com", "https://*.google-analytics.com",
  "https://www.clarity.ms", "https://*.clarity.ms",
  "https://static.cloudflareinsights.com",
  "https://plausible.io",
];
const MEASUREMENT_CONNECT_HOSTS = [
  ...MEASUREMENT_SCRIPT_HOSTS,
  "https://*.analytics.google.com", "https://www.google.com",
  "https://cloudflareinsights.com",
];

/** `policy` with the measurement hosts (plus `extraHosts`: the site's own Plausible and ad hosts from csp.json) in its connect-src and script-src. */
export function withMeasurementHosts(policy, extraHosts = []) {
  const parts = String(policy ?? "").split(";").map((part) => part.trim()).filter(Boolean);
  const named = (name) => parts.findIndex((part) => part.split(/\s+/)[0].toLowerCase() === name);
  const fallback = named("default-src");
  for (const [directive, hosts] of [["connect-src", MEASUREMENT_CONNECT_HOSTS], ["script-src", MEASUREMENT_SCRIPT_HOSTS]]) {
    let at = named(directive);
    if (at < 0) {
      if (fallback < 0) continue;
      parts.push(`${directive} ${parts[fallback].split(/\s+/).slice(1).join(" ")}`.trim());
      at = parts.length - 1;
    }
    const [name, ...sources] = parts[at].split(/\s+/);
    const kept = sources.filter((source) => source.toLowerCase() !== "'none'");
    const have = new Set(kept.map((source) => source.toLowerCase()));
    const added = [...hosts, ...extraHosts.filter((host) => /^https:\/\/[a-z0-9*.-]+$/i.test(String(host)))].filter((host) => !have.has(host.toLowerCase()) && have.add(host.toLowerCase()));
    if (!added.length && kept.length === sources.length) continue;
    parts[at] = [name, ...(kept.length || added.length ? [...kept, ...added] : ["'none'"])].join(" ");
  }
  return parts.join("; ");
}

function loadCspManifest(env, requestUrl) {
  let cached = cspManifestCache.get(env.ASSETS);
  if (!cached) {
    cached = env.ASSETS.fetch(new URL("/__shipsite/csp.json", requestUrl))
      .then(async (response) => {
        if (!response.ok) throw new Error(`status_${response.status}`);
        const manifest = await response.json();
        if (!manifest || typeof manifest !== "object" || typeof manifest.routes !== "object" || manifest.routes === null) {
          throw new Error("malformed_manifest");
        }
        return manifest;
      })
      .catch((error) => {
        console.warn(`csp-manifest-unavailable: withholding script-src (fail-open): ${error?.message ?? error}`);
        return null;
      });
    cspManifestCache.set(env.ASSETS, cached);
  }
  return cached;
}

// Request pathname -> manifest route key. Must stay behavior-identical to
// routeKeyForDistPath in scripts/generate-csp-manifest.mjs.
export function cspRouteKey(pathname) {
  let path = pathname;
  if (path.endsWith("/index.html")) path = path.slice(0, -"/index.html".length);
  else if (path.endsWith(".html")) path = path.slice(0, -".html".length);
  while (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  return path === "" ? "/" : path;
}

// huggingface.co answers a model download whose Referer is a *.workers.dev
// page with a 404 and no CORS header, while the same request with no Referer,
// or with a custom-domain or pages.dev Referer, gets its CDN redirect and
// Access-Control-Allow-Origin (measured 2026-11-17). Under
// strict-origin-when-cross-origin every preview's on-device model failed to
// load and the tool fell back silently (Mashup Creator HTDemucs). A page on
// workers.dev (previews, dev Workers, a site with no domain yet) therefore
// sends no Referer off its own origin; a site on its own domain keeps the
// default policy, so ad networks, partners' referral reports and API keys
// restricted by referrer still see where the visitor came from. Must stay
// behavior-identical to referrerPolicyFor in worker.backend.mjs.
export function referrerPolicyFor(requestUrl) {
  let host = "";
  try { host = new URL(requestUrl).hostname.toLowerCase(); } catch { /* unparsable: strictest */ return "same-origin"; }
  return host === "workers.dev" || host.endsWith(".workers.dev") ? "same-origin" : "strict-origin-when-cross-origin";
}

// Search hygiene the asset layer leaves out (claude-seo audit of Beat Maker,
// 2026-11-18). Must stay behavior-identical to the same functions in
// worker.backend.mjs.
// - A visitor or crawler on plain http is sent to https once, permanently.
//   HSTS only works after a first https visit, and http answered 200, so
//   every page also existed at a second, insecure URL. Local hosts
//   (wrangler dev, the local stack) keep http.
export function httpsRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  if (url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || /^[\d.]+$/.test(host) || host.startsWith("[")) return null;
  url.protocol = "https:";
  return url.toString();
}

// - A page or crawler request is moved with 301. Any other method (a
//   webhook or form POST sent to http) gets 308, because a 301 lets the
//   client resend it as a GET without its body.
export function httpsRedirectStatus(method) {
  return method === "GET" || method === "HEAD" ? 301 : 308;
}

// - The asset layer's trailing-slash redirect (/pricing -> /pricing/) is a
//   307, which says "temporary"; the slash URL is the canonical one for
//   good, so the redirect says so (308 keeps the method like 307 does).
export function permanentRedirectStatus(status) {
  return status === 307 ? 308 : status;
}

// - A planned page that was folded into another one keeps its old address
// working: the old path answers a permanent redirect to the page that now
// carries the content, with the query preserved and never for an /api path
// (/methodology was folded into /how-it-works). GET/HEAD move with 301,
// any other method with 308, like the slash redirect.
const PATH_REDIRECTS = new Map([
  ["/methodology", "/how-it-works/"],
  // An alternate name for the glossary that got links (QA, this run): the
  // page lives only at /psl-glossary/, so the old path answers a permanent
  // redirect there.
  ["/psl-wiki", "/psl-glossary/"],
]);

export function pathRedirectFor(requestUrl) {
  let url;
  try { url = new URL(requestUrl); } catch { return null; }
  const bare = url.pathname.replace(/\/+$/, "") || "/";
  const target = PATH_REDIRECTS.get(bare);
  if (!target) return null;
  url.pathname = target;
  return url.href;
}

// - Next's hashed build output (/_next/static/), and the platform files
//   emit-static-assets.mjs names by their hash (/__shipsite/static/), never
//   change under their name, yet they were served max-age=0, so every page
//   view re-checked every script and stylesheet. Hashed files are cached for
//   a year, on a 304 too, since a revalidation answer replaces the cached
//   headers.
export function cacheControlFor(pathname, status) {
  return (status === 200 || status === 304) && (pathname.startsWith("/_next/static/") || pathname.startsWith("/__shipsite/static/")) ? "public, max-age=31536000, immutable" : null;
}

export function publicHostRedirect(request, env) {
  if (env.SHIPSITE_ENVIRONMENT !== "production" || !["GET", "HEAD"].includes(request.method)) return null;
  const url = new URL(request.url);
  let site;
  try { site = new URL(env.NEXT_PUBLIC_SITE_URL); } catch { return null; }
  if (site.protocol !== "https:" || site.port || site.pathname !== "/" || url.port || url.protocol !== "https:" ||
      !site.hostname.includes(".") || /(?:^|\.)(?:workers\.dev|pages\.dev|localhost)$/.test(site.hostname)) return null;
  const twin = site.hostname.startsWith("www.") ? site.hostname.slice(4) : "www." + site.hostname;
  if (url.hostname !== twin || !/^\/(?:[a-z0-9-]+\/)*[a-z0-9-]*$|^\/(?:robots\.txt|sitemap\.xml)$/i.test(url.pathname) ||
      /\/(?:api|auth|oauth|callback|login|logout|sign-?in|sign-?up|account|billing|checkout|pay|payment|webhook|admin)(?:\/|$)/i.test(url.pathname) ||
      /(?:^|[?&])(?:code|token|state|session_id)=/i.test(url.search)) return null;
  url.hostname = site.hostname;
  return url.href;
}

// Keep only public content-addressed styles at the edge. Never substitute a
// different version for a replay, or cache the HTML of a missing asset.
async function retainedStyle(request, response, env, ctx) {
  const url = new URL(request.url);
  if (env.SHIPSITE_ENVIRONMENT !== "production" || request.method !== "GET" || url.search ||
      request.headers.has("Authorization") || request.headers.has("Range") ||
      !/^\/(?:_next\/static\/(?:chunks|css)|__shipsite\/static)\/(?:recipe\.)?[a-z0-9_-]{8,}\.css$/i.test(url.pathname)) return response;
  try {
    const cache = globalThis.caches?.default;
    if (!cache) return response;
    if (response.status === 404) {
      const old = await cache.match(url.href);
      if (old?.status === 200 && old.headers.get("X-Shipsite-Style") === "1" && /^text\/css\b/i.test(old.headers.get("Content-Type"))) return old;
    }
    if (ctx?.waitUntil && response.status === 200 && /^text\/css\b/i.test(response.headers.get("Content-Type")) &&
        !response.headers.has("Set-Cookie") && !/private|no-store/i.test(response.headers.get("Cache-Control"))) {
      const copy = new Response(response.clone().body, { headers: {
        "Content-Type": "text/css; charset=utf-8", "Cache-Control": "public, max-age=2592000, immutable", "X-Shipsite-Style": "1",
      } });
      ctx.waitUntil(cache.put(url.href, copy).catch(() => {}));
    }
  } catch { /* Cache availability never blocks asset delivery. */ }
  return response;
}

// ---------------------------------------------------------------------------
// The site's own backend. The scan measures on the visitor's device — the
// server never sees a photo. These routes carry what the Worker owes: the
// anonymous 30-scans-a-day counter, the metered Deep Reports (Google sign-in
// and the owner's GEMINI_API_KEY, neither present today, so these routes
// answer their degradation codes), the pricing probe, the contact form's
// storage and the events collector. All same-origin JSON; every write goes
// through D1 (DB).
// ---------------------------------------------------------------------------

const COOKIE_SESSION = "psl_session";
const COOKIE_STATE = "psl_oauth";
const FREE_SCANS_PER_DAY = 30;
const CONTACT_LIMIT_PER_DAY = 20;
const EVENT_LIMIT_PER_DAY = 120;
const REFUSED_EVENT_NAMES = new Set(["purchase", "refund", "checkout_started", "checkout_completed"]);
const EVENT_NAME_RE = /^[a-z][a-z0-9_]{1,39}$/;
const GEMINI_MODEL = "gemini-2.0-flash";

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers },
  });

const method = (want, request) =>
  request.method === want ? null : json({ error: "method_not_allowed" }, 405);

/** A visitor opening an API address in a browser gets a page redirect, not raw JSON. */
const seeOther = (location) =>
  new Response(null, { status: 302, headers: { Location: location, "Cache-Control": "no-store" } });

const utcDay = () => new Date().toISOString().slice(0, 10);

async function sha256Hex(text) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(String(text)));
  return Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

const randomHex = (bytes) =>
  Array.from(crypto.getRandomValues(new Uint8Array(bytes)))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");

const cookieValue = (request, name) => {
  const match = new RegExp(`(?:^|;\\s*)${name}=([^;]+)`).exec(request.headers.get("Cookie") ?? "");
  return match ? match[1] : null;
};

const sessionCookie = (name, value, maxAge) =>
  `${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;

/** The metered and identity-bearing routes are limited per visitor: the
 * x-shipsite-qa-visit header when it is present, else a hash of the IP. */
function visitorKey(request) {
  return request.headers.get("x-shipsite-qa-visit") ?? request.headers.get("CF-Connecting-IP") ?? "unknown";
}

async function dailyUse(db, kind, subject, limit) {
  const period = utcDay();
  const row = await db
    .prepare(
      `INSERT INTO usage_counters (id, subject_hash, kind, period, count)
       VALUES (?1, ?2, ?3, ?4, 1)
       ON CONFLICT(id) DO UPDATE SET count = count + 1
       RETURNING count`,
    )
    .bind(`${kind}:${subject}:${period}`, subject, kind, period)
    .first();
  const used = row?.count ?? 1;
  return { allowed: used <= limit, remaining: Math.max(0, limit - used) };
}

const authReady = (env) => Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
const paymentsReady = (env) => Boolean(env.PAYMENT_SECRET_KEY || env.PAYMENT_ACCESS_TOKEN);

async function sessionOf(request, db) {
  const id = cookieValue(request, COOKIE_SESSION);
  if (!id) return null;
  const row = await db.prepare("SELECT id, account_id, expires_at FROM sessions WHERE id = ?1").bind(id).first();
  if (!row || (typeof row.expires_at === "number" && row.expires_at * 1000 < Date.now())) return null;
  return row;
}

async function handleApi(request, env, db) {
  const path = new URL(request.url).pathname.replace(/\/+$/, "") || "/";
  try {
    if (!db) return json({ error: "db_unavailable" }, 503);
    switch (path) {
      case "/api/scan":
        return request.method === "GET" ? seeOther("/") : await apiScan(request, db);
      case "/api/deep-report":
        return request.method === "GET" ? seeOther("/") : await apiDeepReport(request, env, db);
      case "/api/pay/plan":
        return await apiPayPlan(request, env, db);
      case "/api/pay/status": {
        const live = paymentsReady(env);
        return json({
          keysBound: live,
          mode: live ? (String(env.PAYMENT_MODE ?? "live") === "test" ? "test" : "live") : "none",
          project: env.SHIPSITE_PROJECT_ID ?? null,
          products: [],
        });
      }
      case "/api/pay/checkout":
        return request.method === "GET" ? seeOther("/pricing/") : apiPayCheckout(request, env);
      case "/api/pay/webhook":
        return request.method === "GET"
          ? seeOther("/")
          : method("POST", request) ?? json({ error: "payments_not_set_up" }, 400);
      case "/api/auth/config":
        return method("GET", request) ?? json({ sign_in_ready: authReady(env) });
      case "/api/auth/start":
        return apiAuthStart(request, env);
      case "/api/auth/callback":
        return await apiAuthCallback(request, env, db);
      case "/api/auth/signout":
        return await apiSignOut(request, db);
      case "/api/_site/contact":
        return request.method === "GET" ? seeOther("/contact/") : await apiContact(request, db);
      case "/api/_site/events":
        return request.method === "GET" ? seeOther("/") : await apiEvents(request, env, db);
      default: {
        if (request.method === "GET" && (request.headers.get("accept") ?? "").includes("text/html")) {
          return seeOther("/");
        }
        return json({ error: "not_found" }, 404);
      }
    }
  } catch (error) {
    console.error(`pslscale api ${path}: ${error?.message ?? error}`);
    return json({ error: "internal_error" }, 500);
  }
}

/** The free scan's daily counter: 30 per visitor hash, per UTC day. */
async function apiScan(request, db) {
  const wrong = method("POST", request);
  if (wrong) return wrong;
  const body = await request.json().catch(() => null);
  const visitorHash = typeof body?.visitor_hash === "string" ? body.visitor_hash : "";
  if (!/^[a-f0-9]{16,64}$/.test(visitorHash)) return json({ error: "invalid_visitor_hash" }, 400);
  const use = await dailyUse(db, "scan", await sha256Hex(visitorHash), FREE_SCANS_PER_DAY);
  if (!use.allowed) return json({ error: "daily_limit_reached" }, 429);
  return json({ allowed: true, remaining_today: use.remaining });
}

/** A Deep Report: signed-in only, metered by entitlements, written by Gemini
 * from the measurements the visitor's device produced. */
async function apiDeepReport(request, env, db) {
  const wrong = method("POST", request);
  if (wrong) return wrong;
  const session = await sessionOf(request, db);
  if (!session) return json({ error: "sign_in_required" }, 401);
  if (!env.GEMINI_API_KEY) return json({ error: "gemini_not_connected" }, 503);
  const body = await request.json().catch(() => null);
  const measurements = body?.measurements;
  const score = body?.score;
  const tierLabel = typeof body?.tier === "string" ? body.tier : "";
  const numeric = (value) => typeof value === "number" && Number.isFinite(value);
  if (
    !measurements || typeof measurements !== "object" ||
    !numeric(score) || score < 0 || score > 8 || !tierLabel ||
    !["eyeSpacing", "canthalTilt", "midface", "jawline"].every((key) => numeric(measurements[key]))
  ) {
    return json({ error: "invalid_measurements" }, 400);
  }
  const entitlement = await db
    .prepare("SELECT tier, deep_reports_remaining, renews_at FROM entitlements WHERE account_id = ?1")
    .bind(session.account_id)
    .first();
  if (!entitlement || !Number.isInteger(entitlement.deep_reports_remaining) || entitlement.deep_reports_remaining <= 0) {
    return json({ error: "allowance_exhausted" }, 429);
  }
  const prompt = [
    "You write the Deep Report for Pslscale, a PSL face-measure tool.",
    "The visitor measured their own photo on their own device; the server holds only these numbers.",
    "Write 150-220 words: one short paragraph per dimension below, each naming the exact measured value,",
    "how far it sits from the ideal range, and one practical thing it changes; then one closing paragraph",
    "summarising the score and tier. Plain, kind, concrete; no diagnosis, no medical or identity claims.",
    "",
    `Score: ${score.toFixed(1)} / 8. Tier: ${tierLabel}.`,
    `Eye spacing ratio: ${measurements.eyeSpacing}`,
    `Canthal tilt: ${measurements.canthalTilt}°`,
    `Midface ratio: ${measurements.midface}`,
    `Jawline angle: ${measurements.jawline}°`,
  ].join("\n");
  const answer = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.4, maxOutputTokens: 900 },
    }),
  });
  if (!answer.ok) return json({ error: "gemini_request_failed" }, 502);
  const data = await answer.json().catch(() => null);
  const report = (data?.candidates?.[0]?.content?.parts ?? []).map((part) => part.text ?? "").join("\n").trim();
  if (!report) return json({ error: "gemini_request_failed" }, 502);
  const id = `rep_${randomHex(8)}`;
  const remaining = Math.max(0, entitlement.deep_reports_remaining - 1);
  await db.batch([
    db.prepare("INSERT INTO deep_reports (id, account_id, measurements, score, tier_label, report_text, created_at) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)")
      .bind(id, session.account_id, JSON.stringify(measurements), score, tierLabel, report, Date.now()),
    db.prepare("UPDATE entitlements SET deep_reports_remaining = ?2 WHERE account_id = ?1")
      .bind(session.account_id, remaining),
  ]);
  return json({ report_id: id, report_text: report, remaining });
}

/** The pricing probe: what the signed-in visitor's plan allows right now. */
async function apiPayPlan(request, env, db) {
  const wrong = method("GET", request);
  if (wrong) return wrong;
  const session = await sessionOf(request, db);
  const entitlement = session
    ? await db.prepare("SELECT tier, deep_reports_remaining, renews_at FROM entitlements WHERE account_id = ?1").bind(session.account_id).first()
    : null;
  let scans = null;
  const requested = new URL(request.url).searchParams.get("visitor_hash") ?? "";
  if (/^[a-f0-9]{16,64}$/.test(requested)) {
    const use = await db.prepare("SELECT count FROM usage_counters WHERE id = ?1").bind(`scan:${await sha256Hex(requested)}:${utcDay()}`).first();
    scans = Math.max(0, FREE_SCANS_PER_DAY - (use?.count ?? 0));
  }
  if (entitlement) {
    return json({
      tier: entitlement.tier ?? "free",
      deep_reports_remaining: entitlement.deep_reports_remaining ?? 0,
      scans_remaining_today: scans,
    });
  }
  return json({ tier: "free", deep_reports_remaining: 0, scans_remaining_today: scans });
}

/** Checkout: browsers get the not-set-up answer until the owner connects the
 * payment platform; crawlers get 403. */
function apiPayCheckout(request, env) {
  const agent = request.headers.get("User-Agent") ?? "";
  if (!/\b(?:Mozilla|Chrome|Safari|Firefox|Edg|AppleWebKit|Gecko)\b/i.test(agent)) {
    return json({ error: "not_a_browser" }, 403);
  }
  return json({ error: "payments_not_set_up" }, 503);
}

function apiAuthStart(request, env) {
  const wantsPage = (request.headers.get("Accept") ?? "").includes("text/html");
  if (!authReady(env)) {
    if (wantsPage) return Response.redirect(new URL("/?auth=unavailable", request.url).toString(), 302);
    return json({ error: "google_auth_not_configured" }, 409);
  }
  const origin = new URL(request.url).origin;
  const state = randomHex(16);
  const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  authorize.searchParams.set("client_id", env.GOOGLE_CLIENT_ID);
  authorize.searchParams.set("redirect_uri", `${origin}/api/auth/callback`);
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("scope", "openid email profile");
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("prompt", "select_account");
  return new Response(null, {
    status: 302,
    headers: { Location: authorize.toString(), "Set-Cookie": sessionCookie(COOKIE_STATE, state, 600) },
  });
}

async function apiAuthCallback(request, env, db) {
  const origin = new URL(request.url).origin;
  const back = (query) => Response.redirect(new URL(`/${query}`, origin).toString(), 302);
  if (!authReady(env)) return back("?auth=unavailable");
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!code || !state || state !== cookieValue(request, COOKIE_STATE)) return back("?auth=failed");
  const token = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: `${origin}/api/auth/callback`,
      grant_type: "authorization_code",
    }),
  });
  if (!token.ok) return back("?auth=failed");
  const tokens = await token.json().catch(() => null);
  if (typeof tokens?.id_token !== "string") return back("?auth=failed");
  const info = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(tokens.id_token)}`);
  const claims = info.ok ? await info.json().catch(() => null) : null;
  if (!claims || claims.aud !== env.GOOGLE_CLIENT_ID || !(claims.email_verified === true || claims.email_verified === "true")) {
    return back("?auth=failed");
  }
  const accountId = `google:${claims.sub}`;
  const session = `sess_${randomHex(24)}`;
  const expiresAt = Math.floor(Date.now() / 1000) + 30 * 24 * 60 * 60;
  await db.batch([
    db.prepare("INSERT INTO sessions (id, account_id, expires_at) VALUES (?1, ?2, ?3) ON CONFLICT(id) DO UPDATE SET expires_at = excluded.expires_at")
      .bind(session, accountId, expiresAt),
    db.prepare("INSERT INTO entitlements (account_id, tier, deep_reports_remaining, renews_at) VALUES (?1, 'free', 0, NULL) ON CONFLICT(account_id) DO NOTHING")
      .bind(accountId),
  ]);
  const headers = new Headers({ Location: `${origin}/` });
  headers.append("Set-Cookie", sessionCookie(COOKIE_SESSION, session, 30 * 24 * 60 * 60));
  headers.append("Set-Cookie", sessionCookie(COOKIE_STATE, "", 0));
  return new Response(null, { status: 302, headers });
}

async function apiSignOut(request, db) {
  const id = cookieValue(request, COOKIE_SESSION);
  if (id) await db.prepare("DELETE FROM sessions WHERE id = ?1").bind(id).run();
  const wantsPage = (request.headers.get("Accept") ?? "").includes("text/html");
  if (wantsPage) {
    return new Response(null, {
      status: 302,
      headers: { Location: `${new URL(request.url).origin}/`, "Set-Cookie": sessionCookie(COOKIE_SESSION, "", 0) },
    });
  }
  return json({ ok: true }, 200, { "Set-Cookie": sessionCookie(COOKIE_SESSION, "", 0) });
}

/** The contact form's storage: rate-limited, validated, into the platform's
 * shipsite_contact_messages table for the Studio inbox. */
async function apiContact(request, db) {
  const wrong = method("POST", request);
  if (wrong) return wrong;
  const use = await dailyUse(db, "contact", await sha256Hex(visitorKey(request)), CONTACT_LIMIT_PER_DAY);
  if (!use.allowed) return json({ error: "rate_limited" }, 429);
  const body = await request.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.trim() : "";
  const message = typeof body?.message === "string" ? body.message.trim() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "invalid_email" }, 400);
  if (!message || message.length > 5000) return json({ error: "invalid_message" }, 400);
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 200) : "";
  const referer = request.headers.get("Referer");
  const path = typeof body?.path === "string" && body.path
    ? body.path.slice(0, 300)
    : referer
      ? new URL(referer).pathname
      : "/";
  const id = `msg_${randomHex(8)}`;
  await db.prepare("INSERT INTO shipsite_contact_messages (id, path, payload, created_at) VALUES (?1, ?2, ?3, ?4)")
    .bind(id, path, JSON.stringify({ name, email, message }), new Date().toISOString())
    .run();
  return json({ ok: true });
}

/** The events collector: aggregate mode drops sid; the four funnel names stay
 * Worker-written and are refused from the browser. */
async function apiEvents(request, env, db) {
  const wrong = method("POST", request);
  if (wrong) return wrong;
  const use = await dailyUse(db, "event", await sha256Hex(visitorKey(request)), EVENT_LIMIT_PER_DAY);
  if (!use.allowed) return json({ error: "rate_limited" }, 429);
  const body = await request.json().catch(() => null);
  const name = typeof body?.name === "string" ? body.name : "";
  if (!EVENT_NAME_RE.test(name)) return json({ error: "invalid_event" }, 400);
  if (REFUSED_EVENT_NAMES.has(name)) return json({ error: "refused" }, 400);
  const sessionMode = String(env.EVENTS_MODE ?? "aggregate") === "session";
  const sid = sessionMode && typeof body?.sid === "string" ? body.sid.slice(0, 64) : "";
  const path = typeof body?.path === "string" && body.path ? body.path.slice(0, 300) : "/";
  const props = JSON.stringify(body?.props && typeof body.props === "object" ? body.props : {});
  const id = `evs_${randomHex(8)}`;
  await db.prepare("INSERT INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?1, ?2, ?3, ?4, ?5, ?6)")
    .bind(id, name, path, props, new Date().toISOString(), sid)
    .run();
  return new Response(null, { status: 204 });
}

export default {
  async fetch(request, env, ctx) {
    const secureUrl = httpsRedirectFor(request.url);
    if (secureUrl) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: secureUrl, "Cache-Control": "public, max-age=3600" } });
    const canonical = publicHostRedirect(request, env);
    if (canonical) return Response.redirect(canonical, 308);
    const moved = pathRedirectFor(request.url);
    if (moved) return new Response(null, { status: httpsRedirectStatus(request.method), headers: { Location: moved, "Cache-Control": "public, max-age=3600" } });
    const { pathname } = new URL(request.url);
    const isApi = pathname === "/api" || pathname.startsWith("/api/");
    const response = isApi
      ? await handleApi(request, env, env.DB)
      : await retainedStyle(request, await env.ASSETS.fetch(request), env, ctx);
    const headers = new Headers(response.headers);
    const cacheControl = cacheControlFor(new URL(request.url).pathname, response.status);
    if (cacheControl) headers.set("Cache-Control", cacheControl);
    // The assets layer answers a miss (404) with no Content-Type header at
    // all. Paired with the nosniff header this worker always sets, firefox
    // reports any such script/style miss as `blocked due to MIME type ("")
    // mismatch` — which reads like a serving bug and buried a propagation
    // 404 behind a MIME mystery (run_2873ca24-9c0-infra, 2026-08-12). A body
    // without a declared type is served as plain text, so the block message
    // names an honest type and the 404 stays diagnosable as a 404.
    if (!headers.has("Content-Type")) headers.set("Content-Type", "text/plain; charset=utf-8");
    const preview = env.SHIPSITE_ENVIRONMENT === "preview";
    headers.set("Content-Security-Policy", `base-uri 'self'; object-src 'none'; frame-src 'self' https://www.youtube-nocookie.com; frame-ancestors ${preview ? "https://shipsite.ai https://www.shipsite.ai" : "'none'"}; form-action 'self' https://accounts.google.com https://connect.stripe.com`);
    headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
    headers.set("X-Content-Type-Options", "nosniff");
    if (!preview) headers.set("X-Frame-Options", "DENY");
    else headers.delete("X-Frame-Options");
    headers.set("Referrer-Policy", referrerPolicyFor(request.url));
    headers.set("Permissions-Policy", "camera=(), microphone=(self), geolocation=()");
    if (env.CF_VERSION_METADATA?.id) headers.set("X-Shipsite-Worker-Version", env.CF_VERSION_METADATA.id);
    const enforceScriptSrc = String(env.CSP_SCRIPT_SRC ?? "").toLowerCase() === "enforce";
    if (enforceScriptSrc && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      // Unknown paths serve the exported 404 page, so its hashes are the
      // right ones for every 404 response regardless of the requested path.
      const routeKey = response.status === 404 ? "/404" : cspRouteKey(new URL(request.url).pathname);
      const hashes = manifest?.routes?.[routeKey];
      if (Array.isArray(hashes)) {
        const hosts = Array.isArray(manifest.hosts) ? manifest.hosts : [];
        const scriptSrc = ["script-src 'self' 'wasm-unsafe-eval' blob:", ...hosts, ...hashes.map((hash) => `'${hash}'`)].join(" ");
        headers.set("Content-Security-Policy", `${headers.get("Content-Security-Policy")}; ${scriptSrc}; worker-src 'self' blob:`);
      } else if (manifest) {
        console.warn(`csp-route-unmapped:${routeKey} — withholding script-src (fail-open)`);
      }
    }
    const policy = headers.get("Content-Security-Policy") ?? "";
    if (/(^|;)\s*(connect-src|script-src|default-src)\s/i.test(policy) && (headers.get("Content-Type") ?? "").toLowerCase().includes("text/html")) {
      const manifest = await loadCspManifest(env, request.url);
      headers.set("Content-Security-Policy", withMeasurementHosts(policy, Array.isArray(manifest?.hosts) ? manifest.hosts : []));
    }
    const status = permanentRedirectStatus(response.status);
    return new Response(response.body, { status, statusText: status === response.status ? response.statusText : "Permanent Redirect", headers });
  },
};
