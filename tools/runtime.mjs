import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
const read=name=>readFileSync(name,'utf8')
export const csp="default-src 'none'; script-src 'unsafe-inline' 'wasm-unsafe-eval' blob:; worker-src blob:; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'"
export function workerPayload(){
  const files={}
  for(const file of ['pyodide.mjs','pyodide.asm.mjs','pyodide.asm.wasm','pyodide-lock.json','python_stdlib.zip']){
    const bytes=readFileSync('node_modules/pyodide/'+file)
    files[file]=gzipSync(bytes,{level:9}).toString('base64')
  }
  const data={files,kernel:read('runtime/kernel.py')}
  const js='const pack='+JSON.stringify(data)+';\n'+read('runtime/worker.mjs')
  return '<script type="text/plain" id="python-worker">'+js.replaceAll(/<\/script/gi,'<\\/script')+'</script>'
}
