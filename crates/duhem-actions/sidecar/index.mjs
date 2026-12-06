// @ts-check
// Duhem Playwright sidecar — onsager-ai/duhem#71.
//
// A thin, Duhem-owned bridge between the Rust `duhem-actions` crate
// and the official (maintained, Apple-Silicon-capable) Playwright Node
// package. It speaks newline-delimited JSON-RPC over stdio: one request
// object per line on stdin, one response object per line on stdout.
//
// Protocol:
//   request:  { "id": <u64>, "op": "<name>", ...params }
//   response: { "id": <u64>, "ok": true,  "result": <any|null> }
//          |  { "id": <u64>, "ok": false, "error": "<message>" }
//
// The runtime issues one request at a time and waits for its response
// (checks and steps run sequentially), so no request multiplexing is
// needed here. The bridge intentionally exposes ONLY the operations
// `duhem-actions` uses — it is not a general Playwright RPC surface.
//
// Locator semantics are owned by Rust (`to_selector`): selectors arrive
// as Playwright selector-engine strings (e.g. `role=button[name="X"]`)
// and are handed to `page.locator(selector)` verbatim. Playwright's own
// ARIA-role / accessible-name / auto-wait engine does the rest — that
// fidelity is the whole reason this is a sidecar and not a CDP rewrite.

import { measureTextGeometry } from './text-geometry.mjs'
import { chromium, devices, webkit } from 'playwright'
import { measureSafeArea } from './safe-area.mjs'
import readline from 'node:readline'
import { existsSync, readdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { join } from 'node:path'
import os from 'node:os'

/**
 * Best-effort discovery of an already-installed Chromium/Chrome, used
 * when Playwright's own bundled-browser launch fails (e.g. on an OS
 * Playwright ships no prebuilt browser for, or where the cached browser
 * revision doesn't match this Playwright). Mirrors what an operator
 * would otherwise pass via DUHEM_BROWSER_EXECUTABLE — checked here so
 * the common case needs no manual configuration. Returns an absolute
 * path or undefined.
 * @returns {string | undefined}
 */
function discoverChromium() {
  // 1. Any Chromium revision in a Playwright browser cache. Prefer the
  //    full `chromium-<rev>` build, and the highest revision available.
  const cacheDirs = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    join(os.homedir(), '.cache', 'ms-playwright'), // linux
    join(os.homedir(), 'Library', 'Caches', 'ms-playwright'), // macOS
    join(os.homedir(), 'AppData', 'Local', 'ms-playwright'), // windows
  ].filter(Boolean)
  const subpaths = [
    ['chrome-linux64', 'chrome'],
    ['chrome-linux', 'chrome'],
    ['chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium'],
    ['chrome-win', 'chrome.exe'],
  ]
  for (const dir of cacheDirs) {
    if (!dir || !existsSync(dir)) continue
    let entries = []
    try {
      entries = readdirSync(dir)
    } catch {
      continue
    }
    const revs = entries
      .filter((e) => e.startsWith('chromium-'))
      .sort()
      .reverse()
    for (const rev of revs) {
      for (const sp of subpaths) {
        const p = join(dir, rev, ...sp)
        if (existsSync(p)) return p
      }
    }
  }
  // 2. A system browser on PATH.
  for (const name of [
    'google-chrome',
    'google-chrome-stable',
    'chromium',
    'chromium-browser',
    'microsoft-edge',
  ]) {
    try {
      const p = execSync(`command -v ${name} 2>/dev/null`, { shell: '/bin/sh' })
        .toString()
        .trim()
      if (p && existsSync(p)) return p
    } catch {
      // not on PATH; try the next candidate
    }
  }
  return undefined
}

async function launchChromium(options) {
  const executablePath = process.env.DUHEM_BROWSER_EXECUTABLE || undefined
  const channel = process.env.DUHEM_BROWSER_CHANNEL || undefined
  const args = (process.env.DUHEM_BROWSER_ARGS || '').split(/\s+/).filter(Boolean)
  if (!options.headless && !args.includes('--start-maximized')) args.push('--start-maximized')
  const launch = { ...options, executablePath, channel, args }
  try {
    return await chromium.launch(launch)
  } catch (error) {
    // Operators who choose a specific executable or channel get that launch error.
    if (executablePath || channel) throw error
    const discovered = discoverChromium()
    if (!discovered) {
      throw new Error(
        `${errMsg(error)} — and no existing Chromium was found to fall back to. ` +
          'Run `duhem browser install` or set DUHEM_BROWSER_EXECUTABLE to an existing Chromium.',
      )
    }
    process.stderr.write(
      `[duhem-sidecar] bundled browser launch failed; falling back to discovered Chromium at ${discovered}\n`,
    )
    return await chromium.launch({ ...launch, executablePath: discovered })
  }
}

