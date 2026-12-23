import React,{createContext,useContext,useRef,useEffect,useState} from 'react'
import {ArrowLeft,ChevronRight,ChevronLeft,X,Star,Check,BookOpen,Monitor,Search,ArrowRight,Inbox,Terminal,Repeat2,TextCursorInput,ListOrdered,Boxes,Braces,Layers3,Files,Workflow,Network,GitFork,Table2,ListTree,ClipboardCheck,Database,NotebookPen} from 'lucide-react'
import {grades,types,pad,stages,bank,byId} from './data'
import {active} from './engine.mjs'
export const Ctx=createContext(null)
export const useApp=()=>useContext(Ctx)
export function Button({children,icon:Icon,kind='primary',className='',...props}){
  return <button className={'btn '+kind+' '+className} {...props}>{Icon&&<Icon size={17}/>}{children}</button>
}
export function Tool({label,icon:Icon,size=18,className='',...props}){
  return <button aria-label={label} title={label} className={'tool '+className} {...props}><Icon size={size}/></button>
}
export function Dialog({label,onClose,children,wide=false,className=''}){
  const ref=useRef()
  useEffect(()=>{
    const el=ref.current
    el.showModal()
    return ()=>el.close()
  },[])
  return <dialog ref={ref} className={'dialog '+(wide?'wide ':'')+className} onClick={e=>{if(e.target===ref.current)onClose()}} onCancel={e=>{e.preventDefault();onClose()}} aria-label={label}><div className="dialog-inner"><header><h2>{label}</h2><Tool icon={X} label="关闭" onClick={onClose}/></header>{children}</div></dialog>
}
export function StarButton({id}){
  const {p,save,say}=useApp()
  const on=p.stars.includes(id)
  return <Tool className={on?'starred':''} label={on?'取消收藏':'收藏题目'} icon={Star} aria-pressed={on} onClick={e=>{
    e.stopPropagation()
    save(d=>({...d,stars:on?d.stars.filter(v=>v!==id):[id,...d.stars]}))
    say(on?'已取消收藏':'已加入我的收藏')
  }}/>
}
export function Chip({color='',children}){return <span className={'chip '+color}>{children}</span>}
export function Level({q}){return <Chip color={['','green','orange','red'][q.grade]}>{grades[q.grade]}</Chip>}
export function Status({q,brief=false}){
  const {p}=useApp(), h=p.history[q.id]
  if(!h)return brief?null:<span className="subtle">未做</span>
  if(active(h))return <span className="warn">{h.chain?'再练一次':'待复习'}</span>
  return <span className="good inline"><Check size={15}/>{q.t==='c'?'已通过':'已答对'}</span>
}
export function Badge({stage,size=''}){
  const Icon={Terminal,Repeat2,TextCursorInput,ListOrdered,Boxes,Braces,Layers3,Files,Workflow,Network,GitFork,Table2,ListTree,ClipboardCheck,Database}[stage.icon]
  return <div className={'badge '+stage.color+' '+size}><Icon size={size==='sm'?19:25} strokeWidth={1.9}/></div>
}
export function Avatar(){
  const a=['    #######    ','  ##bbbbbbb##  ',' #beeebbbbbbb# ',' #bebbbbbbbbd# ','#bbbbbbbbbbbd# ','#ddbbbbbbddd## ','##ddddddd###m# ',' #mmmmmmmhmmh# ',' #mhss#ssssh#  ',' #hssshss#ss#  ','  #asamsass#   ','   ##aaaa##    ','  #jb####bj#   ',' #j#jjbbjj#j#  ','#oj#jjwwjj#jo# ']
  const colors={'#':'#262e4a',b:'#68a964',e:'#c0ec95',d:'#2d6b42',m:'#493347',h:'#764a36',s:'#ffd29b',a:'#e9a375',j:'#376741',o:'#da6137',w:'#f3f4fa'}
  return <svg viewBox="-1 -1 17 17" className="avatar" shapeRendering="crispEdges" aria-hidden>{a.map((s,y)=>s.split('').map((c,x)=>c===' '?null:<rect x={x} y={y} width="1" height="1" key={x} fill={colors[c]}/>))}</svg>
}
export function Back({to,children='返回'}){
  const {go}=useApp()
  return <button className="back inline" onClick={()=>go(to)}><ArrowLeft size={16}/>{children}</button>
}
export function Meter({value,max}){return <div className="meter" aria-hidden><i style={{width:(100*Math.min(1,value/(max||1)))+'%'}}/></div>}
export function Empty({title,hint,icon:Icon=Inbox,action,run}){
  return <div className="empty"><div><Icon size={30} strokeWidth={1.65}/></div><h3>{title}</h3>{hint&&<p>{hint}</p>}{action&&<Button onClick={run}>{action}</Button>}</div>
}
export function Pager({page,setPage,count}){
  const seq=Array.from({length:count},(_,i)=>i+1).filter(n=>n===1||n===count||Math.abs(page-n)<=1)
  if(count<=1)return null
  return <nav className="pager" aria-label="分页"><Tool label="上一页" icon={ChevronLeft} disabled={page<=1} onClick={()=>setPage(page-1)}/>{seq.map((n,i)=><React.Fragment key={n}>{i&&n>seq[i-1]+1?<span>…</span>:null}<button className={'page-num '+(n===page?'current':'')} onClick={()=>setPage(n)} aria-current={n===page?'page':undefined}>{n}</button></React.Fragment>)}<Tool label="下一页" icon={ChevronRight} disabled={page>=count} onClick={()=>setPage(page+1)}/></nav>
}
export function Select({value,onChange,options,label}){
  return <select className="field" aria-label={label} value={value} onChange={e=>onChange(e.target.value)}>{options.map(([v,t])=><option key={v} value={v}>{t}</option>)}</select>
}
export function Note({id,label='我的笔记'}){
  const {p,save}=useApp()
  const text=p.notes[id]||''
  return <div className="note"><div className="between"><h3 className="inline"><NotebookPen size={17}/>{label}</h3>{text&&<small>自动保存</small>}</div><textarea className="field" maxLength={4000} placeholder="记下思路、易错点或一个新发现…" value={text} aria-label={label} onChange={e=>{const v=e.target.value;save(prev=>({...prev,notes:{...prev.notes,[id]:v}}))}}/></div>
}
export function LessonLink({id}){
  const {go}=useApp()
  return <button className="text inline" onClick={()=>go('lesson/'+id)}><BookOpen size={16}/>{byId[id].name}<ChevronRight size={15}/></button>
}
