import React,{useState} from 'react'
import {NotebookPen,Search,X,Download,BookOpen,ArrowUpRight,PencilLine,Trash2} from 'lucide-react'
import {bank,byId,stages,summary,pad,types,standards,downloadText} from './data'
import {Button,Tool,Dialog,Chip,Empty,Pager,Select,useApp} from './ui'

function noteInfo([id,body]){
  const q=bank[id],lesson=byId[q?.lesson||id]
  const topic=q?summary(q):lesson.name
  const label=q?types[q.t]+' '+pad(q.no,4):standards[lesson.lang]+' · 第 '+lesson.id+' 课'
  return {id,body,q,lesson,topic,label}
}
export function Notes(){
  const {p,save,ask,say,go,openQuestion,today}=useApp()
  const [term,filter]=useState(''),[stage,byStage]=useState(''),[kind,byKind]=useState('')
  const [editing,edit]=useState(null),[draft,write]=useState(''),[page,jump]=useState(1)
  const list=Object.entries(p.notes).filter(([,v])=>v.trim()).map(noteInfo)
    .sort((a,b)=>a.lesson.id-b.lesson.id||(a.q?.no||0)-(b.q?.no||0))
  const items=list.filter(n=>(!stage||n.lesson.stage===+stage)&&(!kind||(kind==='question')===!!n.q)&&
    [n.topic,n.label,n.body,n.lesson.name].join(' ').toLowerCase().includes(term.trim().toLowerCase()))
  const pages=Math.ceil(items.length/8),at=Math.min(page,pages||1)
  function change(id,body){
    save(prev=>{
      const notes={...prev.notes}
      if(!body.trim())delete notes[id];else notes[id]=body
      return {...prev,notes}
    })
    say(body.trim()?'笔记已保存':'笔记已删除')
  }
  function exportAll(){
    const md=['# 我的 PyGrove 笔记',today+' · '+list.length+' 条',...list.map(n=>
      '## '+n.label+' · '+n.lesson.name+'\n\n'+(n.q?(n.q.t==='o'?('```'+'python'+'\n'+n.q.code+'\n```'):n.q.prompt)+'\n\n':'')+n.body
    )].join('\n\n')
    downloadText(md,'PyGrove-notes-'+today+'.md','text/markdown')
  }
  if(!list.length)return <div className="panel"><Empty icon={NotebookPen} title="把遇到的难点写下来" hint="在课程或题目旁记笔记，这里会按课程汇总，方便查找和导出。" action="回到课程" run={()=>go('lesson/'+p.last)}/></div>
  return <div className="stack journal">
    <div className="between wrap"><p className="muted">共 {list.length} 条笔记，按课程顺序排列。</p><Button kind="outline" icon={Download} onClick={exportAll}>导出全部笔记</Button></div>
    <section className="panel">
      <div className="filters">
        <div className="search-field field"><Search size={17}/><input aria-label="搜索笔记" placeholder="搜索内容、课程或题号" value={term} onChange={e=>{filter(e.target.value);jump(1)}}/>{term&&<Tool label="清空搜索" icon={X} onClick={()=>{filter('');jump(1)}}/>}</div>
        <Select value={stage} onChange={v=>{byStage(v);jump(1)}} label="筛选学习阶段" options={[['','全部阶段'],...stages.map(s=>[s.id,standards[s.lang]+' · '+pad(s.order)+' '+s.name])]}/>
        <Select value={kind} onChange={v=>{byKind(v);jump(1)}} label="筛选笔记类型" options={[['','全部笔记'],['lesson','课程笔记'],['question','解题笔记']]}/>
      </div>
      {!items.length?<Empty title="没有匹配的笔记" hint="可以修改关键词或更换筛选条件。" action="重置筛选" run={()=>{filter('');byStage('');byKind('');jump(1)}}/>:
      items.slice((at-1)*8,at*8).map(n=><article className="entry" key={n.id}>
        <div className="between"><div className="inline wrap"><Chip color={n.q?'green':'blue'}>{n.label}</Chip><small>{n.q?n.lesson.name:stages[n.lesson.stage-1].name}</small></div>
          <div className="inline"><Tool icon={PencilLine} label="编辑笔记" onClick={()=>{edit(n);write(n.body)}}/><Tool icon={Trash2} label="删除笔记" onClick={()=>ask('删除这条笔记？','此操作无法撤销。课程进度和做题记录将保留。',()=>change(n.id,''),'删除',true)}/></div></div>
        <h3>{n.topic}</h3><p>{n.body}</p>
        <div className="inline wrap"><button className="text inline" onClick={()=>go('lesson/'+n.lesson.id)}><BookOpen size={15}/>回看课程</button>
        {n.q&&<button className="text inline" onClick={()=>openQuestion(n.q,'notes')}>打开原题<ArrowUpRight size={15}/></button>}</div>
      </article>)}
      <Pager count={pages} page={at} setPage={v=>{jump(v);window.scrollTo(0,0)}}/>
    </section>
    {editing&&<Dialog label="编辑笔记" onClose={()=>edit(null)} wide>
      <p>{editing.label} · {editing.lesson.name}</p>
      <textarea className="field journal-edit" aria-label="笔记内容" value={draft} maxLength={4000} onChange={e=>write(e.target.value)} autoFocus/>
      <footer><Button kind="outline" onClick={()=>edit(null)}>取消</Button><Button disabled={!draft.trim()} onClick={()=>{change(editing.id,draft);edit(null)}}>保存笔记</Button></footer>
    </Dialog>}
  </div>
}