/**
 * @typedef {import('playwright').Browser} Browser
 * @typedef {import('playwright').BrowserContext} BrowserContext
 * @typedef {import('playwright').Page} Page
 */

/**
 * One recorded response, mirrored into the Rust `NetworkEvent` struct
 * in `browser.rs`. Bodies are base64 so raw bytes survive the JSON hop;
 * `observe.rs` owns UTF-8-lossy text + JSON parsing.
 *
 * @typedef {Object} NetworkRecord
 * @property {string} method
 * @property {string} url
 * @property {number} status
 * @property {Record<string, string>} requestHeaders
 * @property {string | null} requestBodyBase64
 * @property {Record<string, string>} responseHeaders
 * @property {string | null} bodyBase64
 * @property {string | null} bodyError
 * @property {number} startedMs
 * @property {number} durationMs
 * @property {number} waitMs
 * @property {number} receiveMs
 * @property {string} startedDateTime
 */

/** @type {Browser | null} */
let browser = null
let contextOptions = {}
let browserSettings = null
/** @type {Map<string, BrowserContext>} */
const contexts = new Map()
/** @type {Map<string, Page>} */
const pages = new Map()
/** @type {Map<string, NetworkRecord[]>} */
const networkBuffers = new Map()
// Separate from the legacy response buffer: starts are recorded immediately,
// including requests that never produce a response.
const requestBuffers = new Map()
const consoleBuffers = new Map()
/** @type {Map<string, number>} */
const sessionStarts = new Map()
// Video recording (#215) is per-context and finalized only on
// context close. When a context is opened with `recordVideo`, we keep
// its scratch dir (to clean up) and the page's `Video` handle (to read
// the finalized file after close) keyed by contextId.
/** @type {Map<string, string>} */
const videoDirs = new Map()
/** @type {Map<string, import('playwright').Video>} */
const videos = new Map()
let nextHandle = 1

/** @param {unknown} e */
function errMsg(e) {
  return e instanceof Error ? e.message : String(e)
}

/** @param {{ id?: number, ok: boolean, result?: unknown, error?: string }} obj */
function send(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n')
}

/**
 * @param {{ pageId: string }} req
 * @returns {Page}
 */
function page(req) {
  const p = pages.get(req.pageId)
  if (!p) throw new Error(`unknown pageId: ${req.pageId}`)
  return p
}

// Record every response on the page into `buf` for `api/observe`
// (onsager-ai/duhem#72). Bodies are read eagerly and base64-encoded so
// the Rust side gets the raw bytes (UTF-8-lossy text + JSON parse are
// owned by `observe.rs`, byte-for-byte with the pre-#71 implementation).
// A body read failure is captured as `bodyError` and only propagated by
// Rust when the event is the matched one — mirroring the old
// collect-on-match semantics, so unrelated failures (redirects, aborted
// requests) never break an observe that matches a different response.
/**
 * @param {Page} p
 * @param {NetworkRecord[]} buf
 */
