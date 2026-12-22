const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const source = ['vocabulary.js', 'recognize.js', 'suggest.js']
  .map((file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8'))
  .join('\n')
const { concertSuggestions, artistToken } = vm.runInNewContext(
  source + '\n;({concertSuggestions,artistToken})',
)
const { search } = concertSuggestions([])
test('Korean aliases share entries while distinct artist spellings rank first', () => {
  const local = concertSuggestions([{ artist: 'LiSA' }])
  for (const name of ['LiSA', 'LISA']) {
    assert.equal(local.search('artist', name)[0].name, name)
  }
  assert.equal(search('artist', '리사')[0].name, 'LISA')
  assert.equal(search('artist', '잭슨')[0].name, '王嘉尔')
  assert.equal(search('artist', '자우림').length, 1)
  assert.equal(search('artist', 'Zaurim')[0].name, 'Jaurim')
  assert.equal(search('artist', '터치드')[0].name, 'Touched')
  const names = 'IU、CAR, THE GARDEN、BTS'
  const { start, end, query } = artistToken(names, names.indexOf('GARDEN'))
  assert.equal(query, 'CAR, THE GARDEN')
  assert.equal(names.slice(0, start) + '2PM' + names.slice(end), 'IU、2PM、BTS')
})

test('Chinese artist aliases lead to one suggestion per act', () => {
  for (const alias of ['草東沒有派對', 'No Party For Cao Dong', '草东没有派对乐队']) {
    const hits = search('artist', alias)
    assert.equal(hits.length, 1)
    assert.equal(hits[0].name, '草东没有派对')
  }
  assert.equal(search('artist', '羽·泉')[0].name, '羽泉')
  assert.equal(search('artist', '房东的猫').length, 1)
  assert.equal(search('artist', '孫燕姿')[0].name, search('artist', 'Stefanie Sun')[0].name)
})
test('aliases, case, width and partial words yield canonical names', () => {
  assert.equal(search('artist', 'ｚｔｍ')[0].name, 'ずっと真夜中でいいのに。')
  assert.equal(search('artist', '米津玄师')[0].name, '米津玄師')
  assert.equal(search('artist', 'gNu')[0].name, 'King Gnu')
  assert.equal(search('city', '首尔')[0].name, '首爾')
  assert.equal(search('city', 'tok')[0].name, '東京')
  assert.equal(search('venue', '武道馆')[0].city, '東京')
  assert.equal(search('venue', 'TokyoDome')[0].name, '東京ドーム')
  assert.equal(search('artist', ' ').length, 0)
  assert.equal(search('venue', '未知大礼堂').length, 0)
})
test('venue browsing, same-name halls and city priority', () => {
  const local = concertSuggestions([
    { artist: 'Rainbow Band', city: '测试城', venue: '星光剧场' },
    { artist: 'Rainbow Band', city: '测试城', venue: '星光剧场' },
    { picks: ['Festival Band'], city: '新城', venue: '星光剧场' },
  ])
  const halls = local.search('venue', '星光', '新城').filter((v) => v.name === '星光剧场')
  assert.equal(halls.length, 2)
  assert.equal(halls[0].city, '新城')
  assert.equal(local.search('venue', '', '测试城').length, 1)
  assert.equal(local.search('venue', '', '新城')[0].name, '星光剧场')
  assert.equal(local.search('city', '测试')[0].name, '测试城')
  assert.equal(local.search('artist', 'rainbow').length, 1)
  assert.equal(local.search('artist', 'festival')[0].name, 'Festival Band')
  assert.equal(search('artist', 'festival').length, 0)
  const tokyo = search('venue', '', '东京')
  assert(tokyo.length > 1 && tokyo.every((v) => v.city === '東京'))
  assert.equal(search('venue', 'Zepp', '大阪')[0].city, '大阪')
})
test('venue aliases preserve both cities and do not duplicate local history', () => {
  const local = concertSuggestions([{ city: '成都', venue: '省体' }])
  const hits = local.search('venue', '省体', '成都').filter((v) => v.alias === '省体')
  assert.deepEqual(Array.from(hits, (v) => v.name), ['四川省体育馆', '山东省体育中心体育场'])
  assert.equal(search('venue', '五棵松')[0].name, search('venue', 'Cadillac Arena')[0].name)
  assert.equal(search('venue', '雀跃之地').length, 1)
})
test('festival completion retains names on both sides of the caret', () => {
  for (const sep of ['、', ',', '，']) {
    const s = ['乐队', ' yoru', '乐团'].join(sep)
    const { start, end, query } = artistToken(s, 6)
    assert.equal(query, 'yoru')
    assert.equal(
      s.slice(0, start) + search('artist', query)[0].name + s.slice(end),
      ['乐队', 'ヨルシカ', '乐团'].join(sep),
    )
  }
})
