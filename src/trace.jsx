import React,{useEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,RotateCcw,Play,Pause,Terminal,Check} from 'lucide-react'
import {Dialog,Button,Tool,Chip} from './ui'
import {Syntax} from './studio'
const scope=name=>name==='<module>'?'主程序':name
export function Trace({result,close}){
  const [at,seek]=useState(0),[play,toggle]=useState(false)
  const {frames,source}=result,frame=frames[at],last=at===frames.length-1
  const previous=frames[at-1],code=useRef()
  const step=n=>{toggle(false);seek(v=>Math.min(frames.length-1,Math.max(0,v+n)))}
  const changed=(name,value)=>!previous?.values.some(([k,,v])=>name===k&&v===value)
  useEffect(()=>{
    const block=code.current,row=block?.children[frame.line-1]
    if(row)block.scrollTop=row.offsetTop-(block.clientHeight-row.offsetHeight)*.4
  },[frame])
  useEffect(()=>{
    if(!play)return
    if(last){toggle(false);return}
    const t=setTimeout(()=>seek(v=>Math.min(v+1,frames.length-1)),680)
    return ()=>clearTimeout(t)
  },[play,last,at])
  useEffect(()=>{
    function key(e){
      if(e.target?.type==='range'||e.metaKey||e.altKey||e.ctrlKey)return
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return
      e.preventDefault();step(e.key==='ArrowLeft'?-1:1)
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  },[])
  const verb=({line:'即将执行',yield:'交出一项',await:'协程暂停',unwind:'异常退出',exception:'出现异常',
    return:frame.stack.length===1?'运行结束':'离开函数'})[frame.event]
  const note=({return:'返回值',yield:'产生的值',exception:'异常'})[frame.event]||'提示'
  return <Dialog className="walk-dialog trace-dialog" label="代码回放" onClose={close}>
    <div className="walk-meta between wrap"><strong>main.py · 本次执行</strong><small>「即将执行」显示执行前的变量，绿色表示新增或变化。← → 单步切换</small></div>
    <div className="walk-grid">
      <div className="walk-code" ref={code} style={{'--rows':source.split('\n').length}} role="region" aria-label="运行代码" tabIndex={0}>
        {source.split('\n').map((line,i)=><div className={'walk-line '+(frame.line===i+1?'lit':'')} key={i}><span className="mono">{i+1}</span><Syntax code={line||' '}/></div>)}
      </div>
      <section className="walk-detail trace-view" aria-live="polite">
        <div className="inline wrap"><Chip color={['exception','unwind'].includes(frame.event)?'red':'blue'}>{verb} · 第 {frame.line} 行</Chip><small>{frame.stack.map(scope).join(' → ')}</small></div>
        <h3>当前作用域</h3>
        {frame.values.length?<dl>{frame.values.map(([k,t,v])=><div key={k} className={changed(k,v)?'changed':''}><dt><b className="mono">{k}</b> <small>{t}</small></dt><dd className="mono">{v}</dd></div>)}</dl>:<p className="muted">还没有可显示的变量。</p>}
        {frame.note&&<p className="mono">{note}　{frame.note}</p>}
        <div className="walk-output"><span className="inline good"><Terminal size={16}/>此时的输出</span><pre>{frame.output||'（暂无输出）'}</pre></div>
        {last&&result.error&&<p className="bad">{result.error}</p>}
      </section>
    </div>
    {result.cut&&<p className="muted mini">回放已截取前 {frames.length} 步，完整运行结果见编辑器下方。</p>}
    <footer className="between wrap">
      <div className="inline step-controls">
        <Tool icon={RotateCcw} label="回到第一步" onClick={()=>{toggle(false);seek(0)}}/>
        <Tool icon={play?Pause:Play} label={play?'暂停回放':'自动回放'} onClick={()=>{if(last)seek(0);toggle(v=>!v)}}/>
        <input type="range" aria-label="回放进度" min={1} max={frames.length} value={at+1} onChange={e=>{toggle(false);seek(+e.target.value-1)}}/>
        <span>{at+1} / {frames.length}</span>
      </div>
      <div className="inline"><Button icon={ArrowLeft} kind="outline" disabled={!at} onClick={()=>step(-1)}>上一步</Button>
        {last?<Button icon={Check} onClick={close}>回到编辑器</Button>:<Button onClick={()=>step(1)}>下一步<ArrowRight size={16}/></Button>}
      </div>
    </footer>
  </Dialog>
}
