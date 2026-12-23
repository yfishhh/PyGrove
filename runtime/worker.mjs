// This worker receives the bundled resources via a build-time constant named pack.
// Its transient filesystem and interpreter are discarded after one request.
const root='https://pygrove.invalid/python/'
const names=['pyodide.mjs','pyodide.asm.mjs']
const send=globalThis.postMessage.bind(globalThis)
async function extract(name){
  const raw=atob(pack.files[name])
  const bytes=new Uint8Array(raw.length)
  for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
  const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
  return new Response(stream,{headers:{'Content-Type':name.endsWith('.wasm')?'application/wasm':'application/octet-stream'}})
}
globalThis.fetch=async url=>{
  const file=String(url).slice(root.length)
  if(String(url)!==root+file||!['pyodide.asm.wasm','python_stdlib.zip'].includes(file))throw Error('离线版没有这个资源')
  return extract(file)
}
async function loadModule(name){
  const source=await (await extract(name)).arrayBuffer()
  const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
  try{return await import(url)}finally{URL.revokeObjectURL(url)}
}
async function boot(){
  const [{loadPyodide},{default:createPyodideModule},lockFileContents]=await Promise.all([
    ...names.map(loadModule),extract('pyodide-lock.json').then(r=>r.json())
  ])
  const py=await loadPyodide({indexURL:root,packageBaseUrl:root,createPyodideModule,lockFileContents,
    stdout:()=>{},stderr:()=>{},stdin:()=>null,jsglobals:Object.create(null),env:{PYTHONHASHSEED:'17',TZ:'UTC'}})
  const run=py.runPython(pack.kernel)
  const stringify=JSON.stringify,parse=JSON.parse
  self.onmessage=async e=>{
    try{
      const {source,inputs,trace,files,inspect}=e.data
      for(let i=0;i<inputs.length;i++){
        send({type:'start',index:i})
        const pending=run(stringify({source,input:inputs[i],trace,files,inspect}))
        let value
        try{value=parse(await pending)}finally{pending.destroy?.()}
        send({type:'case',index:i,value})
        if(value.syntax)break
      }
      send({type:'done'})
    }catch(error){send({type:'error',message:String(error).slice(0,900)})}
  }
  send({type:'ready',version:py.runPython('import sys;sys.version.split()[0]')})
}
boot().catch(e=>send({type:'error',message:String(e).slice(0,1200)}))
