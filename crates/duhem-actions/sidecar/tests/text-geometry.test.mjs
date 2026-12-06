import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chromium, webkit } from 'playwright'
import { measureTextGeometry } from '../text-geometry.mjs'

const smallClip = 'width:16px;height:4px;overflow:hidden'
const fixed = '<div id="label" style="position:fixed;top:48px;left:48px">Fixed bar</div>'
const absolute = '<div id="label" style="position:absolute;top:48px;left:48px">Absolute bar</div>'

for (const engine of [chromium, webkit]) {
  test(`${engine.name()} text geometry`, async t => {
    const browser = await engine.launch()
    t.after(() => browser.close())
    const page = await browser.newPage()
    const measure = () => page.locator('#label').evaluate(measureTextGeometry)
    const html = (body, css = '') => `<!doctype html><style>body{margin:0;padding-top:12px;font:24px Arial}${css}</style>${body}`

    await t.test('positioned text follows its containing block', async () => {
      const cases = [
        ['viewport fixed escapes relative overflow', `<div style="position:relative;${smallClip}">${fixed}</div>`, '', true],
        ['fixed with propagated body overflow', fixed, 'body{width:16px;overflow-x:hidden}', true],
        ['fixed with root and body overflow', fixed, 'html,body{width:16px;overflow-x:hidden}', true],
        ['body containment keeps its overflow clip', fixed, `body{contain:layout;${smallClip}}`, false],
        ['fixed escapes rounded overflow', `<div style="position:relative;border-radius:8px;${smallClip}">${fixed}</div>`, '', true],
        ['fixed escapes an absolute ancestor and its clip', `<div style="position:absolute;${smallClip}">${fixed}</div>`, '', true],
        ['fixed is clipped by layout containment', `<div style="contain:layout;${smallClip}">${fixed}</div>`, '', false],
        ['fixed fits inside overflow above its containing block', `<div style="width:300px;height:150px;overflow:hidden"><div style="contain:layout">${fixed}</div></div>`, '', true],
        ['fixed uses an ancestor with will-change', `<div style="will-change:transform;${smallClip}">${fixed}</div>`, '', false],
        ['absolute escapes overflow below its containing block', `<div style="position:relative"><div style="${smallClip}">${absolute}</div></div>`, '', true],
        ['absolute is clipped at its containing block', `<div style="position:relative;${smallClip}">${absolute}</div>`, '', false],
        ['absolute is clipped above its containing block', `<div style="${smallClip}"><div style="position:relative">${absolute}</div></div>`, '', false],
        ['fixed is clipped by the viewport', fixed, '#label{top:-48px!important}', false],
      ]
      for (const [name, body, css, visible] of cases) {
        await page.setContent(html(body, css))
        const result = await measure()
        assert.equal(result.unsupported, undefined, name)
        assert.equal(result.fully_visible, visible, name)
        assert.ok(result.fragments.length > 0, name)
        const hitLabel = await page.evaluate(({ x, y, width, height }) =>
          document.elementFromPoint(x + width / 2, y + height / 2)?.id === 'label',
        result.fragments[0])
        assert.equal(hitLabel, visible, name)
      }
    })

    await t.test('line count groups mixed inline heights and preserves wrapping', async () => {
      const mixed = '<sup style="font-size:10px;vertical-align:12px">S</sup>Home<sub style="font-size:10px;vertical-align:-12px">D</sub>'
      const cases = [
        [`<div id="label">${mixed}</div>`, 1],
        [`<div id="label">${mixed}<br>${mixed}</div>`, 2],
        ['<div id="label" style="width:80px;line-height:18px">Home Home</div>', 2],
      ]
      for (const [body, count] of cases) {
        await page.setContent(html(body))
        const result = await measure()
        assert.equal(result.unsupported, undefined, body)
        assert.equal(result.fully_visible, true, body)
        assert.equal(result.line_count, count, body)
      }
    })

    await t.test('reports unsupported clipping and shadow trees', async () => {
      await page.setContent(html(`<div style="${smallClip}"><div style="contain:layout">${fixed}</div></div>`))
      assert.equal((await measure()).unsupported, 'browser-dependent overflow above the containing block')
      await page.setContent(html(`<div style="border-radius:8px;${smallClip}"><span id="label">Rounded clip</span></div>`))
      assert.equal((await measure()).unsupported, 'rounded clipping boundary')
      await page.setContent(html('<div id="host"></div>'))
      await page.locator('#host').evaluate(host => {
        host.attachShadow({ mode: 'open' }).innerHTML = '<span id="label">Shadow text</span>'
      })
      const result = await measure()
      assert.equal(result.unsupported, 'shadow tree')
      assert.equal(result.fully_visible, false)
    })

    await t.test('detects a clipped line when the clamp sizes the box', async () => {
      await page.setContent(html('<div id="label" style="display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:1;overflow:hidden">Home<br>More</div>'))
      const result = await measure()
      assert.equal(result.unsupported, undefined)
      assert.equal(result.fully_visible, false)
    })
  })
}
