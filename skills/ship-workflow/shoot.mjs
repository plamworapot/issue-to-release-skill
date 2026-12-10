#!/usr/bin/env node
// shoot.mjs — before/after screenshots and video of web pages, with the
// changed parts boxed in red and private data masked (stills AND video).
//
//   node shoot.mjs --base <url> --path /a[,/b…] [options]
//
//   --widths 1280,768,390,320  default; below 1024 runs as a phone
//                              (isMobile + hasTouch)
//   --prefix before|after      file names: <prefix>-<page>-<width>.png/.webm
//   --out DIR                  default ./shots
//   --full                     full-page still (default: first screen)
//   --highlight SEL            box every match in red (repeatable)
//   --mask SEL                 black out every match (repeatable)
//   --mask-text REGEX          black out any element whose own text matches
//                              (repeatable, e.g. "\\d{3}-\\d{3}-\\d{4}")
//   --mask-emails              shorthand for an email --mask-text
//   --click SEL                click after load, in order (repeatable);
//                              a failed click stops the run
//   --video                    record a .webm: load, clicks, 2 s after
//   --storage FILE             Playwright storageState JSON (a signed-in
//                              session); --save-storage FILE writes one after
//                              a --headed run where you sign in by hand
//   --headed                   show the browser
//   --allow-writes             turn the write guard off (default: every
//                              non-GET request is aborted)
//   --allow PATTERN            regex of URLs exempt from the write guard
//                              (repeatable, e.g. a login endpoint)
//
// SEL is a CSS selector or a Playwright locator (text=…, role=…[name='…']).
// Masking is CSS (a solid black box: black background + brightness(0)
// for images), injected before the page loads,
// so it holds in every video frame, not only in stills.
//
// Needs `playwright` or `playwright-core` resolvable from the current
// directory (or PLAYWRIGHT_MODULE=/abs/path), and its browser installed:
//   npx playwright install chromium   (add ffmpeg for --video with -core)

import { createRequire } from "node:module";
import { mkdirSync, renameSync, existsSync, rmSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

const { values: o } = parseArgs({
  options: {
    base: { type: "string" },
    path: { type: "string" },
    widths: { type: "string", default: "1280,768,390,320" },
    prefix: { type: "string", default: "shot" },
    out: { type: "string", default: "shots" },
    full: { type: "boolean", default: false },
    highlight: { type: "string", multiple: true, default: [] },
    mask: { type: "string", multiple: true, default: [] },
    "mask-text": { type: "string", multiple: true, default: [] },
    "mask-emails": { type: "boolean", default: false },
    click: { type: "string", multiple: true, default: [] },
    video: { type: "boolean", default: false },
    storage: { type: "string" },
    "save-storage": { type: "string" },
    headed: { type: "boolean", default: false },
    "allow-writes": { type: "boolean", default: false },
    allow: { type: "string", multiple: true, default: [] },
  },
});
if (!o.base || !o.path) {
  console.error("usage: node shoot.mjs --base <url> --path /a[,/b] [--prefix after] [--highlight SEL]… [--mask SEL]… [--mask-emails] [--video] (see header)");
  process.exit(2);
}

function loadPlaywright() {
  const req = createRequire(join(process.cwd(), "noop.js"));
  for (const name of [process.env.PLAYWRIGHT_MODULE, "playwright", "playwright-core"].filter(Boolean)) {
    try { return req(name); } catch {}
  }
  console.error("playwright not found: npm i -D playwright (or set PLAYWRIGHT_MODULE)");
  process.exit(2);
}
const { chromium } = loadPlaywright();

const base = o.base.replace(/\/$/, "");
const paths = o.path.split(",").map((p) => p.trim()).filter(Boolean);
const widths = o.widths.split(",").map(Number);
const out = resolve(o.out);
mkdirSync(out, { recursive: true });

const maskText = [...o["mask-text"]];
if (o["mask-emails"]) maskText.push("[\\w.+-]+@[\\w-]+\\.[\\w.-]+");
const cssMasks = o.mask.filter((s) => !/^(text|role|xpath|internal:)|>>/.test(s));
const locatorMasks = o.mask.filter((s) => !cssMasks.includes(s));
const allow = o.allow.map((p) => new RegExp(p));

// Runs in the page before any of its scripts: CSS masks + text masks that
// follow DOM changes, so nothing private shows in any frame.
function maskInit({ css, texts }) {
  const style = `${css.length ? css.join(",") + "," : ""}[data-shoot-mask]{filter:brightness(0)!important;background:#000!important;color:#000!important;border-radius:3px}`;
  const res = texts.map((t) => new RegExp(t, "i"));
  const scan = (root) => {
    if (!res.length || !root) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      if (n.parentElement && res.some((r) => r.test(n.nodeValue))) n.parentElement.setAttribute("data-shoot-mask", "");
    }
    root.querySelectorAll?.("input,textarea").forEach((el) => {
      if (res.some((r) => r.test(el.value || ""))) el.setAttribute("data-shoot-mask", "");
    });
  };
  const start = () => {
    const s = document.createElement("style");
    s.textContent = style;
    document.documentElement.appendChild(s);
    scan(document.body);
    new MutationObserver((ms) => ms.forEach((m) => {
      m.addedNodes.forEach((n) => scan(n.nodeType === 1 ? n : n.parentElement));
      if (m.type === "characterData") scan(m.target.parentElement);
    })).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  };
  if (document.documentElement) start(); else document.addEventListener("DOMContentLoaded", start);
}

