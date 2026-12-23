import React,{useState,useRef,useEffect,useLayoutEffect,useMemo} from 'react'
import {basicSetup} from 'codemirror'
import {EditorState} from '@codemirror/state'
import {python} from '@codemirror/lang-python'
import {Shelf} from './experiments'
import {runPython,warmUp,advice} from './python'
import {Trace} from './trace'
import {EditorView,keymap,drawSelection} from '@codemirror/view'
import {indentWithTab} from '@codemirror/commands'
import {indentUnit,syntaxHighlighting,HighlightStyle} from '@codemirror/language'
import {highlightTree,tags as t,tagHighlighter} from '@lezer/highlight'
import {Bug,Play,Square,Send,RotateCcw,CodeXml,ClipboardCheck,Copy,Terminal,LoaderCircle,ChevronDown,ChevronRight,Check,CheckCircle2,CircleX,ArrowRight,ArrowLeft,FlaskConical,ShieldAlert,BookOpen,Lightbulb,X,Maximize2,Minimize2,Eye,EyeOff,Footprints,Files,FileCode2,Download} from 'lucide-react'
import {debugCase} from '../data/debug.mjs'
import {byId,labs,pad,downloadText,standards} from './data'
import {useApp,Chip,StarButton,Status,Note,LessonLink,Tool,Button,Back,Dialog,Level} from './ui'
import {norm,mismatch,addResults,scriptVariant} from './engine.mjs'

const pySupport=python()
const paint=[
  {tag:[t.keyword,t.modifier,t.controlKeyword],color:'#c7a6ff'},
  {tag:[t.string,t.character,t.regexp],color:'#a8e4ad'},
  {tag:[t.className,t.typeName,t.namespace],color:'#82d9ed'},
  {tag:[t.function(t.variableName),t.function(t.propertyName),t.definition(t.function(t.variableName))],color:'#ffd598'},
  {tag:[t.bool,t.number,t.null,t.atom],color:'#ffb584'},
  {tag:[t.comment,t.lineComment],color:'#93a6c2',fontStyle:'italic'},
  {tag:[t.operator,t.compareOperator],color:'#9ec6ff'}
]
const color=HighlightStyle.define(paint)
const codePaint=tagHighlighter(paint.map(({tag,color})=>({tag,class:color})))
const theme=EditorView.theme({
  '&':{color:'#e4ebfa',backgroundColor:'transparent',fontSize:'var(--code-size)',height:'100%'},
  '.cm-content':{caretColor:'#fff',padding:'14px 0',minHeight:'100%'},
  '.cm-line':{padding:'0 12px 0 8px'},
  '.cm-scroller':{fontFamily:'var(--mono)',lineHeight:'1.74',overflow:'auto'},
  '.cm-gutters':{backgroundColor:'transparent',color:'#91a1ba',border:'none',paddingLeft:'6px'},
  '.cm-activeLine,.cm-activeLineGutter':{backgroundColor:'#91bcff0b'},
  '.cm-selectionBackground,&.cm-focused .cm-selectionBackground, ::selection':{backgroundColor:'#37609a !important'},
  '.cm-cursor,.cm-dropCursor':{borderLeftColor:'#fff'},
  '&.cm-focused':{outline:'none'},
  '.cm-tooltip':{background:'#1a2d4d',color:'#eef4ff',border:'1px solid #415477',borderRadius:'6px'},
  '.cm-tooltip-autocomplete ul li[aria-selected]':{background:'#3461e9',color:'white'}
},{dark:true})

