'use strict'
const venueMaps = (() => {
  const words = {
    'zh-CN': ['地图','在 Apple 地图中打开','看演出去过的城市','这一年还没有标为「已参加」的演出。','开演（当地时间）','只补全时间和位置','仅为匹配的 {n} 场补齐缺失的开演时间、场次、时区和位置。保留本机其他内容。','选择并保存位置','{n} 座城市可定位','地图暂不可用','以下城市还缺少位置，点开演出后选择场馆即可标记。'],
    'zh-TW': ['地圖','在 Apple 地圖中打開','看演出去過的城市','這一年還沒有標為「已參加」的演出。','開演（當地時間）','只補齊時間與位置','僅補齊相符的 {n} 場缺少的開演時間、場次、時區及位置。保留本機其他內容。','選擇並儲存位置','{n} 座城市可定位','地圖暫時無法使用','以下城市尚缺位置，打開演出後選擇場館即可標記。'],
    en: ['Map','Open in Apple Maps','Cities visited','No shows marked as attended this year.','Show start (local time)','Fill missing times and places','Fill missing start, session, time zone and location for {n} matching records. Keep all other local data.','Select and save a place','Coordinates for {n} cities','Map unavailable','Open a show and select its venue to locate these cities.'],
    ja: ['地図','Appleマップで開く','訪れた都市','この年に参加済みの公演はありません。','開演（現地時間）','時間と場所のみ補完','一致する {n} 公演の未入力の開演時刻、時間帯、タイムゾーン、位置のみ補完します。','場所を選んで保存','位置情報あり · {n} 都市','地図を開けません','次の都市は公演詳細で会場を選ぶと地図に表示されます。'],
    ko: ['지도','Apple 지도에서 열기','공연을 본 도시','올해 관람한 공연이 없습니다.','공연 시작 (현지 시간)','시간과 위치만 채우기','일치하는 공연 {n}개의 누락된 시작 시간, 회차, 시간대와 위치만 채웁니다.','위치 선택 및 저장','좌표가 있는 도시 {n}곳','지도를 열 수 없습니다','공연 상세에서 공연장을 선택하면 다음 도시가 지도에 표시됩니다.'],
  }
  const keys = ['map','openMap','cities','noVisits','start','fill','explain','pick','mapped','failure','missingCities']
  const locale = () => typeof LiveMemoI18n === 'undefined' ? 'zh-CN' : LiveMemoI18n.getLocale()
  const t = (key,params={}) => words[locale()][keys.indexOf(key)].replace(/\{(\w+)\}/g, (_,k)=>params[k])
  const count = n => typeof LiveMemoI18n === 'undefined' ? n + ' 场' :
    LiveMemoI18n.t(n === 1 ? 'recap.showCountOne' : 'recap.showCount', {count:n})
  // A saved location takes precedence. The offline directory contains public places
  // only, with no event dates, attendance, or matching rules for Photos.
  const locationOf = s => venueHost.settings(s).place || knownVenue(s)
  function detail(s) {
    const city = btn('city:' + s.city, esc(s.city), 'map-city')
    return '<div class="venue-row">' + city + (s.venue
      ? btn('venueMap:' + s.id, ic('MapPin',18) + '<span class="grow">' + esc(s.venue) + '</span><small>' + t('map') + '</small>' + ic('ChevronRight',15), 'venue-link')
      : btn('edit:' + s.id, typeof LiveMemoI18n === 'undefined' ? '场馆待核对' : LiveMemoI18n.t('detail.venuePending'), 'venue-link')) + '</div>'
  }
  function visited(shows) {
    const groups = new Map()
    for (const show of shows) {
      const name = show.city.trim()
      if (!name || statusOf(show) !== '已参加') continue
      if (!groups.has(name)) groups.set(name, {name, shows:[]})
      const group = groups.get(name)
      group.shows.push(show)
    }
    return [...groups.values()].sort((a,b) => b.shows.length - a.shows.length)
  }
  // Approximate city locations never serve as venue coordinates.
  const centers = new Map()
  for (const [names,lat,lon] of [
    ['東京|东京|東京都|东京都|Tokyo',35.689,139.692],
    ['大阪|大阪市|Osaka',34.694,135.502],
    ['神戸|神戶|神户|神戸市|Kobe',34.690,135.196],
    ['奈良|奈良市|Nara',34.684,135.805],
    ['千葉|千叶|千葉市|千叶市|Chiba',35.607,140.106],
    ['香港|Hong Kong|香港特別行政區|香港特别行政区',22.303,114.177],
    ['上海|上海市|Shanghai',31.230,121.470],
    ['南京|南京市|Nanjing',32.061,118.779],
    ['首爾|首尔|서울|서울특별시|ソウル|Seoul',37.567,126.978],
  ]) {
    for (const alias of names.split('|')) centers.set(alias.toLowerCase(), {lat,lon})
  }
  const normalize = name => (name || '').normalize('NFKC').toLowerCase().replace(/\s+/g,'')
  const directory = new Map()
  for (const [city, name, lat, lon, address] of [
    ['東京','Kanadevia Hall',35.703381,139.754574,'東京都文京区後楽1-3-61 · ミーツポート'],
    ['東京','日本武道館',35.693256,139.749878,'東京都千代田区北の丸公園2-3'],
    ['東京','SGC HALL ARIAKE',35.629051,139.787939,'東京都江東区有明3-3-8 · 東京ドリームパーク 1F'],
    ['東京','東京国際フォーラム ホールA',35.67681,139.76363,'東京都千代田区丸の内3-5-1 · ホールA'],
    ['東京','LINE CUBE SHIBUYA',35.664109,139.698502,'東京都渋谷区宇田川町1-1'],
    ['大阪','Zepp Osaka Bayside',34.661979,135.434802,'大阪市此花区桜島1-1-61'],
    ['大阪','大阪城ホール',34.68944,135.52972,'大阪市中央区大阪城3-1'],
    ['神戸','GLION ARENA KOBE',34.681817,135.196053,'兵庫県神戸市中央区新港町2-1'],
    ['奈良','平城宮跡歴史公園',34.69059,135.79585,'奈良市 · 平城宮跡歴史公園'],
    ['千葉','幕張メッセ',35.64704,140.03423,'千葉市美浜区中瀬2-1'],
    ['首爾','Korea University Tiger Dome',37.59255,127.02490,'서울특별시 성북구 안암로 145 · 고려대학교 화정체육관'],
    ['上海','梅赛德斯-奔驰文化中心',31.191291,121.489391,'上海市浦东新区世博大道1200号'],
    ['上海','瓦肆VAS ear',31.23153,121.42197,'上海市普陀区万航渡后路19号 · 沪西文化艺术中心 3F'],
    ['上海','上海世博展览馆H1馆',31.18451,121.48548,'上海市浦东新区博成路850号 · H1 馆'],
    ['南京','南京奥体中心体育场',32.010501,118.719834,'南京市建邺区江东中路222号 · 体育场'],
    ['香港','AsiaWorld-Arena',22.32144,113.94325,'香港赤鱲角航展道 · 亞洲國際博覽館 1 號展館'],
    ['香港','AsiaWorld-Summit · Hall 2',22.32144,113.94325,'香港赤鱲角航展道 · 亞洲國際博覽館 2 號展館'],
    ['香港','AsiaWorld-Expo · Hall 10',22.32144,113.94325,'香港赤鱲角航展道 · 亞洲國際博覽館 10 號展館'],
  ]) directory.set(normalize(name), {center:centers.get(city),lat,lon,name,address})

  function knownVenue(s) {
    const entry = directory.get(normalize(s.venue))
    return entry && entry.center === centers.get(s.city.trim().toLowerCase()) ? entry : null
  }
  function cityPin({name,shows}) {
    const byVenue = new Map()
    for (const show of shows) {
      const key = normalize(show.venue)
      if (!key) continue
      if (!byVenue.has(key)) byVenue.set(key,{name:show.venue.trim(),total:0})
      const venue = byVenue.get(key)
      venue.total++
      venue.point ||= venueHost.settings(show).place
      venue.fallback ||= knownVenue(show)
    }
    const venues = []
    for (const venue of byVenue.values()) {
      const p = venue.point || venue.fallback
      if (p) venues.push({name:venue.name,subtitle:count(venue.total),lat:p.lat,lon:p.lon})
    }
    const center = centers.get(name.toLowerCase())
    if (!center && !venues.length) return null
    const average = k => venues.reduce((sum,p)=>sum+p[k],0)/venues.length
    return {name,subtitle:count(shows.length),venues,
            lat:center?.lat ?? average('lat'),lon:center?.lon ?? average('lon')}
  }
  function cityMetric(n,label) {
    const badge = '<span class="map-badge">' + ic('MapPin',14) + t('map') + '</span>'
    return '<div>' + btn('tourMap','<span class="map-count"><strong>' + n + '</strong>' + badge +
      '</span>' + esc(label), 'tour-link') + '</div>'
  }
  async function map(pins, title, overview, show) {
    try { await venueHost.showMap({pins, title, overview, openLabel:t('openMap')}, show) }
    catch { toast(t('failure')) }
  }
  function tour() {
    const title = db.year + ' · ' + t('cities')
    const groups = visited(yearItems())
    if (!groups.length) return toast(t('noVisits'))
    const pins = [], missing = []
    for (const group of groups) {
      const pin = cityPin(group)
      if (!pin) {
        const {name,shows} = group
        missing.push(row('visited:' + name,'MapPin',name,count(shows.length)))
        continue
      }
      pins.push(pin)
    }
    if (!missing.length) return map(pins,title,true)
    // Cities outside the offline list can be located from their show details.
    sheet(esc(title), (pins.length ? '<button class="primary" id="mappedCities">' +
      t('map') + ' · ' + t('mapped',{n:pins.length}) + '</button>' : '') +
      '<p class="notice">' + t('missingCities') + '</p>' + missing.join(''))
    if (pins.length) $('#mappedCities').onclick = () => { modal.close(); map(pins,title,true) }
  }
  async function open(s) {
    const p = locationOf(s)
    if (p) return map([{name:s.venue, subtitle:p.address || s.city, lat:p.lat, lon:p.lon}], s.city, false, s)
    return venueHost.choose(s, centers.get(s.city.trim().toLowerCase()))
  }
  // Deliberately stricter than merge. Do not import other records, notes or files.
  function patches(items) {
    const changes = new Map()
    for (const src of items) {
      const local = find(src.id)
      if (!local || ['start','end','city','venue','artist','title'].some(k => src[k] !== local[k]) ||
          (local.slot && src.slot !== local.slot) || (local.startTime && src.startTime && local.startTime !== src.startTime)) continue
      const next = {...local}
      if (!next.slot && src.slot && !duplicate({...next,slot:src.slot})) next.slot = src.slot
      if (next.slot !== src.slot) continue
      if (!next.startTime && src.startTime) next.startTime = src.startTime
      if (!next.timezone && venueHost.validZone(src.timezone)) next.timezone = src.timezone
      if (!venueHost.directPlace(local) && venueHost.directPlace(src))
        next.venuePlace = src.venuePlace
      if (next.concertMedia?.key === venueHost.showKey(local))
        next.concertMedia = {...next.concertMedia, key:venueHost.showKey(next)}
      if (JSON.stringify(local) !== JSON.stringify(next)) changes.set(local.id,next)
    }
    return changes
  }
  function fillButton(state) {
    const n = patches(state.items).size
    return n ? '<div class="panel">' + btn('fillPlaces', t('fill'), 'plain') +
      '<small>' + t('explain',{n}) + '</small></div>' : ''
  }
  async function fill() {
    if (!incoming) return
    const changes = patches(incoming.state.items)
    if (!changes.size) return
    db.items = db.items.map(s => changes.get(s.id) || s)
    sort()
    if (await save(t('fill'),changes.size)) {
      discardIncoming()
      go('home',{},true)
      toast(typeof LiveMemoI18n === 'undefined' ? '恢复完成' : LiveMemoI18n.t('restore.done'))
    }
  }
  return {t, detail, cityMetric, visited, open, tour, patches, fillButton, fill}
})()
