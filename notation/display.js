import { readScore } from './music.js'
import { engrave } from './engrave.js'
import example from './example.musicxml?raw'
import './score.css'

const result = document.querySelector('#result')
const print = document.querySelector('#print')
let score, currentWidth, printing = false

function draw(width) {
  currentWidth = width
  engrave(result, score, width)
}

window.showConverted = xml => {
  const parsed = readScore(xml)
  score = parsed
  document.querySelector('#title').textContent = score.title
  document.querySelector('#score-key').hidden = false
  document.querySelector('#score-meter').textContent = score.bars[0]?.meter || ''
  document.querySelector('#status').textContent = ''
  print.hidden = false
  draw(result.clientWidth)
  document.querySelector('.output').scrollIntoView({block:'start'})
}

document.querySelector('#example').onclick = () => window.showConverted(example)
print.onclick = () => window.print()
new ResizeObserver(() => {
  if (score && !printing && result.clientWidth !== currentWidth) draw(result.clientWidth)
}).observe(result)
window.addEventListener('beforeprint', () => {
  printing = true
  if (score) draw(Math.min(680,result.clientWidth))
})
window.addEventListener('afterprint', () => {
  printing = false
  if (score) draw(result.clientWidth)
})
