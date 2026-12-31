const assert = require('node:assert/strict')

module.exports = async function checkMaps(browser, url) {
  const ctx = await browser.newContext({locale:'zh-CN', viewport:{width:375,height:760}, hasTouch:true})
  const errors = [], external = []
  try {
    await ctx.route('**/*', route => {
      const dest = new URL(route.request().url())
      if (dest.origin === new URL(url).origin) return route.continue()
      external.push(dest.hostname)
      if (dest.hostname === 'photon.komoot.io') return route.fulfill({
        json:{features:[{properties:{name:'Demo Hall',city:'Test'},geometry:{coordinates:[10,20]}}]},
        headers:{'Access-Control-Allow-Origin':'*'}
      })
      return route.abort()
    })
    const page = await ctx.newPage()
    page.setDefaultTimeout(6000)
    page.on('pageerror', e => errors.push(e.stack))
    await page.goto(url)
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller)
    await ctx.setOffline(true)
    await page.reload()
    await page.waitForSelector('nav')
    await page.evaluate(()=>{
      db.year=2026
      const item=(city,venue,day,status='已参加')=>({
        ...blank(),artist:'Test',city,venue,start:day,end:day,status
      })
      db.items=[
        item('東京','日本武道館','2026-01-10'),
        item('東京','日本武道館','2026-01-11'),
        item('東京','Kanadevia Hall','2026-01-12'),
        item('香港','AsiaWorld-Arena','2026-02-10'),
        item('香港','AsiaWorld-Expo · Hall 10','2026-02-11'),
        item('上海','Demo','2026-03-10','已购票'),
        item('南京','Test','2025-03-10'),
      ]
      go('recap')
    })
    const rows=page.locator('.map-item')
    const open=()=>page.click('.metrics [data-a=tourMap]')
    await open()
    await page.waitForSelector('.map-item')
    assert.deepEqual(await rows.allTextContents(),['東京3 场','香港2 场'])
    await rows.first().click()
    assert.deepEqual(await rows.allTextContents(),['日本武道館2 场','Kanadevia Hall1 场'])
    assert.equal(await page.locator('.live-pin[title="東京"]').count(),0)
    assert.ok(await page.locator('.live-pin[title="日本武道館"]').isVisible())
    await page.click('.map-home')
    await rows.last().click()
    assert.equal(await rows.count(),2)
    assert.equal(await page.locator('.live-pin[title*=" +1"]').count(),1)
    await page.keyboard.press('Escape')
    await page.evaluate(()=>{db.items[5].status='已参加';db.items[5].city='Unmapped';go('recap')})
    await open()
    await page.click('#mappedCities')
    await page.waitForSelector('.map-item')
    await rows.first().click()
    await page.waitForSelector('.live-pin[title="Kanadevia Hall"]')
    await page.keyboard.press('Escape')
    await page.evaluate(()=>{db.items=db.items.slice(0,3);go('recap')})
    await open()
    await page.click('.leaflet-control-zoom-in')
    await page.click('.leaflet-control-zoom-in')
    await page.waitForSelector('.live-pin[title="Kanadevia Hall"]')
    assert.equal(await rows.count(),2)
    await page.keyboard.press('Escape')
    await page.evaluate(()=>go('detail',{id:db.items[0].id}))
    await page.click('.venue-link')
    await page.waitForSelector('.map-place')
    assert.equal(await page.locator('.map-links a').count(),2)
    await page.click('.map-edit')
    await page.fill('#placeForm input','35.123,139.123')
    await page.click('#placeForm button')
    await page.click('#mapList .primary')
    await page.waitForSelector('.map-place')
    assert.match(await page.locator('.map-place').innerText(), /35\.12300/)
    const result=await page.evaluate(async()=>{
      const restored=await unpack(await pack(db))
      const src=restored.state.items.find(s=>s.venuePlace)
      const local=find(src.id)
      delete local.venuePlace
      local.note='Keep'
      const update=venueMaps.patches([{...src,startTime:'19:30',note:'Ignore'}]).get(src.id)
      return [update.venuePlace.lat,update.note,update.startTime,venueMaps.patches([{...src,venue:'Moved'}]).size]
    })
    assert.deepEqual(result,[35.123,'Keep','19:30',0])
    await ctx.setOffline(false)
    await page.waitForSelector('.map-streets')
    assert.deepEqual(external,[])
    await page.click('.map-edit')
    await page.fill('#placeForm input','Demo')
    await page.click('#placeForm button')
    await page.click('.geo-results button')
    assert.deepEqual(external,['photon.komoot.io'])
    await page.click('.map-streets')
    await page.waitForFunction(()=>!document.querySelector('#mapNotice').hidden)
    assert.ok(external.includes('tile.openstreetmap.org'))
    assert.deepEqual(errors,[])
    console.log('Offline map, venue zoom, location consent, search and ZIP round trip passed')
  } finally {
    await ctx.close()
  }
}
