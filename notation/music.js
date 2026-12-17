const steps = 'CDEFGAB'
const natural = [0, 2, 4, 5, 7, 9, 11]
const lengths = { maxima: 32, long: 16, breve: 8, whole: 4, half: 2, quarter: 1, eighth: .5, '16th': .25, '32nd': .125, '64th': 1/16, '128th': 1/32, '256th': 1/64 }

export function fixedPitch(step, alter, octave) {
  const index = steps.indexOf(step)
  if (index < 0 || !step || !Number.isInteger(alter) || Math.abs(alter) > 2 || !Number.isInteger(octave))
    throw Error('This score contains an unsupported pitch.')
  const midi = 12 * (octave + 1) + natural[index] + alter
  const pc = (midi % 12 + 12) % 12
  const white = natural.indexOf(pc)
  const sign = white >= 0 ? '' : alter < 0 ? '♭' : '♯'
  const digit = 1 + (white >= 0 ? white : natural.indexOf(pc + (sign === '♭' ? 1 : -1)))
  return { digit, sign, octave: Math.floor(midi / 12) - 5, midi }
}

export function rhythm(type, dots, quarters) {
  let base = lengths[type]
  if (!base) {
    // Some recognition tools export only a numeric duration.
    for (const candidate of Object.values(lengths)) {
      for (let d = 0; d <= 3; d++) {
        if (Math.abs(candidate * (2 - 2 ** -d) - quarters) < .00001) {
          base = candidate
          dots = d
          break
        }
      }
      if (base) break
    }
    base ??= Math.max(1/64, quarters || 1)
  }
  if (base < 2) return { lines: Math.max(0, Math.round(-Math.log2(base))), dots, extensions: 0 }
  const written = base * (2 - 2 ** -dots)
  // A dotted half fills three quarter-note slots. Fractional tails dot the final dash.
  return { lines: 0, dots: written % 1 ? Math.round(-Math.log2(1 - written % 1)) : 0, extensions: Math.floor(written) - 1 }
}

const children = (node, name) => Array.from(node.children).filter(el => el.localName === name)
const child = (node, name) => children(node, name)[0]
const val = (node, name) => child(node, name)?.textContent.trim()
const round = n => Math.round(n * 1e6) / 1e6

export function readScore(xml) {
  const doc = new DOMParser().parseFromString(xml, 'application/xml')
  if (doc.querySelector('parsererror')) throw Error('This MusicXML file could not be read.')
  if (doc.documentElement.localName !== 'score-partwise') throw Error('Choose an uncompressed partwise MusicXML score.')
  const names = new Map(Array.from(doc.querySelectorAll('score-part')).map(el => [el.id, val(el, 'part-name')]))
  const bars = [], rows = new Map()
  for (const part of children(doc.documentElement, 'part')) {
    const measures = children(part, 'measure')
    let divisions = 1, meter = ''
    measures.forEach((measure, index) => {
      const bar = bars[index] ??= { number: measure.getAttribute('number') || String(index + 1), end: 0, rows: new Map(), meter: '' }
      let cursor = 0, previous
      for (const el of measure.children) {
        const tag = el.localName
        if (tag === 'attributes') {
          divisions = Number(val(el, 'divisions')) || divisions
          const time = child(el, 'time')
          if (time && val(time, 'beats')) meter = val(time, 'beats') + '/' + val(time, 'beat-type')
          if (meter) bar.meter = meter
          continue
        }
        const duration = Number(val(el, 'duration') || 0) / divisions
        if (tag === 'forward' || tag === 'backup') {
          cursor = round(cursor + (tag === 'backup' ? -duration : duration))
          bar.end = Math.max(bar.end, cursor)
          previous = null
          continue
        }
        if (tag === 'barline') {
          const dir = child(el, 'repeat')?.getAttribute('direction')
          if (dir === 'forward') bar.repeatLeft = true
          if (dir === 'backward') bar.repeatRight = true
          continue
        }
        if (tag !== 'note') continue
        const chord = !!child(el, 'chord'), grace = !!child(el, 'grace')
        const start = chord && previous ? previous.start : cursor
        if (!chord && !grace) cursor = round(cursor + duration)
        const p = child(el, 'pitch')
        const staff = val(el, 'staff') || '1', voice = val(el, 'voice') || '1'
        const id = [part.id, staff, voice].join('/')
        if (!p && !child(el,'rest')) continue
        const pitch = p ? fixedPitch(val(p,'step'), Number(val(p,'alter') || 0), Number(val(p,'octave'))) : { digit: 0, sign: '', octave: 0, midi: -1 }
        if (chord && previous?.id === id) {
          previous.notes.push(pitch)
          continue
        }
        if (!rows.has(id)) rows.set(id, { id, part: part.id, name: names.get(part.id) || '', staff, voice })
        const events = bar.rows.get(id) || []
        bar.rows.set(id, events)
        const type = val(el, 'type')
        const dotCount = children(el, 'dot').length
        const beat = rhythm(type, dotCount, duration)
        const mod = child(el, 'time-modification')
        previous = { id, start, duration, beat, notes: [pitch], grace, triplet: mod ? val(mod, 'actual-notes') : '', ties: children(el,'tie').map(t=>t.getAttribute('type')) }
        events.push(previous)
        bar.end = Math.max(bar.end, start + duration)
      }
      if (!bar.meter) bar.meter = meter
    })
  }
  if (!rows.size) throw Error('No pitched notes or rests were found.')
  return { title: doc.querySelector('work-title, movement-title')?.textContent.trim() || 'Your score', bars,
    rows: [...rows.values()].sort((a,b) => a.part === b.part ? a.staff.localeCompare(b.staff,undefined,{numeric:true}) || a.voice.localeCompare(b.voice,undefined,{numeric:true}) : 0) }
}
