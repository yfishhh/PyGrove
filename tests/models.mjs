import assert from 'node:assert/strict'
import {loadPyodide} from 'pyodide'
import {experiments} from '../data/models.mjs'
const py=await loadPyodide({stdout:()=>{},stderr:()=>{}})
const run=py.runPython(String.raw`
import io
from contextlib import redirect_stdout
def run(source):
    with redirect_stdout(io.StringIO()) as out:
        exec(source, {"__name__": "__main__"})
    return out.getvalue().rstrip("\n")
run`)
function* combinations([p,...rest]){
  if(!p){yield [];return}
  const lo=p.min??0,hi=p.max??p.options.length-1
  for(let i=lo;i<=hi;i++)for(const t of combinations(rest))yield [i,...t]
}
let total=0
assert.equal(Object.keys(experiments).length,15)
for(const exp of Object.values(experiments)){
  let start=false
  for(const args of combinations(exp.params)){
    start ||= args.every((v,i)=>v===exp.params[i].start)
    const {code,answer,tiles,note}=exp.compute(...args)
    assert(tiles.length&&tiles.every(t=>t[0]!==undefined&&t[1]!==undefined)&&note&&code)
    assert.equal(run(code),answer,exp.title+' '+args.join(', ')+'\n'+code)
    total++
  }
  assert(start,exp.title+' starting state')
}
run.destroy()
console.log('Python verified all '+total+' states of 15 interactive experiments.')
