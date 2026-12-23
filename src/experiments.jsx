import React,{useState,useEffect,useRef} from 'react'
import {FlaskConical,ArrowRight,ChevronRight,Play,RotateCcw,Square} from 'lucide-react'
import {experiments} from '../data/models.mjs'
import {Dialog,useApp,Button,Chip} from './ui'
import {byId} from './data'
import {norm} from './engine.mjs'
import {runPython,warmUp} from './python'
import {CodeBlock} from './studio'
export {experiments}
function Experiment({id,close}){
  const m=experiments[id]
  const {go}=useApp()
  const initial=m.params.map(p=>p.start)
  const [values,change]=useState(initial),[state,show]=useState(''),[live,busy]=useState(false)
  const current=useRef()
  const {tiles,code,answer,note}=m.compute(...values)
  function reset(v){current.current?.stop();current.current=null;busy(false);change(v);show('')}
  useEffect(()=>{warmUp();return ()=>{current.current?.stop();current.current=null}},[])
  async function verify(){
    const job=runPython({source:code,inputs:['']})
    current.current=job
    busy(true);show('')
    try{
      const [r]=await job.promise
      if(current.current===job)show(!r.exit&&norm(r.stdout)===norm(answer)?'已用 Python 验证，结果一致。':'实际输出　'+(r.issue||r.stdout))
    }catch(e){if(current.current===job)show(e.message)}
    finally{if(current.current===job){current.current=null;busy(false);warmUp()}}
  }
  return <Dialog wide className="experiment-dialog" label={m.title} onClose={close}>
    <div className="between sim-head wrap"><small>{m.question}</small><button className="text inline" onClick={()=>reset(initial)}><RotateCcw size={15}/>重置</button></div>
    <section className="sim-stage">
      {m.params.map((p,i)=>{
        const set=v=>reset(values.map((x,k)=>k===i?v:x))
        return p.options?<div className="sim-choices inline wrap" key={p.label} role="group" aria-label={p.label}>
          <b>{p.label}</b>{p.options.map((a,j)=><button key={a} aria-pressed={values[i]===j} onClick={()=>set(j)}>{a}</button>)}</div>:
          <label className="sim-slider" key={p.label}>{p.label}<input type="range" min={p.min} max={p.max} aria-label={p.label} value={values[i]} onChange={e=>set(+e.target.value)}/><b>{values[i]}</b></label>
      })}
      <div className="sim-tiles">{tiles.map(([text,label,lit],i)=><div key={i} className={'sim-tile '+(lit?'lit':'')}><b>{String(text)}</b><small>{label}</small></div>)}</div>
      <div className="sim-state"><CodeBlock code={code}/><div><b>预计输出</b><pre className="prediction">{answer}</pre></div></div>
      <p>{note}</p>{state&&<p className="sim-status" role="status">{state}</p>}
    </section>
    <footer className="between wrap"><button className="text inline" onClick={()=>{close();go('lesson/'+id)}}>回到课程<ChevronRight size={15}/></button>{live?<Button kind="danger" icon={Square} onClick={()=>current.current?.stop()}>停止</Button>:<Button icon={Play} onClick={verify}>用 Python 验证</Button>}</footer>
  </Dialog>
}
export function ModelLink({id}){
  const m=experiments[id],[open,set]=useState(false)
  return !m?null:<><button className="model-link" onClick={()=>set(true)}>
    <div className="badge blue"><FlaskConical size={21}/></div><span><strong>互动实验 · {m.title}</strong><small>{m.question}</small></span><ArrowRight size={17}/>
  </button>{open&&<Experiment id={id} close={()=>set(false)}/>}</>
}
export function Shelf(){
  const [id,set]=useState(null)
  return <section className="panel shelf"><div className="between"><h2>互动实验</h2><Chip color="blue">{Object.keys(experiments).filter(k=>byId[k]).length} 个实验</Chip></div>
    <div className="shelf-grid">{Object.values(experiments).filter(m=>byId[m.id]).map(m=><button key={m.id} onClick={()=>set(m.id)}><FlaskConical size={17}/><span>{m.title}</span><ChevronRight size={16}/></button>)}</div>
    {id&&<Experiment id={id} close={()=>set(null)}/>}
  </section>
}
