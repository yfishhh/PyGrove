import React,{useState,useMemo,useRef,useEffect} from 'react'
import {Bug,Check,CheckCircle2,ClipboardCheck,Clock3,ChevronRight,ChevronLeft,ArrowLeft,ArrowRight,BookOpen,BookX,Star,Timer,Search,Shuffle,Play,RotateCcw,Lightbulb,CircleX,ListChecks,Send,Flag,X,SquareTerminal,History,Trophy,GraduationCap,AlertCircle,SlidersHorizontal,Filter} from 'lucide-react'
import {stages,types,grades,matching,questions,bank,lessons,byId,theory,labs,pad,summary,concept,labFor,standards} from './data'
import {fresh,shuffle,active,pct,submitOne,finish,session,series} from './engine.mjs'
import {Button,Tool,Dialog,StarButton,Level,Status,Chip,Pager,Note,LessonLink,Back,Select,Empty,Meter,useApp} from './ui'
import {CodeBlock} from './studio'
const stageOptions=()=>[['','全部阶段'],...stages.map(s=>[s.id,pad(s.order)+' '+s.name])]
const memory={}
export function RepairPicker(){
  const {p,go}=useApp()
  const [open,show]=useState(false)
  const projects=labs.filter(q=>q.project)
  return <>
    <Button kind="outline" icon={Bug} onClick={()=>show(true)}>排错训练 · {p.repairs.length}/{projects.length}</Button>
    {open&&<Dialog wide label="排错训练" className="repair-picker" onClose={()=>show(false)}>
      <p>每个项目有一份带错误的程序。运行给定输入，找到出错的那一步，再提交修复。练习进度和实战草稿分开保存。</p>
      <div className="repair-list">{projects.map(q=>{
        const solved=p.repairs.includes(q.id),started=p.drafts['D'+q.id]!=null
        return <button key={q.id} onClick={()=>{show(false);go('debug/'+q.id)}}>
          <span className="repair-num mono">{pad(q.stage)}</span>
          <span><strong>{q.title.split(' · ').pop()}</strong><small>{stages[q.stage-1].name}</small></span>
          <span className="inline">{solved?<CheckCircle2 aria-label="已修复" className="good" size={19}/>:started?<small>继续</small>:null}<ChevronRight size={15}/></span>
        </button>
      })}</div>
    </Dialog>}
  </>
}
export function Library({kind,param}){
  const {p,go,start,openQuestion}=useApp()
  const coding=kind==='labs', errors=kind==='errors',stars=kind==='stars'
  const origin=kind+(param?'/'+param:'')
  const def={s:param||'',t:'',g:'',filter:errors?'pending':'',text:'',page:1,l:''}
  const [opts,opt]=useState(memory[origin]||def)
  function change(patch){opt(old=>memory[origin]={...old,page:1,...patch})}
  const {s,t,g,filter,text,page,l}=opts
  const items=useMemo(()=>{
    let all=coding?labs:stars?p.stars.map(id=>bank[id]):errors?questions.filter(q=>p.history[q.id]?.wrong).sort((a,b)=>p.history[b.id].date.localeCompare(p.history[a.id].date)||p.history[b.id].wrong-p.history[a.id].wrong):questions
    return all.filter(q=>{
      const h=p.history[q.id]
      return (!s||+s===q.stage)&&(!l||+l===q.lesson)&&(!t||t===q.t)&&(!g||+g===q.grade)&&(!text||matching(q,text))&&(!filter||
        (filter==='new'&&!h)||(filter==='pending'&&active(h))||(filter==='passed'&&h?.solved&&!active(h))||
        (filter==='saved'&&p.stars.includes(q.id))||(filter==='project'&&q.project))
    })
  },[kind,opts,p.history,p.stars])
  const available=items.filter(q=>q.t!=='c')
  const count=Math.ceil(items.length/12),current=Math.min(page,count||1)
  const sequence=items.slice((current-1)*12).filter(q=>q.t!=='c')
  const wrongs=Object.values(p.history).filter(h=>h.wrong)
  const hasErrors=wrongs.length>0,hasStars=p.stars.length>0
  const solved=wrongs.filter(h=>!active(h)).length
  const desc=coding?'共 '+labs.length+' 道编程题，含 '+stages.length+' 个项目。已通过 '+labs.filter(q=>p.history[q.id]?.solved).length+' 道。可在编辑器里直接运行和提交。':
      errors?'每道错题连续答对两次后移入「已掌握」。编程题请重新提交测试。':
      stars?'已收藏 '+p.stars.length+' 道题。点击星标可取消收藏。':
      '共 '+questions.length+' 道题。每课 3 题自测，再写 1 个程序。'
  const hasSession=p.session&&!p.session.finished
  function jump(n){change({page:n});window.scrollTo({top:0})}
  function startGroup(mixed){
    const arr=mixed?fresh(p,available,10):available
    if(!arr.length){if(items.length)go('code/'+items[0].id);return}
    start(mixed?session(stars?'收藏练习':'随机刷题',arr,origin):series('错题复习',arr,origin))
  }
  const defaultPage=errors&&!hasErrors||stars&&!hasStars
  return <div className="stack library">
    <div className="between wrap intro-line"><p className="muted">{desc}</p>
      {!defaultPage&&<div className="inline wrap">
        {coding?<><RepairPicker/><Button icon={Shuffle} onClick={()=>go('code/'+fresh(p,items,1)[0].id)} disabled={!items.length}>随机挑战</Button></>:
        <>{kind==='bank'&&<Button kind="outline" icon={Timer} onClick={()=>go('exam'+(s?'/'+s:''))}>限时测试</Button>}
        {available.length>0?<Button icon={errors?RotateCcw:Shuffle} onClick={()=>startGroup(!errors)}>{errors?'复习错题':stars?'练习收藏':'随机刷题'}（{Math.min(errors?20:10,available.length)}）</Button>:items.length>0?<Button icon={SquareTerminal} onClick={()=>go('code/'+items[0].id)}>开始编程</Button>:null}</>}
      </div>}
    </div>
    {hasSession&&!coding&&<div className="notice between wrap"><span>未完成的练习　<strong>{p.session.title}</strong>　{Object.keys(p.session.answers).length} / {p.session.ids.length}</span><button className="text inline" onClick={()=>go('quiz')}>继续练习<ArrowRight size={16}/></button></div>}
    <section className="panel list-panel">
      {defaultPage?<Empty title={errors?'还没有错题':'收藏夹是空的'} hint={errors?'做错的题会自动收在这里，之后可以集中复习。':'做题时点击星标，就能在这里快速找到它。'} icon={errors?BookX:Star} action="浏览题库" run={()=>go('bank')}/>:
      <>
      {errors&&<div className="tabs">{[['pending','待复习',wrongs.length-solved],['passed','已掌握',solved]].map(([id,label,n])=><button key={id} className={filter===id?'selected':''} onClick={()=>change({filter:id})}>{label} {n}</button>)}</div>}
      <div className="filters">
        <div className="search-field field"><Search size={17}/><input placeholder="搜索题目、知识点或题号" aria-label="搜索题库" value={text} onChange={e=>change({text:e.target.value})}/>{text&&<Tool icon={X} label="清空搜索" size={15} onClick={()=>change({text:''})}/>}</div>
        <Select label="阶段" value={s} options={stageOptions()} onChange={v=>change({s:v,l:''})}/>
        {s&&<Select label="课程" value={l} options={[['','全部课程'],...lessons.filter(a=>a.stage===+s).map(a=>[a.id,a.name])]} onChange={v=>change({l:v})}/>}
        {!coding&&<Select label="题型" value={t} onChange={v=>change({t:v})} options={[[0,'所有题型'],...Object.entries(types)].map(([k,v])=>[k||'',v])}/>}
        <Select label="难度" value={g} options={[['','所有难度'],...grades.slice(1).map((x,i)=>[i+1,x])]} onChange={v=>change({g:v})}/>
        {!errors&&<Select label="做题状态" value={filter} onChange={v=>change({filter:v})} options={[[0,'全部状态'],['new','未做'],['passed',coding?'已通过':'已答对'],['pending','待复习'],...(!stars?[['saved','已收藏']]:[]),...(coding?[['project','项目题']]:[])].map(([k,v])=>[k||'',v])}/>}
        <button className="text" onClick={()=>change({...def,s:''})}>重置</button>
      </div>
      <div className="list-count between wrap"><span>找到 <b>{items.length}</b> 道题</span>{!coding&&sequence.length>1&&<button className="text inline" title="顺序练习自动跳过需要单独提交的编程题" onClick={()=>start(series(l?byId[l].name:s?stages[s-1].name:'顺序练习',sequence,origin))}><ListChecks size={16}/>从本页起顺练 {Math.min(20,sequence.length)} 道非编程题</button>}</div>
      {items.length?<><div className="q-table">
        <div className="q-head q-grid"><span>题号</span><span>题目</span><span>题型</span><span>难度</span><span>{errors?'错误次数':'状态'}</span><span/></div>
        {items.slice((current-1)*12,current*12).map(q=><div className="q-row q-grid" key={q.id}>
          <span className="qid">{pad(q.no,4)}</span>
          <button className="q-title" onClick={()=>openQuestion(q,origin)}><strong >{summary(q)}</strong><small>{standards[q.lang]} · {byId[q.lesson].name}{q.point>=0&&q.t!=='o'?' · '+concept(q):''}</small></button>
          <span className="q-type">{types[q.t]}</span><span><Level q={q}/></span><span className="q-status">{errors?p.history[q.id].wrong+' 次':<Status q={q}/>}</span><StarButton id={q.id}/>
        </div>)}
      </div><Pager page={current} count={count} setPage={jump}/></>:
        <Empty title={errors&&filter==='pending'&&solved===wrongs.length?'这一轮错题已全部掌握':'没有符合条件的题目'} hint="可以换个关键词，或调整筛选条件。" action="重置筛选" run={()=>change({...def,s:''})}/>}
      </>}
    </section>
  </div>
}

