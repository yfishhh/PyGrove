import React,{useEffect,useState} from 'react'
import {ArrowRight,BookOpen,Check,ChevronRight,CodeXml,GraduationCap,ListChecks,RotateCcw,Search,X} from 'lucide-react'
import {lessons,theory,stages,byId,labFor,concept,pad,types,standards} from './data'
import {Button,Tool,Select,Meter,Pager,Empty,Chip,useApp,Status} from './ui'
import {pointStatus,reviewDue,session,active,series} from './engine.mjs'

const labels={new:'未练习',review:'待复习',lab:'待实战',solid:'已巩固'}
const hues={new:'',review:'orange',lab:'blue',solid:'green'}
const memory={}
export function Knowledge({param}){
  const {p,today,go,start}=useApp()
  const origin='knowledge'+(param?'/'+param:'')
  const init={s:param||'',text:'',filter:'',page:1}
  const memoryKey=origin
  const [opts,update]=useState(memory[memoryKey]||init)
  function change(patch){update(d=>memory[memoryKey]={...d,page:1,...patch})}
  const {text,s,filter,page}=opts
  const term=text.trim().toLowerCase()
  const pool=theory.map(q=>{
    const h=p.history[q.id],lab=labFor[q.lesson]
    return {q,lab,lesson:byId[q.lesson],state:pointStatus(h,p.history[lab.id]),due:reviewDue(h,today)}
  })
  const count=key=>pool.filter(x=>x.state===key).length
  const solid=count('solid')
  const items=pool.filter(({q,lesson,state,due})=>(!s||q.stage===+s)&&
    (!filter||(filter==='due'?due:state===filter))&&(!term||[lesson.name,stages[q.stage-1].name,...lesson.items[q.point],q.code,q.prompt]
      .join(' ').toLowerCase().includes(term)))
  const grouped=Map.groupBy?Map.groupBy(items,x=>x.q.lesson):items.reduce((map,v)=>{
    if(!map.has(v.q.lesson))map.set(v.q.lesson,[])
    map.get(v.q.lesson).push(v)
    return map
  },new Map())
  const groups=[...grouped.values()],pages=Math.ceil(groups.length/5),current=Math.min(page,pages||1)
  const due=pool.filter(x=>x.due).length
  const focus=items.filter(x=>x.state==='review'||x.due).map(x=>x.q)
  const list=focus.length?focus:items.filter(x=>x.state==='new').map(x=>x.q)
  const queue=list.length?list:items.map(x=>x.q)
  const jump=n=>{change({page:n});window.scrollTo(0,0)}
  return <div className="stack knowledge">
    <section className="panel point-overview">
      <div className="between wrap">
        <div><h2>知识点覆盖</h2><p className="muted">每项对应 1 道自测，课后用 1 个程序串起本课要点。</p></div>
        <div className="route-progress"><div className="between"><span>已巩固 {solid} / {pool.length} 项</span><b>{Math.floor(solid/pool.length*100)}%</b></div><Meter value={solid} max={pool.length}/></div>
      </div>
      <div className="point-counts">
        {[['','全部',pool.length],...Object.entries(labels).map(([key,label])=>[key,label,count(key)]),['due','到期复习',due]].map(([k,v,n])=>
          <button key={k} aria-pressed={filter===k} onClick={()=>change({filter:filter===k?'':k})}><span>{v}</span><b>{n}</b></button>)}
      </div>
      <details className="point-help"><summary>进度是怎么计算的？</summary>
        <p>自测答错后要连续答对两次，才能移出待复习。自测答对后，如果本课编程题尚未通过或仍在错题本，就显示待实战。两者都通过才记为已巩固。编程题按输出判定，写法请对照题目的自检提示。</p>
        <p>到期复习是一组额外提醒，可能与上面的状态重叠。上次答错的自测从次日起优先复习，连续答对后间隔按 1、3、7、14、30 天延长。</p>
      </details>
    </section>
    <section className="panel point-catalog">
      <div className="filters">
        <div className="search-field field"><Search size={17}/><input aria-label="搜索知识点" placeholder="搜索知识点、课程或代码" value={text} onChange={e=>change({text:e.target.value})}/>{text&&<Tool icon={X} label="清空搜索" size={15} onClick={()=>change({text:''})}/>}</div>
        <Select value={s} label="阶段" options={[['','全部阶段'],...stages.map(v=>[v.id,pad(v.id)+' · '+v.name])]} onChange={v=>change({s:v})}/>
        <button className="text" onClick={()=>change({...init,s:''})}>重置</button>
      </div>
      <div className="point-meta between wrap"><span className="muted">{items.length} 项 · {groups.length} 节课</span>
        {!!queue.length&&<button className="text inline" onClick={()=>start(session('知识点自测',queue.slice(0,6),origin))}><ListChecks size={17}/>{focus.length?'优先复习':list.length?'练习新题':'再练一组'} {Math.min(6,queue.length)} 题<ArrowRight size={15}/></button>}
      </div>
      {!items.length?<Empty title="没有符合条件的知识点" hint="可以更换阶段或重置当前筛选。" action="显示所有知识点" run={()=>change({...init,s:''})}/>:
        groups.slice((current-1)*5,current*5).map(rows=>{
          const {lesson:l,lab}=rows[0]
          return <article className="point-cluster" key={l.id}>
            <header className="between wrap"><button onClick={()=>go('lesson/'+l.id)}><b>{standards[l.lang]} · {pad(l.id)}</b><strong>{l.name}</strong><ChevronRight size={15}/></button>
            <button className="text inline" onClick={()=>go('code/'+lab.id)}><CodeXml size={16}/>{active(p.history[lab.id])?'重练实战':p.history[lab.id]?.solved?'实战已通过':'本课实战'}<ChevronRight size={14}/></button></header>
            {rows.map(({q,state,due})=><div className="point-row" key={q.id}>
              <div><button className="point-title" title="定位到知识点讲解" onClick={()=>go('lesson/'+l.id+'/'+(q.point+1))}><BookOpen size={16}/>{concept(q)}</button><small>{types[q.t]}{due?' · 到期复习':''}</small></div>
              <Chip color={hues[state]}>{labels[state]}</Chip>
              <button className="text inline" onClick={()=>start(session(concept(q),[q],origin))}>{state==='new'?'自测':'再练'}<ArrowRight size={15}/></button>
            </div>)}
          </article>
        })}
      <Pager count={pages} page={current} setPage={jump}/>
    </section>
  </div>
}
