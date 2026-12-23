import {debugCase} from '../data/debug.mjs'
import {content} from './content.mjs'
import {readFileSync} from 'node:fs'
import {loadPyodide} from 'pyodide'
import {strict as assert} from 'node:assert'
import {check,norm,scriptVariant} from '../src/engine.mjs'
const partial=process.argv.includes('--partial')
const filter=process.argv.find(v=>v.startsWith('--stage='))?.slice(8).split(',').map(Number)
const {lessons,questions}=content({partial})
const jobs=[]
for(const l of lessons.filter(x=>!filter||filter.includes(x.stage))){
  jobs.push(['lesson '+l.id,l.source,[{input:l.stdin,output:l.expected}]])
  const qs=questions.filter(q=>q.lesson===l.id)
  assert.deepEqual(qs.map(q=>q.point),[0,1,2,-1])
  for(const q of qs){
    if(q.t==='c'){
      jobs.push(['lab '+q.id,q.solution,q.cases,q.starter])
    }else{
      for(const answer of q.answer.split('∥'))assert(check(q,answer),q.id)
      if(q.options)assert.equal(q.options.filter(o=>check(q,o)).length,1)
      jobs.push([q.t+' '+q.id,q.demo,[{input:q.stdin,output:q.expected}]])
    }
  }
}
assert(jobs.length)
console.log(lessons.length+' lessons, '+lessons.length*3+' concepts, '+questions.length+' questions, '+lessons.reduce((s,l)=>s+l.steps.length,0)+' guided steps, '+questions.filter(q=>q.project).length+' projects, '+questions.reduce((s,q)=>s+(q.cases?.length||0),0)+' lab tests')
if(process.argv.includes('--structure'))process.exit(0)
const py=await loadPyodide({stdout:()=>{},stderr:()=>{},env:{PYTHONHASHSEED:'17',TZ:'UTC'}})
console.log('Python '+py.runPython('import sys;sys.version.split()[0]'))
const run=py.runPython(readFileSync('runtime/kernel.py','utf8'))
async function execute(source,input,trace=false,files=[]){
  const result=run(JSON.stringify({source,input,trace,inspect:true,files}))
  try{return JSON.parse(await result)}
  finally{result.destroy?.()}
}
let errors=0,checks=0
for(const [id,source,cases,starter] of jobs){
  if(starter){
    try{py.runPython('compile('+JSON.stringify(starter)+', "main.py", "exec", flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT) is not None')}
    catch(e){console.error(id,'Invalid starter:',e.message);errors++}
  }
  for(let k=0;k<cases.length;k++){
    const {input,output}=cases[k]
    try{
      const r=await execute(source,input,!starter||!k)
      if(r.exit||r.stderr||r.issue||norm(r.stdout)!==norm(output)||(!k&&!r.frames.length)){
        console.error(id,JSON.stringify({input,output,actual:r.stdout,problem:r.issue,stderr:r.stderr,frames:r.frames.length}).slice(0,600))
        errors++
      }
      checks++
    }catch(e){console.error(id,String(e).slice(-600));errors++}
  }
}
console.log(jobs.length+' programs, '+checks+' outputs checked. Failures: '+errors)
if(errors)process.exit(1)
if(process.argv.includes('--limits')){
  for(const source of [lessons.find(l=>l.id===55)?.source,...questions.filter(q=>q.lesson===55).flatMap(q=>q.solution?[q.solution,q.starter]:[q.demo])].filter(Boolean)){
    const converted=scriptVariant(source)
    assert(converted&&converted.includes('asyncio.run('))
    assert(py.runPython('compile('+JSON.stringify(converted)+', "main.py", "exec") is not None'))
  }
  assert.equal(scriptVariant('print("hello")'),null)
  const variants=questions.filter(q=>q.project&&(!filter||filter.includes(q.stage)))
  for(const q of variants){
    const bug=debugCase(q)
    let passed=0,failed=0
    for(const c of q.cases){
      const result=await execute(bug.code,c.input,c===bug.test)
      assert(!result.syntax,q.id+' invalid buggy starter')
      const ok=!result.exit&&!result.issue&&norm(result.stdout)===norm(c.output)
      if(c===bug.test){
        assert(!ok,q.id+' reproduction must fail')
        assert(result.frames.length,q.id+' should be traceable')
      }
      if(ok)passed++
      else failed++
    }
    assert(passed&&failed,q.id+' should have passing and failing test cases')
  }
  console.log(variants.length+' intentional bugs exposed in their regression cases.')
  const r=await execute('a = 7\nb = a + 1\nprint(b)','',true)
  assert.equal(r.frames[2].values[1][2],'8')
  assert.equal(r.frames.at(-1).output,'8\n')
  for(const [source,key,n] of [
    ['if True\n pass','SyntaxError',1],['if True:\npass','IndentationError',2],['print(1 / 0)','ZeroDivisionError',1],
    ['def g():\n    return missing\ng()','NameError',2],['input()','EOFError',1],['[1][7]','IndexError',1]
  ]){
    const x=await execute(source,'')
    assert.equal(x.kind,key);assert.equal(x.line,n)
  }
  assert.equal((await execute('print("a"*38000)','')).kind,'OutputLimit')
  assert.equal((await execute('for i in range(600):\n    total=i','',true)).frames.length,240)
  const f=await execute('from pathlib import Path\nprint(Path("a.txt").read_text(encoding="utf-8"))\nPath("b.txt").write_text("完成", encoding="utf-8")','',false,[{name:'a.txt',text:'小松'}])
  assert.equal(f.stdout,'小松\n');assert.equal(f.files.find(v=>v.name==='b.txt').text,'完成')
  assert.equal((await execute('from pathlib import Path\nprint(Path("b.txt").exists())','')).stdout,'False\n')
  const gen=await execute('def items():\n    yield 42\nprint(list(items()))','',true)
  assert(gen.frames.some(f=>f.event==='yield'&&f.note==='42'))
  const thrown=await execute('print(1/0)','',true)
  assert(thrown.frames.some(f=>f.event==='unwind'))
  assert.equal(r.frames.at(-1).event,'return')
  const k=await execute('import asyncio\nawait asyncio.sleep(0)\nprint("done")','',true)
  assert(k.frames.some(f=>f.event==='await'))
  assert.equal(k.stdout,'done\n')
  console.log('Additional runner checks: trace, diagnostics, size limit, file previews, case directories and top-level await passed.')
}
run.destroy()