export function Exam({param}){
  const {p,start,go}=useApp()
  const [s,setStage]=useState(param||''),[n,setN]=useState(10),[mins,setTime]=useState(15)
  const pool=theory.filter(q=>!s||q.stage===+s)
  const name=(s?(stages[+s-1].name):'全课程综合')+'测试'
  const sizes=[3,6,10,12,20,30].filter(x=>x<=pool.length)
  const scope=[['','全课程综合'],...stageOptions().slice(1)]
  return <div className="exam panel">
    <Back to="bank">题库练习</Back>
    <h2>创建限时测试</h2>
    <p className="muted">随机抽取非编程题。交卷前可修改答案，时间结束后自动交卷。未答题在本次测试中计错，不计入刷题量和错题本。离开页面后仍会计时。</p>
    <div className="form-line"><label>考查范围</label><Select label="测试范围" options={scope} value={s} onChange={v=>{setStage(v);if(+v>0&&n>12)setN(12)}}/></div>
    <div className="form-line"><label>题目数量</label><div className="inline wrap">{sizes.map(i=><Button key={i} kind={+n===i?'soft':'outline'} onClick={()=>setN(i)}>{i} 题</Button>)}</div></div>
    <div className="form-line"><label>答题时间</label><div className="inline wrap">{[5,10,15,20,30,45].map(i=><Button key={i} kind={+mins===i?'soft':'outline'} onClick={()=>setTime(i)}>{i} 分钟</Button>)}</div></div>
    <div className="exam-footer between wrap"><span className="muted">{name}　{n} 题 / {mins} 分钟</span><Button icon={Timer} onClick={()=>start(session(name,shuffle(pool).slice(0,+n),'bank',+mins))}>开始计时</Button></div>
    {p.session&&!p.session.finished&&<button onClick={()=>go('quiz')} className="text inline">继续「{p.session.title}」<ChevronRight size={16}/></button>}
  </div>
}

