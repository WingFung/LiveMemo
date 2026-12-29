const assert = require('node:assert/strict')

module.exports = async function checkDates(browser, url) {
  const context = await browser.newContext({ locale: 'zh-CN', timezoneId: 'Asia/Tokyo',
    viewport: { width: 390, height: 844 } })
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(7000)
    const errors = []
    page.on('pageerror', e => errors.push(e.message))
    await page.clock.setFixedTime(new Date('2026-12-01T08:30:00+09:00'))
    await page.goto(url)
    await page.waitForFunction(() => navigator.serviceWorker.controller && readyOffline)
    await context.setOffline(true)
    const click = a => page.click('[data-a="' + a + '"]')
    const pick = day => page.click('.cal [data-date="' + day + '"]')
    const adjust = () => page.click('[data-a^="adjustDates:"]')
    const save = async () => {
      await page.click('#saveDates')
      await page.waitForSelector('dialog', { state: 'hidden' })
    }
    const expected = ['26','27','29','30','31'].map(d => '2026-12-' + d)
    await click('manual')
    await page.selectOption('[name=type]', '音乐节')
    await page.fill('[name=artist]', 'COUNTDOWN JAPAN 26/27')
    await page.fill('[name=city]', '千葉')
    await page.click('#pick-start')
    await pick(expected[0])
    await pick(expected[4])
    assert.equal(await page.locator('.date-chips button').count(), 6)
    await pick('2026-12-28')
    await page.click('#applyDates')
    assert.match(await page.innerText('#pick-start'), /12.26–27、12.29–31 · 5 场/)
    await page.click('#pick-start')
    await page.click('[data-remove="2026-12-27"]')
    await page.keyboard.press('Escape')
    await page.click('#editor button.primary')
    await page.waitForSelector('.daytabs')
    assert.deepEqual(await page.evaluate(() => db.items.map(s => s.start)), expected)
    assert.deepEqual(await page.evaluate(() => {
      verifyState(db)
      return [homeCards(db.items).length, shareGroups(db.items, 'wall').length,
        shareGroups(db.items, 'tickets').length, dates(homeCards(db.items)[0]),
        dueTickets('2026-12-28').map(s => s.start), db.items.some(s => 'selectedDates' in s)]
    }), [1, 1, 5, expected, expected.slice(0, 2), false])
    assert.equal(await page.locator('.daytabs button').count(), 5)
    await page.click('.daytabs button:nth-child(3)')
    assert.equal(await page.evaluate(() => find(view.id).start), expected[2])
    const retained = await page.evaluate(async () => {
      Object.assign(find(view.id), { seat: 'B22', rating: 5, note: 'Keep', picks: ['Echo'], status: '已参加' })
      await save()
      return structuredClone(db.items)
    })
    await adjust()
    await pick('2026-12-28')
    await page.click('#applyDates')
    await save()
    assert.equal(await page.locator('.daytabs button').count(), 6)
    await page.evaluate(async () => {
      const extra = db.items[2]
      if (extra.seat || extra.note || extra.rating || extra.picks.length) throw Error('Copied a memory')
      extra.note = 'Archive'
      await save()
    })
    await adjust()
    await pick('2026-12-28')
    await page.click('#applyDates')
    await click('close')
    assert.equal(await page.evaluate(() => db.items.length), 6)
    await adjust()
    await pick('2026-12-28')
    await page.click('#applyDates')
    await save()
    await page.reload()
    await page.waitForSelector('.wall')
    assert.deepEqual(await page.evaluate(() => {
      verifyState(db)
      return [db.items, db.trash[0].note, db.trash[0].start]
    }), [retained, 'Archive', '2026-12-28'])
    assert.equal(await page.locator('.card').count(), 1)
    assert.equal(await page.innerText('.caption .red'), '12.26–27、12.29–31')
    await click('calendar')
    assert.equal(await page.locator('.cal .event').count(), 5)
    assert.equal(await page.locator('[data-a="day:2026-12-28"]').count(), 0)
    await click('recap')
    assert.equal(await page.locator('.recap-stats .metrics div').first().textContent(), '5场演出')
    await page.clock.setFixedTime(new Date('2026-12-31T10:00:00+09:00'))
    await click('add')
    await click('manual')
    await page.fill('[name=artist]', 'Echo')
    await page.fill('[name=city]', 'Tokyo')
    await page.click('#pick-start')
    await pick('2026-12-31')
    await page.click('.date-nav button:last-child')
    await pick('2027-01-02')
    await pick('2027-01-01')
    await page.click('#applyDates')
    await page.click('#editor button.primary')
    await page.waitForSelector('.daytabs')
    assert.deepEqual(await page.evaluate(() => showDays(find(view.id)).map(s => s.status)), ['已参加','已购票'])
    await page.click('.daytabs button:nth-child(2)')
    assert.deepEqual(await page.evaluate(() => [db.year, find(view.id).start, showDays(find(view.id)).length]),
      [2027, '2027-01-02', 2])
    assert.deepEqual(await page.evaluate(() =>
      readList('COUNTDOWN JAPAN 26/27 東京 12.26–27、12.29–31').map(row => row.s.start)),
      expected.map(d => d.replace('2026', '2027')))
    assert.deepEqual(errors, [])
    console.log('Offline date selection, group edits, history, calendar gaps and New Year passed')
  } finally { await context.close() }
}
