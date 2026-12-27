import {titles} from '../src/campaign.js'
import assert from 'node:assert/strict'
import {readFileSync, existsSync} from 'node:fs'
import {historyEntries} from '../src/history.js'

// main.js links chapter interludes to entries by index, so the original order is fixed.
const fixed = [
  'Korea Under Japanese Rule', 'The March First Movement', 'Colonial Police Repression',
  'Seodaemun Prison', 'The Jeam-ri Massacre', 'Independence Armies in Manchuria',
  'The Battle of Bongodong', 'The Battles of Cheongsanri', 'The Gando Massacre', 'Liberation'
]
assert.deepEqual(historyEntries.slice(0, fixed.length).map(e => e.title), fixed)
assert.equal(new Set(historyEntries.map(e => e.title)).size, historyEntries.length)

const sources = readFileSync(new URL('../historical-sources.md', import.meta.url), 'utf8')
for (const entry of historyEntries) {
  assert.ok(entry.date && entry.body, entry.title)
  assert.doesNotMatch(entry.title + entry.date + entry.body, /[<>&]/, entry.title)
  assert.ok(entry.links.length >= 2, entry.title)
  assert.ok(sources.includes('### ' + entry.title), entry.title + ' has no source notes')
  for (const link of entry.links) {
    assert.equal(new URL(link.url).protocol, 'https:')
    assert.ok(sources.includes(link.url), link.url)
  }
  if (entry.image) assert.ok(existsSync(new URL('../public' + entry.image, import.meta.url)))
}

// The ending shows every entry that has an image.
assert.deepEqual(historyEntries.filter(e => e.image).map(e => e.title), [fixed[1], fixed[2]])

const chapter = historyEntries.find(e => e.title.startsWith('Chapter VIII'))
assert.match(chapter.body, /fictional composite/)
assert.match(chapter.body, /ford/)
for(const {name,scene} of titles) assert.ok(existsSync(new URL('../public/scenes/'+scene+'.webp',import.meta.url)),name+' has no picture on its card')
console.log('history ok:', historyEntries.length, 'entries')
