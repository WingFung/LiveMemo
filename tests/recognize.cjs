// Run with node --test tests/recognize.cjs. No network or browser required.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const source = ['vocabulary.js', 'recognize.js']
  .map((file) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8'))
  .join('\n')
const reader = vm.runInNewContext(source + '\nconcertReader')
const parse = reader(2026)
test('shared venue aliases resolve by city, not dictionary order', () => {
  check('乐队《巡演》 成都 省体 6.1', { city: '成都', venue: '四川省体育馆' })
  check('艺人：乐队 场馆：五环体育馆 城市：武汉 日期：6.1', {
    city: '武汉', venue: '武汉五环体育中心体育馆',
  })
  const { s, issues } = parse('乐队《巡演》 奥体中心体育场 6.1')
  assert.equal(s.venue, '奥体中心体育场')
  assert.equal(s.city, '')
  assert.ok(issues.includes('缺城市'))
})

test('local aliases identify the city before converting to a shared venue name', () => {
  check('艺人：乐队 场馆：南港SUB 日期：6.1', { city: '台北', venue: 'SUB LIVE' })
  check('艺人：乐队 场馆：哈尔滨SUB LIVE 日期：6.1', { city: '哈尔滨', venue: 'SUB LIVE' })
  check('艺人：乐队 场馆：新加坡体育城 日期：6.1', { city: '新加坡', venue: 'National Stadium' })
  check('乐队《巡演》 北京 National Stadium 6.1', { city: '北京', venue: '国家体育场' })
  assert.equal(parse('乐队《巡演》 National Stadium 6.1').s.city, '')
})

test('quotes in a venue name are distinct from title quotes', () => {
  const venue = '华润深圳湾体育中心“春茧”体育馆'
  check('乐队“春茧” ' + venue + ' 6.1', { title: '春茧', city: '深圳', venue })
})

function check(line, expected, read = parse) {
  const { s, issues } = read(line)
  assert.equal(issues.length, 0, line + ' ' + issues.join())
  for (const [k, value] of Object.entries(expected))
    assert.deepEqual(Array.isArray(s[k]) ? [...s[k]] : s[k], value, line + ' ' + k)
}
test('quoted names preserve city names, punctuation and dates in the title', () => {
  for (const [open, close] of ['《》', '「」', '『』', '“”', '""']) {
    check('2. New Group ' + open + '東京 5.20' + close + ' 上海 / 新剧场 03.08 夜场', {
      artist: 'New Group',
      title: '東京 5.20',
      start: '2026-03-08',
      city: '上海',
      venue: '新剧场',
      slot: '夜场',
    })
  }
})
test('artist aliases, spaces, city variants and known venues', () => {
  check('9月7日 Fujii Kaze Summer Days 横滨', { artist: '藤井風', title: 'Summer Days', city: '横浜' })
  check('Kenshi Yonezu Live 日本武道馆 2026-08-07', {
    artist: '米津玄師',
    title: 'Live',
    city: '東京',
    venue: '日本武道館',
  })
  check('1、King Gnu《夏》首尔 ９／１８', {
    artist: 'King Gnu',
    title: '夏',
    city: '首爾',
    start: '2026-09-18',
  })
  check('東京事変《春》大阪城ホール 6.2', { artist: '東京事変', city: '大阪', venue: '大阪城ホール' })
  check('7.2 YOASOBI / TOUR / 杭州 / 黄龙体育中心', {
    title: 'TOUR',
    city: '杭州',
    venue: '黄龙体育中心',
  })
  check('Adorable《花》東京 6/21', { artist: 'Adorable' })
})
test('calendar validation, range rollover, time and numbered rows', () => {
  check('12/31–1/1 乐队《新年》广州', { start: '2026-12-31', end: '2027-01-01' })
  check('2028-02-28 至 2028-03-01 上海 乐队《春天》', { start: '2028-02-28', end: '2028-03-01' })
  check('乐队「巡演」-FINAL- 南京 2026年8月3日19:30', {
    title: '巡演 -FINAL-',
    start: '2026-08-03',
    venue: '',
  })
  check('2.18 乐队《春天》成都（日场）', { start: '2026-02-18', slot: '日场' })
  check('8月3日至5日 乐队「夏」南京', { end: '2026-08-05' })
  for (const date of ['02.29', '2.30', '13.4', '4/1-3/31', '2.1 2.3', '2.3、2.1', '2.1–3、2.3', '2026-03-01 至 2029-03-01', '']) {
    const { s, issues } = parse('乐队《春》上海 ' + date)
    assert.ok(issues.length, date)
    assert.equal(s.artist, '乐队')
    assert.equal(s.city, '上海')
  }
})
test('local history only enriches the current reader and ambiguous venues require review', () => {
  const example = { artist: 'New Group', city: '示例城', venue: '彩虹剧场' }
  const input = 'New Group Blue Tour 彩虹剧场 11.20'
  check(
    input,
    { artist: 'New Group', city: '示例城', title: 'Blue Tour', venue: '彩虹剧场' },
    reader(2026, [example]),
  )
  assert.ok(parse(input).issues.length)
  assert.ok(reader(2026, [example, { ...example, city: '新城' }])(input).issues.length)
  assert.ok(parse('Ado《夏》大阪 / 東京ドーム 5.1').issues.length)
})
test('festival editions do not become dates; absent cities stay blank', () => {
  const { s, issues } = parse('CDJ 28-29 (Band A、Band B) 12.30')
  assert.equal(s.artist, 'COUNTDOWN JAPAN 28/29')
  assert.equal(s.start, '2026-12-30')
  assert.deepEqual([...s.picks], ['Band A', 'Band B'])
  assert.equal(s.city, '')
  assert.ok(issues.includes('缺城市'))
})

test('artist spelling and lineup punctuation survive pasted listings', () => {
  check('LISA《Live》首尔 5.2', { artist: 'LISA' })
  check('LiSA《Live》東京 5.2', { artist: 'LiSA' })
  check('艺人：리사 城市：首尔 日期：5.2', { artist: 'LISA' })
  check('도경수《Live》首尔 5.2', { artist: 'D.O.' })
  check('CDJ 26/27 (LiSA、LISA、CAR, THE GARDEN, (G)I-DLE、Broccoli, You Too?) 東京 12.26', {
    picks: ['LiSA', 'LISA', 'CAR, THE GARDEN', '(G)I-DLE', 'Broccoli, You Too?'],
  })
})

test('explicit fields and times are not mixed into names', () => {
  check('艺人：New Group 演出名：The Show 日期：6/1 城市：杭州 场馆：黄龙体育中心', {
    artist: 'New Group',
    title: 'The Show',
    city: '杭州',
    venue: '黄龙体育中心',
  })
  check('艺人：新乐队，演出名：大晴天，城市：上海，场馆：大舞台，时间：2026-05-02', {
    artist: '新乐队',
    venue: '大舞台',
  })
  check('2026年5月20日19:30 《初夏》 周杰伦 上海', { artist: '周杰伦', title: '初夏', venue: '' })
})

test('ticket listings, city-prefixed venues, and names that extend an alias', () => {
  check('信义Legacy MAX 新乐队《春》 5.2', {
    artist: '新乐队', city: '台北', venue: 'Legacy MAX',
  })
  check('Yellow Dragon Sports Center Stadium 新乐队《春》 5.2', {
    artist: '新乐队', city: '杭州', venue: '黄龙体育中心体育场',
  })
  check('YELLOW《春》 台北 5.2', { artist: '黄宣', city: '台北' })
  check('信《春》 台北 5.2', { artist: '信', city: '台北' })
  check('2026.05.02(周六) 19:30 广州体育馆 新乐队《春》', {
    artist: '新乐队',
    city: '广州',
    venue: '广州体育馆',
    title: '春',
  })
  check('Ado Tribute Band《夏》武汉体育中心 04.30', {
    artist: 'Ado Tribute Band',
    title: '夏',
    city: '武汉',
    venue: '武汉体育中心',
  })
  check('乐队「夜」東京・日本武道館 3.2', { title: '夜', city: '東京', venue: '日本武道館' })
})

test('Korean dates, sessions and festival lineups retain the shared record format', () => {
  check('노을밴드「8월의 밤」서울 2026년 3월 8일(일) (낮 공연)', {
    city: '首爾', title: '8월의 밤', start: '2026-03-08', slot: '日场',
  })
  check('8월 16일 하늘합창단「저녁 바람」부산 (저녁 공연)', {
    city: '釜山', artist: '하늘합창단', start: '2026-08-16', slot: '夜场',
  })
  check('푸른 페스티벌 (노을밴드, 하늘합창단) 서울 5월 2일~4일', {
    picks: ['노을밴드', '하늘합창단'], start: '2026-05-02', end: '2026-05-04',
  })
})

test('comma-separated dates expand only the requested festival days', () => {
  const { s, issues } = parse('COUNTDOWN JAPAN 26/27 東京 12.26–27、12.29–31')
  assert.equal(issues.length, 0, issues.join())
  assert.equal(s.artist, 'COUNTDOWN JAPAN 26/27')
  assert.deepEqual([...s.selectedDates], ['26','27','29','30','31'].map(d => '2026-12-' + d))
  const cross = parse('乐队《巡演》上海 12.31, 1.2')
  assert.deepEqual([...cross.s.selectedDates], ['2026-12-31', '2027-01-02'])
})
