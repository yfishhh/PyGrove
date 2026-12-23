import React,{useEffect,useRef,useState,useLayoutEffect} from 'react'
import {ArrowLeft,ArrowRight,RotateCcw,Check,FileCode2,Footprints,Terminal} from 'lucide-react'
import {Dialog,Button,Tool,Chip} from './ui'
import {Syntax} from './studio'

export function Walkthrough({lesson}){
  const [open,toggle]=useState(false)
  return <div className="walk-head between">
    <h3 className="inline"><FileCode2 size={18}/>示例代码</h3>
    <Button kind="soft" icon={Footprints} onClick={()=>toggle(true)}>分步讲解<span>{lesson.steps.length} 步</span></Button>
    {open&&<Player lesson={lesson} close={()=>toggle(false)}/>}
  </div>
}
function Player({lesson,close}){
  const [at,step]=useState(0)
  const steps=lesson.steps,now=steps[at],last=at===steps.length-1
  const box=useRef(),grid=useRef()
  const rows=lesson.source.split('\n')
  function showLine(line){
    const list=box.current
    const target=list.children[line-1]
    grid.current.scrollTop=0
    if(target)list.scrollTop=target.offsetTop-(list.clientHeight-target.offsetHeight)*.4
  }
  useEffect(()=>{showLine(now.focus[0])},[now])
  useEffect(()=>{
    function key(e){
      if(e.metaKey||e.ctrlKey||e.altKey)return
      if(e.key==='ArrowRight'){e.preventDefault();step(v=>Math.min(steps.length-1,v+1))}
      if(e.key==='ArrowLeft'){e.preventDefault();step(v=>Math.max(0,v-1))}
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[steps])
  return <Dialog label="分步讲解" onClose={close} className="walk-dialog">
    <div className="walk-meta between wrap"><strong>{lesson.name}</strong><small>基于原始示例讲解，编辑器里的修改会保留。</small></div>
    <div className="walk-grid" ref={grid}>
      <div className="walk-code" ref={box} style={{'--rows':rows.length}} tabIndex={0} aria-label="示例代码与当前高亮行" role="region">
        {rows.map((line,i)=><div className={'walk-line '+(now.focus.includes(i+1)?'lit':'')} key={i}>
          <span className="mono" aria-hidden>{i+1}</span><Syntax code={line||' '}/>
        </div>)}
      </div>
      <section className="walk-detail" aria-live="polite" aria-atomic>
        <div className="between wrap"><Chip color="blue">第 {at+1} / {steps.length} 步</Chip><div className="line-links inline"><small>定位行</small>{now.focus.map(n=><button key={n} className="mono" onClick={()=>showLine(n)} aria-label={'定位第 '+n+' 行'}>{n}</button>)}</div></div>
        <h3>{now.title}</h3>
        <p>{now.explain}</p>
        <dl>{now.fields.map(([label,value])=><div key={label}><dt>{label}</dt><dd className="mono">{value}</dd></div>)}</dl>
        {last&&<div className="walk-output"><span className="inline good"><Terminal size={16}/>最终输出</span><pre>{lesson.expected}</pre></div>}
      </section>
    </div>
    <footer className="between wrap">
      <div className="inline step-controls">
        <Tool icon={RotateCcw} label="回到第一步" disabled={!at} onClick={()=>step(0)}/>
        <div className="inline step-dots">{steps.map((s,i)=><button key={i} aria-label={'跳至第 '+(i+1)+' 步'} title={s.title} aria-current={i===at?'step':undefined} onClick={()=>step(i)} className={i===at?'now':i<at?'visited':''}><span/></button>)}</div>
      </div>
      <div className="inline"><small>← → 切换</small>
        <Button icon={ArrowLeft} kind="outline" disabled={!at} onClick={()=>step(at-1)}>上一步</Button>
        {last?<Button icon={Check} onClick={close}>回到示例</Button>:<Button onClick={()=>step(at+1)}>下一步<ArrowRight size={16}/></Button>}
      </div>
    </footer>
  </Dialog>
}
