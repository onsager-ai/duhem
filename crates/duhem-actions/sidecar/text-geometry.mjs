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
    const lines = []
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

      let left = 0
      let top = 0
      let right = viewport.clientWidth
      let bottom = viewport.clientHeight
      let positioned = false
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

        const clamp = Number.parseInt(style.getPropertyValue('-webkit-line-clamp'), 10) > 0 ||
          Number.parseInt(style.getPropertyValue('line-clamp'), 10) > 0
        const clipX = style.overflowX !== 'visible'
        const clipY = style.overflowY !== 'visible' || clamp
        const paintContained = /(?:^| )(?:paint|strict|content)(?: |$)/.test(style.contain) ||
          style.contentVisibility === 'auto'
        const hasClip = style.display !== 'inline' && style.display !== 'contents' &&
          (clipX || clipY || paintContained)
        // The root's overflow is applied at the viewport. Body overflow can
        // propagate there too when the root has visible overflow.
        const atViewport = ancestor === document.documentElement ||
          (ancestor === document.body && styleOf(document.documentElement).overflow === 'visible')
        if (hasClip && (!atViewport || paintContained || clamp)) {
          if (positioned && style.position === 'static') {
            return unsupported('out-of-flow text inside a clipping ancestor')
          }
          if ([style.borderTopLeftRadius, style.borderTopRightRadius,
            style.borderBottomLeftRadius, style.borderBottomRightRadius]
            .some(radius => /[1-9]/.test(radius))) {
            return unsupported('rounded clipping boundary')
          }
          if ((style.overflowX === 'clip' || style.overflowY === 'clip') &&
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
          if (clipX || paintContained) {
            left = Math.max(left, clipLeft)
            right = Math.min(right, clipRight)
          }
          if (clipY || paintContained) {
            top = Math.max(top, clipTop)
            bottom = Math.min(bottom, clipBottom)
          }
        }

        if (style.position === 'absolute' || style.position === 'fixed') positioned = true
      }

      for (const match of content.matchAll(/\S+/gu)) {
        range.setStart(node, match.index)
        range.setEnd(node, match.index + match[0].length)
        let hasFragment = false
        for (const rect of Array.from(range.getClientRects())) {
          if (rect.width <= 0 || rect.height <= 0) continue
          hasFragment = true
          fragments.push({ x: rect.x, y: rect.y, width: rect.width, height: rect.height })
          const line = lines.find(line => line.top < rect.bottom && rect.top < line.bottom)
          if (line) {
            line.top = Math.max(line.top, rect.top)
            line.bottom = Math.min(line.bottom, rect.bottom)
          } else {
            lines.push({ top: rect.top, bottom: rect.bottom })
          }
          if (rect.left < left || rect.top < top || rect.right > right || rect.bottom > bottom) {
            fullyVisible = false
          }
        }
        if (!hasFragment) fullyVisible = false
      }
    }

    return { text, fragments, line_count: lines.length, fully_visible: fullyVisible && fragments.length > 0 }
  }

  return Array.isArray(target) ? target.map(measure) : measure(target)
}
