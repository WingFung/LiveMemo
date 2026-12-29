'use strict'

// Preserve commas inside known stage names when editing or pasting a lineup.
const lineupKey = (s) => s.normalize('NFKC').toLowerCase().replace(/\s+/g, '')
const commaNames = new Set(artistNames.flat().filter((a) => /[,，]/.test(a)).map(lineupKey))
function lineupTokens(value, allowSlash = false) {
  const tokens = []
  let start = 0
  for (const part of value.split(allowSlash ? /[、，,/]/ : /[、，,]/)) {
    const end = start + part.length
    const prev = tokens.at(-1)
    if (prev && commaNames.has(lineupKey(value.slice(prev.start, end)))) {
      start = prev.start
      tokens.pop()
    }
    tokens.push({ start, end, query: value.slice(start, end).trim() })
    start = end + 1
  }
  return tokens
}

// One local index for both pasted text and manual entry.
function concertIndex(items = []) {
  const norm = (s) => s.normalize('NFKC').replace(/[’]/g, "'").toLowerCase()
  const key = (s) => norm(s).replace(/\s+/g, '')
  const rows = { artist: artistNames.slice(), city: cityNames.slice(), venue: [] }
  function index(rows) {
    const map = new Map()
    for (const [name, ...aliases] of rows)
      for (const alias of [name, ...aliases])
        if (alias && !map.has(key(alias))) map.set(key(alias), name)
    return map
  }
  const artists = index(artistNames)
  // LiSA and LISA share a search key but are different performers.
  const exactNames = new Set(artistNames.map(([name]) => name))
  const artistOf = (value) => {
    const exact = value.trim().normalize('NFKC')
    return exactNames.has(exact) ? exact : artists.get(key(value)) || value.trim()
  }
  const cities = index(cityNames)
  const locations = new Map(),
    venues = new Map(),
    byCity = new Map()
  const venueAt = (city, value) => byCity.get(city)?.get(key(value)) || value
  function venue(city, name, ...aliases) {
    const canonical = cities.get(key(city)) || city
    if (!byCity.has(canonical)) byCity.set(canonical, new Map())
    const local = byCity.get(canonical)
    if (local.has(key(name))) return
    rows.venue.push([canonical, name, ...aliases])
    for (const alias of [name, ...aliases]) {
      const k = key(alias)
      local.set(k, name)
      if (locations.has(k) && locations.get(k) !== canonical) locations.set(k, '')
      else locations.set(k, canonical)
      // Keep shared aliases literal until we know the city.
      venues.set(k, locations.get(k) ? name : alias)
    }
  }
  for (const entry of venueNames) venue(...entry)
  for (const item of items) {
    for (const a of item.picks || [item.artist]) {
      if (a && !artists.has(key(a))) {
        artists.set(key(a), a)
        rows.artist.push([a])
      }
    }
    if (!item.city) continue
    if (!cities.has(key(item.city))) {
      cities.set(key(item.city), item.city)
      rows.city.push([item.city])
    }
    if (item.venue && !/待定|核对|未知|^TBA$/i.test(item.venue)) venue(item.city, item.venue)
  }
  return { norm, key, artists, artistOf, cities, venues, locations, rows, venueAt }
}

