import React,{useState,useEffect,useLayoutEffect,useRef,useMemo,useCallback} from 'react'
import {createRoot} from 'react-dom/client'
import {LayoutDashboard,Map,BookOpen,BookOpenCheck,SquarePen,SquareTerminal,BookX,Star,BarChart3,Settings,ChevronRight,ChevronsUpDown,Search,Sun,Moon,Menu,X,FlaskConical,NotebookPen,ChartColumn,FileQuestion,ArrowRight,Keyboard,CheckCircle2,PanelLeftClose,PanelLeftOpen,Clock3,House,CodeXml,Layers3,Bookmark,ClipboardList,AlertTriangle,GraduationCap,Timer} from 'lucide-react'
import {empty,restore,dayKey,session,active,finish} from './engine.mjs'
import {bank,questions,matching,summary,stages,lessons,standards,byId,appKey,types,pad} from './data'
import {Ctx,Dialog,Button,Tool,Avatar,Empty,Chip,useApp} from './ui'
import {Home,Lesson,Road} from './home'
import {Coding,Sandbox} from './studio'
import {Library,Exam,Quiz} from './practice'
import {Stats,Settings as Preferences,level} from './profile'
import {Knowledge} from './knowledge'
import {Notes} from './notes'
import mark from '../assets/mark.svg'
import '@fontsource-variable/noto-sans-sc/index.css'
import './app.css'

