import test from 'node:test'
import assert from 'node:assert/strict'
import { fixedPitch, rhythm } from '../notation/music.js'

test('black keys retain flats and sharps, while enharmonic white keys use their piano number', () => {
  assert.deepEqual(fixedPitch('B', -1, 4), { digit: 7, sign: '♭', octave: 0, midi: 70 })
  assert.equal(fixedPitch('F', 1, 4).sign, '♯')
  assert.deepEqual(fixedPitch('B', 1, 4), { digit: 1, sign: '', octave: 1, midi: 72 })
  assert.equal(fixedPitch('C', -1, 4).octave, -1)
})

test('dots, dashes and lines distinguish dotted short notes from held beats', () => {
  assert.deepEqual(rhythm('eighth', 1, .75), { lines: 1, dots: 1, extensions: 0 })
  assert.deepEqual(rhythm('half', 1, 3), { lines: 0, dots: 0, extensions: 2 })
  assert.deepEqual(rhythm('', 0, 4), { lines: 0, dots: 0, extensions: 3 })
  assert.equal(rhythm('16th', 0, .25).lines, 2)
  assert.equal(rhythm('eighth', 0, 1/3).lines, 1)
})
