const assert = require('node:assert/strict')

module.exports = async function checkWall(browser, url) {
  const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: 390, height: 844 } })
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(10000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    const click = action => page.locator('[data-a="' + action + '"]').first().click()
    const checkWall = async (ids, draft = false) => {
      await page.waitForSelector(draft ? '#print[src]' : '#download[href]')
      const tiles = await page.locator('.wall-paper [data-a^="editTile:"]').evaluateAll(els =>
        els.map(el => el.dataset.a.split(':')[1]))
      assert.deepEqual(tiles, ids)
      const result = await page.evaluate(async () => {
        const image = $('#print')
        await image.decode()
        return [image.naturalWidth, image.naturalHeight, shareBlob.type, $('#download')?.href === image.src]
      })
      assert.deepEqual([result[0], result[2], result[3]], [draft ? 1080 : 2160, 'image/jpeg', !draft])
      return result[1]
    }
    await page.goto(url)
    await page.waitForFunction(() => navigator.serviceWorker.controller && readyOffline)
    await context.setOffline(true)
    await page.evaluate(async () => {
      db.year = 2026
      db.items = ['03-31', '04-01', '05-01'].map((day, i) => ({
        ...blank(), id: 'show' + i, artist: '夜航', title: '巡演', city: '上海',
        start: '2026-' + day, end: '2026-' + day, status: '已参加',
      }))
      await save()
      render()
    })
    const merged = ['show0', 'show2']
    const separate = ['show0', 'show1', 'show2']
    await click('share')
    const height = await checkWall(merged)
    await click('formatStart')
    await click('formatChoice:grouping:separate')
    await checkWall(separate, true)
    await click('formatCancel')
    await checkWall(merged)
    await click('formatStart')
    await click('formatChoice:grouping:separate')
    await click('formatApply')
    assert.ok(await checkWall(separate) > height)
    assert.deepEqual(await page.evaluate(() => [homeGrouping(), db.options.typography, ledger.changes]),
      ['merged', undefined, 0])
    await click('covers')
    assert.equal(await page.locator('.wall-mini').count(), 3)
    await click('close')
    await click('editTile:show1')
    assert.match(await page.innerText('.crop-title'), /04\.01/)
    await click('close')
    await click('labels')
    assert.equal(await page.locator('#labels input[name]').count(), 3)
    await page.fill('#labels [name=show1]', '第二天')
    await page.check('#labels [data-sync=journal]')
    await page.click('#labels button.primary')
    await checkWall(separate)
    assert.deepEqual(await page.evaluate(() => db.items.map(s => [shareAlias(s, 'wall'), shareAlias(s, 'journal')])),
      [['', '第二天'], ['第二天', '第二天'], ['', '']])
    await click('layout:tickets')
    await click('layout:wall')
    await checkWall(separate)
    await click('back')
    await page.waitForSelector('.wall')
    await click('filter')
    await click('grouping:separate')
    await click('apply')
    await page.waitForFunction(() => !busy && !modal.open)
    await click('share')
    await checkWall(separate)
    await click('formatStart')
    await click('formatChoice:grouping:merged')
    await click('formatChoice:size:112')
    await click('formatApply')
    await checkWall(merged)
    assert.deepEqual(await page.evaluate(() => [homeGrouping(), posterStyle('wall').size]), ['separate', 112])
    await click('back')
    await page.waitForSelector('.wall')
    assert.equal(await page.locator('.card').count(), 3)
    await click('share')
    await checkWall(separate)
    assert.deepEqual(errors, [])
    console.log('Offline wall grouping, previews, JPGs, covers, names and per-share overrides passed')
  } finally {
    await context.close()
  }
}
