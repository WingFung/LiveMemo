const assert = require('node:assert/strict')

module.exports = async function checkYears(browser, url) {
  const context = await browser.newContext({ locale: 'zh-CN', timezoneId: 'Asia/Tokyo', viewport: { width: 390, height: 844 } })
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(20000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const click = action => page.click('[data-a="' + action + '"]')
    const years = () => page.locator('.hero .year').allInnerTexts()
    const top = year => page.locator('#shows-' + year + ' .hero').evaluate(el => el.getBoundingClientRect().top)
    const checkPrimary = async year => {
      await page.waitForSelector('#shows-' + year + '.current-year')
      const primary = await page.locator('.hero .home-share').evaluateAll(buttons =>
        buttons.filter(button => button.querySelector('span').getClientRects().length)
          .map(button => +button.closest('.year-section').dataset.year))
      assert.deepEqual(primary, [year])
    }
    const back = async () => {
      await click('back')
      await page.waitForSelector('.year-section')
    }
    const checkShare = async (year, ids) => {
      await page.waitForSelector('#download[href]')
      assert.equal(await page.innerText('.share-year span'), String(year))
      assert.equal(await page.getAttribute('#download', 'download'), 'LiveMemo-' + year + '.jpg')
      assert.deepEqual(await page.evaluate(() => shareList().map(s => s.id)), ids)
      assert.equal(await page.evaluate(() => shareBlob.type), 'image/jpeg')
    }
    await page.clock.setFixedTime(new Date('2025-12-31T23:55:00+09:00'))
    await page.goto(url)
    await page.waitForFunction(() => navigator.serviceWorker.controller && readyOffline)
    await context.setOffline(true)
    await page.evaluate(async () => {
      const show = (id, start, artist, city = '上海', status = '已参加') => ({
        ...blank(), id, start, end: start, artist, city, title: '巡演', status,
      })
      db.year = 2025
      db.items = [
        show('a', '2023-09-01', '三月', '成都', '想去'),
        show('b', '2025-01-18', '夜航'),
        show('c', '2025-01-19', '夜航'),
        show('d', '2025-06-01', '白昼', '杭州'),
        show('e', '2026-02-01', '流星'),
        show('f', '2026-05-01', '星河', '杭州'),
        show('g', '2026-08-01', '蓝鲸', '杭州', '已取消'),
        show('h', '2026-10-01', '光年'),
        show('i', '2026-12-01', '小岛'),
      ]
      await save()
    })
    await page.reload()
    await page.waitForSelector('.year-section')
    assert.deepEqual(await years(), ['2026', '2025', '2023'])
    assert.deepEqual(await page.locator('.card').evaluateAll(els => els.map(e => e.dataset.a.split(':')[1])),
      ['i', 'h', 'g', 'f', 'e', 'd', 'b', 'a'])
    assert.deepEqual(await page.locator('#shows-2025 .home-counts span').allTextContents(), ['3 场演出', '2 组艺人'])
    await checkPrimary(2026)
    // A future show leads the wall, but new entries and the recap start in the local year.
    await click('recap')
    assert.equal(await page.innerText('.yearpick i'), '2025')
    assert.deepEqual(await page.locator('.recap-stats .metrics div').allTextContents(),
      ['3场演出', '2组艺人', '2地图座城市'])
    await click('add')
    await click('manual')
    await page.click('#pick-start')
    assert.equal(await page.inputValue('.date-nav select'), '2025')
    assert.equal(await page.getAttribute('.cal [aria-current="date"]', 'data-date'), '2025-12-31')
    await page.keyboard.press('Escape')
    await click('back')
    await page.waitForSelector('[data-a="manual"]')
    await click('home')
    assert.ok(await page.isHidden('#shows-2023 .home-share'))
    assert.ok(await page.isVisible('#shows-2025 .home-share svg'))
    assert.equal(await page.locator('#shows-2025 .home-share').evaluate(button =>
      getComputedStyle(button).backgroundColor), 'rgba(0, 0, 0, 0)')
    await page.evaluate(() => scrollTo(0, 250))
    assert.equal(await top(2026), 0)
    await page.evaluate(() => scrollTo(0, $('#shows-2025').offsetTop - 25))
    assert.ok(await top(2026) < 0)
    assert.ok(Math.abs(await top(2025) - 25) < 1)
    await checkPrimary(2025)
    await page.evaluate(() => scrollTo(0, 0))
    await checkPrimary(2026)
    await page.evaluate(() => scrollTo(0, $('#shows-2025').offsetTop + 65))
    await checkPrimary(2025)
    assert.equal(await top(2025), 0)
    const offset = await page.evaluate(() => scrollY)
    await page.click('#shows-2025 .home-share')
    await checkShare(2025, ['b', 'c', 'd'])
    await click('shareYears')
    assert.deepEqual(await page.locator('dialog .choices button').allInnerTexts(), ['2026', '2025'])
    await click('shareYear:2026')
    await checkShare(2026, ['e', 'f', 'h', 'i'])
    await click('archiveYear')
    await page.waitForFunction(() => !busy && db.recaps[2026])
    assert.deepEqual(await page.evaluate(() => Object.keys(db.recaps)), ['2026'])
    await back()
    assert.equal(await page.evaluate(() => scrollY), offset)
    await checkPrimary(2025)
    // Local midnight has passed while UTC and the sticky header still show 2025.
    await page.clock.setFixedTime(new Date('2026-01-01T00:05:00+09:00'))
    await click('recap')
    assert.equal(await page.innerText('.yearpick i'), '2026')
    await click('years')
    await click('year:2025')
    await page.waitForFunction(() => !busy && !modal.open)
    assert.equal(await page.innerText('.yearpick i'), '2025')
    await page.click('.recap-stats .home-share')
    await checkShare(2025, ['b', 'c', 'd'])
    await click('formatDesign')
    assert.equal(await page.innerText('.wall-footer-head small'), '3 场演出 · 2 组艺人 · 2 座城市')
    await click('formatCancel')
    await checkShare(2025, ['b', 'c', 'd'])
    await page.goBack()
    await page.goBack()
    await page.waitForSelector('#shows-2025')
    await page.click('#shows-2025 .yearpick')
    await click('year:2023')
    await page.waitForFunction(() => !busy && !modal.open)
    assert.ok(Math.abs(await top(2023)) < 1)
    await checkPrimary(2023)
    assert.ok(await page.isDisabled('#shows-2023 .home-share'))
    assert.deepEqual(await years(), ['2026', '2025', '2023'])
    await page.click('#shows-2023 .yearpick')
    await click('year:2024')
    await page.waitForFunction(() => !busy && !modal.open)
    assert.deepEqual(await years(), ['2026', '2025', '2024', '2023'])
    await click('add')
    assert.equal(await page.evaluate(() => db.year), 2026)
    await click('paste')
    await page.fill('#text', '2.18 乐队《春天》成都（日场）\n2027-08-07 Kenshi Yonezu Live 日本武道馆')
    await click('parse')
    await page.waitForSelector('.review-summary')
    assert.deepEqual(await page.evaluate(() => review.map(r => r.s?.start)), ['2026-02-18', '2027-08-07'])
    await page.goBack()
    await page.goBack()
    await page.waitForSelector('nav')
    await click('home')
    const cardIds = () => page.locator('.card').evaluateAll(els => els.map(el => el.dataset.a.split(':')[1]))
    const apply = async () => {
      await click('apply')
      await page.waitForFunction(() => !busy && !modal.open)
    }
    await click('filter')
    assert.equal(await page.getAttribute('[data-a="order:desc"]', 'aria-pressed'), 'true')
    await click('order:asc')
    await click('close')
    assert.deepEqual(await years(), ['2026', '2025', '2023'])
    await click('filter')
    await click('order:asc')
    await click('pick:city:上海')
    assert.equal(await page.getAttribute('[data-a="order:asc"]', 'aria-pressed'), 'true')
    await apply()
    assert.deepEqual(await years(), ['2025', '2026'])
    assert.deepEqual(await cardIds(), ['b', 'e', 'h', 'i'])
    await click('clear')
    assert.deepEqual(await years(), ['2023', '2025', '2026'])
    assert.deepEqual(await cardIds(), ['a', 'b', 'd', 'e', 'f', 'g', 'h', 'i'])
    await page.reload()
    await page.waitForSelector('.year-section')
    assert.deepEqual(await years(), ['2023', '2025', '2026'])
    await checkPrimary(2023)
    const checkGrid = async columns => {
      const active = page.locator('.home-head .switch .on[aria-pressed=true]')
      assert.equal(await active.getAttribute('data-a'), 'grid:' + columns)
      assert.equal(await page.locator('.home-head .switch [aria-pressed=false]').count(), 1)
      assert.equal(await page.locator('.wall.dense').count(), columns === 4 ? 3 : 0)
    }
    await checkGrid(2)
    await click('grid:4')
    await page.waitForSelector('.wall.dense')
    await checkGrid(4)
    await click('grid:4')
    await page.waitForFunction(() => !busy)
    await checkGrid(4)
    assert.deepEqual(await cardIds(), ['a', 'b', 'd', 'e', 'f', 'g', 'h', 'i'])
    const runDates = () => page.locator('#shows-2025 .grid-date').allTextContents()
    assert.deepEqual(await runDates(), ['01.18–19', '06.01'])
    // Cross-month ranges must fit a compact cell, including at the ten-column breakpoint.
    for (const width of [320, 375, 390, 630, 890]) {
      await page.setViewportSize({ width, height: 844 })
      const range = await page.evaluate(() => {
        const show = { ...find('b'), start: '2025-01-31', end: '2025-02-02' }
        const wall = $('#shows-2025 .wall')
        wall.insertAdjacentHTML('beforeend', homeCard(show))
        const card = wall.lastElementChild
        const date = card.querySelector('.grid-date')
        const result = [date.textContent, date.scrollWidth <= date.clientWidth, card.scrollWidth <= card.clientWidth]
        card.remove()
        return result
      })
      assert.deepEqual(range, ['01.31–02.02', true, true], 'date range at ' + width)
    }
    await page.setViewportSize({ width: 390, height: 844 })
    await click('filter')
    assert.equal(await page.getAttribute('[data-a="grouping:merged"]', 'aria-pressed'), 'true')
    await click('grouping:separate')
    await click('close')
    assert.deepEqual(await runDates(), ['01.18–19', '06.01'])
    await click('filter')
    await click('grouping:separate')
    await click('pick:city:上海')
    await apply()
    assert.deepEqual(await runDates(), ['01.18', '01.19'])
    await click('clear')
    await page.reload()
    await page.waitForSelector('.wall.dense')
    await checkGrid(4)
    assert.deepEqual(await runDates(), ['01.18', '01.19', '06.01'])
    assert.deepEqual(await page.locator('#shows-2025 .home-counts span').allTextContents(), ['3 场演出', '2 组艺人'])
    await click('detail:c')
    assert.equal(await page.innerText('.daytabs .active'), 'DAY 2　01.19')
    await back()
    await click('grid:2')
    await page.waitForSelector('.wall:not(.dense)')
    await checkGrid(2)
    assert.deepEqual(await cardIds(), ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i'])
    await click('filter')
    assert.equal(await page.getAttribute('[data-a="order:asc"]', 'aria-pressed'), 'true')
    assert.equal(await page.getAttribute('[data-a="grouping:separate"]', 'aria-pressed'), 'true')
    await click('order:desc')
    await click('grouping:merged')
    await apply()
    assert.deepEqual(await years(), ['2026', '2025', '2023'])
    assert.deepEqual(await cardIds(), ['i', 'h', 'g', 'f', 'e', 'd', 'b', 'a'])
    await click('grid:4')
    await page.waitForFunction(() => !busy && !modal.open)
    assert.equal(await page.locator('.wall.dense').count(), 3)
    await checkPrimary(2026)
    // The subdued icon still shares its own year, even before it reaches the top.
    await page.click('#shows-2025 .home-share')
    await checkShare(2025, ['b', 'c', 'd'])
    await back()
    await checkPrimary(2026)
    await click('filter')
    assert.ok(await page.isVisible('[data-a="pick:city:成都"]'))
    await click('pick:city:上海')
    await click('apply')
    assert.deepEqual(await years(), ['2026', '2025'])
    await page.click('#shows-2026 .home-share')
    await checkShare(2026, ['e', 'h', 'i'])
    await click('shareYears')
    await click('shareYear:2025')
    await checkShare(2025, ['b', 'c'])
    await back()
    await click('clear')
    await click('detail:d')
    await page.click('[data-a="single:d"]')
    await page.waitForSelector('#download[href]')
    assert.deepEqual(await page.evaluate(() => shareList().map(s => s.id)), ['d'])
    assert.equal(await page.locator('.share-year').count(), 0)
    // Check the longer localized annual titles with a year selector at phone widths.
    for (const width of [320, 360, 390]) {
      await page.setViewportSize({ width, height: 720 })
      const overflow = await page.evaluate(() => {
        prepareShare = () => {}
        const errors = []
        for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
          LiveMemoI18n.setLocale(locale)
          for (const props of [{}, { ids: ['d'] }]) {
            go('share', { year: 2025, shareFilters: {}, ...props }, true)
            const title = $('.share-year').getBoundingClientRect()
            if (title.left < $('.top .icon').getBoundingClientRect().right ||
                title.right > $('.format-open').getBoundingClientRect().left) errors.push(locale)
          }
        }
        return errors
      })
      assert.deepEqual(overflow, [], 'share title at ' + width)
    }
    assert.deepEqual(errors, [])
    console.log('Offline multi-year wall, sticky handoff, jumps, filtering and yearly exports passed')
  } finally {
    await context.close()
  }
}