export function Syntax({code}){
  const parts=useMemo(()=>{
    const spans=[];let pos=0
    highlightTree(pySupport.language.parser.parse(code),codePaint,(a,b,cls)=>{
      if(a>pos)spans.push(code.slice(pos,a))
      spans.push(<span key={a} style={{color:cls.split(' ')[0]}}>{code.slice(a,b)}</span>)
      pos=b
    })
    spans.push(code.slice(pos))
    return spans
  },[code])
  return <code>{parts}</code>
}
export function CodeBlock({code}){
  return <pre className="code-block" tabIndex={0}><Syntax code={code}/></pre>
}
const initial=`# 试着修改步数，再点「逐步运行」
steps = [3, 5, 2, 4]
total = 0
for n in steps:
    total += n
    print("已走", total, "步")
print(f"一共走了 {total} 步")`
export function Editor({sample,q,demo,bug}){
  const {p,save,say,ask}=useApp()
  const lang='py',file='main.py'
  const id=bug?'D'+q.id:q?.id||(sample?'L'+sample.id:demo?'E'+demo.id:'free')
  const template=bug?.code||q?.starter||sample?.source||demo?.demo||initial
  const running=useRef(null)
  const [stage,progress]=useState(''),[replayOpen,showReplay]=useState(false)
  const [panel,setPanel]=useState('input'),[filename,setFilename]=useState('data.txt'),[fileText,setText]=useState('')
  const [provided,setProvided]=useState(false),[variant,preview]=useState(null)
  const box=useRef(null),view=useRef(), latest=useRef(), alive=useRef(true), tail=useRef()
  const [busy,setBusy]=useState(false),[inputs,setInputs]=useState(bug?.test.input??sample?.stdin??demo?.stdin??q?.cases[0].input??'')
  const [result,setResult]=useState(null),[full,expand]=useState(false)
  const [modified,modify]=useState(p.drafts[id]!=null&&p.drafts[id]!==template)
  const [openInput,showInput]=useState(!sample||!!sample.stdin)
  const [selected,setSelected]=useState(0)
  useLayoutEffect(()=>{
    alive.current=true
    warmUp()
    const v=new EditorView({parent:box.current,doc:p.drafts[id]??template,extensions:[
      keymap.of([{key:'Mod-Shift-Enter',run:()=>{latest.current('trace');return true}},{key:'Mod-Enter',run:()=>{latest.current('run');return true}},indentWithTab]),
      basicSetup,pySupport,indentUnit.of('    '),theme,syntaxHighlighting(color),
      EditorState.changeFilter.of(tr=>{
        if(!tr.docChanged||tr.newDoc.length<=50000)return true
        queueMicrotask(()=>say('代码最多 50,000 个字符，未应用这次改动'))
        return false
      }),
      EditorView.contentAttributes.of({'aria-label':standards[lang]+' 代码编辑器',spellcheck:'false',tabindex:'0'}),
      EditorView.updateListener.of(update=>{
        if(!update.docChanged)return
        const code=update.state.doc.toString()
        modify(code!==template)
        save(prev=>{
          const drafts={...prev.drafts}
          if(code===template)delete drafts[id];else drafts[id]=code
          return {...prev,drafts}
        })
      })
    ]})
    view.current=v
    return ()=>{alive.current=false;running.current?.stop();v.destroy()}
  },[id])
  useEffect(()=>{
    if(!full)return
    const f=e=>{if(e.key==='Escape'&&!document.querySelector('dialog[open]'))expand(false)}
    document.addEventListener('keydown',f)
    const before=document.body.style.overflow
    document.body.style.overflow='hidden'
    return ()=>{document.body.style.overflow=before;document.removeEventListener('keydown',f)}
  },[full])
  function download(){
    const raw=view.current.state.doc.toString()
    const script=scriptVariant(raw)
    if(script)preview({raw,script})
    else downloadText(raw,file)
  }
  function setCode(code){
    const v=view.current
    v.dispatch({changes:{from:0,to:v.state.doc.length,insert:code},selection:{anchor:0}})
    setResult(null)
  }
  async function run(type){
    if(busy||running.current)return
    const judge=type==='judge'
    const source=view.current.state.doc.toString()
    const marker='pass  # TODO 在此补全'
    if(q&&!bug&&(source===template||source.includes(marker))){
      const index=source.indexOf(marker)
      if(index>=0){view.current.dispatch({selection:{anchor:index,head:index+marker.length},scrollIntoView:true});view.current.focus()}
      say('请先补全 TODO，已选中待写的代码。')
      return
    }
    if(!source.trim()){say('先写入要运行的代码');return}
    if(source.length>50000){say('源码最多 50,000 个字符');return}
    if(!judge&&provided&&(!/^[\p{L}\p{N}_-][\p{L}\p{N}_. -]{0,60}\.(?:txt|csv|json|md|log|tsv)$/iu.test(filename))){
      showInput(true);setPanel('file');say('请使用简单的文件名和 txt、csv、json、md、log 或 tsv 扩展名');return
    }
    setBusy(true);setResult(null);setSelected(0);showReplay(false)
    try{
      const job=runPython({source,trace:type==='trace',inputs:judge?q.cases.map(c=>c.input):[inputs],
        inspect:!judge,files:provided&&!judge?[{name:filename,text:fileText}]:[]},progress)
      running.current=job
      const runs=await job.promise
      if(!alive.current)return
      const first=runs[0]
      if(first.syntax){
        setResult({...first,error:first.issue,compile:true,source})
      }else if(judge){
        const rows=q.cases.map((c,i)=>{
          const r=runs[i]
          return {...c,...r,actual:r.stdout,ok:!r.exit&&!r.issue&&norm(c.output)===norm(r.stdout)}
        })
        const passed=rows.filter(r=>r.ok).length,ok=passed===rows.length
        setSelected(Math.max(rows.findIndex(r=>!r.ok),0))
        if(bug){
          if(ok)save(prev=>prev.repairs.includes(q.id)?prev:{...prev,repairs:[...prev.repairs,q.id]})
        }else save(prev=>addResults(prev,[[q.id,ok]]))
        setResult({rows,ok,passed,source,ms:runs.reduce((a,b)=>a+b.ms,0)})
        if(ok)say(bug?'修复成功，已记录排错进度':'全部测试通过，已记入学习进度')
      }else{
        setResult({...first,source,error:first.issue,out:first.stdout,err:first.stderr})
        if(type==='trace'&&first.frames?.length)showReplay(true)
      }
    }catch(e){if(alive.current)setResult({error:e.message})}
    finally{
      running.current=null
      if(alive.current){
        setBusy(false);warmUp()
        requestAnimationFrame(()=>tail.current?.scrollIntoView({block:'nearest',behavior:'instant'}))
      }
    }
  }
  latest.current=run
  const row=result?.rows?.[selected]
  function locate(line,column=1){
    const v=view.current,doc=v.state.doc
    const target=doc.line(Math.max(1,Math.min(line,doc.lines)))
    const anchor=target.from+Math.min(target.length,Math.max(0,column-1))
    v.dispatch({selection:{anchor},effects:EditorView.scrollIntoView(anchor,{y:'center'})})
    v.focus()
    box.current?.scrollIntoView({block:'center'})
  }
  function showError(r){
    const hint=advice(r.kind,r.issue)
    return <>{r.line>0&&<button onClick={()=>locate(r.line,r.column)} className="text inline error-location"><FileCode2 size={15}/>定位到第 {r.line} 行{r.column>1?'，第 '+r.column+' 列':''}<ChevronRight size={14}/></button>}
      {r.chain?.length>1&&<small className="call-list">{r.chain.join(' → ')}</small>}
      {hint&&<p className="hint">{hint}</p>}</>
  }
  function replay(){
    setPanel("input");showInput(true)
    setInputs(row.input)
    setResult(null)
    say('已载入用例 '+(selected+1)+'，点击运行可单独检查')
    requestAnimationFrame(()=>box.current?.scrollIntoView({block:'center'}))
  }
  return <div className={'studio '+(sample?'sample ':'')+(full?'full':'')} style={{'--code-size':p.font+'px'}}>
    <div className="ide">
      <div className="ide-head between"><div className="inline"><FileCode2 size={17}/>{file}{modified&&<small>草稿</small>}</div>
        <div className="inline ide-tools"><span>{standards[lang]}</span>
        <Tool label={'导出 '+file} icon={Download} size={16} onClick={download}/>
        <Tool label="复制代码" icon={Copy} size={16} onClick={async()=>{try{await navigator.clipboard.writeText(view.current.state.doc.toString());say('代码已复制')}catch{say('可在编辑器内全选并按 Ctrl+C 复制')}}}/>
        <Tool label="还原初始代码" icon={RotateCcw} size={16} disabled={!modified||busy} onClick={()=>ask('还原初始代码？','当前编辑器里的改动将被替换。可以先复制代码留存。',()=>setCode(template),'还原')}/>
        <Tool label={full?'退出全屏':'全屏编辑'} icon={full?Minimize2:Maximize2} size={16} onClick={()=>expand(v=>!v)}/></div>
      </div>
      <div className="edit-box" ref={box}/>
      <div className="ide-foot between wrap">
        <div className="inline io-switch">{[['input','标准输入',Terminal],['file','练习文件',Files]].map(([k,v,Icon])=><button key={k} className="input-toggle inline" onClick={()=>{showInput(!openInput||panel!==k);setPanel(k)}} aria-expanded={openInput&&panel===k}><Icon size={16}/>{v}{k==='file'&&provided?' •':''}<ChevronDown size={13}/></button>)}</div>
        <div className="inline"><span className="shortcut">Ctrl + Enter</span>
        {busy?<Button icon={Square} kind="danger" onClick={()=>running.current?.stop()}>停止</Button>:<>
        <Button icon={Footprints} className="trace-button" kind="ink" title="运行并逐步回放 Ctrl + Shift + Enter" onClick={()=>run('trace')}>逐步运行</Button>
        <Button icon={Play} className="run-btn" kind={q?'ink':'primary'} onClick={()=>run('run')}>运行</Button>
        {q&&<Button icon={Send} onClick={()=>run('judge')}>提交测试</Button>}</>}</div>
      </div>
      {q&&openInput&&panel==='input'&&<div className="case-use inline wrap"><span>载入输入</span>{bug&&<button className={inputs===bug.test.input?'current':''} onClick={()=>setInputs(bug.test.input)}>复现输入</button>}{q.cases.slice(0,2).map((a,i)=>a===bug?.test?null:<button className={inputs===a.input?'current':''} key={i} onClick={()=>setInputs(a.input)}>样例 {i+1}</button>)}</div>}
      {openInput&&panel==='input'&&<textarea className="stdin" value={inputs} aria-label="标准输入" placeholder="每次 input() 读取一行。没有输入时留空。" maxLength={16000} onChange={e=>setInputs(e.target.value)}/>}
      {openInput&&panel==='file'&&<div className="file-panel">
        <div className="between wrap"><label className="inline"><input type="checkbox" checked={provided} onChange={e=>setProvided(e.target.checked)}/>运行前创建文件</label>
        <input className="file-name" aria-label="练习文件名" maxLength={64} value={filename} onChange={e=>setFilename(e.target.value)}/></div>
        <textarea aria-label="练习文件内容" className="stdin" value={fileText} maxLength={32000} onChange={e=>{setText(e.target.value);setProvided(true)}} placeholder="可粘贴文本或 CSV，用 open('data.txt') 读取。"/>
        <small>仅用于「运行」和「逐步运行」。临时文件在每次执行后清空。</small>
      </div>}
    </div>
    <div className="console" aria-live="polite" ref={tail}>
      {busy?<div className="inline muted"><LoaderCircle className="spin" size={16}/>{stage}</div>:
      !result?<><div className="between"><strong>{sample||demo?'示例输出':'运行结果'}</strong><small>{sample||demo?'修改后可再次运行':'离线运行 · 只运行可信代码'}</small></div>{sample||demo?<pre>{sample?.expected||demo?.expected}</pre>:<p className="muted">点击「运行」查看控制台输出{q?'，提交后会检查全部 '+q.cases.length+' 组用例。':'。'}</p>}</>:
      result.rows?<><div className="between"><strong className={'inline '+(result.ok?'good':'bad')}>{result.ok?<CheckCircle2 size={18}/>:<CircleX size={18}/>}{result.ok?'全部通过':'未通过'}　{result.passed} / {result.rows.length}</strong><small>运行 {result.ms} ms</small></div>
        <div className="case-list">{result.rows.map((a,i)=><button key={i} onClick={()=>setSelected(i)} className={(i===selected?'chosen ':'')+(a.ok?'good':'bad')}>{a.ok?<Check size={14}/>:<X size={14}/>}用例 {i+1}</button>)}</div>
        <div className="compare">{[['输入',row.input||'无'],['期望输出',row.output||'（空）'],['实际输出',row.actual||'（空）']].map(([k,v])=><div key={k}><small>{k}</small><pre>{v}</pre></div>)}</div>{!row.ok&&!row.issue&&<p className="difference">{mismatch(row.output,row.actual)}</p>}{row.stderr&&<pre className="bad">{row.stderr}</pre>}{row.issue&&<><pre className="bad">{row.issue}</pre>{showError(row)}</>}
        <button className="text inline case-replay" onClick={replay}><Terminal size={15}/>载入用例 {selected+1} 到标准输入</button></>:
      <><div className="between"><strong className={result.error?'bad':'good'}>{result.compile?'语法检查未通过':result.error?'未能运行':'运行成功'}</strong>{result.ms!=null&&<small>运行 {result.ms} ms</small>}</div>
      {result.out!=null&&<pre>{result.out||(result.error?'':'（没有输出）')}</pre>}
      {result.err&&<pre className={result.error?'bad':''}>{result.err}</pre>}
      {result.error&&<><pre className="bad">{result.error}</pre>{showError(result)}</>}</>}
      {result?.rows&&result.ok&&<p className="hint">{bug?'修复要点　'+bug.fix:'自检　'+q.review}</p>}
      {!!result?.frames?.length&&<button className="text case-replay inline" onClick={()=>showReplay(true)}><Footprints size={16}/>查看代码回放 · {result.frames.length} 步</button>}
      {!!result?.files?.length&&<div className="produced">{result.files.map(f=><details key={f.name}><summary>{f.name} · {f.size} 字节</summary>{f.text==null?<small>仅预览不超过 32 KB 的 UTF-8 文本</small>:<pre>{f.text||'（空文件）'}</pre>}</details>)}</div>}
      {result?.source&&result.source!==view.current?.state.doc.toString()&&<small className="warn">代码已修改，以上为上次运行结果。</small>}
    </div>
    {variant&&<Dialog wide label="导出 Python 文件" onClose={()=>preview(null)}>
      <p>当前程序最后一行用了顶层 await。直接运行 .py 文件时，通常需要 asyncio.run 入口。下面是脚本版预览，编辑器中的代码保持原样。</p>
      <CodeBlock code={variant.script}/>
      <footer className="wrap"><Button kind="outline" onClick={()=>{downloadText(variant.raw,file);preview(null)}}>原样导出</Button>
        <Button icon={Download} onClick={()=>{downloadText(variant.script,file);preview(null)}}>导出脚本版</Button></footer>
    </Dialog>}
    {replayOpen&&result?.frames?.length>0&&<Trace result={result} close={()=>showReplay(false)}/>}
  </div>
}

