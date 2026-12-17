// Each bar has one horizontal timeline shared by all staves and voices.
// All dimensions are in score units. A narrow screen wraps between complete bars.
const NS = 'http://www.w3.org/2000/svg'
const snap = n => Math.round(n * 1e5) / 1e5
function svg(parent, tag, attrs, content) {
  const el = document.createElementNS(NS, tag)
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value)
  if (content !== undefined) el.textContent = content
  parent.append(el)
  return el
}
const line = (p,x1,y1,x2,y2,width=1.3) => svg(p,'line',{x1,y1,x2,y2,stroke:'currentColor','stroke-width':width})
const dot = (p,cx,cy,r=1.9) => svg(p,'circle',{cx,cy,r,fill:'currentColor'})
const text = (p,x,y,str,size=22,cls='digit') => svg(p,'text',{x,y,'font-size':size,'text-anchor':'middle',class:cls},str)

function prepare(bar) {
  const slots = new Map()
  function reserve(time, left, right) {
    const key = snap(time)
    const slot = slots.get(key) || {time:key,left:0,right:0}
    slot.left = Math.max(slot.left,left)
    slot.right = Math.max(slot.right,right)
    slots.set(key,slot)
  }
  reserve(0, 0, 0)
  const graceCount = new Map()
  for (const [row, events] of bar.rows) {
    for (const e of events) {
      const k = row + ':' + e.start
      if (e.grace) graceCount.set(k,(graceCount.get(k)||0)+1)
      reserve(e.start, 13+(graceCount.get(k)||0)*25, 12+e.beat.dots*6)
      for (let j=1;j<=e.beat.extensions;j++) reserve(e.start+j*e.duration/(e.beat.extensions+1+(e.beat.dots ? 1-2**-e.beat.dots : 0)),10,10)
    }
  }
  const positions = new Map()
  let x = bar.repeatLeft ? 17 : 5, prev
  for (const slot of [...slots.values()].sort((a,b)=>a.time-b.time)) {
    x += prev ? Math.max(prev.right+slot.left+3,(slot.time-prev.time)*38) : slot.left
    positions.set(slot.time,x)
    prev = slot
  }
  const width = x + Math.max(prev.right+8,Math.min(60,(bar.end-prev.time)*32)) + (bar.repeatRight ? 10 : 0)
  return {bar,positions,width,graceCount}
}

function metrics(event) {
  const notes = [...event.notes].sort((a,b)=>a.midi-b.midi)
  const layers = [], below = Math.max(0,-notes[0].octave)*5 + event.beat.lines*4 + 7
  let y = 0
  for (const [i,note] of notes.entries()) {
    if (i) y -= 24 + Math.max(0,notes[i-1].octave)*5 + Math.max(0,-note.octave)*5
    layers.push({y,note})
  }
  const above = -y + 22 + Math.max(0,notes.at(-1).octave)*5
  return {layers,above,below}
}

function drawEvent(p, x, y, e) {
  const group = svg(p,'g',{transform:'translate('+x+' '+y+')'+(e.grace?' scale(.65)':'')})
  const layout = metrics(e)
  const labels = []
  for (const [i,{y:dy,note}] of layout.layers.entries()) {
    labels.push(note.sign+note.digit)
    text(group,0,dy,note.digit)
    if (note.sign) text(group,-11,dy-10,note.sign,15,'accidental')
    for (let d=0;d<Math.abs(note.octave);d++) {
      const markY = note.octave > 0 ? dy-21-d*5 : dy+6+(i===0 ? e.beat.lines*4 : 0)+d*5
      dot(group,0,markY)
    }
  }
  svg(group,'title',{},(e.grace?'Grace note · ':'')+labels.join(' + ')+' · '+Number(e.duration.toFixed(3))+' quarter-note beats')
  return layout
}

function drawRow(p, m, row, x0, y, stretch, ties, systemLeft) {
  const pos = t => x0 + stretch*m.positions.get(snap(t))
  const events = (m.bar.rows.get(row.id)||[]).slice().sort((a,b)=>a.start-b.start)
  const graceIndex = new Map()
  const numerator = Number(m.bar.meter.split('/')[0]), denominator = Number(m.bar.meter.split('/')[1]) || 4
  const beatLength = 4/denominator * (numerator > 3 && numerator%3 === 0 && denominator === 8 ? 3 : 1)
  let prev, tupleCount=0
  for (const e of events) {
    let x = pos(e.start)
    if (e.grace) {
      const i = graceIndex.get(e.start)||0
      x -= 24*((m.graceCount.get(row.id+':'+e.start)||1)-i)
      graceIndex.set(e.start,i+1)
    }
    const layout = drawEvent(p,x,y,e)
    const {extensions,lines,dots} = e.beat
    let lastX=x
    for (let j=1;j<=extensions;j++) {
      lastX = pos(e.start+j*e.duration/(extensions+1+(dots ? 1-2**-dots : 0)))
      if (e.notes[0].digit===0) text(p,lastX,y,'0')
      else line(p,lastX-6,y-7,lastX+6,y-7,1.8)
    }
    for (let j=0;j<dots;j++) dot(p,lastX+11+j*5,y-8)
    const sameBeat = prev && Math.floor((e.start+.00001)/beatLength) === Math.floor((prev.e.start+.00001)/beatLength)
    const connected = sameBeat && !e.grace && Math.abs(prev.e.start+prev.e.duration-e.start)<.0001
    for (let k=0;k<lines;k++) {
      const left = connected && prev.e.beat.lines>k ? prev.x+7 : x-7
      line(p,left,y+4+k*4,x+7,y+4+k*4)
    }
    if (e.triplet && (!prev || prev.e.triplet!==e.triplet || tupleCount >= Number(e.triplet))) tupleCount=0
    if (e.triplet && tupleCount++ === 0) text(p,x,y-layout.above-4,e.triplet,12,'tuplet')
    if (!e.triplet) tupleCount=0
    const tieY = y-layout.above-2
    if (e.ties.includes('stop')) {
      const start = ties.get(row.id) || { x:systemLeft, y:tieY }
      drawTie(p,start.x,start.y,x,tieY)
      ties.delete(row.id)
    }
    if (e.ties.includes('start')) ties.set(row.id,{x,y:tieY})
    if (!e.grace) prev = {e,x}
  }
}