function attachNetworkRecorder(p, buf, sessionStart, requests) {
  /** @type {WeakMap<import('playwright').Request, { mono: number, wall: string }>} */
  const starts = new WeakMap()
  const records = new WeakMap()
  let nextSequence = 1
  p.on('request', (request) => {
    const now = performance.now()
    starts.set(request, { mono: now, wall: new Date().toISOString() })
    const previous = request.redirectedFrom()
    const rec = {
      seq: nextSequence++, method: request.method(), url: request.url(),
      started_ms: Math.max(0, now - sessionStart), outcome: 'pending',
    }
    if (previous && records.has(previous)) rec.redirected_from = records.get(previous).seq
    try { rec.frame_url = request.frame().url() } catch {}
    records.set(request, rec)
    if (requests.events.length < requests.cap) requests.events.push(rec)
    else requests.truncated = true
  })
  p.on('requestfinished', (request) => {
    const rec = records.get(request)
    if (rec) rec.outcome = 'completed'
  })
  p.on('requestfailed', (request) => {
    const rec = records.get(request)
    if (rec) {
      rec.outcome = 'failed'
      const failure = request.failure()
      if (failure) rec.error = failure.errorText
    }
  })
  p.on('response', async (response) => {
    const request = response.request()
    const requestRecord = records.get(request)
    if (requestRecord) requestRecord.status = response.status()
    const start = starts.get(request) || {
      mono: performance.now(),
      wall: new Date().toISOString(),
    }
    const responseAt = performance.now()
    /** @type {NetworkRecord} */
    const rec = {
      method: request.method(),
      url: request.url(),
      status: response.status(),
      // Playwright lowercases header names already; `observe.rs`
      // re-lowercases defensively, so either casing is safe here.
      requestHeaders: request.headers(),
      requestBodyBase64: null,
      responseHeaders: response.headers(),
      bodyBase64: null,
      bodyError: null,
      startedMs: Math.max(0, start.mono - sessionStart),
      durationMs: 0,
      waitMs: Math.max(0, responseAt - start.mono),
      receiveMs: 0,
      startedDateTime: start.wall,
    }
    const pd = request.postDataBuffer()
    if (pd) rec.requestBodyBase64 = pd.toString('base64')
    try {
      const body = await response.body()
      rec.bodyBase64 = body.toString('base64')
    } catch (e) {
      rec.bodyError = errMsg(e)
    }
    const finishedAt = performance.now()
    rec.receiveMs = Math.max(0, finishedAt - responseAt)
    rec.durationMs = Math.max(0, finishedAt - start.mono)
    buf.push(rec)
  })
}

// Buffered observers are installed before navigation. Unsupported entry types
// simply remain absent; missing performance facts are never invented.
const performanceInit = `(() => {
  const d = { longTasks: [], lcp: [], layoutShifts: [], events: [] };
  Object.defineProperty(window, "__duhemPerformance", { value: d });
  const watch = (type, key) => {
    try {
      new PerformanceObserver(list => d[key].push(...list.getEntries().map(e => ({
        name: e.name, startTime: e.startTime, duration: e.duration,
        value: typeof e.value === "number" ? e.value : undefined,
        hadRecentInput: e.hadRecentInput === true
      })))).observe({ type, buffered: true });
    } catch {}
  };
  watch("longtask", "longTasks");
  watch("largest-contentful-paint", "lcp");
  watch("layout-shift", "layoutShifts");
  watch("event", "events");
})()`

/** @param {any} req */
async function requireFrames(req) {
  if (!req.frameSelectors?.length) return
  const deadline = req.timeoutMs === undefined ? undefined : performance.now() + req.timeoutMs
  const remaining = () => {
    if (deadline === undefined) return undefined
    const ms = deadline - performance.now()
    if (ms <= 0) throw new Error(`Frame document deadline expired for ${req.selector}`)
    return ms
  }
  for (const selector of req.frameSelectors) {
    const target = page(req).locator(selector)
    try {
      // Snapshot operations must not turn an unavailable frame into zero
      // inner matches. Timed operations share one frame + action deadline.
      if (deadline === undefined && await target.count() !== 1) {
        throw new Error('expected exactly one attached iframe')
      }
      const handle = await target.elementHandle({ timeout: remaining() })
      try {
        const frame = await handle.contentFrame()
        if (!frame) throw new Error('selected element is not an iframe document')
        if (deadline !== undefined) {
          const source = await handle.evaluate(element => ({
            src: element.getAttribute('src'), srcdoc: element.hasAttribute('srcdoc'),
          }))
          // An attached iframe can still expose its initial about:blank
          // document while its declared source is loading. That document
          // cannot prove the eventual report's heading/error is absent.
          if (source.srcdoc || (source.src && source.src !== 'about:blank')) {
            await frame.waitForURL(url => url.href !== 'about:blank', {
              waitUntil: 'domcontentloaded', timeout: remaining(),
            })
          }
          await frame.waitForLoadState('domcontentloaded', { timeout: remaining() })
        }
      } finally {
        await handle.dispose()
      }
    } catch (error) {
      throw new Error(`Frame ${selector} for inner locator ${req.selector}: ${errMsg(error)}`)
    }
  }
  if (deadline !== undefined) req.timeoutMs = remaining()
}