// Offline, deterministic recognition. The caller supplies the current year and
// the device's own records. A missing or ambiguous field never erases the rest.
function concertReader(year, items = []) {
  const { norm, key, artists, artistOf, cities, venues, locations, venueAt } = concertIndex(items)
  const quotedVenues = [...venues.keys()].filter((name) => /[“"《「『]/.test(name))
  const clean = (s) =>
    s
      .replace(/\(\s*\)/g, ' ')
      .replace(/ {2,}/g, ' ')
      .replace(/^[\s,，|/、:：@·・]+|[\s,，|/、:：@·・]+$/g, '')
      .replace(/^[-–—]\s+|\s+[-–—]$/g, '')
      .trim()
  const letters = /[a-z0-9]/i
  // Keep offsets in the original line while ignoring spaces in compound names.
  function match(text, map, prefix = false) {
    let compact = '',
      offsets = []
    for (let i = 0; i < text.length; i++) {
      const ch = norm(text[i])
      if (/\s/.test(ch)) continue
      compact += ch
      for (let j = 0; j < ch.length; j++) offsets.push(i)
    }
    let best
    for (const [alias, name] of map) {
      if (!alias) continue
      let pos = compact.indexOf(alias)
      while (pos >= 0) {
        if (prefix && pos > 0) break
        const start = offsets[pos],
          end = offsets[pos + alias.length - 1] + 1
        const joined =
          (letters.test(alias[0]) && letters.test(text[start - 1] || '')) ||
          (letters.test(alias.at(-1)) && letters.test(text[end] || ''))
        if (
          !joined &&
          (!best ||
            alias.length > best.alias.length ||
            (alias.length === best.alias.length && start > best.start))
        )
          best = { start, end, name, alias }
        pos = compact.indexOf(alias, pos + 1)
      }
    }
    if (best && map === artists) best.name = artistOf(text.slice(best.start, best.end))
    return best
  }

  const datePattern =
    /(?:^|[^\d])(?:(\d{4})\s*[年년./-]\s*)?(\d{1,2})\s*[月월./-]\s*(\d{1,2})(?:日(?!场|場)|号|일)?(?!\d)(?:\s*(?:[-~〜～–—至到])\s*(?:(\d{4})\s*[年년./-]\s*)?(?:(\d{1,2})\s*[月월./-]\s*)?(\d{1,2})(?:日(?!场|場)|号|일)?(?!\d))?/g
  const iso = (y, m, d) => [y, String(m).padStart(2, '0'), String(d).padStart(2, '0')].join('-')
  const validDate = (d) =>
    /^(19|20|21)\d\d-/.test(d) &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d
  function extractDate(text, s, issues) {
    const matches = [...text.matchAll(datePattern)]
    if (!matches.length) {
      issues.push('缺日期')
      return text
    }
    const offset = m => m.index + (/^\d/.test(m[0]) ? 0 : 1)
    // Only combine explicit comma-separated dates. Other matches may be part of the title.
    const list = matches.every((m, i) => !i || /^\s*[、,，]\s*$/.test(
      text.slice(matches[i - 1].index + matches[i - 1][0].length, offset(m))))
    if (!list) issues.push('请核对多个日期')
    const ranges = list ? matches : matches.slice(-1)
    const selected = []
    for (const part of ranges) {
      const mo = +part[2]
      const previous = s.end
      const y = Number(part[1] || (previous ? +previous.slice(0, 4) +
        Number(previous.slice(5, 7) === '12' && mo === 1) : year))
      const start = iso(y, mo, +part[3])
      const end = part[6]
        ? iso(Number(part[4] || (mo === 12 && +part[5] === 1 ? y + 1 : y)), +(part[5] || mo), +part[6])
        : start
      if (!s.start && validDate(start)) s.start = start
      if (!validDate(start) || !validDate(end) || end < start || start <= previous ||
          Date.parse(end) - Date.parse(s.start) > 365 * 86400000) {
        issues.push('日期有误')
        break
      }
      s.end = end
      if (ranges.length > 1)
        for (let d = Date.parse(start); d <= Date.parse(end); d += 86400000)
          selected.push(new Date(d).toISOString().slice(0, 10))
    }
    if (selected.length) s.selectedDates = selected
    const m = ranges.at(-1)
    const begin = offset(ranges[0])
    const tail = text
      .slice(m.index + m[0].length)
      .replace(/^\s*\(\s*(?:周|星期|礼拜)?[一二三四五六日天月火水木金土월화수목금토일]\s*\)/, ' ')
    return text.slice(0, begin) + ' ' + tail
  }
  const slotPattern = /\(?\s*(日场|日場|午场|午場|昼公演|昼場|夜场|夜場|晚场|晚場|夜公演)\s*\)?/g
  const titlePattern = /《([^》]+)》|「([^」]+)」|『([^』]+)』|“([^”]+)”|"([^"]+)"/g
  const hallPattern =
    /(?:体育|體育|运动|運動|展览|音[乐樂]|剧|劇|文化|会展|會展|竞技|競技|球|演艺|艺术|大会|大會)(?:馆|館|场|場|中心|厅|廳|院|堂|公园)|体育|公园|劇場|ホール|ドーム|アリーナ|arena|hall|stadium|live\s*house|zepp|theat(?:er|re)/i
  // Explicit labels keep multi-word artists and unfamiliar venues intact.
  function readLabels(text, s, titles, issues) {
    const labels = /(?:艺人|歌手|演出名(?:称)?|城市|场馆|日期|时间|地点)\s*:/g
    const parts = [...text.matchAll(labels)]
    if (!parts.length) return text
    let rest = text.slice(0, parts[0].index)
    for (const [i, m] of parts.entries()) {
      const value = clean(text.slice(m.index + m[0].length, parts[i + 1]?.index))
      if (!value) continue
      if (/^(艺人|歌手)/.test(m[0])) s.artist = artistOf(value)
      else if (m[0].startsWith('演出名')) {
        if (!value.includes('\uE000')) titles.push(value)
        rest += ' \uE000 '
      } else if (m[0].startsWith('城市')) s.city = cities.get(key(value)) || value
      else if (m[0].startsWith('场馆')) s.venue = value
      else rest += ' ' + value
    }
    // A local alias can identify a city even when the display name is shared.
    const alias = key(s.venue)
    const location = locations.get(alias)
    s.venue = venues.get(alias) || s.venue
    if (location && s.city && s.city !== location) issues.push('城市与场馆不符')
    if (!s.city && location) s.city = location
    return rest
  }
  return function read(line) {
    const s = { artist: '', title: '', city: '', venue: '', start: '', end: '', slot: '', picks: null }
    const issues = []
    const titles = []
    let text = line
      .trim()
      .replace(/[\uE000-\uE002]/g, ' ')
      .replace(/[０-９．／－（）＂～：＠｜]/g, (c) => c.normalize('NFKC'))
      .replace(/^(?:\d{1,3}(?:[、)]|\.(?!\d{1,2}(?:\D|$)))|[-*•]\s+)\s*/, '')
      .replace(titlePattern, (quoted, ...parts) => {
        // e.g. 华润深圳湾体育中心“春茧”体育场
        const offset = parts.at(-2), input = parts.at(-1)
        if (quotedVenues.some((v) => {
          const i = v.indexOf(key(quoted))
          return i >= 0 && key(input.slice(0, offset)).endsWith(v.slice(0, i)) &&
            key(input.slice(offset)).startsWith(v.slice(i))
        })) return quoted
        titles.push(parts.slice(0, 5).find(Boolean).trim())
        return ' \uE000 '
      })
    // Mask festival edition numbers so e.g. 26/27 cannot be read as a date.
    const festival = text.match(/\b(?:CDJ|COUNTDOWN\s*JAPAN)\s*(\d{2,4})\s*[-/]\s*(\d{2,4})\b/i)
    if (festival) text = text.replace(festival[0], '\uE001')
    text = text.replace(
      /(?:开场|开演|入场|開演|開場|START|OPEN)?\s*\b(?:[01]?\d|2[0-3]):[0-5]\d\b(?:开场|开演|開演|開場)?/gi,
      ' ',
    )
    text = extractDate(text, s, issues).replace(
      /[(（](?:周|星期|礼拜)?[一二三四五六日天月火水木金土월화수목금토일][)）]/g,
      ' ',
    )
    // Require parentheses so session words inside artist and show names stay intact.
    text = text
      .replace(/\((matinee|evening|낮 공연|저녁 공연)\)\s*$/i, (_, slot) => /^(evening|저녁 공연)$/i.test(slot) ? ' 夜场' : ' 日场')
      .replace(slotPattern, (_, slot) => {
        const value = /夜|晚/.test(slot) ? '夜场' : '日场'
        if (s.slot && s.slot !== value) issues.push('请核对场次')
        s.slot = value
        return ' '
      })
      .replace(/\s+\(\s*\)/g, ' ')
    text = clean(readLabels(text, s, titles, issues))
    if (festival || /音乐节|音樂節|フェス|페스티벌/.test(text)) {
      s.picks = []
      if (festival) {
        s.artist = 'COUNTDOWN JAPAN ' + festival[1] + '/' + festival[2]
        text = text.replace('\uE001', ' ')
      }
      text = clean(
        text.replace(/\(((?:[^()]|\([^()]*\))+)\)/, (_, names) => {
          s.picks = lineupTokens(names, true)
            .map(({ query }) => clean(query))
            .filter(Boolean)
            .map(artistOf)
          return ' '
        }),
      )
    }

    let known = !s.artist && s.picks === null && match(text, artists, true)
    // A venue printed first may begin with an artist alias (信, YELLOW).
    if (known && match(text, venues, true)?.end > known.end) known = null
    const artistPrefix =
      known && text.slice(0, known.end) + (/^\s/.test(text.slice(known.end)) ? ' ' : '')
    if (known) {
      s.artist = known.name
      text = clean(text.slice(known.end))
    }
    const hall = match(text, venues)
    if (hall) {
      s.venue = hall.name
      s.city = locations.get(hall.alias) || s.city
      const tail = text.slice(hall.end)
      const room = tail.match(/^\s*(?:[·・-]\s*)?(?:hall|ホール|[A-Z0-9]+号馆)\s*[A-Z0-9]+/i)?.[0] || ''
      if (room) s.venue += ' ' + room.trim()
      text = clean(text.slice(0, hall.start) + ' ' + tail.slice(room.length))
    }
    const city = match(text, cities)
    if (city) {
      if (s.city && city.name !== s.city) issues.push('城市与场馆不符')
      s.city = city.name
      const parenthesized = text[city.start - 1] === '(' && text[city.end] === ')'
      const before = clean(text.slice(0, city.start - Number(parenthesized)))
      const divided = /^\s*[/|@]/.test(text.slice(city.end))
      let after = clean(
        text
          .slice(city.end + Number(parenthesized))
          .replace(/^(?:市|站|公演)(?=$|[\s,，/|@]|[\u3400-\u9fff])/, ''),
      )
      // Keep the city in names like 武汉体育中心. A venue can also come
      // before the performer in a pasted ticket listing.
      const joinedVenue =
        /^[\u3400-\u9fff]/.test(text.slice(city.end)) && !/^(?:市|站|公演)/.test(text.slice(city.end))
      const prefix = joinedVenue ? text.slice(city.start, city.end) : ''
      const leading = after.match(
        /^(\S+(?:馆|場|场|館|中心|剧院|劇場|会堂|ホール|アリーナ|ドーム))[\s,，|/]+(.+)$/,
      )
      if (
        !s.venue &&
        leading &&
        hallPattern.test(leading[1]) &&
        (leading[2].includes('\uE000') || match(leading[2], artists, true))
      ) {
        s.venue = prefix + leading[1]
        after = leading[2]
      } else if (
        !s.venue &&
        after &&
        !after.includes('\uE000') &&
        (divided || hallPattern.test(after) || (before && titles.length && before.includes('\uE000')))
      ) {
        s.venue = (hallPattern.test(after) ? prefix : '') + after.replace(/^\((.*)\)$/, '$1')
        after = ''
      }
      text = clean(before + ' ' + after)
    }
    // A quoted title or an explicit divider gives an unlisted artist a safe boundary.
    const marker = text.indexOf('\uE000')
    if (marker >= 0) {
      const left = clean(text.slice(0, marker))
      let right = clean(text.slice(marker + 1))
      if (!s.artist) s.artist = artistOf(left)
      // A quoted boundary takes precedence over a partial dictionary hit.
      if (artistPrefix && left) {
        s.artist = artistPrefix + left
      }
      if (!s.artist && right) {
        const trailingArtist = match(right, artists, true)
        if (trailingArtist) {
          s.artist = trailingArtist.name
          right = clean(right.slice(trailingArtist.end))
        }
      }
      const suffix = right.match(/^[-–—~]\s*[^-–—~\uE000]+?[-–—~](?=\s|$)/)?.[0]
      if (suffix) right = clean(right.slice(suffix.length))
      if (!s.city && right && !right.includes('\uE000')) {
        if (hallPattern.test(right)) s.venue = right
        else {
          const [place, ...extra] = right.split(/[\s/|,，]+/)
          if (place.length <= 20 && !/^(?:tour|live|extra|final)$/i.test(place)) {
            s.city = place
            s.venue = extra.join(' ')
          }
        }
        if (s.venue || s.city) right = ''
      }
      if (!s.venue && hallPattern.test(right)) {
        s.venue = right
        right = ''
      }
      s.title = [...titles, suffix, right.replace(/\uE000/g, '')].filter(Boolean).join(' ').trim()
    } else {
      const pieces = text
        .split(/\s*(?:[|,，\t]| +[-–—] +)\s*/)
        .map(clean)
        .filter(Boolean)
      if (!s.city && pieces.length >= (s.artist ? 2 : 3)) {
        const place = pieces.pop()
        if (hallPattern.test(place)) s.venue = place
        else s.city = place
      }
      if (!s.artist) {
        const first = pieces.shift() || ''
        const artist = match(first, artists, true)
        if (artist) {
          s.artist = artist.name
          pieces.unshift(clean(first.slice(artist.end)))
        } else if (!pieces.length && s.picks === null && /\s/.test(first)) {
          const [a, ...rest] = first.split(/\s+/)
          s.artist = a
          pieces.push(rest.join(' '))
          if (/[a-z]/i.test(a) && rest.some((w) => /[a-z]/i.test(w))) issues.push('请核对艺人和演出名')
        } else s.artist = first
      }
      s.title = pieces.filter(Boolean).join(' ')
    }
    if (s.city && s.venue) s.venue = venueAt(s.city, s.venue)
    if (s.city && s.venue === s.city) s.venue = ''
    if (s.picks !== null && s.title) {
      s.artist = clean(s.artist + ' ' + s.title)
      s.title = ''
    }
    if (!s.artist) issues.push('缺艺人')
    if (!s.city) issues.push('缺城市')
    if (/[《》「」『』“”"]/.test(text)) issues.push('请核对书名号')
    if (s.artist.length > 100 || s.title.length > 200 || s.city.length > 40)
      issues.push('请核对字段长度')
    return { s, issues, line }
  }
}
