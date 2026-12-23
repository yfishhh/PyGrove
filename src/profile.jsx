import React,{useState,useRef,useEffect} from 'react'
import {BookOpen,ArrowRight,ChartNoAxesColumn,CalendarDays,ChevronRight,ClipboardCheck,CodeXml,Flame,Star,Upload,Download,Trash2,History,Sun,Moon,Save,ArrowLeft,Medal,Clock3,FileJson,NotebookPen} from 'lucide-react'
import {questions,stages,lessons,pad,bank,byId,appKey,native,labs,standards,downloadText} from './data'
import {dayKey,dayAt,streak,splitGrade,pct,restore,empty,active} from './engine.mjs'
import {Avatar,Badge,Button,Chip,Meter,Empty,Select,useApp} from './ui'
export function level(p){
  const xp=p.done.length*30+Object.values(p.history).filter(h=>h.solved).length*5
  const ranges=[0,50,120,250,450,650,900,1280,1700,2100,2500,3000]
  const titles=['入门学员','初级学员','代码新手','语法达人','进阶学员','实战学员','程序设计师','算法挑战者','工程实践者','资深开发者','森林守护者','全程通关']
  const i=ranges.findLastIndex(r=>xp>=r)
  return {name:titles[i],lv:i+1,xp,next:ranges[i+1]}
}
export function Stats(){
  const {p,go,today}=useApp()
  const data=splitGrade(p,questions),lv=level(p)
  const [range,setRange]=useState('7')
  const days=Array.from({length:+range},(_,i)=>dayKey(dayAt(i-+range+1)))
  const max=Math.max(5,...days.map(day=>p.days[day]?.ids.length||0))
  const rows=stages.map(s=>({...s,count:questions.filter(q=>q.stage===s.id).length,...splitGrade(p,questions.filter(q=>q.stage===s.id))}))
  return <div className="stack stats">
    <div className="panel stat-top">
      {[[BookOpen,'完成课程',p.done.length,' / '+lessons.length,'blue'],[ClipboardCheck,'做过的题目',data.attempted,' / '+questions.length,'teal'],[ChartNoAxesColumn,'答题正确率',pct(data.right,data.total),'','purple'],[Flame,'连续学习',streak(p),' 天','amber']].map(([Icon,label,n,suffix,c])=><div key={label} className="stat"><div className={'badge '+c}><Icon size={21}/></div><div><small>{label}</small><strong>{n}<span>{suffix}</span></strong></div></div>)}
    </div>
    <section className="panel">
      <div className="between"><h2>每日刷题量</h2><Select label="统计日期" value={range} options={[[7,'近 7 天'],[14,'近 14 天'],[30,'近 30 天']]} onChange={setRange}/></div>
      <div className="chart">{days.map((d,i)=>{
        const n=p.days[d]?.ids.length||0
        return <div key={d} title={d+'　'+n+' 道题'}><div className="bar-space"><div className={'bar '+(d===today?'now':'')} style={{height:(n/max*90)+'%'}}><span>{n||(+range===7?0:'')}</span></div></div><small>{d===today?'今天':+range<15||i%5===0?d.slice(5).replace('-','/'):'　'}</small></div>
      })}</div>
      <p className="muted mini">每天按不同题目计数。累计作答 {data.total} 次，答对 {data.right} 次，已有 {data.solved} 道题至少答对一次。</p>
    </section>
    <section className="panel stage-stats">
      <div className="between"><h2>阶段表现</h2><button className="text inline" onClick={()=>go('errors')}>复习 {data.pending} 道错题<ChevronRight size={15}/></button></div>
      <div className="stat-row muted"><span>学习阶段</span><span>至少答对一次</span><span>正确率</span><span>待复习</span><span/></div>
      {rows.map(s=><button key={s.id} className="stat-row" onClick={()=>go('bank/'+s.id)}>
        <strong className="inline"><Badge stage={s} size="sm"/>{standards[s.lang]} · {s.name}</strong><div className="stat-percent"><Meter value={s.solved} max={s.count}/>{s.solved} / {s.count}</div><span>{pct(s.right,s.total)}</span><span>{s.pending}</span><ChevronRight size={17}/>
      </button>)}
    </section>
    <section className="panel exam-history"><h2>限时测试记录</h2>
      {p.exams.length?p.exams.map((e,i)=><div className="between" key={i}><strong>{e.title}</strong><small>{e.date}</small><span>{e.correct} / {e.count}</span><b>{pct(e.correct,e.count)}</b></div>):<Empty icon={Clock3} title="还没有参加过测试" hint="完成一次限时测试后，可以在这里回顾分数。" action="创建测试" run={()=>go('exam')}/>}
    </section>
  </div>
}
export function Settings(){
  const {p,save,ask,say,go,storageError,replaceSave,damaged}=useApp()
  const [name,set]=useState(p.name),[goal,change]=useState(p.goal)
  const file=useRef(),lv=level(p)
  function exportFile(){
    downloadText(JSON.stringify(p,null,2),'PyGrove-'+dayKey()+'.json','application/json')
  }
  async function importFile(e){
    const f=e.target.files?.[0];e.target.value=''
    if(!f)return
    try{
      if(f.size>8000000)throw new Error('请选择 8 MB 以内的进度文件')
      const data=restore(JSON.parse(await f.text()),questions,lessons)
      if(JSON.stringify(data).length>4500000)throw new Error('备份超过本地容量，请改用更小的备份')
      ask('从备份恢复进度？','备份包含 '+data.done.length+' 节已完成课程和 '+Object.keys(data.history).length+' 道做过的题。恢复会覆盖当前进度和代码草稿。仅导入可信的文件。',()=>{
        if(!replaceSave(data))return
        set(data.name);change(data.goal);say('已恢复备份');go('home')
      },'确认恢复')
    }catch(err){say(err instanceof SyntaxError?'无法读取该文件，请选择 PyGrove 导出的 JSON 文件。':err.message)}
  }
  return <div className="stack preferences">
    <section className="panel">
      <div className="profile-head"><Avatar/><div><h2>{p.name}</h2><p>Lv.{lv.lv}　{lv.name}　{lv.xp} XP</p></div></div>
      <p className="muted mini">每完成一节新课获得 30 XP，每道题首次答对获得 5 XP。{lv.next?'距离下一级还差 '+(lv.next-lv.xp)+' XP。':'全部课程和题目已完成。'}</p>
      <form onSubmit={e=>{e.preventDefault();if(!name.trim()){say('请输入昵称');return}save(d=>({...d,name:name.trim(),goal:+goal}));say('学习设置已保存')}}>
        <div className="pref-grid"><label className="input-label">昵称<input className="field" value={name} onChange={e=>set(e.target.value)} maxLength={20} required/></label>
        <label className="input-label">每日题数（1 到 100）<input type="number" className="field" min={1} max={100} required value={goal} onChange={e=>change(e.target.value)}/></label></div>
        <Button icon={Save} type="submit">保存设置</Button>
      </form>
    </section>
    <section className="panel prefs">
      <h2>显示与编辑器</h2>
      <div className="between wrap"><div><strong>界面主题</strong><p>浅色或深色界面，编辑器始终使用深色。</p></div><div className="inline">{[false,true].map(d=><Button key={String(d)} icon={d?Moon:Sun} kind={p.dark===d?'soft':'outline'} onClick={()=>save(prev=>({...prev,dark:d}))}>{d?'深色':'浅色'}</Button>)}</div></div>
      <div className="between wrap"><div><strong>代码字号</strong><p>影响示例、实验室和编程题的编辑器。</p></div><Select label="代码字号" value={p.font} options={Array.from({length:11},(_,i)=>[i+12,i+12+' px'])} onChange={v=>save(d=>({...d,font:+v}))}/></div>
      <div className="between wrap"><div className="compiler-info"><strong>Python 3.14.2 · 离线运行</strong><p>随软件内置 Pyodide。每次运行都启动独立的 Python 环境，支持标准输入、临时文件和代码回放。无需安装 Python。仅运行可信代码。</p><p>不提供第三方库在线安装或本机文件路径访问。运行有时长和输出上限，关闭页面前请保存重要文件。</p></div><Chip color="green">{native?'桌面版':'浏览器版'}</Chip></div>
    </section>
    <section className="panel prefs"><h2>学习数据</h2>
      {damaged&&<div className="between wrap"><div><strong className="warn">原存档无法读取</strong><p>请先下载原文件留存。可以导入正常备份，或使用当前记录重新启用保存。</p></div>
        <div className="inline wrap">
          <Button kind="outline" onClick={()=>downloadText(damaged,'PyGrove-original-'+dayKey()+'.json','application/json')}>下载原文件</Button>
          <Button kind="danger" onClick={()=>ask('用当前进度替换原存档？','此操作会覆盖无法读取的本地存档。请先下载原文件。',()=>{if(replaceSave({...p}))say('已重新启用保存')},'替换并保存',true)}>重新启用保存</Button>
        </div></div>}
      <div className="between wrap"><div><strong>备份与恢复</strong><p>记录保存在当前设备。换设备或清理应用数据前请先导出。</p></div>
      <div className="inline"><Button kind="outline" icon={Download} onClick={exportFile}>导出进度</Button><Button kind="outline" icon={Upload} onClick={()=>file.current.click()}>导入备份</Button></div>
      <input hidden type="file" accept=".json,application/json" ref={file} onChange={importFile}/></div>
      <div className="between wrap"><div><strong>重置学习记录</strong><p>清空做题记录、收藏、课程进度、草稿和笔记。</p></div><Button kind="danger" icon={Trash2} onClick={()=>ask('清空所有学习记录？','此操作无法撤销。若想保留数据，请先取消并导出进度文件。',()=>{if(!replaceSave({...empty(),name:p.name,goal:p.goal,font:p.font,dark:p.dark}))return;go('home');say('学习记录已清空')},'确认清空',true)}>清空记录</Button></div>
    </section>
    <p className="muted mini">PyGrove 1.0　·　离线学习版　·　{lessons.length} 节课程，{questions.length} 道练习</p>
  </div>
}
