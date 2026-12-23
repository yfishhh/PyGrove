import {readFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
import {stages} from '../data/stages.mjs'
const pad=n=>String(n).padStart(2,'0')
const clean=s=>s.replaceAll('↵','\n').replaceAll('∣','|').replaceAll('␠',' ')
const parts=s=>s.split('|').map(clean)
function parse(raw,stage,order,questions){
  const id=(stage.id-1)*4+order
  const ok=(valid,msg)=>assert(valid,'Lesson '+id+': '+msg)
  const split=(str,symbol)=>{
    const pieces=str.split('\n'+symbol+'\n')
    ok(pieces.length===2,symbol+' section')
    return pieces
  }
  const [top,exercises]=split(raw.trim(),'?')
  const [explanation,stepsRaw]=split(top,'~')
  const [text,code]=split(explanation,'+')
  const source=clean(code)
  const lines=text.split('\n')
  function take(prefix){
    const line=lines.shift()
    ok(line?.startsWith(prefix),'expected '+prefix+', got '+line)
    return line.slice(prefix.length)
  }
  const [name,minutes]=parts(lines.shift()),intro=clean(lines.shift())
  const items=[1,2,3].map(()=>parts(take('- ')))
  const trap=clean(take('! ')),[task,tip]=parts(take('> '))
  const stdin=lines[0]?.startsWith('< ')?clean(take('< ')):''
  const expected=clean(take('= '))
  ok(!lines.length&&name&&Number(minutes)>0&&intro&&task&&tip&&trap&&expected&&source,'metadata')
  ok(items.every(a=>a.length===2&&a[0]&&a[1].length>=14),'concepts')
  const rows=source.split('\n')
  const steps=stepsRaw.split('\n').map(line=>{
    const [loc,title,values,explain,...rest]=parts(line)
    ok(!rest.length&&loc&&title&&values&&explain?.length>6,line)
    const focus=loc.split(',').flatMap(x=>{
      const [a,b]=x.split('-').map(Number)
      return Array.from({length:(b||a)-a+1},(_,i)=>a+i)
    })
    ok(focus.length&&focus.every(i=>rows[i-1]?.trim()),'highlight '+line)
    const fields=values.split('；').map(s=>{
      const x=s.indexOf('=')
      ok(x>0&&x<s.length-1,'field '+s)
      return [s.slice(0,x),s.slice(x+1)]
    })
    return {title,explain,focus,fields}
  })
  ok(steps.length>=3,'walkthrough')
  const l={id,stage:stage.id,lang:'py',order,name,minutes:+minutes,intro,items,trap,task,tip,stdin,expected,source,steps}
  const head=(t,point,grade=stage.id<6?1:stage.id<13?2:3)=>({
    id:pad(id)+'-'+pad(point<0?4:point+1),no:questions.length+1,t,stage:stage.id,lesson:id,lang:'py',point,grade
  })
  const [tests,lab,...extra]=exercises.split('\n* ')
  ok(lab&&tests.split('\n').length===3&&!extra.length,'3 questions + lab')
  const used=new Set()
  tests.split('\n').forEach((line,i)=>{
    const [t,...f]=parts(line)
    const q=head(t,i)
    ok(!used.has(t),line);used.add(t)
    if(t==='m'){
      const [prompt,answer,a,b,c,why,demo,expected,stdin='']=f
      const options=[a,b,c]
      options.splice((id*7+Math.floor(id/3)+i*3)%4,0,answer)
      ok((f.length===8||f.length===9)&&options.every(Boolean)&&new Set(options).size===4,line)
      Object.assign(q,{prompt,options,answer,why,demo,expected,stdin})
    }else if(t==='b'){
      const [prompt,answer,why,code,expected,stdin='']=f
      ok([5,6].includes(f.length)&&code.split('___').length===2,line)
      Object.assign(q,{prompt,answer,why,code,demo:code.replace('___',()=>answer.split('∥')[0]),expected,stdin})
    }else if(t==='o'){
      const [code,answer,why,prompt='这段程序会输出什么？',stdin='']=f
      ok(f.length>=3&&f.length<=5,line)
      Object.assign(q,{prompt,answer,why,code,demo:code,expected:answer,stdin})
    }else ok(false,line)
    ok(q.prompt&&q.why?.length>8&&q.demo&&q.expected&&q.answer,line)
    q.note=q.why
    questions.push(q)
  })
  const [header,...body]=lab.split('\n'),[title,prompt,why,review,level]=parts(header)
  ok(title&&prompt&&why&&review&&parts(header).length<=5,header)
  const cases=[],program=[]
  for(const line of body){
    if(!line.startsWith(':')){program.push(clean(line));continue}
    const [input,output,...bad]=parts(line.slice(1))
    ok(!bad.length&&output!==undefined&&!cases.some(c=>c.input===input),'test '+line)
    cases.push({input,output})
  }
  ok(cases.length>=4&&cases.length<=12,'4 to 12 cases')
  const template=program.join('\n')
  const solution=template.replace(/[«»]/g,'')
  const starter=template.replace(/«[^«»]+»/g,'pass  # TODO 在此补全')
  ok(!/[«»]/.test(starter)&&starter!==solution&&starter.includes('TODO'),'starter')
  const q=head('c',-1,level?+level:undefined)
  ok([1,2,3].includes(q.grade),'difficulty')
  questions.push({...q,title,prompt,why,review,cases,solution,starter,project:order===4})
  return l
}
export function content({partial=false}={}){
  const lessons=[],questions=[],available=[]
  for(const s of stages){
    const file='data/'+pad(s.id)+'.grove'
    if(partial&&!existsSync(file))continue
    const chapters=readFileSync(file,'utf8').replaceAll('\r','').split(/^# (?=[^\n|]+\|\d+$)/m).filter(x=>x.trim())
    assert.equal(chapters.length,4,file)
    available.push(s)
    chapters.forEach((chunk,i)=>lessons.push(parse(chunk,s,i+1,questions)))
  }
  assert(lessons.length)
  if(!partial){assert.equal(lessons.length,60);assert.equal(questions.length,240)}
  function unique(xs,label){
    const seen=new Map()
    for(const [i,x] of xs.entries()){
      const key=x.trim().replace(/\s+/g,' ')
      assert(!seen.has(key),label+' duplicate #'+(i+1)+' and #'+seen.get(key)+': '+key)
      seen.set(key,i+1)
    }
  }
  unique(lessons.map(l=>l.name),'lesson')
  unique(lessons.flatMap(l=>l.items.map(a=>a[0])),'concept')
  unique(questions.map(q=>q.id),'id')
  for(const t of ['m','o','b','c'])unique(questions.filter(q=>q.t===t).map(q=>t==='o'?q.code:q.prompt),t)
  unique(lessons.map(l=>l.source).concat(questions.map(q=>q.solution||q.demo)),'program')
  return {stages:available,lessons,questions}
}
