const assert = require('node:assert/strict')

module.exports = async function checkReminders(browser, url) {
  const context = await browser.newContext({
    locale: 'zh-CN', timezoneId: 'Asia/Tokyo', viewport: { width: 320, height: 568 },
  })
  try {
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    const date = day => page.clock.setFixedTime(new Date(day + 'T00:05:00+09:00'))
    const resume = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    const reload = async () => {
      await page.reload()
      await page.waitForSelector('nav')
    }
    const tickets = () => page.locator('dialog[open] [data-ticket]').evaluateAll(
      controls => controls.map(el => el.dataset.ticket))
    const click = action => page.click('[data-a="' + action + '"]')
    const listed = (checked = false) => page.locator(checked ? '.ticket-pick:checked' : '.ticket-pick')
      .evaluateAll(inputs => inputs.map(input => input.value))
    const update = async (id, status) => {
      const selector = 'dialog[open] [data-ticket="' + id + '"]'
      await page.selectOption(selector, status)
      await page.waitForSelector(selector, { state: 'detached' })
    }

    await date('2026-12-31')
    await page.goto(url)
    await page.waitForFunction(() => navigator.serviceWorker.controller && readyOffline)
    await context.setOffline(true)
    assert.equal(await page.isVisible('dialog'), false)
    await page.evaluate(async () => {
      const show = (id, start, status = '已购票', slot = '') => ({
        ...blank(), id, artist: 'Echo <Live>', title: 'Blue', city: 'Tokyo',
        venue: 'Hall', seat: 'B12', start, end: start, status, slot,
      })
      db.year = 2024
      storedMedia.set('poster', await (await fetch('icon-pine-192.png')).blob())
      db.items = [
        { ...show('older', '2025-07-30'), venue: '' },
        show('later', '2027-01-01'),
        show('evening', '2026-12-31', '已购票', '夜场'),
        { ...show('day', '2026-12-31', '已购票', '日场'), art: 'poster' },
        show('past', '2026-12-30'),
        { ...show('venue', '2024-11-10', '已参加'), venue: '' },
        ...statuses.filter(v => v !== '已购票').map((v, i) => show('other' + i, '2026-12-31', v)),
      ]
      db.trash = [{ ...show('deleted', '2026-12-31'), deleted: Date.now() }]
      await save()
    })
    await reload()
    assert.deepEqual(await tickets(), ['day'])
    assert.match(await page.innerText('.ticket-more'), /全部 4 场/)
    assert.equal(await page.innerText('#reminderTitle'), '今日演出')
    const first = page.locator('.reminder-ticket').first()
    for (const field of ['Echo <Live>', 'Blue', 'Tokyo', 'Hall', '日场', 'B12', '2026/12/31'])
      assert.ok((await first.innerText()).includes(field), field)
    await first.locator('img').evaluate(img => img.decode())
    assert.equal(await page.evaluate(() => modal.scrollWidth > modal.clientWidth), false)
    await click('todo:status')
    assert.deepEqual(await listed(), ['day', 'evening', 'past', 'older'])
    assert.ok(await page.isDisabled('[data-a=batchStatus]'))
    await click('pickTickets:all')
    assert.deepEqual(await listed(true), await listed())
    await click('pickTickets:clear')
    assert.deepEqual(await listed(true), [])
    await page.check('.ticket-pick[value=past]')
    await click('reviewTab:venue')
    assert.equal(await page.locator('main .mini').count(), 1)
    assert.equal(await page.locator('main .mini').getAttribute('data-a'), 'detail:venue')
    await click('reviewTab:status')
    assert.deepEqual(await listed(true), ['past'])
    await click('pickTickets:past')
    assert.deepEqual(await listed(true), ['past', 'older'])
    await click('detail:past')
    await page.waitForSelector('main.detail')
    await page.goBack()
    assert.deepEqual(await listed(true), ['past', 'older'])
    await click('batchStatus')
    await page.selectOption('#ticketStatus', '未参加')
    await page.click('dialog .plain')
    assert.deepEqual(await listed(), ['day', 'evening', 'past', 'older'])
    assert.deepEqual(await listed(true), ['past', 'older'])
    const before = await page.evaluate(() => [ledger.changes, ledger.revision, ledger.history.length])
    await click('batchStatus')
    await page.selectOption('#ticketStatus', '未参加')
    await click('applyStatus')
    await page.waitForSelector('dialog', { state: 'hidden' })
    assert.deepEqual(await listed(), ['day', 'evening'])
    assert.deepEqual(await listed(true), [])
    assert.deepEqual(await page.evaluate(() => [ledger.changes, ledger.revision, ledger.history.length]),
      [before[0] + 2, before[1] + 1, before[2] + 1])
    assert.deepEqual(await page.evaluate(() => ledger.history[0].data.items.slice(0, 5).map(s => s.status)),
      Array(5).fill('已购票'))
    await reload()
    await resume()
    assert.equal(await page.isVisible('dialog'), false)
    await click('me')
    assert.equal(await page.innerText('[data-a=todo] small'), '3 场')
    await click('todo')
    assert.deepEqual(await listed(), ['day', 'evening'])
    await page.goBack()
    await click('home')
    await click('reminders')
    await first.locator('.ticket-detail').click()
    await page.waitForSelector('main.detail')
    assert.equal(await page.evaluate(() => view.id), 'day')
    await page.goBack()
    await click('reminders')
    await update('day', '已参加')
    assert.equal(await page.isVisible('dialog'), false)
    assert.equal(await page.evaluate(() => ledger.history[0].data.items.find(s => s.id === 'day').status), '已购票')
    await click('reminders')
    assert.deepEqual(await tickets(), ['evening'])
    assert.equal(await page.locator('.ticket-more').count(), 0)

    // Midnight with the dialog still open. The date comes from the device, not UTC.
    await date('2027-01-01')
    await resume()
    assert.deepEqual(await tickets(), ['later'])
    await update('later', '已延期')
    await click('reminders')
    assert.deepEqual(await tickets(), ['evening'])
    assert.match(await page.innerText('dialog'), /日期已过/)
    await page.keyboard.press('Escape')
    await reload()
    assert.equal(await page.isVisible('dialog'), false)
    assert.deepEqual(await page.evaluate(() => db.items.slice(0, 5).map(s => s.status)),
      ['未参加', '已延期', '已购票', '已参加', '未参加'])
    assert.equal(await page.evaluate(() => db.year), 2024)

    // A reminder must never replace an unsaved form on resume.
    await page.click('nav [data-a=add]')
    await page.click('[data-a=manual]')
    await page.fill('[name=artist]', 'Draft')
    await date('2027-01-02')
    await resume()
    assert.equal(await page.isVisible('dialog'), false)
    assert.equal(await page.inputValue('[name=artist]'), 'Draft')
    await page.goBack()
    await page.goBack()
    await page.waitForSelector('dialog[open]')
    assert.deepEqual(await tickets(), ['evening'])
    await update('evening', '已参加')
    assert.equal(await page.isVisible('dialog'), false)
    await date('2027-01-03')
    await reload()
    assert.equal(await page.isVisible('dialog'), false)
    assert.equal(await page.locator('[data-a=reminders]').count(), 0)
    await click('me')
    await click('todo')
    assert.equal(await page.locator('main .mini').getAttribute('data-a'), 'detail:venue')
    await click('reviewTab:status')
    assert.match(await page.innerText('#ticketReview'), /暂无/)
    // The current-year venue check can overlap a cross-year status check.
    await page.evaluate(async () => {
      find('venue').status = '已购票'
      db.items.push({ ...find('day'), id: 'tomorrow', start: '2027-01-04', end: '2027-01-04', status: '已购票' })
      await save()
    })
    await page.goBack()
    assert.equal(await page.innerText('[data-a=todo] small'), '1 场')
    await click('todo')
    await click('pickTickets:all')
    await date('2027-01-04')
    await resume()
    assert.deepEqual(await listed(), ['tomorrow', 'venue'])
    assert.deepEqual(await listed(true), ['venue'])
    assert.equal(await page.isVisible('dialog'), false)
    await page.goBack()
    assert.equal(await page.innerText('[data-a=todo] small'), '2 场')
    await date('2027-01-05')
    await resume()
    assert.deepEqual(await tickets(), ['tomorrow'])
    await click('todo:status')
    await click('pickTickets:all')
    await click('batchStatus')
    await click('applyStatus')
    await page.waitForSelector('#ticketReview.empty')
    assert.equal(await page.evaluate(() => find('venue').status), '已参加')
    assert.deepEqual(errors, [])
    console.log('Offline reminders, batch updates, venue checks, midnight and draft protection passed')
  } finally {
    await context.close()
  }
}
