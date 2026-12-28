// Requires Playwright and Chrome. Run with node tests/browser/offline.cjs.
const assert = require('node:assert/strict')
const checkWall = require('./wall.cjs')
const checkYears = require('./years.cjs')
const checkSingleShare = require('./single.cjs')
const checkReminders = require('./reminders.cjs')
const narrowLayout = require('./narrow.cjs')
const { chromium } = require('playwright')
const { createServer } = require('node:http')
const { readFileSync } = require('node:fs')
const { join, extname } = require('node:path')
const { once } = require('node:events')
const root = join(__dirname, '..', '..')
const types = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' }
const server = createServer((req, res) => {
  const file = req.url === '/' ? 'index.html' : req.url.slice(1)
  if (!/^[\w.-]+$/.test(file) || !types[extname(file)]) return res.writeHead(404).end()
  res.setHeader('Content-Type', types[extname(file)] + '; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  res.end(readFileSync(join(root, file)))
})
const labels = { 'zh-CN': '现场', 'zh-TW': '現場', en: 'Shows', ja: 'ライブ', ko: '공연' }
async function pickDate(page, key, iso) {
  await page.click('#pick-' + key)
  const selects = page.locator('dialog .date-nav select')
  await selects.nth(0).selectOption(iso.slice(0, 4))
  await selects.nth(1).selectOption(String(+iso.slice(5, 7)))
  await page.click('dialog .cal [data-date="' + iso + '"]')
  assert.equal(await page.inputValue('[name=' + key + ']'), iso)
}
async function checkDateField(page, lang) {
  const [placeholder, selected, monday, today] = {
    en: ['MM/DD/YYYY', '02/29/2028', 'Mon', 'Today'],
    ko: ['연. 월. 일', '2028. 02. 29', '월', '오늘'],
    ja: ['年/月/日', '2028/02/29', '月', '今日'],
    'zh-CN': ['年/月/日', '2028/02/29', '一', '今天'],
    'zh-TW': ['年/月/日', '2028/02/29', '一', '今天'],
  }[lang]
  await page.setViewportSize({width:320,height:680})
  await page.click('[data-a=manual]')
  const start = page.locator('#pick-start')
  const end = page.locator('#pick-end')
  const checkPosition = async text => {
    assert.equal(await start.innerText(), text)
    for (const focus of [false, true]) {
      if (focus) await start.focus()
      else await start.blur()
      const geometry = await start.evaluate(button => {
        const box = button.getBoundingClientRect()
        const label = button.querySelector('span').getBoundingClientRect()
        return [label.left - box.left, label.top + label.height / 2 - box.top - box.height / 2, box.right - label.right]
      })
      assert.ok(geometry[0] === 13 && Math.abs(geometry[1]) <= 1 && geometry[2] >= 0, lang + ' ' + geometry)
    }
  }
  await checkPosition(placeholder)
  assert.ok(await end.isDisabled())
  await pickDate(page, 'start', '2028-02-29')
  await checkPosition(selected)
  assert.equal(await page.inputValue('[name=end]'), '')
  await end.click()
  assert.equal(await page.locator('.date-picker small').first().innerText(), monday)
  assert.equal(await page.locator('.date-picker .pill').last().innerText(), today)
  assert.ok(await page.isDisabled('.cal [data-date="2028-02-28"]'))
  await page.click('.date-nav button:last-child')
  await page.click('.cal [data-date="2028-03-01"]')
  assert.equal(await page.inputValue('[name=end]'), '2028-03-01')
  const chosenEnd = await end.innerText()
  await pickDate(page, 'start', '2028-02-28')
  assert.equal(await page.inputValue('[name=end]'), '2028-03-01')
  assert.equal(await end.innerText(), chosenEnd)
  await start.click()
  await page.click('[data-date=""]')
  assert.ok(await end.isDisabled())
  await checkPosition(placeholder)
  assert.equal(await page.inputValue('[name=end]'), '2028-03-01')
  await page.fill('[name=artist]', 'Solo')
  await page.fill('[name=city]', 'Tokyo')
  await page.click('#editor button.primary')
  assert.equal(await page.innerText('#toast'), await page.evaluate(() => LiveMemoI18n.t('date.required')))
  assert.equal(await page.evaluate(() => db.items.length), 0)
  await pickDate(page, 'start', '2028-03-02')
  await page.click('#editor button.primary')
  assert.equal(await page.innerText('#toast'), await page.evaluate(() => LiveMemoI18n.t('date.order')))
  assert.equal(await page.evaluate(() => db.items.length), 0)
  assert.equal(await page.inputValue('[name=end]'), '2028-03-01')
  assert.equal(await end.innerText(), chosenEnd)
  await end.click()
  await page.click('[data-date=""]')
  await pickDate(page, 'start', '2028-02-29')
  assert.equal(await page.inputValue('[name=end]'), '')
  await page.click('#editor button.primary')
  await page.waitForSelector('main.detail')
  assert.deepEqual(await page.evaluate(() => db.items.map(s => s.start)), ['2028-02-29'])
  await page.locator('[data-a^="edit:"]').first().click()
  assert.equal(await end.count(), 0)
  await checkPosition(selected)
  await pickDate(page, 'start', '2028-03-01')
  await page.click('#editor button.primary')
  await page.waitForSelector('main.detail')
  await page.reload()
  await page.waitForSelector('nav')
  assert.deepEqual(await page.evaluate(() => db.items.map(s => [s.start, s.end])), [['2028-03-01', '2028-03-01']])
}
async function checkHome(page, lang) {
  const label = { en: 'Share', ja: 'シェア', ko: '공유', 'zh-CN': '制作分享图', 'zh-TW': '製作分享圖' }[lang]
  await page.evaluate(() => go('home', {}, true))
  const share = page.locator('.hero .home-share')
  assert.equal(await share.getAttribute('aria-label'), label + ' · ' + await page.innerText('.year'))
  assert.equal(await share.locator('span').textContent(), label)
  const counts = await page.locator('.home-counts span').allTextContents()
  assert.equal(counts[1], { en: '1 artist', ja: '出演1組', ko: '출연 1팀', 'zh-CN': '1 组艺人', 'zh-TW': '1 組藝人' }[lang])
  // Exercise a festival lineup overlapping a two-day run without saving test data.
  if (lang === 'en') {
    const results = await page.evaluate(() => {
      const items = db.items
      const previous = filters
      const read = city => {
        filters = city ? { city } : {}
        const container = document.createElement('div')
        container.innerHTML = home()
        return [...container.querySelectorAll('.home-counts span')].map(el => el.textContent)
      }
      try {
        db.items = [...items, { ...items[0], id: 'festival', artist: 'Festival', city: 'Osaka',
          picks: [items[0].artist, 'Pulse', 'Pulse'] }]
        return [read(), read('Tokyo'), read('Osaka'), read('Seoul')]
      } finally {
        db.items = items
        filters = previous
      }
    })
    assert.deepEqual(results, [
      ['3 shows', '2 artists'], ['2 shows', '1 artist'], ['1 show', '2 artists'], ['0 shows', '0 artists'],
    ])
  }
  for (const width of [320, 350, 359, 360, 374, 375, 389, 390, 402, 430, 768]) {
    await page.setViewportSize({ width, height: 760 })
    const errors = await page.evaluate(() => {
      const errors = []
      const bounds = selector => document.querySelector(selector).getBoundingClientRect()
      const brand = bounds('.home-head .brand')
      const button = bounds('.home-head .switch')
      if (document.querySelectorAll('.home-head .switch button').length !== 2 ||
          button.right > bounds('.home-head [data-a=search]').left) errors.push('grid controls')
      if (brand.right > button.left || brand.height > 30) errors.push('brand')
      if (bounds('.home-head .icon:last-child').right > innerWidth) errors.push('filter')
      if ((bounds('.home-share span').width > 0) !== (innerWidth >= 360)) errors.push('label')
      if (!bounds('.home-share svg').width) errors.push('icon')
      const container = document.querySelector('.home-counts')
      const spans = [...container.children]
      const originals = spans.map(el => el.textContent)
      for (const size of ['1', '128', '9999']) {
        spans.forEach((el, i) => { el.textContent = originals[i].replace(/\d+/, size) })
        if (spans.some(el => el.getBoundingClientRect().right > container.getBoundingClientRect().right + 1))
          errors.push('clipped count ' + size)
        if (bounds('.hero .home-share').right > innerWidth || bounds('.hero .home-share').left < container.getBoundingClientRect().right)
          errors.push('year share')
      }
      spans.forEach((el, i) => { el.textContent = originals[i] })
      return errors
    })
    assert.deepEqual(errors, [], lang + ' ' + width + 'px ' + errors.join(', '))
  }
  await page.setViewportSize({ width: 320, height: 760 })
  await share.click()
  await page.waitForSelector('.studio')
  await page.evaluate(() => go('home', {}, true))
  console.log(lang, 'home layout passed at 11 widths')
}
async function run() {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const url = 'http://127.0.0.1:' + server.address().port + '/'
  const browser = await chromium.launch({ channel: 'chrome' })
  try {
    await checkWall(browser, url)
    await checkYears(browser, url)
    await checkSingleShare(browser, url)
    await checkReminders(browser, url)
    for (const [locale, expected] of Object.entries({
      'zh-SG': 'zh-CN', 'zh-TW': 'zh-TW', 'zh-HK': 'zh-TW', 'en-US': 'en', 'ja-JP': 'ja', 'ko-KR': 'ko', 'fr-FR': 'en',
    })) {
      const fresh = await browser.newContext({ locale })
      const tab = await fresh.newPage()
      await tab.goto(url)
      await tab.waitForFunction(() => navigator.serviceWorker.controller && readyOffline)
      await fresh.setOffline(true)
      for (const reload of [false, true]) {
        if (reload) await tab.reload()
        await tab.waitForSelector('nav')
        assert.equal(await tab.getAttribute('html', 'lang'), expected, locale)
        assert.equal(await tab.getAttribute('nav [data-a=home]', 'aria-label'), labels[expected])
        assert.equal(await tab.evaluate(() => localStorage.getItem('livememo.locale')), null)
      }
      await checkDateField(tab, expected)
      await fresh.close()
      console.log(locale, '→', expected, 'first visit, offline reload and date controls passed')
    }
    const context = await browser.newContext({ locale: 'zh-CN', viewport: { width: 375, height: 760 } })
    const errors = []
    context.on('page', p => {
      p.setDefaultTimeout(6000)
      p.on('pageerror', e => errors.push(e.stack))
      p.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    })
    let page = await context.newPage()
    const click = action => page.click('[data-a="' + action + '"]')
    const openLanguages = async current => {
      await click('languages')
      const options = page.locator('dialog .language-list button')
      assert.equal(await options.count(), Object.keys(labels).length)
      const rows = await options.evaluateAll(buttons => buttons.map(b => b.getBoundingClientRect().top))
      assert.ok(rows.every((y, i) => !i || y > rows[i - 1]))
      const selected = page.locator('dialog [aria-pressed="true"]')
      assert.equal(await selected.getAttribute('lang'), current)
      assert.equal(await selected.locator('svg').count(), 1)
    }
    const chooseLanguage = async (current, lang) => {
      await openLanguages(current)
      await click('language:' + lang)
      assert.equal(await page.isVisible('dialog'), false)
      assert.equal(await page.innerText('[data-a=languages] small'),
        await page.evaluate(() => LiveMemoI18n.languages[LiveMemoI18n.getLocale()]))
    }
    const check = async lang => {
      await page.waitForSelector('nav')
      assert.equal(await page.getAttribute('html', 'lang'), lang)
      assert.equal(await page.getAttribute('nav [data-a=home]', 'aria-label'), labels[lang])
      assert.equal(await page.evaluate(() => navigator.onLine), false)
      assert.equal(await page.evaluate(() => localStorage.getItem('livememo.locale')), lang)
      assert.equal(await page.title(), await page.evaluate(() => 'LiveMemo · ' + LiveMemoI18n.t('app.title')))
    }
    await page.goto(url)
    assert.deepEqual(errors, [])
    await page.waitForFunction(() => navigator.serviceWorker.controller && readyOffline)
    const cache = await page.evaluate(async () => {
      const store = await caches.open(CACHE_ID)
      return Promise.all(CACHE_LIST.map(async f => [f, (await store.match(f))?.ok]))
    })
    assert(cache.every(([, ok]) => ok))
    for (const f of ['i18n.js', 'i18n-locales.js']) assert(cache.some(([file]) => file === f))
    console.log(cache.length, 'cached files')
    await context.setOffline(true)
    server.close()
    await click('me')
    await chooseLanguage('zh-CN', 'zh-CN')
    await check('zh-CN')
    await page.reload()
    // Traverse every ordered pair, including switches back into the default language.
    const route = ['zh-CN','en','ja','en','zh-TW','ja','zh-TW','en','zh-CN','ja','zh-CN','zh-TW','zh-CN',
      'ko','en','ko','ja','ko','zh-TW','ko','zh-CN']
    const pairs = new Set()
    for (const [i, lang] of route.entries()) {
      if (!i) continue
      await click('me')
      await chooseLanguage(route[i-1], lang)
      await check(lang)
      await page.reload()
      await check(lang)
      pairs.add(route[i-1] + ' → ' + lang)
    }
    assert.equal(pairs.size, 20)
    console.log('All 20 offline transitions and reloads passed')
    for (const lang of ['en','ja','ko','zh-TW','zh-CN']) {
      await click('me')
      await chooseLanguage(await page.getAttribute('html', 'lang'), lang)
      await page.close()
      page = await context.newPage()
      await page.goto(url)
      await check(lang)
      await page.waitForFunction(() => readyOffline)
      await click('me')
      await openLanguages(lang)
      await click('close')
      await check(lang)
      await click('name')
      await page.waitForSelector('#signature')
      await click('close')
      for (const tab of ['calendar','recap','add']) await click(tab)
      await click('paste')
      await page.fill('#text','')
      await click('example')
      await click('parse')
      await page.waitForSelector('.review-summary')
      const entries = await page.evaluate(() => review.map(r => [r.s?.start, r.issues]))
      assert.equal(entries.length,3,JSON.stringify(entries))
      assert(entries.every(([date]) => date),JSON.stringify(entries))
      await page.reload()
      await check(lang)
      if (lang === 'en') {
        await click('manual')
        await page.fill('[name=artist]','Echo <Live>')
        await page.fill('[name=city]','Tokyo')
        const year = await page.evaluate(() => db.year)
        await pickDate(page, 'start', year + '-01-02')
        await pickDate(page, 'end', year + '-01-02')
        await pickDate(page, 'start', year + '-01-01')
        await page.click('#editor button.primary')
        await page.waitForSelector('.daytabs')
      }
      await checkHome(page, lang)
      for (const width of [375,320]) {
        await page.setViewportSize({width,height:760})
        const report = await page.evaluate(async () => {
          const issues = []
          const original = LiveMemoI18n.t
          LiveMemoI18n.t = (key, params) => {
            const result = original(key, params)
            if (result === key || /\{\w+\}/.test(result)) issues.push([key, result])
            return result
          }
          const before = JSON.stringify(db)
          const scan = name => {
            const text = document.body.innerText + [...document.querySelectorAll('[aria-label],[placeholder],[title]')]
              .map(el => [el.ariaLabel,el.placeholder,el.title].join(' ')).join(' ')
            if (['en', 'ko'].includes(LiveMemoI18n.getLocale())) {
              const cn = text.replace(/简体中文|繁體中文|日本語/g, '').match(/[一-龥]+/g)
              if (cn) issues.push([name,cn])
            }
            if (document.body.scrollWidth > innerWidth) issues.push([name, innerWidth, ...[...document.querySelectorAll('main *')].filter(el=>el.getBoundingClientRect().right>innerWidth).map(el=>el.tagName+'.'+el.className+' '+el.innerText?.slice(0,16)).slice(-4)])
            if (/LiveMemoI18n|\bundefined\b/.test(text)) issues.push([name,'unrendered'])
          }
          for(const page of ['home','calendar','recap','me','backup','storage','timeline','trash','manage','album','add','paste','copy','detail','memory','edit']) {
            draft = structuredClone(db.items[0])
            go(page,{id:draft.id},true)
            scan(page)
          }
          for(const layout of ['wall','tickets','journal']) {
            go('labels',{layout},true)
            scan(layout+' labels')
            go('share',{layout},true)
            scan(layout)
            const result = await renderPoster(shareList(),layout,()=>false,posterStyle(layout))
            if(!result?.blob?.size) issues.push([layout,'empty image'])
            go('share',{layout,design:true,format:posterStyle(layout)},true)
            scan(layout+' design')
            go('share',{layout,format:posterStyle(layout)},true)
            scan(layout+' format')
          }
          const ids = [db.items[0].id]
          for (const layout of ['print', 'stub', 'type']) {
            go('share',{ids,layout,format:posterStyle(layout)},true)
            scan(layout+' single')
          }
          go('home',{},true)
          if (before !== JSON.stringify(db)) issues.push('data mutated')
          if (!(await book(db)).includes('lang="' + LiveMemoI18n.getLocale() + '"')) issues.push('book')
          LiveMemoI18n.t = original
          return issues
        })
        assert.deepEqual(report, [])
      }
      await page.setViewportSize({width:375,height:760})
      console.log(lang, 'offline reopen, sample, screens, exports passed')
      assert.deepEqual(errors, [])
    }
    const narrow = await context.newPage()
    await narrow.goto(url)
    await narrow.waitForSelector('nav')
    for (const width of [320, 350, 360, 375, 390, 402, 430]) {
      await narrow.setViewportSize({ width, height: 760 })
      assert.deepEqual(await narrow.evaluate(narrowLayout), [])
      console.log(width, 'px · no extra lines vs. either Chinese locale')
    }
    await narrow.close()
    assert.deepEqual(errors, [])
  } finally { await browser.close() }
}
run().catch(e => { console.error(e); process.exitCode = 1 }).finally(() => server.close())