function drawTie(parent, x1, y1, x2, y2) {
  if (x2 <= x1) return
  const middle = (x1+x2)/2
  const peak = Math.min(y1,y2)-Math.min(13,(x2-x1)/4)
  svg(parent,'path',{d:'M '+x1+' '+y1+' Q '+middle+' '+peak+' '+x2+' '+y2,class:'tie'})
}

function rowLabels(rows) {
  if (rows.length===1) return ['']
  const parts = new Set(rows.map(r=>r.part))
  return rows.map(r=>{
    const siblings = rows.filter(s=>s.part===r.part)
    const staves = new Set(siblings.map(s=>s.staff))
    const labels = []
    if (parts.size>1) labels.push(r.name && rows.every(s=>s.part===r.part || s.name!==r.name) ? r.name : r.part)
    if (staves.size>1) labels.push(staves.size===2 && ['1','2'].includes(r.staff) ? (r.staff==='1'?'Upper':'Lower') : 'Staff '+r.staff)
    if (siblings.filter(s=>s.staff===r.staff).length>1) labels.push('V'+r.voice)
    return labels.join(' · ')
  })
}

function drawSystem(root, system, score, labels, width, margin, last) {
  const compactWidth = system.reduce((s,m)=>s+m.width,0)
  const scale = Math.min(last?1.35:1.6,Math.max(1,(width-margin-8)/compactWidth))
  const actual = Math.ceil(margin+compactWidth*scale+8)
  const frame = document.createElement('div')
  frame.className = 'score-system'
  root.append(frame)
  let height=22
  const baselines=score.rows.map(row=>{
    let above=23,below=12
    for (const m of system) for (const e of m.bar.rows.get(row.id)||[]) {
      const v=metrics(e)
      above=Math.max(above,v.above+(e.triplet?19:e.ties.length?12:0))
      below=Math.max(below,v.below)
    }
    const y=height+above
    height=y+below+13
    return y
  })
  const sheet=svg(frame,'svg',{width:actual,height,viewBox:'0 0 '+actual+' '+height,role:'img','aria-label':'Fixed-C numbered notation, measures '+system[0].bar.number+' to '+system.at(-1).bar.number})
  const ties = new Map()
  let x=margin
  for (const [i,y] of baselines.entries()) {
    if (labels[i]) {
      const label=text(sheet,3,y-3,labels[i],12,'staff-label')
      label.setAttribute('text-anchor','start')
      if (labels[i].length>10) {label.setAttribute('textLength',margin-9);label.setAttribute('lengthAdjust','spacingAndGlyphs')}
    }
  }
  for (const [i,m] of system.entries()) {
    const bar=m.bar, right=x+m.width*scale
    if (i===0 || bar.newMeter) {
      const label='m. '+bar.number+(bar.newMeter && bar !== score.bars[0] && bar.meter ? '    '+bar.meter : '')
      const t=text(sheet,x+2,13,label,12,'bar-number')
      t.setAttribute('text-anchor','start')
    }
    for (const [r,row] of score.rows.entries()) {
      const y=baselines[r]
      drawRow(sheet,m,row,x,y,scale,ties,margin)
      line(sheet,right,y-19,right,y+5)
      if (i===0 || bar.repeatLeft) line(sheet,x,y-19,x,y+5)
      if (bar.repeatLeft) {line(sheet,x+3,y-19,x+3,y+5);dot(sheet,x+8,y-12);dot(sheet,x+8,y-3)}
      if (bar.repeatRight) {line(sheet,right-3,y-19,right-3,y+5);dot(sheet,right-8,y-12);dot(sheet,right-8,y-3)}
      if (last && i===system.length-1) line(sheet,right+3,y-19,right+3,y+5,2.7)
    }
    x=right
  }
  for (const start of ties.values()) drawTie(sheet,start.x,start.y,x-2,start.y)
}

export function engrave(root, score, width) {
  root.replaceChildren()
  const labels=rowLabels(score.rows)
  const margin=score.rows.length===1?3:Math.min(96,Math.max(...labels.map(s=>s.length))*7+12)
  const systems=[]
  let system=[], used=margin
  score.bars.forEach((bar,i)=>{
    bar.newMeter=bar.meter && bar.meter!==score.bars[i-1]?.meter
    const m=prepare(bar)
    if (system.length && used+m.width+8>width) {systems.push(system);system=[];used=margin}
    system.push(m)
    used+=m.width
  })
  if (system.length) systems.push(system)
  systems.forEach((s,i)=>drawSystem(root,s,score,labels,width,margin,i===systems.length-1))
}
