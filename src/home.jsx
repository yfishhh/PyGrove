import React,{useState,useRef,useEffect} from 'react'
import {ArrowRight,ChevronRight,Play,Flag,MapPin,BookOpen,Clock3,Target,Pencil,Shuffle,SquareTerminal,Timer,Check,Flame,ChevronDown,Layers,BookOpenCheck,ClipboardCheck,CodeXml,Lightbulb,CircleCheck,ArrowLeft,RotateCcw,GraduationCap,Circle,Milestone,Sun,SunMedium,CalendarDays,ChevronLeft} from 'lucide-react'
import {questions,bank,byId,lessons,stages,labs,theory,pad,types,standards,labFor,concept} from './data'
import {daysOfWeek,dailyPlan,streak,session,fresh,pct,complete,atLesson,pointStatus,reviewDue} from './engine.mjs'
import {useApp,Badge,Button,Tool,Chip,Meter,Note,Back,Status,Dialog,Empty,Level} from './ui'
import {Editor} from './studio'
import {ModelLink,experiments} from './experiments'
import {Walkthrough} from './walkthrough'
import grove from '../assets/grove.png'

export function Home(){
  const {p,go,start,today}=useApp()
  const current=byId[p.last]||lessons[0], stage=stages[current.stage-1]
  const count=p.days[today]?.ids.length||0, per=Math.min(100,Math.floor(100*count/p.goal))
  const [edit,setEdit]=useState(false)
  const date=new Date(),week=daysOfWeek(date)
  const visible=stages
  const pos=Math.min(Math.max(0,stage.order-1),Math.max(0,visible.length-4))
  const unfinished=p.session&&!p.session.finished
  const todayPool=theory.filter(q=>q.lesson===current.id)
  const plan=React.useMemo(()=>dailyPlan(p,theory,today),[p.last,p.goal,p.done,p.history,today])
  const planLabel=plan.newCount===plan.items.length?'从当前课和已学课程选 '+plan.items.length+' 题':plan.newCount?'新题 '+plan.newCount+' 道，复习 '+(plan.items.length-plan.newCount)+' 道':'优先复习错题和往期题目'
  const points=theory
  const consolidated=points.filter(q=>pointStatus(p.history[q.id],p.history[labFor[q.lesson].id])==='solid').length
  const due=points.filter(q=>reviewDue(p.history[q.id],today)).length
  const url='lesson/'+current.id
  return <div className="dashboard">
    <section className="hero" style={{backgroundImage:`url("${grove}")`}}>
      <div className="hero-inner">
        <div className="stage-label inline"><Flag size={14} fill="currentColor"/>{standards[current.lang]} · 第 {stage.order} 阶段<span/>{stage.name}</div>
        <h2 className={current.name.length>13?'long':''}>{current.name}</h2>
        <div className="inline hero-meta"><BookOpen size={16}/>第 {current.order} / 4 课<b/> <Clock3 size={16}/>{current.minutes} 分钟</div>
        <div><button className="btn hero-btn" onClick={()=>go(url)}><Play size={16} fill="currentColor"/>{p.done.includes(current.id)?'复习课程':p.done.length>0||p.drafts['L'+current.id]||todayPool.some(q=>p.history[q.id])?'继续学习':'开始学习'}</button></div>
      </div>
    </section>
    <section className="panel goal">
      <div className="between"><h2>今日目标</h2><Tool label="修改每日目标" icon={Pencil} size={16} onClick={()=>setEdit(true)}/></div>
      <div className="goal-core">
        <div className="ring">
          <svg viewBox="0 0 100 100" aria-hidden><circle cx="50" cy="50" r="44" fill="none" stroke="var(--track)" strokeWidth="9"/><circle cx="50" cy="50" r="44" fill="none" stroke="var(--primary)" strokeWidth="9" pathLength="100" strokeDasharray={per+' 100'} strokeLinecap="round" transform="rotate(-90 50 50)"/></svg>
          <strong>{per}<span>%</span></strong>
        </div>
        <div className="goal-info"><div>今日刷题</div><p><b>{count}</b> / {p.goal} 题</p><div className="inline"><Flame fill="#ff8c44" color="#f57b2a" size={16}/>连续学习 <strong>{streak(p)}</strong> 天</div></div>
      </div>
      <div className="week">{week.map((key,i)=><div key={key} className={(key===today?'today ':'')+(p.days[key]?'studied':'')} aria-label={key+(p.days[key]?' 已学习':' 未学习')} title={key+(p.days[key]?' 已学习':' 未学习')}><span>{'一二三四五六日'[i]}</span><div>{p.days[key]?<Check size={14} strokeWidth={3}/>:key===today?<i/>:null}</div></div>)}</div>
    </section>
    <section className="panel home-road">
      <div className="between"><h2>Python 学习路线</h2><button className="text inline" onClick={()=>go('road')}>查看全部<ChevronRight size={15}/></button></div>
      <div className="path">{visible.slice(pos,pos+4).map(s=>{
        const ls=lessons.filter(l=>l.stage===s.id), done=ls.filter(l=>p.done.includes(l.id)).length
        const focus=s.id===current.stage
        return <button className={'path-item '+(focus?'here':'')} key={s.id} onClick={()=>go('road/'+s.id)}>
          <Badge stage={s}/><div className="path-name"><strong>{s.name}</strong><small>第 {s.order} 阶段<span/> {ls.length} 节课<span/> {questions.filter(q=>q.stage===s.id).length} 道题</small></div>
          <div className="path-end">{done===ls.length?<Chip color="green">已完成</Chip>:focus?<Chip color="blue">{done?'学习中':'当前阶段'}</Chip>:done?<small>已学 {done} 节</small>:<small>未开始</small>}<ChevronRight size={18}/></div>
        </button>
      })}</div>
    </section>
    <div className="home-right stack">
      {unfinished&&<button className="resume panel between" onClick={()=>go('quiz')}><div><small>继续上次练习</small><strong>{p.session.title}</strong></div><ArrowRight size={18}/></button>}
      <section className="panel quick">
        <h2>快速练习</h2>
        <Quick icon={Target} color="blue" label="今日练习" detail={planLabel} onClick={()=>start(session('今日练习',plan.items,'home'))}/>
        <Quick icon={SquareTerminal} color="teal" label="本课实战" detail={labFor[current.id].title.replace(/.*项目 · /,'')} onClick={()=>go('code/'+labFor[current.id].id)}/>
        <Quick icon={Timer} color="purple" label="限时测试" detail="当前阶段，10 题 / 15 分钟" onClick={()=>go('exam/'+stage.id)}/>
      </section>
      <button className="panel daily" onClick={()=>go('knowledge')}>
        <div className="between"><h3 className="inline"><Layers size={18}/>知识清单</h3><ChevronRight size={17}/></div>
        <div className="between home-mastery"><span>已巩固</span><strong>{consolidated} <small>/ {points.length} 项</small></strong></div>
        <Meter value={consolidated} max={points.length}/>
        <div className="home-review">{due>0?<>今天有 {due} 项到期复习</>:'查看每个知识点的练习进度'}</div>
      </button>
    </div>
    {edit&&<GoalDialog close={()=>setEdit(false)}/>}
  </div>
}
function Quick({icon:Icon,color,label,detail,onClick}){return <button className="quick-link" onClick={onClick}><div className={'badge '+color}><Icon size={21}/></div><span><strong>{label}</strong><small>{detail}</small></span><ChevronRight size={17}/></button>}
function GoalDialog({close}){
  const {p,save,say}=useApp()
  const [n,set]=useState(p.goal)
  return <Dialog label="每日刷题目标" onClose={close}><form onSubmit={e=>{e.preventDefault();save(d=>({...d,goal:+n}));say('每日目标已更新');close()}}>
    <p className="muted">每天完成多少道不同的题目？同一道题重复作答只计一次。</p>
    <div className="goal-buttons">{[3,4,6,8,10].map(i=><button type="button" key={i} onClick={()=>set(i)} className={'btn '+(+n===i?'soft':'outline')}>{i} 题</button>)}</div>
    <label className="input-label">自定义题数（1 到 100）<input type="number" className="field" value={n} min={1} max={100} required onChange={e=>set(e.target.value)}/></label>
    <footer><Button type="button" kind="outline" onClick={close}>取消</Button><Button type="submit">保存目标</Button></footer>
  </form></Dialog>
}
export function Road({param}){
  const {p,go,start,save}=useApp()
  const read=lessons.filter(v=>p.done.includes(v.id)).length
  const [open,set]=useState(+param||byId[p.last].stage)
  const target=useRef()
  useEffect(()=>{if(param)target.current?.scrollIntoView({block:'start'})},[param])
  return <div className="stack road">
    <div className="panel route-intro between">
      <div><h2>从第一行 Python 到完整项目</h2><p className="muted">{stages.length} 个阶段，{lessons.length} 节课，{theory.length} 个知识点。每节含 3 道自测和 1 道编程题。</p></div>
      <div className="route-progress"><div className="between"><span>已完成 {read} / {lessons.length} 课</span><b>{pct(read,lessons.length)}</b></div><Meter value={read} max={lessons.length}/></div>
    </div>
    {stages.map(s=>{
      const ls=lessons.filter(l=>l.stage===s.id)
      const done=ls.filter(l=>p.done.includes(l.id)).length
      return <section key={s.id} ref={+param===s.id?target:null} className={'panel stage-card '+(open===s.id?'expanded':'')}>
        <button className="stage-summary" aria-expanded={open===s.id} onClick={()=>set(open===s.id?0:s.id)}><Badge stage={s}/><div className="grow"><div className="inline"><span>阶段 {pad(s.order)}</span><h3>{s.name}</h3></div><p>{s.description}</p></div><span>{done} / {ls.length} 课</span><ChevronDown size={19}/></button>
        {open===s.id&&<div className="lesson-list">{ls.map(l=>{
          const done=p.done.includes(l.id),current=p.last===l.id
          return <div key={l.id} className={'lesson-row '+(current?'focus':'')}><button className="row-title" onClick={()=>go('lesson/'+l.id)}>{done?<CircleCheck size={20} className="good"/>:<span className="index">{l.order}</span>}<strong>{l.name}</strong>{experiments[l.id]&&<span className="has-experiment" title="含交互实验">实验</span>}{current&&!done&&<Chip color="blue">当前</Chip>}</button><span className="muted inline"><Clock3 size={14}/>{l.minutes} 分钟</span>
          <Button kind="ghost" onClick={()=>start(session(l.name,theory.filter(q=>q.lesson===l.id),'road/'+s.id))}>随堂练习</Button><Button kind={current&&!done?'primary':'soft'} onClick={()=>go('lesson/'+l.id)}>{done?'复习':'学习'}<ChevronRight size={14}/></Button></div>
        })}
        <div className="between wrap stage-footer"><button className="text inline" onClick={()=>go('labs/'+s.id)}><CodeXml size={17}/>阶段编程题</button><button className="text inline" onClick={()=>go('knowledge/'+s.id)}><Layers size={17}/>知识清单</button><Button kind="outline" icon={ClipboardCheck} onClick={()=>go('exam/'+s.id)}>阶段测试</Button></div>
        </div>}
      </section>
    })}
  </div>
}
export function Lesson({lesson:l,point}){
  const {p,go,save,say,start}=useApp()
  const stage=stages[l.stage-1], next=byId[l.id+1],prev=byId[l.id-1], done=p.done.includes(l.id)
  const batch=theory.filter(q=>q.lesson===l.id), src='lesson/'+l.id
  useEffect(()=>{
    if(!done&&p.last!==l.id)save(d=>atLesson(d,l.id))
    if(point)requestAnimationFrame(()=>document.getElementById('point-'+point)?.scrollIntoView({block:'center'}))
  },[l.id,point])
  function finish(){
    const unlearned=lessons.filter(a=>a.id!==l.id&&!p.done.includes(a.id))
    const recommended=unlearned.find(a=>a.id>l.id)||unlearned[0]
    if(!done)save(d=>complete(d,l.id,recommended?.id||l.id))
    if(!done)say('已学完「'+l.name+'」')
  }
  return <div className="learn-grid">
    <div className="stack lesson-main">
      <article className="panel article">
        <div className="between wrap"><Back to={'road/'+l.stage}>{standards[l.lang]} · {stage.name}</Back><span className="muted inline"><Clock3 size={15}/>{l.minutes} 分钟</span></div>
        <h1>{l.name}</h1><p className="lead">{l.intro}</p>
        <nav className="point-shortcuts" aria-label="本课知识点">{l.items.map(([name],i)=><button key={i} onClick={()=>document.getElementById('point-'+(i+1))?.scrollIntoView({block:'center'})}><b>{i+1}</b>{name}</button>)}</nav>
        <Walkthrough lesson={l}/>
        <Editor sample={l} key={l.id}/>
        <ModelLink id={l.id}/>
        <h2>拆开来看</h2>
        {l.items.map(([head,text],i)=><section className={'explain '+(+point===i+1?'focus-point':'')} id={'point-'+(i+1)} key={head}><h3><span>{i+1}</span>{head}</h3><p>{text}</p><div className="concept-practice inline"><button className="text inline" onClick={()=>start(session(head,[batch[i]],src))}>练一下 · {types[batch[i].t]}<ArrowRight size={15}/></button><Status brief q={batch[i]}/></div></section>)}
        <div className="tip"><Lightbulb size={20}/><div><b>容易踩的坑</b><p>{l.trap}</p></div></div>
        <section className="do-it"><h2>动手试试</h2><p>{l.task}</p><details><summary>查看思路</summary><p>{l.tip}</p></details><button className="text inline" onClick={()=>{document.querySelector('.studio')?.scrollIntoView({block:'center'});document.querySelector('.cm-content')?.focus({preventScroll:true})}}>回到示例改代码<ArrowRight size={15}/></button></section>
      </article>
      <section className="panel after-class"><h2>本课练习</h2>
        <div className="between wrap"><div><h3>随堂自测</h3><p className="muted">每个知识点检验一次，答题后可以查看解析。</p></div>
        <Button kind="soft" icon={ClipboardCheck} onClick={()=>start(session(l.name+' · 自测',batch,src))}>练 3 题</Button></div>
        {labs.filter(q=>q.lesson===l.id).map(q=><button className="between lab-link" key={q.id} onClick={()=>go('code/'+q.id)}><span className="inline"><CodeXml size={18}/>{q.title}</span><div className="inline"><Status q={q} brief/><Level q={q}/><ChevronRight size={16}/></div></button>)}
        <div className="lesson-actions between wrap"><Button icon={ChevronLeft} kind="outline" disabled={!prev} onClick={()=>go('lesson/'+prev.id)}>上一课</Button>
        <div className="inline wrap">{!done?<Button kind="outline" icon={Check} onClick={finish}>标记已学</Button>:<span className="inline good"><CircleCheck size={17}/>本课已学</span>}
        <Button onClick={()=>{finish();go(next?'lesson/'+next.id:'stats')}}>{!done&&'完成并'}{next?'进入下一课':'查看学习统计'}<ArrowRight size={16}/></Button></div></div>
      </section>
    </div>
    <aside className="stack lesson-side">
      <section className="panel lesson-outline"><small>{standards[l.lang]} · 阶段 {pad(stage.order)}</small><h2>{stage.name}</h2>
        {lessons.filter(a=>a.stage===l.stage).map(a=><button key={a.id} onClick={()=>go('lesson/'+a.id)} className={a.id===l.id?'current':''}>{p.done.includes(a.id)?<CircleCheck size={16} className="good"/>:<span>{pad(a.order)}</span>}{a.name}</button>)}
        <button className="text" onClick={()=>start(session(l.name,batch,src))}>本课自测 · 3 题<ChevronRight size={15}/></button>
        <button className="text" onClick={()=>go('code/'+labFor[l.id].id)}>编程实战 · 1 题<ChevronRight size={15}/></button>
      </section>
      <section className="panel"><Note id={l.id}/></section>
    </aside>
  </div>
}