async function boxes(page, sels) {
  let n = 0;
  for (const sel of sels) {
    const loc = page.locator(sel);
    const count = await loc.count();
    if (!count) console.warn(`  ⚠ --highlight matched nothing: ${sel}`);
    for (let i = 0; i < count; i++) {
      const el = loc.nth(i);
      if (!(await el.isVisible())) continue;
      await el.evaluate((node) => {
        const r = node.getBoundingClientRect();
        const b = document.createElement("div");
        b.setAttribute("data-shoot-box", "");
        Object.assign(b.style, {
          position: "absolute", left: `${r.left + scrollX - 4}px`, top: `${r.top + scrollY - 4}px`,
          width: `${r.width + 8}px`, height: `${r.height + 8}px`, border: "3px solid #e11d48",
          borderRadius: "6px", pointerEvents: "none", zIndex: 2147483647,
        });
        document.body.appendChild(b);
      });
      n++;
    }
  }
  return n;
}

const slug = (p) => p.replace(/^\/|\/$/g, "").replace(/[^\w-]+/g, "-") || "home";
const browser = await chromium.launch({ headless: !o.headed });
let failed = false;

for (const path of paths) {
  for (const width of widths) {
    const phone = width < 1024;
    const name = `${o.prefix}-${slug(path)}-${width}`;
    const vdir = join(out, `.video-${name}`);
    const ctx = await browser.newContext({
      viewport: { width, height: phone ? 844 : 900 },
      isMobile: phone, hasTouch: phone, deviceScaleFactor: phone ? 2 : 1,
      storageState: o.storage && existsSync(o.storage) ? o.storage : undefined,
      recordVideo: o.video ? { dir: vdir, size: { width, height: phone ? 844 : 900 } } : undefined,
    });
    await ctx.addInitScript(maskInit, { css: cssMasks, texts: maskText });
    let blocked = 0;
    if (!o["allow-writes"]) {
      await ctx.route("**/*", (route) => {
        const req = route.request();
        if (req.method() === "GET" || req.method() === "HEAD" || req.method() === "OPTIONS" || allow.some((r) => r.test(req.url()))) return route.continue();
        blocked++;
        console.log(`  🛡 blocked ${req.method()} ${req.url()}`);
        return route.abort();
      });
    }
    const page = await ctx.newPage();
    try {
      await page.goto(base + path, { waitUntil: "networkidle", timeout: 45_000 }).catch(() => page.waitForLoadState("load"));
      for (const sel of o.click) {
        await page.locator(sel).first().click({ timeout: 10_000 });
        await page.waitForTimeout(600);
      }
      for (const sel of locatorMasks) {
        const loc = page.locator(sel);
        for (let i = 0; i < (await loc.count()); i++) await loc.nth(i).evaluate((n) => n.setAttribute("data-shoot-mask", ""));
      }
      const boxed = await boxes(page, o.highlight);
      const sw = await page.evaluate(() => document.documentElement.scrollWidth);
      await page.screenshot({ path: join(out, `${name}.png`), fullPage: o.full });
      console.log(`✓ ${name}.png${boxed ? `  (${boxed} boxed)` : ""}${blocked ? `  (${blocked} writes blocked)` : ""}${sw > width ? `  ⚠ page is ${sw}px wide` : ""}`);
      if (o.video) await page.waitForTimeout(2000);
    } catch (e) {
      failed = true;
      console.error(`✗ ${name}: ${e.message.split("\n")[0]}`);
    }
    if (o["save-storage"]) await ctx.storageState({ path: o["save-storage"] });
    await ctx.close();
    if (o.video && existsSync(vdir)) {
      const f = readdirSync(vdir).find((x) => x.endsWith(".webm"));
      if (f) { renameSync(join(vdir, f), join(out, `${name}.webm`)); console.log(`✓ ${name}.webm`); }
      rmSync(vdir, { recursive: true, force: true });
    }
  }
}
await browser.close();
process.exit(failed ? 1 : 0);