/**
 * Identity of an element for `ui/press` `target`. Self-contained: it is
 * serialized into the page (and interpolated into `ACTIVE_TARGET_EXPR`).
 * `name` is an approximation of the accessible name (aria-label, then
 * aria-labelledby text, then trimmed textContent capped at 200 chars).
 * @param {Element} el
 */
function describeElement(el) {
  const tag = el.tagName.toLowerCase()
  const clean = (/** @type {string | null | undefined} */ s) => {
    const t = (s || '').replace(/\s+/g, ' ').trim()
    return t ? t.slice(0, 200) : null
  }
  let role = (el.getAttribute('role') || '').trim().split(/\s+/)[0] || null
  if (!role) {
    const type = (el.getAttribute('type') || 'text').toLowerCase()
    if (tag === 'button') role = 'button'
    else if (tag === 'a' && el.hasAttribute('href')) role = 'link'
    else if (tag === 'input') {
      if (type === 'checkbox') role = 'checkbox'
      else if (type === 'radio') role = 'radio'
      else if (['button', 'submit', 'reset', 'image'].includes(type)) role = 'button'
      else role = 'textbox'
    } else if (tag === 'select') role = 'combobox'
    else if (tag === 'textarea') role = 'textbox'
    else if (/^h[1-6]$/.test(tag)) role = 'heading'
  }
  let name = clean(el.getAttribute('aria-label'))
  if (!name) {
    const ids = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean)
    name = clean(
      ids.map(id => el.ownerDocument.getElementById(id)?.textContent || '').join(' '),
    )
  }
  if (!name) name = clean(el.textContent)
  return { tag, id: el.id || null, role, name }
}

// Evaluated in every frame: the focused element when this document has
// focus and its activeElement is not itself a frame container (so only
// the deepest focused document reports).
const ACTIVE_TARGET_EXPR = `(() => {
  const describe = ${describeElement.toString()}
  if (!document.hasFocus()) return null
  const el = document.activeElement
  if (!el || el.tagName === 'IFRAME' || el.tagName === 'FRAME') return null
  return describe(el)
})()`

/** @param {Page} p */
async function activeTarget(p) {
  for (const frame of p.frames()) {
    try {
      const target = await frame.evaluate(ACTIVE_TARGET_EXPR)
      if (target) return target
    } catch {
      // Detached or navigating frame: it cannot be the receiver.
    }
  }
  return { tag: 'body', id: null, role: null, name: null }
}

