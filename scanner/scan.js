// Recognition adapted from Sheetscan, AGPL-3.0: https://github.com/dsalex1/sheetscan
import { loadPages } from './input.js'
const fileInput = document.querySelector('#file')
const status = document.querySelector('#status')
let worker
function scan(pages) {
  return new Promise((resolve, reject) => {
    worker?.terminate()
    worker = new Worker(new URL('./omr.worker.js', import.meta.url), { type: 'module' })
    let port = null
    if (typeof WebAssembly.Suspending !== 'function') {
      if (typeof SharedArrayBuffer !== 'function') return reject(new Error('This browser cannot enable the shared memory needed for scanning. Please reload once or try a current Chrome or Edge browser.'))
      const channel = new MessageChannel()
      new Worker(new URL('./ort.worker.js', import.meta.url), { type: 'module' }).postMessage({ port: channel.port1 }, [channel.port1])
      port = channel.port2
    }
    worker.onmessage = ({data}) => {
      if (data.type === 'status') status.textContent = data.text
      if (data.type === 'error') reject(new Error(data.text))
      if (data.type === 'result') resolve(data.xml)
    }
    worker.onerror = e => reject(new Error(e.message || 'The scanner could not start.'))
    worker.postMessage({pages: pages.map(p => p.png), port}, port ? [port] : [])
  })
}
fileInput.addEventListener('change', async () => {
 const file = fileInput.files[0]
 if (!file) return
 try {
   if (/\.(xml|musicxml)$/i.test(file.name)) window.showConverted(await file.text())
   else {
     status.textContent = 'Preparing your music…'
     const pages = await loadPages([file], n => status.textContent = `Preparing page ${n}…`)
     window.showConverted(await scan(pages))
     status.textContent = 'Scan complete. Please check the notes against your original sheet.'
     pages.forEach(p => URL.revokeObjectURL(p.url))
   }
 } catch(e) { status.textContent = `Could not convert this file: ${e.message}` }
 fileInput.value = ''
})