export function Coding({q,repair=false}){
  const {go,p}=useApp()
  const [solution,set]=useState(false)
  const bug=repair?debugCase(q):null,route=repair?'debug/':'code/'
  const deck=repair?labs.filter(x=>x.project):labs,ix=deck.indexOf(q),prev=deck[ix-1],next=deck[ix+1]
  return <div className="coding-grid">
    <div className="panel statement">
      <div className="between"><Back to={'labs/'+q.stage}>编程实战</Back><div className="inline">{!repair&&<Status q={q} brief/>}<StarButton id={q.id}/></div></div>
      <h1>{repair?'修复 · '+q.title.split(' · ').pop():q.title}</h1><div className="inline wrap">{repair?<Chip color={p.repairs.includes(q.id)?'green':'orange'}>{p.repairs.includes(q.id)?'已修复':'排错训练'}</Chip>:<Chip color="blue">{standards[q.lang]}</Chip>}<Level q={q}/><LessonLink id={q.lesson}/></div>
      <p className="problem-text">{bug?bug.problem:q.prompt}</p>
      {bug&&<>
        <div className="debug-guide"><b className="inline"><Bug size={17}/>先复现，再定位</b>
          <p>已载入会出错的输入。先点「运行」，对比下方预期，用「逐步运行」找原因。改完后提交全部测试。</p>
        </div>
        <details className="idea repair-spec"><summary>查看原始需求</summary><p>{q.prompt}</p></details>
      </>}
      <div className="samples">{(bug?[bug.test]:q.cases.slice(0,2)).map((v,i)=><div key={i}><h3>{bug?'复现用例':'样例 '+(i+1)}</h3><div className="sample-io"><small>输入</small><pre>{v.input||'无'}</pre><small>{bug?'预期':'输出'}</small><pre>{v.output||'（空）'}</pre></div></div>)}</div>
      <p className="muted mini">提交会运行 {q.cases.length} 组用例，按输出文本判定，忽略末尾空白。{bug?'排错进度单独记录，不计入实战成绩。':'代码写法请自行核对。'}</p>
      <div className="between"><Button kind="outline" icon={ArrowLeft} disabled={!prev} onClick={()=>go(route+prev.id)}>上一题</Button><Button kind="soft" disabled={!next} onClick={()=>go(route+next.id)}>下一题<ArrowRight size={15}/></Button></div>
      <details className="idea"><summary>{bug?'查看排错提示':'解题思路'}</summary><p>{bug?bug.tip:q.why}</p><button className="text inline" onClick={()=>set(true)}><Eye size={16}/>查看参考解法</button></details>
      <details className="idea"><summary>提交前自检</summary><p>{q.review}</p></details>
      {q.project&&<button className="text inline debug-link" onClick={()=>go((repair?'code/':'debug/')+q.id)}>{repair?<CodeXml size={16}/>:<Bug size={16}/>}{repair?'回到项目实战':'试试本项目的排错训练'}<ChevronRight size={15}/></button>}
      <Note id={q.id} label="解题笔记"/>
    </div>
    <Editor q={q} bug={bug} key={route+q.id}/>
    {solution&&<Dialog label="参考解法" wide onClose={()=>set(false)}><p>{bug?bug.fix:q.why}</p><CodeBlock code={q.solution}/><footer><Button onClick={()=>set(false)}>回到编辑器</Button></footer></Dialog>}
  </div>
}
export function Sandbox({demo}){
  const {p,go}=useApp()
  return <div className="sandbox stack"><div className="between wrap">
    {demo?<div className="inline wrap"><Back to={p.session?.ids.includes(demo.id)?'quiz':'bank'}>返回练习</Back>
      <span className="muted">第 {pad(demo.no,4)} 题 · {byId[demo.lesson].name}　这里的改动会单独保存。</span>
      <button className="text" onClick={()=>go('play')}>自由编程</button></div>:
      <div className="inline wrap"><h2>自由编程</h2><span className="muted">草稿自动保存在此设备。用「逐步运行」追踪变量。</span></div>}
    <Chip color="green">Python 3.14.2 · 离线</Chip></div>
    {demo&&<div className="notice wrap"><strong>验证思路</strong>　{demo.note}</div>}
    <Editor demo={demo} key={demo?.id||'free'}/>
    {!demo&&<Shelf/>}</div>
}
