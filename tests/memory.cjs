const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const source = fs.readFileSync(path.join(__dirname, '..', 'memory.js'), 'utf8')
const { playlistURL, playlistFromPaste, musicPlatform, playlistData } = vm.runInNewContext(
  source + '\n;({playlistURL,playlistFromPaste,musicPlatform,playlistData})',
  { URL },
)

test('playlist links keep queries and fragments, including other music sites', () => {
  for (const [host, name] of [
    ['y.qq.com', 'QQ 音乐'],
    ['music.163.com', '网易云音乐'],
    ['music.apple.com', 'Apple Music'],
    ['open.spotify.com', 'Spotify'],
    ['music.youtube.com', 'YouTube Music'],
    ['music.example.org', 'music.example.org'],
    ['notspotify.com', 'notspotify.com'],
  ]) {
    const link = 'https://' + host + '/#/playlist?id=123&from=test'
    assert.equal(musicPlatform(playlistURL(link)), name)
    assert.equal(playlistFromPaste('分享歌单《夏天》 ' + link + ' （来自音乐平台）'), link)
  }
})
test('only single web links are actionable; old song notes stay intact', () => {
  for (const input of [
    'javascript:alert(1)',
    'data:text/plain,Hi',
    '//example.org',
    'https://',
    'https://name:pass@example.org',
    '歌单',
  ]) {
    assert.equal(playlistURL(input), null)
  }
  const notes = '序曲\n第一首'
  const link = 'https://example.org/songs'
  assert.equal(playlistFromPaste(link + ' ' + link), '')
  assert.equal(playlistData({ setlist: link }).url.href, link)
  assert.equal(playlistData({ setlist: notes }).url, null)
  assert.equal(playlistData({ setlist: notes, playlist: link }).text, notes)
})