function Countdown({deadline}){
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),500);return ()=>clearInterval(t)},[])
  const secs=Math.max(0,Math.ceil((deadline-now)/1000))
  return <span className={'timer inline '+(secs<60?'bad':'')}><Timer size={17}/>{pad(Math.floor(secs/60))}:{pad(secs%60)}</span>
}
export function Quiz(){
  const {p,go,save,start,ask,say}=useApp(),s=p.session
  const [review,view]=useState(false)
  const textRef=useRef()
  const id=s?.ids[s.pos],q=bank[id],test=!!s?.deadline,done=s?.finished
  const checked=done||s&&id in s.marks, val=s?.answers[id]||''
  const total=s?.ids.length||0,marked=Object.keys(s?.marks||{}).length
  const answered=s?s.ids.filter(i=>s.answers[i]?.trim()).length:0
  const score=Object.values(s?.marks||{}).filter(Boolean).length
  const completed=done&&!review
  const update=patch=>save(d=>({...d,session:{...d.session,...patch}}))
  const move=i=>{if(i<0||i>=total)return;update({pos:i});window.scrollTo(0,0)}
  function answer(v){if(!checked)update({answers:{...s.answers,[id]:v}})}
  function submit(){
    if(!val.trim())return say('请先填写答案')
    save(d=>submitOne(d,q))
    setTimeout(()=>document.querySelector('.feedback')?.scrollIntoView({block:'nearest'}),40)
  }
  function end(){
    const submitAll=()=>{save(d=>finish(d,bank));view(false);window.scrollTo(0,0)}
    if(test||marked<total)ask(test?'确认交卷？':'结束本次练习？',test?'已填写 '+answered+' / '+total+' 道。未填写的题目计为错误，交卷后不能改答案。':'已提交 '+marked+' / '+total+' 道。未提交的题目不会计入统计。',submitAll,test?'交卷':'结束练习')
    else submitAll()
  }
  function next(){
    if(s.pos<total-1)move(s.pos+1)
    else if(done){view(false);window.scrollTo(0,0)}
    else if(!test&&marked<total)move(s.ids.findIndex(k=>!(k in s.marks)))
    else end()
  }
  useEffect(()=>{
    const fn=e=>{
      if(!s||completed||document.querySelector('dialog[open]')||e.ctrlKey||e.metaKey||e.altKey||e.isComposing)return
      if(e.target.closest('textarea,input,select,button,[contenteditable]'))return
      if(q.options&&!checked&&q.options[+e.key-1])answer(q.options[+e.key-1])
      if(e.key==='Enter'){e.preventDefault();if(checked||test)next();else submit()}
    }
    window.addEventListener('keydown',fn)
    return ()=>window.removeEventListener('keydown',fn)
  })
  if(!s)return <div className="panel"><Empty title="选择一组练习开始" action="打开题库" run={()=>go('bank')}/></div>
  if(completed){
    const wrong=s.ids.filter(i=>s.marks[i]===false)
    const sameLesson=!test&&s.ids.every(k=>bank[k].lesson===q.lesson)&&total===3&&score===3
    const gaps=[...new Set(wrong.map(i=>bank[i].lesson))].map(l=>[l,wrong.filter(i=>bank[i].lesson===l).length]).sort((a,b)=>b[1]-a[1]).slice(0,3)
    const skipped=total-(test?answered:marked)
    return <div className="summary panel">
      <div className="summary-top"><div className="trophy"><Trophy size={33}/></div><h2>{s.title} · {test?'测试结果':'练习完成'}</h2>
      <div className="metrics">{[[score,'答对'],[wrong.length-(test?skipped:0),'答错'],[skipped,test?'未答':'未提交'],[pct(score,marked),'正确率']].map(([n,label])=><div key={label}><b>{n}</b><small>{label}</small></div>)}</div>
      {test&&skipped>0&&<p className="muted mini">本次测试有 {skipped} 题未答，已按 0 分计入测试成绩。</p>}
      <div className="inline wrap"><Button kind="outline" onClick={()=>go(s.origin)}>返回</Button>{wrong.length?<Button icon={RotateCcw} onClick={()=>start(session('错题重练',wrong.map(i=>bank[i]),s.origin))}>重练错题</Button>:!s.queue?.length&&<Button onClick={()=>go(sameLesson?'code/'+labFor[q.lesson].id:'lesson/'+p.last)}>{sameLesson?'进入本课实战':'继续学习'}<ArrowRight size={16}/></Button>}
      {!!s.queue?.length&&<Button kind={wrong.length?'soft':'primary'} onClick={()=>{start(series(s.title,s.queue.map(i=>bank[i]),s.origin));window.scrollTo(0,0)}}>下一组 {Math.min(20,s.queue.length)} 题<ArrowRight size={16}/></Button>}</div>
      </div>
      {!!gaps.length&&<section className="recap"><h3>建议回看</h3>{gaps.map(([l,n])=><div key={l} className="between"><LessonLink id={l}/><small>{n} 题未答对</small></div>)}</section>}
      <h3>逐题回顾</h3>{s.ids.map((k,i)=><button key={k} className="summary-link" onClick={()=>{view(true);move(i)}}><span>{i+1}</span><strong>{summary(bank[k])}</strong><span className={s.marks[k]===true?'good':s.marks[k]===false?'bad':'muted'}>{test&&!s.answers[k]?.trim()?'未答':s.marks[k]===true?'正确':s.marks[k]===false?'错误':'未提交'}</span><ChevronRight size={16}/></button>)}
    </div>
  }
  return <div className="quiz-grid">
    <article className="panel question">
      <header className="between wrap">{done?<button className="back inline" onClick={()=>view(false)}><ArrowLeft size={16}/>返回结果</button>:<Back to={s.origin}>退出答题</Back>}<div className="inline"><small>题号 {pad(q.no,4)}</small><StarButton id={q.id}/></div></header>
      <div className="inline q-labels wrap"><Chip color="green">{standards[q.lang]}</Chip><Chip color="blue">{types[q.t]}</Chip><Level q={q}/><span>{byId[q.lesson].name}</span></div>
      <h2>{q.prompt}</h2>
      {q.code&&<CodeBlock code={q.code}/>}
      {q.options?<div className="options">{q.options.map((a,i)=>{
        const on=a===val
        return <button key={i} disabled={checked} aria-pressed={on} onClick={()=>answer(a)} className={'option '+(on?'chosen ':'')+(checked&&a===q.answer?'correct':checked&&on?'incorrect':'')}><span>{'ABCD'[i]}</span><div>{a}</div>{checked&&a===q.answer?<Check size={19}/>:checked&&on?<X size={19}/>:null}</button>
      })}</div>:<div className="fill">
        <label htmlFor="answer">{q.t==='o'?'写出程序输出，保留换行和大小写':'填写空缺内容'}</label>
        {q.t==='o'?<textarea id="answer" ref={textRef} className="field mono" rows={3} placeholder="直接输入输出内容，不加外层引号" value={val} disabled={checked} maxLength={3000} onChange={e=>answer(e.target.value)} onKeyDown={e=>{if(e.ctrlKey&&e.key==='Enter')test?next():submit()}}/>:
        <input id="answer" ref={textRef} className="field mono" placeholder="输入你的答案" value={val} disabled={checked} maxLength={3000} onChange={e=>answer(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)test?next():submit()}}/>}
      </div>}
      {checked&&<section className={'feedback '+(s.marks[id]?'positive':'negative')} role="status"><h3 className="inline">{s.marks[id]?<CheckCircle2 size={19}/>:<CircleX size={19}/>}{s.marks[id]?'回答正确':s.marks[id]===false?'回答错误':'未提交'}</h3>
        <div className="answer-line"><span>正确答案</span><strong>{q.options?'ABCD'[q.options.indexOf(q.answer)]+'　':''}{q.answer.split('∥').join(' 或 ')}</strong></div>
        <p>{q.why}</p><div className="between wrap"><button className="text inline" onClick={()=>go('lesson/'+q.lesson+'/'+(q.point+1))}><BookOpen size={16}/>{concept(q)}<ChevronRight size={15}/></button>{q.demo&&<button className="text inline" onClick={()=>go('play/'+q.id)}><SquareTerminal size={16}/>去实验室验证</button>}</div></section>}
      <footer className="between wrap"><Button kind="outline" icon={ChevronLeft} onClick={()=>move(s.pos-1)} disabled={!s.pos}>上一题</Button>
        {!checked&&!test?<Button onClick={submit} disabled={!val.trim()}>提交答案<Check size={16}/></Button>:
        <Button onClick={next}>{s.pos<total-1?'下一题':done?'返回结果':test?'交卷':marked<total?'继续未答题':'查看结果'}<ArrowRight size={16}/></Button>}
      </footer>
    </article>
    <aside className="stack">
      <section className="panel answer-sheet">
        <div className="between wrap"><h3>{s.title}</h3>{test&&!done&&<Countdown deadline={s.deadline}/>}</div>
        <div className="between muted"><span>第 {s.pos+1} / {total} 题</span><span>{test&&!done?'已填 '+answered:'已提交 '+marked}</span></div>
        <Meter value={test&&!done?answered:marked} max={total}/>
        <div className="sheet">{s.ids.map((k,i)=><button key={k} onClick={()=>move(i)} aria-label={'第 '+(i+1)+' 题'} aria-current={i===s.pos?'step':undefined} className={(i===s.pos?'present ':'')+(k in s.marks?s.marks[k]?'right':'wrong':s.answers[k]?.trim()?'filled':'')}>{i+1}</button>)}</div>
        {!done?<Button kind="outline" className="full-w" onClick={end}>{test?'提前交卷':'结束练习'}</Button>:<Button kind="soft" className="full-w" onClick={()=>view(false)}>查看结果</Button>}
        {test&&!done&&<small>离开此页后计时仍会继续。</small>}
      </section>
      {(!test||done)&&<div className="panel"><Note id={id} label="解题笔记"/></div>}
    </aside>
  </div>
}
