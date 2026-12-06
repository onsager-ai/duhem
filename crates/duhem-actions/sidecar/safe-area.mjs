import { measureTextGeometry } from './text-geometry.mjs'

// Only verifier-authored callbacks run in the page. Locator selectors, the
// property name and the numeric inset cross the protocol as data.
function readPage() {
  const root = document.documentElement
  const probe = document.createElement('div')
  const edges = ['top', 'right', 'bottom', 'left']
  probe.style.setProperty('all', 'initial', 'important')
  probe.style.setProperty('position', 'fixed', 'important')
  probe.style.setProperty('visibility', 'hidden', 'important')
  for (const edge of edges) {
    probe.style.setProperty(`margin-${edge}`, `env(safe-area-inset-${edge}, -1px)`, 'important')
  }
  let native
  try {
    root.appendChild(probe)
    const style = getComputedStyle(probe)
    const values = edges.map(edge => Number.parseFloat(style.getPropertyValue(`margin-${edge}`)))
    const supported = CSS.supports('margin-top', 'env(safe-area-inset-top)') &&
      values.every(value => Number.isFinite(value) && value >= 0)
    native = { supported, ...Object.fromEntries(edges.map((edge, i) => [edge, supported ? values[i] : null])) }
  } finally {
    probe.remove()
    if (probe.isConnected) throw new Error('native safe-area probe removal failed')
  }
  const v = window.visualViewport
  return {
    native,
    layout_viewport: {
      width: root.clientWidth, height: root.clientHeight, scroll_x: scrollX, scroll_y: scrollY,
    },
    visual_viewport: v && {
      width: v.width, height: v.height, offset_left: v.offsetLeft, offset_top: v.offsetTop,
      page_left: v.pageLeft, page_top: v.pageTop, scale: v.scale,
    },
    browser: {
      user_agent: navigator.userAgent,
      device_scale_factor: devicePixelRatio,
      max_touch_points: navigator.maxTouchPoints,
      coarse_pointer: matchMedia('(any-pointer: coarse)').matches,
      screen: { width: screen.width, height: screen.height },
      color_scheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' :
        matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'no-preference',
    },
  }
}

async function uniqueTarget(page, selector, label) {
  const targets = await page.locator(selector).elementHandles()
  if (targets.length !== 1) {
    await Promise.all(targets.map(target => target.dispose()))
    throw new Error(`${label} matched ${targets.length} elements; expected exactly one`)
  }
  return targets[0]
}

function readInline(element, property) {
  if (!element.isConnected || window !== window.top || !element.style) {
    throw new Error('override scope must be an attached top-level element with inline style')
  }
  if (getComputedStyle(element).getPropertyValue(property) === '') {
    throw new Error(`override scope has no existing custom-property hook ${property}`)
  }
  return {
    value: element.style.getPropertyValue(property),
    priority: element.style.getPropertyPriority(property),
    hasStyleAttribute: element.hasAttribute('style'),
  }
}

function setInset(element, { property, px }) {
  if (!element.isConnected) throw new Error('override scope was detached')
  element.style.setProperty(property, `${px}px`, 'important')
  // Reading computed style observes the cascade after the override.
  return getComputedStyle(element).getPropertyValue(property).trim()
}

function restoreInset(element, { property, previous }) {
  const style = element.style
  if (previous.value === '') style.removeProperty(property)
  else style.setProperty(property, previous.value, previous.priority)
  if (!previous.hasStyleAttribute && style.length === 0) element.removeAttribute('style')
  if (style.getPropertyValue(property) !== previous.value ||
      style.getPropertyPriority(property) !== previous.priority) {
    throw new Error('failed to restore the original inline custom property')
  }
}

async function sample(page, name, spec, viewportHeight) {
  const target = await uniqueTarget(page, spec.selector, `sample ${name}`)
  try {
    const { rect, padding } = await target.evaluate((element, field) => {
      if (!element.isConnected || window !== window.top) {
        throw new Error('sample must be attached in the top-level document')
      }
      const rect = element.getBoundingClientRect().toJSON()
      const padding = field === 'padding_bottom'
        ? Number.parseFloat(getComputedStyle(element).paddingBottom) : null
      return { rect, padding }
    }, spec.field)
    if (spec.field === 'text_geometry') {
      const value = await target.evaluate(measureTextGeometry)
      if (value.unsupported || value.fragments.length === 0) {
        throw new Error(`sample ${name} has no usable text geometry: ${value.unsupported ?? 'no text fragments'}`)
      }
      const fragment_bottom_clearances = value.fragments.map(r => viewportHeight - (r.y + r.height))
      const bottom_clearance = fragment_bottom_clearances.reduce((smallest, gap) => Math.min(smallest, gap))
      return { field: spec.field, value, bottom_clearance, fragment_bottom_clearances }
    }
    const value = spec.field === 'padding_bottom' ? padding : rect
    if (spec.field === 'padding_bottom' && !Number.isFinite(value)) {
      throw new Error(`sample ${name} has no numeric computed bottom padding`)
    }
    return { field: spec.field, value, bottom_clearance: viewportHeight - rect.bottom }
  } finally {
    await target.dispose()
  }
}

export async function measureSafeArea(page, settings, spec, invalidate) {
  let observed
  try {
    observed = await page.evaluate(readPage)
  } catch (error) {
    // If probe cleanup could not be confirmed, retire the suspect context.
    await invalidate()
    throw new Error(`native safe-area probe failed: ${error.message}`)
  }
  observed.browser = { ...settings, ...observed.browser, viewport: page.viewportSize() }
  const override = spec.override
  const scope = override && await uniqueTarget(page, override.selector, 'override scope')
  let previous
  try {
    observed.override = null
    if (scope) {
      previous = await scope.evaluate(readInline, override.property)
      const computed = await scope.evaluate(setInset, { property: override.property, px: override.px })
      const computedPx = /^-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?px$/i.test(computed)
        ? Number.parseFloat(computed) : null
      observed.override = {
        scope: override.selector, property: override.property,
        requested_px: override.px, computed, computed_px: computedPx,
      }
    }
    const height = await page.evaluate(() => document.documentElement.clientHeight)
    const samples = []
    for (const [name, sampleSpec] of Object.entries(spec.samples)) {
      samples.push([name, await sample(page, name, sampleSpec, height)])
    }
    observed.samples = Object.fromEntries(samples)
    return observed
  } finally {
    if (scope) {
      try {
        if (previous) await scope.evaluate(restoreInset, { property: override.property, previous })
      } catch (error) {
        await invalidate()
        throw new Error(`safe-area override cleanup failed: ${error.message}`)
      } finally {
        await scope.dispose()
      }
    }
  }
}
