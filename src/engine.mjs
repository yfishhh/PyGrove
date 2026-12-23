// Pure progress and grading functions. All dates follow the learner's local calendar.
export function dayKey(d=new Date()){
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
}
export function dayAt(offset=0,from=new Date()){
  const d=new Date(from);d.setHours(12,0,0,0);d.setDate(d.getDate()+offset);return d
}
export function daysOfWeek(now=new Date()){
  return Array.from({length:7},(_,i)=>dayKey(dayAt(i-(now.getDay()+6)%7,now)))
}
export function streak(p,now=new Date()){
  const today=dayKey(now)
  let i=p.days[today]?0:1, n=0
  while(p.days[dayKey(dayAt(-i++,now))])n++
  return n
}
export const empty=()=>({schema:1,app:'PyGrove',name:'小松',goal:4,dark:false,font:14,last:1,done:[],repairs:[],stars:[],history:{},days:{},drafts:{},notes:{},session:null,exams:[]})
export const norm=s=>String(s??'').replace(/\r\n?/g,'\n').trimEnd()
// The location follows Python string indices (Unicode code points), displayed from 1.
export function mismatch(expected,actual){
  const a=Array.from(norm(expected)),b=Array.from(norm(actual))
  let i=0,line=1,column=1
  while(i<a.length&&a[i]===b[i]){
    if(a[i]==='\n'){line++;column=1}else column++
    i++
  }
  if(i===a.length&&i===b.length)return ''
  const name=ch=>ch===undefined?'输出结束':ch==='\n'?'换行':ch==='\t'?'制表符':ch===' '?'空格':ch==='\u3000'?'全角空格':'「'+ch+'」'
  return '首处差异在第 '+line+' 行第 '+column+' 列，期望'+name(a[i])+'，实际为'+name(b[i])+'。'
}
export function check(q,value){
  let v=norm(value)
  if(!v.trim())return false
  if(q.t==='o')return v===norm(q.answer)
  if(q.t==='b'){
    const compact=s=>s.trim()
    return q.answer.split('∥').some(s=>compact(s)===compact(v))
  }
  return v===q.answer
}
export const active=h=>!!h?.wrong&&h.chain<2
export function addResults(p,values,now=new Date()){
  const history={...p.history}, key=dayKey(now)
  const today={ids:[],correct:0,total:0,lessons:[],...p.days[key]}
  const set=new Set(today.ids)
  for(const [id,ok] of values){
    const h=history[id]||{total:0,wrong:0,chain:0,solved:false}
    history[id]={total:h.total+1,wrong:h.wrong+(ok?0:1),chain:ok?h.chain+1:0,solved:h.solved||ok,date:key}
    set.add(id)
    today.total++
    today.correct+=Number(ok)
  }
  today.ids=[...set]
  return {...p,history,days:{...p.days,[key]:today}}
}
export function atLesson(p,id){
  return {...p,last:id}
}
export function complete(p,id,next,now=new Date()){
  const k=dayKey(now)
  const d={ids:[],correct:0,total:0,lessons:[],...p.days[k]}
  d.lessons=[...new Set([...d.lessons,id])]
  return {...atLesson(p,next),done:[...new Set([...p.done,id])],days:{...p.days,[k]:d}}
}
export const splitGrade=(p,qs)=>qs.reduce((s,q)=>{
  const h=p.history[q.id]
  if(h){s.attempted++;s.total+=h.total;s.right+=h.total-h.wrong;s.solved+=+h.solved;s.pending+=+active(h)}
  return s
},{attempted:0,total:0,right:0,solved:0,pending:0})
export const pct=(a,b,def='—')=>b?Math.round(a/b*100)+'%':def
export function shuffle(arr){
  const a=arr.slice()
  for(let i=a.length-1;i>0;i--){let j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a
}
export function fresh(p,arr,n){
  return shuffle(arr).sort((a,b)=>Number(!!p.history[a.id])-Number(!!p.history[b.id])).slice(0,n)
}
// This is a study suggestion only. The learner can always select any question in the library.
export function reviewDue(h,today=dayKey()){
  if(!h||h.date===today)return false
  const gap=[1,3,7,14,30][Math.min(Math.max(h.chain-1,0),4)]
  return active(h)||Date.parse(today)-Date.parse(h.date)>=gap*86400000
}
export function pointStatus(h,lab){
  if(!h)return 'new'
  if(active(h))return 'review'
  if(!lab?.solved||active(lab))return 'lab'
  return 'solid'
}
export function dailyPlan(p,theory,today=dayKey(),n=Math.min(6,p.goal)){
  const studied=new Set([...p.done,p.last])
  const pool=shuffle(theory.filter(q=>(studied.has(q.lesson)||p.history[q.id])))
  const old=(a,b)=>(p.history[a.id]?.date||'').localeCompare(p.history[b.id]?.date||'')
  const newFirst=(a,b)=>Number(b.lesson===p.last)-Number(a.lesson===p.last)
  const missed=[],due=[],unseen=[],earlier=[],repeat=[]
  for(const q of pool){
    const h=p.history[q.id]
    if(!h){unseen.push(q);continue}
    if(h.date===today){if(active(h))repeat.unshift(q);else repeat.push(q);continue}
    if(active(h)){missed.push(q);continue}
    if(reviewDue(h,today))due.push(q)
    else earlier.push(q)
  }
  const review=[...missed.sort(old),...due.sort(old)]
  const quota=Math.min(review.length,Math.max(Math.ceil(n*.4),n-unseen.length))
  const items=[...review.slice(0,quota),...unseen.sort(newFirst),...review.slice(quota),
    ...repeat.filter(q=>active(p.history[q.id])),...earlier.sort(old),...repeat.filter(q=>!active(p.history[q.id]))].slice(0,n)
  return {items,newCount:items.filter(q=>!p.history[q.id]).length}
}
export function session(title,items,origin='bank',minutes=0){
  return {title,ids:items.map(i=>i.id),origin,pos:0,answers:{},marks:{},deadline:minutes?Date.now()+minutes*60000:0,finished:false,start:Date.now()}
}
export function series(title,items,origin){
  return {...session(title,items.slice(0,20),origin),queue:items.slice(20).map(q=>q.id)}
}
export function submitOne(p,q,now){
  const s=p.session
  if(!s||s.ids[s.pos]!==q.id||s.deadline||s.finished||q.id in s.marks||!s.answers[q.id]?.trim())return p
  const ok=check(q,s.answers[q.id])
  return {...addResults(p,[[q.id,ok]],now),session:{...s,marks:{...s.marks,[q.id]:ok}}}
}
export function finish(p,bank,now=new Date()){
  const s=p.session
  if(!s||s.finished)return p
  let r=p
  if(s.deadline){
    const rows=s.ids.map(id=>[id,check(bank[id],s.answers[id])])
    const exams=[{date:dayKey(now),title:s.title,count:rows.length,correct:rows.filter(x=>x[1]).length},...p.exams].slice(0,50)
    const attempted=rows.filter(([id])=>s.answers[id]?.trim())
    r={...(attempted.length?addResults(p,attempted,now):p),exams,session:{...s,marks:Object.fromEntries(rows)}}
  }
  return {...r,session:{...r.session,finished:true,end:now.getTime()}}
}
export function restore(input,qs,lessons){
  const p=empty(), bank=new Map(qs.map(q=>[q.id,q])), l=new Set(lessons.map(a=>a.id))
  function ok(v){if(!v)throw new Error('文件不是完整的 PyGrove 进度备份。')}
  const num=(x,min=0,max=1e8)=>Number.isInteger(x)&&x>=min&&x<=max
  const str=(x,n=50000)=>typeof x==='string'&&x.length<=n
  const dict=x=>x&&typeof x==='object'&&!Array.isArray(x)
  const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x
  const list=(xs,fn)=>Array.isArray(xs)&&xs.every(fn)&&new Set(xs).size===xs.length
  const qid=x=>bank.has(x)
  ok(dict(input)&&input.schema===1&&input.app==='PyGrove')
  ok(str(input.name,20)&&input.name.trim()&&num(input.goal,1,100)&&num(input.font,12,22)&&typeof input.dark==='boolean'&&l.has(input.last))
  if(input.repairs!==undefined){
    ok(list(input.repairs,x=>bank.get(x)?.project===true))
    p.repairs=input.repairs
  }
  ok(list(input.done,x=>l.has(x))&&list(input.stars,qid))
  for(let k of ['name','goal','dark','font','last','done','stars'])p[k]=input[k]
  for(const key of ['history','days','drafts','notes']){
    ok(dict(input[key]))
    for(const [k,v] of Object.entries(input[key])){
      if(key==='history'){
        ok(qid(k)&&dict(v)&&v.solved===(v.total>v.wrong)&&num(v.total,1)&&num(v.wrong,0,v.total)&&num(v.chain,0,v.total-v.wrong)&&typeof v.solved==='boolean'&&date(v.date))
        p.history[k]={total:v.total,wrong:v.wrong,chain:v.chain,solved:v.solved,date:v.date}
      }else if(key==='days'){
        ok(date(k)&&dict(v)&&num(v.total)&&num(v.correct,0,v.total)&&list(v.ids,qid)&&list(v.lessons,x=>l.has(x)))
        p.days[k]={total:v.total,correct:v.correct,ids:v.ids,lessons:v.lessons}
      }else{
        ok(str(v,50000))
        if(key==='drafts')ok(k==='free'||(k.startsWith('D')&&bank.get(k.slice(1))?.project===true)||(/^L[1-9]\d*$/.test(k)&&l.has(+k.slice(1)))||bank.get(k)?.t==='c'||(k.startsWith('E')&&['o','b','m'].includes(bank.get(k.slice(1))?.t)))
        else ok((l.has(+k)&&String(+k)===k)||qid(k))
        p[key][k]=v
      }
    }
  }
  ok(Array.isArray(input.exams)&&input.exams.length<=50)
  p.exams=input.exams.map(v=>{
    ok(dict(v)&&str(v.title,100)&&date(v.date)&&num(v.count,1)&&num(v.correct,0,v.count))
    return {date:v.date,title:v.title,count:v.count,correct:v.correct}
  })
  const s=input.session
  if(s){
    ok(dict(s)&&str(s.title,100)&&list(s.ids,k=>qid(k)&&bank.get(k).t!=='c')&&num(s.pos,0,s.ids.length-1))
    ok(str(s.origin,120)&&/^(?:home|stats|notes|stars|errors|(?:bank|road|lesson|labs|knowledge)(?:\/\d+)?)$/.test(s.origin)&&typeof s.finished==='boolean'&&num(s.deadline,0,1e14)&&num(s.start,0,1e14))
    ok(dict(s.answers)&&dict(s.marks))
    for(let [k,v] of Object.entries(s.answers))ok(s.ids.includes(k)&&str(v,3000))
    for(let [k,v] of Object.entries(s.marks))ok(s.ids.includes(k)&&typeof v==='boolean')
    p.session={title:s.title,ids:s.ids,origin:s.origin,pos:s.pos,answers:s.answers,marks:s.marks,deadline:s.deadline,finished:s.finished,start:s.start,end:num(s.end,0,1e14)?s.end:0}
    if(s.queue!=null){
      ok(!s.deadline&&list(s.queue,k=>qid(k)&&bank.get(k).t!=='c'&&!s.ids.includes(k)))
      p.session.queue=s.queue
    }
  }
  return p
}

// Export an optional script entry point for the single final await used by lesson 55.
// Keep the user's source and its editor history untouched. Complex programs can
// always be exported verbatim.
export function scriptVariant(code){
  const lines=code.trimEnd().split('\n')
  const end=lines.pop()
  if(!/^(await [A-Za-z_]\w*\(.*\)|print\(await .+\))$/.test(end)||lines.some(s=>/^(?:await |.*=\s*await |print\(await )/.test(s)&&!s.startsWith(' ')))return null
  if(!lines.some(s=>s.startsWith('async def ')))return null
  let entry='_pygrove_start'
  while(code.includes(entry))entry+='_'
  const lib=lines.includes('import asyncio')?'':'import asyncio\n\n'
  const tail=end.startsWith('await ')?'if __name__ == "__main__":\n    asyncio.run('+end.slice(6)+')':
    'async def '+entry+'():\n    '+end+'\n\nif __name__ == "__main__":\n    asyncio.run('+entry+'())'
  return lines.join('\n').trimEnd()+'\n\n'+lib+tail+'\n'
}
