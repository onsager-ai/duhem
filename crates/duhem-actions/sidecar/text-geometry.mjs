/// <reference lib="dom" />

/**
 * Measure non-whitespace DOM text ranges against rectangular clipping in the
 * element's own document. This function is serialized into the browser.
 * @param {Element | Element[]} target
 */
export function measureTextGeometry(target) {
  // Playwright serializes the callback itself, including this helper.
  /** @param {Element} node */
  function measure(node) {
    const element = /** @type {HTMLElement} */ (node)
    const document = element.ownerDocument
    const view = /** @type {Window} */ (document.defaultView)
    const viewport = document.compatMode === 'BackCompat' ? document.body : document.documentElement
    const text = element.innerText ?? null
    /** @type {{ x: number, y: number, width: number, height: number }[]} */
    const fragments = []
    /** @type {{ top: number, bottom: number }[]} */
    const bands = []
    /** @type {Map<Element, CSSStyleDeclaration>} */
    const styles = new Map()
    let fullyVisible = true

    /** @param {Element} node */
    function styleOf(node) {
      let style = styles.get(node)
      if (!style) {
        style = view.getComputedStyle(node)
        styles.set(node, style)
      }
      return style
    }

    /** @param {string} reason */
    function unsupported(reason) {
      return { text, fragments: [], line_count: 0, fully_visible: false, unsupported: reason }
    }

    if (element.getRootNode() !== document) return unsupported('shadow tree')

    const walker = document.createTreeWalker(element, 4 /* NodeFilter.SHOW_TEXT */)
    const range = document.createRange()
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const content = node.nodeValue ?? ''
      if (!/\S/u.test(content)) continue
      const parent = node.parentElement
      if (!parent || styleOf(parent).visibility !== 'visible') continue

      /** @type {Element[]} */
      const ancestors = []
      for (let ancestor = /** @type {Element | null} */ (parent); ancestor; ancestor = ancestor.parentElement) {
        ancestors.push(ancestor)
      }
      if (ancestors.some(ancestor => styleOf(ancestor).display === 'none')) continue
      if (ancestors.some(ancestor => {
        const style = styleOf(ancestor)
        return Number(style.opacity) === 0 || style.contentVisibility === 'hidden'
      })) {
        fullyVisible = false
        continue
      }

      const visibleArea = { left: 0, top: 0, right: viewport.clientWidth, bottom: viewport.clientHeight }
      const uncertainArea = { ...visibleArea }
      let crossedSpecialContainingBlock = false
      // Overflow between an out-of-flow box and its containing block does
      // not clip that box. Resume the walk at the containing block itself.
      /** @type {'absolute' | 'fixed' | null} */
      let pendingContainingBlock = null
      for (const ancestor of ancestors) {
        const style = styleOf(ancestor)
        if (ancestor.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
          return unsupported('non-HTML text')
        }
        if (ancestor.shadowRoot || ancestor.assignedSlot) return unsupported('shadow tree')
        if (style.writingMode !== 'horizontal-tb') return unsupported('non-horizontal writing mode')
        if (style.columnCount !== 'auto' || style.columnWidth !== 'auto' || style.display.includes('ruby')) {
          return unsupported('multicolumn or ruby layout')
        }
        if (style.transform !== 'none' || style.perspective !== 'none' ||
            [style.translate, style.rotate, style.scale].some(value => value && value !== 'none') ||
            (style.zoom && Number(style.zoom) !== 1)) {
          return unsupported('transformed or zoomed layout')
        }
        if (style.clipPath !== 'none' || (style.clip && style.clip !== 'auto')) {
          return unsupported('non-overflow clipping')
        }

        if (style.display === 'contents') continue
        const containment = style.display !== 'inline' ? style.contain : 'none'
        const paintContained = /(?:^| )(?:paint|strict|content)(?: |$)/.test(containment) ||
          style.contentVisibility === 'auto'
        let establishesSpecialContainingBlock = false
        if (pendingContainingBlock) {
          establishesSpecialContainingBlock = paintContained || /(?:^| )layout(?: |$)/.test(containment) ||
            style.transformStyle === 'preserve-3d' ||
            (ancestor !== document.documentElement &&
              (style.filter !== 'none' || style.backdropFilter !== 'none')) ||
            /(?:^|,\s*)(?:transform|translate|rotate|scale|perspective|filter|backdrop-filter|contain|transform-style)(?:,|$)/
              .test(style.willChange)
          if (!establishesSpecialContainingBlock &&
              (pendingContainingBlock === 'fixed' || style.position === 'static')) continue
          pendingContainingBlock = null
        }

        const clamp = Number.parseInt(style.getPropertyValue('-webkit-line-clamp'), 10) > 0 ||
          Number.parseInt(style.getPropertyValue('line-clamp'), 10) > 0
        const clipX = style.overflowX !== 'visible'
        const clipY = style.overflowY !== 'visible' || clamp
        const hasClip = style.display !== 'inline' && (clipX || clipY || paintContained)
        // The root's overflow is applied at the viewport. Body overflow can
        // propagate there too if the root has visible overflow and neither
        // element establishes CSS containment.
        const rootStyle = styleOf(document.documentElement)
        const atViewport = ancestor === document.documentElement ||
          (ancestor === document.body && rootStyle.overflow === 'visible' &&
            containment === 'none' && rootStyle.contain === 'none' &&
            !paintContained && rootStyle.contentVisibility !== 'auto')
        if (hasClip && (!atViewport || paintContained || clamp)) {
          if ([style.borderTopLeftRadius, style.borderTopRightRadius,
            style.borderBottomLeftRadius, style.borderBottomRightRadius]
            .some(radius => /[1-9]/.test(radius))) {
            return unsupported('rounded clipping boundary')
          }
          if ((style.overflowX === 'clip' || style.overflowY === 'clip' || paintContained) &&
              style.getPropertyValue('overflow-clip-margin') !== '0px' &&
              style.getPropertyValue('overflow-clip-margin') !== '') {
            return unsupported('extended overflow clipping boundary')
          }

          const box = ancestor.getBoundingClientRect()
          const border = {
            left: parseFloat(style.borderLeftWidth), right: parseFloat(style.borderRightWidth),
            top: parseFloat(style.borderTopWidth), bottom: parseFloat(style.borderBottomWidth),
          }
          // client* excludes scrollbars. For a scrollbar-free edge, preserve
          // the subpixel padding box from the DOM rect and computed borders.
          const scrollbarX = box.width - border.left - border.right - ancestor.clientWidth >= 1
          const scrollbarY = box.height - border.top - border.bottom - ancestor.clientHeight >= 1
          let clipLeft = box.left + (scrollbarX ? ancestor.clientLeft : border.left)
          let clipRight = scrollbarX ? clipLeft + ancestor.clientWidth : box.right - border.right
          let clipTop = box.top + (scrollbarY ? ancestor.clientTop : border.top)
          let clipBottom = scrollbarY ? clipTop + ancestor.clientHeight : box.bottom - border.bottom
          if (clipX && style.textOverflow !== 'clip') {
            clipLeft += parseFloat(style.paddingLeft)
            clipRight -= parseFloat(style.paddingRight)
          }
          if (clamp) {
            clipTop += parseFloat(style.paddingTop)
            clipBottom -= parseFloat(style.paddingBottom)
          }
          // Chromium and WebKit can disagree on overflow above a containing
          // block established by a property such as contain or will-change.
          const area = crossedSpecialContainingBlock ? uncertainArea : visibleArea
          if (clipX || paintContained) {
            area.left = Math.max(area.left, clipLeft)
            area.right = Math.min(area.right, clipRight)
          }
          if (clipY || paintContained) {
            area.top = Math.max(area.top, clipTop)
            area.bottom = Math.min(area.bottom, clipBottom)
          }
        }

        crossedSpecialContainingBlock ||= establishesSpecialContainingBlock
        if (style.position === 'absolute' || style.position === 'fixed') {
          pendingContainingBlock = style.position
        }
      }

      const lineHeight = parseFloat(styleOf(parent).lineHeight)
      for (const match of content.matchAll(/\S+/gu)) {
        range.setStart(node, match.index)
        range.setEnd(node, match.index + match[0].length)
        let hasFragment = false
        for (const rect of Array.from(range.getClientRects())) {
          if (rect.width <= 0 || rect.height <= 0) continue
          hasFragment = true
          fragments.push({ x: rect.x, y: rect.y, width: rect.width, height: rect.height })
          // Text range metrics can extend beyond a tight CSS line-height.
          const inset = lineHeight > 0 ? Math.max(0, (rect.height - lineHeight) / 2) : 0
          bands.push({ top: rect.top + inset, bottom: rect.bottom - inset })
          if (rect.left < visibleArea.left || rect.top < visibleArea.top ||
              rect.right > visibleArea.right || rect.bottom > visibleArea.bottom) {
            fullyVisible = false
          } else if (rect.left < uncertainArea.left || rect.top < uncertainArea.top ||
              rect.right > uncertainArea.right || rect.bottom > uncertainArea.bottom) {
            return unsupported('browser-dependent overflow above the containing block')
          }
        }
        if (!hasFragment) fullyVisible = false
      }
    }

    // A tall inline fragment can connect superscript and subscript bands
    // that do not overlap each other. Count connected bands in visual order.
    bands.sort((a, b) => a.top - b.top)
    let lineCount = 0
    let lineBottom = -Infinity
    for (const band of bands) {
      // WebKit rect coordinates can have floating-point noise below 1/64 px.
      if (band.top >= lineBottom - 1 / 64) {
        lineCount++
        lineBottom = band.bottom
      } else {
        lineBottom = Math.max(lineBottom, band.bottom)
      }
    }

    return { text, fragments, line_count: lineCount, fully_visible: fullyVisible && fragments.length > 0 }
  }

  return Array.isArray(target) ? target.map(measure) : measure(target)
}
