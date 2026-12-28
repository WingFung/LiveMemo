const assert = require('node:assert/strict')

module.exports = async function checkSingleShare(browser, url) {
  const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: 390, height: 844 } })
  try {
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    page.setDefaultTimeout(10000)
    const click = action => page.locator('[data-a="' + action + '"]').first().click()
    const ready = () => page.waitForSelector('#download[href]')
    const choose = (key, value) => click('formatChoice:' + key + ':' + value)
    const checkImage = async (width, ground, paper) => {
      await page.waitForSelector('#print[src]')
      const result = await page.evaluate(async () => {
        const image = $('#print')
        await image.decode()
        const canvas = document.createElement('canvas')
        const ctx = canvas.getContext('2d')
        // Sample the margin and the ticket stock outside the caption.
        const sample = pos => {
          const n = pos * image.naturalWidth / 1080
          ctx.drawImage(image, n, n, 1, 1, 0, 0, 1, 1)
          return Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3))
        }
        return [image.naturalWidth, shareBlob.type, sample(10), sample(55)]
      })
      assert.equal(result[0], width)
      assert.equal(result[1], 'image/jpeg')
      for (const [actual, expected] of [[result[2], ground], [result[3], paper]]) {
        if (!expected) continue
        const rgb = expected.slice(1).match(/../g).map(hex => parseInt(hex, 16))
        assert.ok(actual.every((v, i) => Math.abs(v - rgb[i]) <= 3), actual + ' vs ' + expected)
      }
    }
    await page.goto(url)
    await page.waitForFunction(() => navigator.serviceWorker.controller && readyOffline)
    await context.setOffline(true)
    await page.evaluate(async () => {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 180
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#1783bd'
      ctx.fillRect(0, 0, 180, 180)
      storedMedia.set('poster', await new Promise(resolve => canvas.toBlob(resolve)))
      db.year = 2026
      db.items = [{ ...blank(), id: 'solo', art: 'poster', status: '已参加', start: '2026-09-12',
        end: '2026-09-12', artist: 'Echo', city: 'Tokyo', title: 'Daylight' }]
      db.options.typography = { print: { palette: 'forest', face: 'book', size: 112 } }
      await save()
      go('detail', { id: 'solo' })
    })
    await click('single:solo')
    await ready()
    assert.equal(await page.locator('.template-strip button svg').count(), 3)
    assert.equal(await page.locator('.template-strip img').count(), 0)
    for (const [layout, option, value, ground] of [
      ['print', 'frame', 'wide', '#172438'],
      ['stub', 'tear', 'dotted', '#1f4741'],
      ['type', 'align', 'center', '#f8f2df'],
    ]) {
      await click('layout:' + layout)
      await click('formatDesign')
      await choose(option, value)
      await choose('ground', ground)
      const stock = layout === 'stub' ? '#1d3460' : null
      if (stock) await choose('stock', stock)
      await page.locator('[data-color=accent]').fill('#12897a')
      await checkImage(1080, ground, stock)
      await click('formatApply')
      await ready()
      await checkImage(2160, ground, stock)
      const saved = await page.evaluate(layout => posterStyle(layout), layout)
      assert.equal(saved[option], value)
      assert.equal(saved.accent, '#12897a')
      if (layout === 'print') {
        assert.equal(saved.palette, 'forest')
        assert.equal(saved.face, 'book')
        assert.equal(saved.size, 112)
      }
      await click('formatDesign')
      await click('formatReset')
      assert.equal(await page.evaluate(() => view.format.ground), 'auto')
      await click('formatCancel')
      await ready()
      assert.deepEqual(await page.evaluate(layout => posterStyle(layout), layout), saved)
    }
    await page.reload()
    await page.waitForSelector('nav')
    assert.deepEqual(await page.evaluate(() => [posterStyle('print').frame, posterStyle('stub').tear,
      posterStyle('type').align]), ['wide', 'dotted', 'center'])
    assert.deepEqual(errors, [])
    console.log('Offline single-show icons, style previews, JPGs and saved preferences passed')
  } finally {
    await context.close()
  }
}