/** @param {any} req */
async function dispatch(req) {
  await requireFrames(req)
  switch (req.op) {
    case 'launch': {
      const engine = req.engine ?? 'chromium'
      if (engine !== 'chromium' && engine !== 'webkit') {
        throw new Error('expected browser engine chromium or webkit')
      }
      const device = req.device == null ? null : req.device
      contextOptions = {}
      if (device !== null) {
        if (!Object.hasOwn(devices, device)) throw new Error(`unknown Playwright device: ${device}`)
        if (req.headless === false) throw new Error('browser devices require headless mode')
        const { defaultBrowserType, ...options } = devices[device]
        if (defaultBrowserType !== engine) {
          throw new Error(`Playwright device ${device} requires ${defaultBrowserType}, got ${engine}`)
        }
        contextOptions = options
      }
      if (req.viewport !== undefined) contextOptions.viewport = req.viewport
      const launchOptions = {
        headless: req.headless !== false,
        slowMo: Number.isFinite(req.slowMo) ? req.slowMo : undefined,
      }
      if (engine === 'webkit') {
        if (!launchOptions.headless) throw new Error('WebKit requires headless mode')
        browser = await webkit.launch(launchOptions)
      } else {
        browser = await launchChromium(launchOptions)
      }
      browserSettings = {
        engine: browser.browserType().name(),
        version: browser.version(),
        device,
        headless: launchOptions.headless,
        viewport: contextOptions.viewport,
        screen: contextOptions.screen ?? contextOptions.viewport,
        user_agent: contextOptions.userAgent ?? null,
        device_scale_factor: contextOptions.deviceScaleFactor ?? 1,
        has_touch: contextOptions.hasTouch ?? false,
        is_mobile: contextOptions.isMobile ?? false,
      }
      return browserSettings
    }

    case 'newContext': {
      if (!browser) throw new Error('newContext before launch')
      const id = 'c' + nextHandle++
      // `recordVideo` (#215) must be set at context-creation time —
      // Playwright cannot start recording after the fact. The runtime
      // decides whether to *keep* the video after the check (per its
      // capture policy); the sidecar always records once asked.
      const opts = { ...contextOptions }
      let dir = null
      if (req.recordVideo) {
        dir = mkdtempSync(join(os.tmpdir(), 'duhem-video-'))
        opts.recordVideo = { dir }
      }
      // A session seed is a copied baseline, not a shared context:
      // every request still creates a new BrowserContext (#347).
      if (req.storageState !== undefined) {
        opts.storageState = req.storageState
      }
      // Preserve explicit null: it disables Playwright's fixed viewport
      // so headed pages follow and reflow with the real OS window.
      if (req.viewport !== undefined) {
        opts.viewport = req.viewport
      }
      let ctx
      try {
        ctx = await browser.newContext(opts)
      } catch (e) {
        // Don't leak the scratch dir if the context never opens.
        if (dir) {
          try {
            rmSync(dir, { recursive: true, force: true })
          } catch {}
        }
        throw e
      }
      contexts.set(id, ctx)
      if (dir) videoDirs.set(id, dir)
      return { contextId: id }
    }

    case 'newPage': {
      const ctx = contexts.get(req.contextId)
      if (!ctx) throw new Error(`unknown contextId: ${req.contextId}`)
      const p = await ctx.newPage()
      await p.addInitScript(performanceInit)
      const id = 'p' + nextHandle++
      pages.set(id, p)
      // Grab the page's `Video` handle now; its file only exists once
      // the context closes. One page per context (Duhem's model), so
      // key it by contextId for `closeContext` to read.
      if (videoDirs.has(req.contextId)) {
        const vid = p.video()
        if (vid) videos.set(req.contextId, vid)
      }
      /** @type {NetworkRecord[]} */
      const buf = []
      networkBuffers.set(id, buf)
      const sessionStart = performance.now()
      sessionStarts.set(id, sessionStart)
      const requests = {
        events: [], truncated: false, cap: 10000,
        attached_ms: performance.now() - sessionStart,
      }
      requestBuffers.set(id, requests)
      attachNetworkRecorder(p, buf, sessionStart, requests)
      const observations = { events: [], truncated: false, cap: 10000,
        attached_ms: performance.now() - sessionStart }
      consoleBuffers.set(id, observations)
      let sequence = 1
      const record = (event) => {
        event.seq = sequence++
        event.at_ms = Math.max(0, performance.now() - sessionStart)
        if (observations.events.length < observations.cap) observations.events.push(event)
        else observations.truncated = true
      }
      p.on('pageerror', error => {
        const event = { kind: 'page_error', message: error.message }
        if (error.stack) event.stack = error.stack
        record(event)
      })
      p.on('console', msg => {
        const event = { kind: 'console', level: msg.type(), text: msg.text() }
        const loc = msg.location()
        if (loc && loc.url) event.location = { url: loc.url, line: loc.lineNumber, column: loc.columnNumber }
        record(event)
      })
      return { pageId: id }
    }

    case 'goto':
      await page(req).goto(req.url, { timeout: req.timeoutMs })
      return null

    case 'history': {
      // Back/Forward through real browser history (#580 S2).
      //
      // Whether an entry exists is read from Chromium's own navigation
      // history (CDP Page.getNavigationHistory, which also lists
      // cross-origin entries), never inferred from Playwright's
      // goBack/goForward result: that returns null both for "no entry"
      // and for same-document (hash/pushState) moves. The browser's
      // initial `about:blank` entry (index 0) is the harness's starting
      // state, not a page the check visited, so it does not count as an
      // entry. With no entry the call is skipped: `navigated: false`,
      // URL unchanged, nothing else happens.
      //
      // When an entry exists, `navigated` is true iff the main frame
      // committed a navigation (`framenavigated`, which also fires for
      // same-document moves) during the call.
      const p = page(req)
      const fromUrl = p.url()
      const cdp = await p.context().newCDPSession(p)
      let target
      try {
        const { currentIndex, entries } = await cdp.send('Page.getNavigationHistory')
        const index = currentIndex + (req.direction === 'back' ? -1 : 1)
        const entry = entries[index]
        const initialBlank = index === 0 && entry && entry.url === 'about:blank'
        target = entry && !initialBlank ? entry : undefined
      } finally {
        await cdp.detach()
      }
      if (!target) return { fromUrl, url: fromUrl, navigated: false }
      let navigated = false
      const onNavigated = frame => {
        if (frame === p.mainFrame()) navigated = true
      }
      p.on('framenavigated', onNavigated)
      try {
        const opts = { timeout: req.timeoutMs, waitUntil: 'load' }
        if (req.direction === 'back') await p.goBack(opts)
        else await p.goForward(opts)
      } finally {
        p.off('framenavigated', onNavigated)
      }
      return { fromUrl, url: p.url(), navigated }
    }

    case 'click':
      await page(req).click(req.selector, { timeout: req.timeoutMs })
      return null

    case 'fill':
      await page(req).fill(req.selector, req.text, { timeout: req.timeoutMs })
      return null

    case 'type':
      // Append semantics (no clear), matching the old `ui/type clear:false`
      // path. `pressSequentially` is the non-deprecated equivalent of the
      // old `page.type`; it auto-waits for actionability.
      await page(req)
        .locator(req.selector)
        .pressSequentially(req.text, { timeout: req.timeoutMs })
      return null

    case 'press': {
      // Locator form: the located element is the target; Playwright
      // focuses it and presses. Page form: the receiver is whatever is
      // focused right now, sampled before dispatch.
      if (req.selector) {
        const started = performance.now()
        const loc = page(req).locator(req.selector)
        const target = await loc.evaluate(describeElement, undefined, {
          timeout: req.timeoutMs,
        })
        await loc.press(req.key, {
          timeout: Math.max(1, req.timeoutMs - (performance.now() - started)),
        })
        return target
      }
      const target = await activeTarget(page(req))
      await page(req).keyboard.press(req.key)
      return target
    }

    case 'focus':
      await page(req).locator(req.selector).focus({ timeout: req.timeoutMs })
      return null

    case 'assertFocus': {
      // Polls until the single match is (not) focused or the deadline
      // passes. Focused = own root's activeElement and the document has
      // focus. Returns { satisfied, matches }; Rust owns the wording of
      // the ambiguity error.
      const loc = page(req).locator(req.selector)
      const deadline = performance.now() + req.timeoutMs
      for (;;) {
        const matches = await loc.count()
        if (matches > 1) return { satisfied: false, matches }
        if (matches === 1) {
          const focused = await loc
            .evaluate(
              el => el.getRootNode().activeElement === el && el.ownerDocument.hasFocus(),
              undefined,
              { timeout: 1000 },
            )
            .catch(() => null)
          if (focused !== null && focused === req.focused) return { satisfied: true, matches }
        }
        if (performance.now() >= deadline) return { satisfied: false, matches }
        await new Promise(resolve => setTimeout(resolve, 50))
      }
    }

    case 'selectOption': {
      const by = req.by
      let option
      if (by.value !== undefined) option = { value: by.value }
      else if (by.label !== undefined) option = { label: by.label }
      else option = { index: by.index }
      await page(req).selectOption(req.selector, option, { timeout: req.timeoutMs })
      return null
    }

    case 'waitForSelector':
      // Resolves on reaching `state`; throws TimeoutError otherwise. The
      // Rust side maps the throw (message contains "Timeout") to
      // `satisfied: false`, never to a hard error.
      await page(req).waitForSelector(req.selector, {
        state: req.state,
        timeout: req.timeoutMs,
      })
      return null

    case 'count':
      return await page(req).locator(req.selector).count()

    case 'extract':
      if (req.source === 'text_geometry') {
        return await page(req).locator(req.selector).evaluateAll(measureTextGeometry)
      }
      return await page(req).locator(req.selector).evaluateAll((elements, spec) =>
        elements.map(element => {
          if (spec.source === 'attribute') return element.getAttribute(spec.name)
          if (spec.source === 'property') {
            const value = element[spec.name]
            return value === undefined ? null : value
          }
          if (spec.source === 'rect') {
            const r = element.getBoundingClientRect()
            const view = element.ownerDocument.defaultView
            return {
              x: r.x, y: r.y, width: r.width, height: r.height,
              top: r.top, right: r.right, bottom: r.bottom, left: r.left,
              scroll_x: view.scrollX, scroll_y: view.scrollY,
            }
          }
          if (spec.source === 'style') {
            return element.ownerDocument.defaultView
              .getComputedStyle(element).getPropertyValue(spec.name)
          }
          return element.innerText
        }), { source: req.source, name: req.name })

    case 'measureSafeArea': {
      const p = page(req)
      return await measureSafeArea(p, browserSettings, req.spec, async () => {
        pages.delete(req.pageId)
        try {
          await p.context().close()
        } catch (error) {
          process.stderr.write(`[duhem-sidecar] could not close unsafe context: ${errMsg(error)}\n`)
          await p.close()
        }
      })
    }

    case 'url':
      return page(req).url()

    case 'eval':
      // `req.expr` is a JS expression string (e.g. `document.readyState`).
      return await page(req).evaluate(req.expr)

    case 'emulate': {
      // Apply, then read the effective settings back from the page
      // itself: the outputs are observations, never echoed inputs (#580).
      const p = page(req)
      if (req.viewport) await p.setViewportSize(req.viewport)
      if (req.colorScheme) await p.emulateMedia({ colorScheme: req.colorScheme })
      return await p.evaluate(() => ({
        viewport: { width: window.innerWidth, height: window.innerHeight },
        colorScheme: matchMedia('(prefers-color-scheme: dark)').matches
          ? 'dark'
          : matchMedia('(prefers-color-scheme: light)').matches
            ? 'light'
            : 'no-preference',
      }))
    }

    case 'cookies':
      return await page(req).context().cookies()

    case 'getStorageState':
      return await page(req).context().storageState()

    case 'screenshot':
      // Full-page PNG, base64 over the pipe. Fed to the runtime's
      // failure-evidence capture (spec #202) — evidence for humans
      // and agents, never judge input.
      return (
        await page(req).screenshot({ fullPage: true, timeout: req.timeoutMs })
      ).toString('base64')

    case 'content':
      // Current DOM serialized as HTML — the greppable half of the
      // failure-evidence pair.
      return await page(req).content()

    case 'boundingBox': {
      // Bounding rect of the target locator, for the element-highlight
      // overlay (spec #214). CSS px, document-relative — maps directly
      // to the full-page screenshot (context is deviceScaleFactor 1).
      // Absent / not visible → { found: false }, never a throw.
      try {
        const box = await page(req)
          .locator(req.selector)
          .first()
          .boundingBox({ timeout: req.timeoutMs })
        return box
          ? { found: true, x: box.x, y: box.y, width: box.width, height: box.height }
          : { found: false }
      } catch {
        return { found: false }
      }
    }

    case 'pollNetwork': {
      // Return recorded responses from `cursor` onward plus the new
      // cursor (buffer length). `observe.rs` polls this within its
      // `timeout:` window. The buffer is per-page and the page is
      // per-check, so it only ever holds this check's own traffic.
      const buf = networkBuffers.get(req.pageId)
      if (!buf) throw new Error(`unknown pageId: ${req.pageId}`)
      const from = req.cursor || 0
      return { events: buf.slice(from), cursor: buf.length }
    }

    case 'requestRecords': {
      const requests = requestBuffers.get(req.pageId)
      if (!requests) throw new Error(`unknown pageId: ${req.pageId}`)
      return requests
    }

    // Test-only: lower the request-record cap so overflow is cheap to exercise.
    case 'setRequestCap': {
      const requests = requestBuffers.get(req.pageId)
      if (!requests) throw new Error(`unknown pageId: ${req.pageId}`)
      requests.cap = req.cap
      return {}
    }

    case 'consoleRecords': {
      const observations = consoleBuffers.get(req.pageId)
      if (!observations) throw new Error(`unknown pageId: ${req.pageId}`)
      return observations
    }

    case 'setConsoleCap': {
      const observations = consoleBuffers.get(req.pageId)
      if (!observations) throw new Error(`unknown pageId: ${req.pageId}`)
      observations.cap = req.cap
      return {}
    }

    case 'sessionTime': {
      const start = sessionStarts.get(req.pageId)
      if (start === undefined) throw new Error(`unknown pageId: ${req.pageId}`)
      return Math.max(0, performance.now() - start)
    }

    case 'sessionEvidence': {
      const p = page(req)
      const start = sessionStarts.get(req.pageId)
      const network = networkBuffers.get(req.pageId)
      if (start === undefined || !network) throw new Error(`unknown pageId: ${req.pageId}`)
      const elapsedMs = Math.max(0, performance.now() - start)
      const raw = await p.evaluate(() => {
        const d = window.__duhemPerformance || {
          longTasks: [], lcp: [], layoutShifts: [], events: [],
        }
        const basic = ['navigation', 'resource', 'paint'].flatMap(type =>
          performance.getEntriesByType(type).map(e => ({
            kind: type,
            name: e.name,
            startTime: e.startTime,
            duration: e.duration,
            value: type === 'paint' ? e.startTime : undefined,
            unit: 'ms',
          }))
        )
        const longTasks = d.longTasks.map(e => ({
          kind: 'long-task', name: e.name || 'long-task',
          startTime: e.startTime, duration: e.duration,
        }))
        const lcp = d.lcp.length ? [d.lcp[d.lcp.length - 1]].map(e => ({
          kind: 'web-vital', name: 'LCP', startTime: e.startTime,
          duration: e.duration, value: e.startTime, unit: 'ms',
        })) : []
        const clsValue = d.layoutShifts
          .filter(e => !e.hadRecentInput)
          .reduce((sum, e) => sum + (e.value || 0), 0)
        const cls = d.layoutShifts.length ? [{
          kind: 'web-vital', name: 'CLS', startTime: 0,
          duration: 0, value: clsValue, unit: 'score',
        }] : []
        const inpEntry = d.events.reduce(
          (max, e) => e.duration > (max?.duration || 0) ? e : max,
          null,
        )
        const inp = inpEntry ? [{
          kind: 'web-vital', name: 'INP', startTime: inpEntry.startTime,
          duration: inpEntry.duration, value: inpEntry.duration, unit: 'ms',
        }] : []
        return {
          now: performance.now(),
          entries: [...basic, ...longTasks, ...lcp, ...cls, ...inp],
        }
      })
      const offset = elapsedMs - raw.now
      const perf = raw.entries.map(e => ({
        kind: e.kind,
        name: e.name,
        startedMs: Math.max(0, offset + e.startTime),
        durationMs: Math.max(0, e.duration || 0),
        value: typeof e.value === 'number' ? e.value : null,
        unit: e.unit || null,
      }))
      return { elapsedMs, network, performance: perf }
    }

    case 'closeContext': {
      const ctx = contexts.get(req.contextId)
      if (ctx) {
        // Closing the context finalizes any recording to disk (#215).
        await ctx.close()
        contexts.delete(req.contextId)
      }
      // Read back the finalized video, if this context recorded one and
      // the runtime will keep it. A discarded video (e.g. a passing
      // check under `on-failure`) is recorded by Playwright but never
      // read — no point paying the read + base64 + pipe transfer for
      // bytes the runtime throws away. The size cap (`maxBytes`) is
      // enforced against the file on disk, before the expensive read.
      // Best-effort throughout: a read failure warns but never fails the
      // check — video is evidence, not a judge input.
      let video = null
      const vid = videos.get(req.contextId)
      if (vid) {
        if (req.keepVideo) {
          try {
            const p = await vid.path()
            const size = statSync(p).size
            if (typeof req.maxBytes === 'number' && size > req.maxBytes) {
              process.stderr.write(
                `duhem-sidecar: video ${size}B over cap ${req.maxBytes}B; skipped\n`,
              )
            } else {
              video = readFileSync(p).toString('base64')
            }
          } catch (e) {
            process.stderr.write(`duhem-sidecar: video read failed: ${e}\n`)
          }
        }
        videos.delete(req.contextId)
      }
      const dir = videoDirs.get(req.contextId)
      if (dir) {
        try {
          rmSync(dir, { recursive: true, force: true })
        } catch {}
        videoDirs.delete(req.contextId)
      }
      return { video }
    }

    case 'shutdown':
      if (browser) await browser.close().catch(() => {})
      send({ id: req.id, ok: true, result: null })
      process.exit(0)
      return null

    default:
      throw new Error(`unknown op: ${req.op}`)
  }
}

const rl = readline.createInterface({ input: process.stdin })
rl.on('line', async (line) => {
  const trimmed = line.trim()
  if (!trimmed) return
  let req
  try {
    req = JSON.parse(trimmed)
  } catch {
    return // ignore unparseable lines
  }
  try {
    const result = await dispatch(req)
    send({ id: req.id, ok: true, result: result ?? null })
  } catch (e) {
    send({ id: req.id, ok: false, error: errMsg(e) })
  }
})

// If stdin closes (parent dropped the connection), exit cleanly.
rl.on('close', () => process.exit(0))