const primary=[['home','学习概览',LayoutDashboard],['road','学习路线',Map],['knowledge','知识清单',ClipboardList],['bank','题库练习',NotebookPen],['labs','编程实战',SquareTerminal],['play','代码实验室',FlaskConical]]
const personal=[['errors','错题本',BookX],['stars','我的收藏',Star],['notes','我的笔记',SquarePen],['stats','学习统计',ChartColumn]]
const titles=Object.fromEntries([...primary,...personal].map(([id,label])=>[id,label]))
Object.assign(titles,{settings:'学习设置',lesson:'课程学习',quiz:'答题练习',code:'编程实战',debug:'排错训练',exam:'限时测试'})
const pageHash=()=>location.hash.slice(1)||'home'
let badSave=false,damaged=''
function load(){
  try{
    const raw=localStorage.getItem(appKey)
    if(!raw)return empty()
    try{return restore(JSON.parse(raw),questions,lessons)}
    catch{badSave=true;damaged=raw;return empty()}
  }catch{return empty()}
}
function App(){
  const [p,save]=useState(load)
  const [path,navigate]=useState(pageHash)
  const [menu,show]=useState(false),[collapse,shrink]=useState(false)
  const [search,toggle]=useState(false),[confirm,askConfirm]=useState(null),[toast,message]=useState('')
  const [today,date]=useState(dayKey),[storageError,failure]=useState(badSave)
  const timer=useRef()
  const say=useCallback(text=>{clearTimeout(timer.current);message(text);timer.current=setTimeout(()=>message(''),3000)},[])
  const ask=useCallback((title,detail,action,label='确定',danger=false)=>askConfirm({title,detail,action,label,danger}),[])
  function replaceSave(data){
    try{
      localStorage.setItem(appKey,JSON.stringify(data))
      badSave=false;damaged='';failure(false);save(data);return true
    }catch{failure(true);say('本地存储不可用，当前记录未被替换。');return false}
  }
  const go=useCallback(v=>{
    show(false);toggle(false)
    if(pageHash()===v){window.scrollTo(0,0);return}
    location.hash=v
  },[])
  function start(next){
    if(!next.ids.length)return say('当前筛选没有可练习的题目')
    const launch=()=>{save(d=>({...d,session:next.deadline?{...next,deadline:Date.now()+next.deadline-next.start,start:Date.now()}:next}));go('quiz')}
    if(p.session&&!p.session.finished){
      if(p.session.deadline){ask('限时测试正在进行','请先完成或交卷，再开始新的练习。当前测试仍在计时。',()=>go('quiz'),'回到测试');return}
      if(p.session.ids.join(',')===next.ids.join(',')&&!next.deadline){go('quiz');return}
      ask('开始新练习？','上次练习还未结束。已提交的答案会保留在学习记录中，未提交的草稿将被替换。',launch,'开始新练习')
    }else launch()
  }
  function openQuestion(q,origin='bank'){
    if(q.t==='c'){go('code/'+q.id);return}
    toggle(false);start(session(types[q.t]+'练习',[q],origin))
  }
  const [key,param]=path.split('/')
  const page=Object.hasOwn(titles,key)?key:'home'
  const current=({lesson:'road',quiz:'bank',code:'labs',debug:'labs',exam:'bank'})[page]||page
  useLayoutEffect(()=>{
    document.documentElement.dataset.theme=p.dark?'dark':'light'
    document.documentElement.style.setProperty('--code-size',p.font+'px')
  },[p.dark,p.font])
  useEffect(()=>{
    if(badSave)return
    try{localStorage.setItem(appKey,JSON.stringify(p));failure(false)}catch{failure(true)}
  },[p])
  useEffect(()=>{
    const hash=()=>{navigate(pageHash());show(false);toggle(false);askConfirm(null);window.scrollTo(0,0)}
    const keys=e=>{
      if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){
        e.preventDefault()
        if(!document.querySelector('dialog[open]'))toggle(true)
      }
      if(e.key==='Escape')show(false)
    }
    const result=e=>say(e.detail)
    window.addEventListener('hashchange',hash);window.addEventListener('keydown',keys);window.addEventListener('export-result',result)
    const t=setInterval(()=>date(dayKey()),15000)
    return ()=>{clearInterval(t);window.removeEventListener('keydown',keys);window.removeEventListener('hashchange',hash);window.removeEventListener('export-result',result)}
  },[])
  useEffect(()=>{document.title=titles[page]+' · PyGrove'},[page])
  useEffect(()=>{
    if(!p.session?.deadline||p.session.finished)return
    const end=()=>{
      if(Date.now()>=p.session.deadline){
        save(d=>finish(d,bank));say('时间到，测试已自动交卷');toggle(false);askConfirm(null)
        if(page==='quiz')window.scrollTo(0,0)
      }
    }
    end()
    const id=setInterval(end,500)
    document.addEventListener('visibilitychange',end)
    return ()=>{clearInterval(id);document.removeEventListener('visibilitychange',end)}
  },[p.session?.deadline,p.session?.finished,page])
  const ctx={p,save,say,ask,go,openQuestion,start,path,today,storageError,replaceSave,damaged}
  let body
  const stage=stages.some(s=>String(s.id)===param)?param:undefined
  switch(page){
    case 'knowledge':body=<Knowledge param={stage}/>;break
    case 'road':body=<Road param={stage}/>;break
    case 'lesson':body=<Lesson lesson={byId[+param]||lessons[0]} point={path.split("/")[2]}/>;break
    case 'bank': case 'errors':case 'stars':case 'labs':body=<Library kind={page} param={stage}/>;break
    case 'quiz':body=<Quiz key={p.session?.start}/>;break
    case 'exam':body=<Exam param={stage}/>;break
    case 'debug':body=bank[param]?.project?<Coding q={bank[param]} repair/>:<Library kind="labs"/>;break
    case 'code':body=bank[param]?.t==='c'?<Coding q={bank[param]}/>:<Library kind="labs"/>;break
    case 'play':body=<Sandbox demo={bank[param]?.demo?bank[param]:null}/>;break
    case 'settings':body=<Preferences/>;break
    case 'notes':body=<Notes/>;break
    case 'stats':body=<Stats/>;break
    default:body=<Home/>
  }
  return <Ctx.Provider value={ctx}>
    <div className={'shell '+(menu?'menu-open ':'')+(collapse?'collapsed':'')}>
      {menu&&<button className="scrim" aria-label="关闭菜单" onClick={()=>show(false)}/>}
      <Sidebar page={current} close={()=>show(false)}/>
      <div className="main">
        <div className={'container '+(page==='code'||page==='debug'||page==='play'?'broad':'')}>
          <header className="top">
            <div className="inline heading"><Tool className="mobile-toggle" label="打开菜单" icon={Menu} size={23} onClick={()=>show(true)}/>
              <Tool className="desk-toggle" label={collapse?'展开侧栏':'收起侧栏'} icon={collapse?PanelLeftOpen:PanelLeftClose} size={19} onClick={()=>shrink(c=>!c)}/>
              <h1>{titles[page]}</h1>
              {['home','road'].includes(page)&&<span className="version-tag"><i/>Python 3.14</span>}
            </div>
            <div className="inline tools">
              <button className="top-search" onClick={()=>toggle(true)} title="全局搜索" aria-label="搜索课程、题目 Ctrl K"><Search size={18}/><span>搜索课程、题目</span><kbd>Ctrl K</kbd></button>
              <Tool className="top-tool" size={20} icon={p.dark?Sun:Moon} label={p.dark?'切换浅色模式':'切换深色模式'} onClick={()=>save(d=>({...d,dark:!d.dark}))}/>
              <Tool className="top-tool" size={20} icon={Settings} label="学习设置" onClick={()=>go('settings')}/>
            </div>
          </header>
          {storageError&&<div className="notice warn between wrap"><span><AlertTriangle size={16}/> {badSave?'本地存档无法读取，已暂停自动保存。请在设置中备份原文件并恢复。':'无法保存到本地。请先导出当前进度。'}</span><button className="text" onClick={()=>go('settings')}>备份与恢复</button></div>}
          {p.session?.deadline>0&&page!=='quiz'&&!p.session.finished&&<div className="notice between"><span>限时测试正在进行，离开页面后仍会计时。</span><button className="text" onClick={()=>go('quiz')}>回到测试</button></div>}
          <main key={path}>{body}</main>
        </div>
      </div>
    </div>
    {search&&<SearchDialog close={()=>toggle(false)}/>}
    {confirm&&<Dialog label={confirm.title} onClose={()=>askConfirm(null)}><p>{confirm.detail}</p><footer><Button kind="outline" onClick={()=>askConfirm(null)}>取消</Button><Button kind={confirm.danger?'danger':'primary'} onClick={()=>{askConfirm(null);confirm.action()}}>{confirm.label}</Button></footer></Dialog>}
    {toast&&<div role="status" className="toast">{toast}</div>}
  </Ctx.Provider>
}
function Sidebar({page,close}){
  const {p,go}=useApp()
  const cnt=Object.values(p.history).filter(active).length,lv=level(p)
  const links=arr=>arr.map(([id,label,Icon])=><button key={id} title={label} aria-label={id==='errors'&&cnt?label+' '+cnt:label} aria-current={page===id?'page':undefined} className={'side-link '+(page===id?'selected':'')} onClick={()=>go(id)}><Icon size={20} strokeWidth={page===id?2.2:1.85}/><span>{label}</span>{id==='errors'&&cnt>0?<b>{cnt}</b>:null}</button>)
  return <aside className="sidebar">
    <div className="logo-line"><button className="logo" onClick={()=>go('home')} aria-label="PyGrove 首页"><img src={mark} alt=""/><span>Py<span>Grove</span></span></button><Tool icon={X} className="mobile-toggle" label="关闭侧栏" onClick={close}/></div>
    <nav aria-label="学习导航">{links(primary)}<div className="side-section"><span>我的学习</span></div>{links(personal)}</nav>
    <div className="spacer"/>
    <button className="user" onClick={()=>go('settings')} title="个人设置"><Avatar/><div><b>{p.name}</b><small>Lv.{lv.lv}　{lv.name}</small></div><ChevronRight size={16}/></button>
  </aside>
}
function SearchDialog({close}){
  const {go,openQuestion}=useApp()
  const [value,set]=useState(''),[sel,select]=useState(0)
  const list=useRef(),term=value.trim().toLowerCase()
  const results=useMemo(()=>{
    const ls=lessons.filter(l=>[l.name,stages[l.stage-1].name,l.intro,l.items.flat().join(' ')].join(' ').toLowerCase().includes(term)).slice(0,6)
    const qs=questions.filter(q=>matching(q,term)).slice(0,18)
    return [...ls.map(l=>({name:l.name,label:'课程',desc:standards[l.lang]+' · '+stages[l.stage-1].name,fn:()=>go('lesson/'+l.id)})),...qs.map(q=>({name:summary(q),label:types[q.t],desc:standards[q.lang]+' · 第 '+pad(q.no,4)+' 题',fn:()=>openQuestion(q)}))]
  },[term])
  useEffect(()=>{list.current?.children[sel]?.scrollIntoView({block:'nearest'})},[sel])
  return <Dialog label="搜索课程与题目" onClose={close} wide>
    <div className="search-field field"><Search size={19}/><input autoFocus aria-label="搜索课程与题目" placeholder="试试输入“列表”、range 或题号…" value={value} onChange={e=>{set(e.target.value);select(0)}} onKeyDown={e=>{
      if(e.nativeEvent.isComposing)return
      if(e.key==='Enter'&&term)results[sel]?.fn()
      if(e.key==='ArrowDown'){e.preventDefault();select(i=>Math.min(i+1,results.length-1))}
      if(e.key==='ArrowUp'){e.preventDefault();select(i=>Math.max(0,i-1))}
    }}/></div>
    {term?<div className="search-results" ref={list}>{results.length?results.map((x,i)=><button key={i} className={sel===i?'selected':''} onClick={x.fn}><Chip color="blue">{x.label}</Chip><strong>{x.name}</strong><small>{x.desc}</small></button>):<Empty title="没有找到匹配内容" hint="试试缩短关键词或输入完整的四位题号。"/>}</div>:<div className="suggestions"><p className="muted">常用关键词</p>{['变量','循环','列表','字符串','字典','函数','推导式','SQLite'].map(k=><Button key={k} kind="soft" onClick={()=>set(k)}>{k}</Button>)}</div>}
  </Dialog>
}

createRoot(document.getElementById('root')).render(<App/>)
