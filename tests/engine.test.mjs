import test from 'node:test'
import assert from 'node:assert/strict'
import {content} from '../tools/content.mjs'
import {debugCase} from '../data/debug.mjs'
import {experiments} from '../data/models.mjs'
import {dayKey,dayAt,daysOfWeek,streak,empty,norm,mismatch,check,active,addResults,atLesson,complete,splitGrade,pct,shuffle,fresh,reviewDue,pointStatus,dailyPlan,session,series,submitOne,finish,restore} from '../src/engine.mjs'
const {questions,lessons,stages}=content()
const bank=Object.fromEntries(questions.map(q=>[q.id,q]))
const theory=questions.filter(q=>q.t!=='c'),labs=questions.filter(q=>q.t==='c')
const copy=p=>restore(JSON.parse(JSON.stringify(p)),questions,lessons)
const today=new Date(2026,11,23,8,15),key=dayKey(today)
const [q1,q2,q3,lab]=questions
test('15 complete stages, distinct examples, concept links and separately scored debugging',()=>{
  assert.equal(stages.length,15)
  assert.equal(lessons.length,60)
  assert.equal(theory.length,180)
  assert.equal(labs.length,60)
  assert.equal(labs.reduce((v,q)=>v+q.cases.length,0),336)
  assert.equal(lessons.reduce((v,l)=>v+l.steps.length,0),202)
  assert.deepEqual(questions.map(q=>q.no),Array.from({length:240},(_,i)=>i+1))
  for(const s of stages){
    const ls=lessons.filter(l=>l.stage===s.id)
    assert.equal(ls.length,4)
    assert.equal(ls.filter(l=>experiments[l.id]).length,1)
    for(const l of ls){
      const qs=questions.filter(q=>q.lesson===l.id)
      assert.deepEqual(qs.map(q=>q.t).sort(),['b','c','m','o'])
      assert.deepEqual(qs.map(q=>q.point),[0,1,2,-1])
      assert(qs.every(q=>q.lang==='py'&&q.stage===l.stage&&q.grade>=1&&q.grade<=3))
      const lab=qs[3]
      assert(lab.starter.includes('TODO')&&!lab.solution.includes('TODO'))
      assert.equal(lab.project,l.order===4)
      if(lab.project){
        const d=debugCase(lab)
        assert(d.problem&&d.tip&&d.fix&&d.code!==lab.solution&&lab.cases.includes(d.test))
        assert.match(lab.title,/^(阶段|毕业)项目 · /)
      }else assert.equal(debugCase(lab),null)
    }
  }
})
test('Answer keys, distractors, empty answers, case, line breaks and symbolic alternatives',()=>{
  for(const q of theory){
    for(const a of q.answer.split('∥')){
      assert(check(q,a))
      assert(check(q,a.replaceAll('\n','\r\n')+'\r\n'))
    }
    assert(!check(q,' '))
    assert(!check(q,q.answer+'!'))
    if(q.options)assert.deepEqual(q.options.filter(v=>check(q,v)),[q.answer])
  }
  assert(check(q2," '  "))
  assert(!check(q3,'a-b!c'))
  assert(!check(q3,' A-B!C'))
  assert.equal(norm('  a \r\nb\r\n'),'  a \nb')
  assert.equal(mismatch('猫\n羊','猫\r\n羊 '),'')
  assert.match(mismatch('🐿A\nBc','🐿A\nB c'),/第 2 行第 2 列.*空格/)
  assert.match(mismatch('🐍B','🐍'),/第 1 行第 2 列.*输出结束/)
  assert.match(mismatch('a\nb','a\tb'),/换行.*制表符/)
})
test('Local calendar and unique lesson completion across year and leap-day boundaries',()=>{
  assert.equal(dayKey(dayAt(1,new Date(2024,1,28))),'2024-02-29')
  assert.equal(dayKey(dayAt(1,new Date(2025,11,31))),'2026-01-01')
  assert.deepEqual(daysOfWeek(today),[21,22,23,24,25,26,27].map(i=>'2026-12-'+i))
  const before=empty()
  let p=atLesson(before,4)
  p=complete(complete(p,4,5,dayAt(-2,today)),4,5,dayAt(-1,today))
  assert.equal(streak(p,today),2)
  assert.equal(streak(p,dayAt(1,today)),0)
  p=complete(p,5,6,today)
  assert.equal(streak(p,today),3)
  assert.deepEqual(p.done,[4,5])
  assert.equal(p.last,6)
  assert.deepEqual(before,empty())
  assert.deepEqual(copy(p),p)
})
test('A mistake needs two consecutive successes. Repeating a problem counts once per day.',()=>{
  let p=empty()
  assert.equal(pointStatus(), 'new')
  const states=['review','review','review','review','lab']
  for(const [i,ok] of [false,true,false,true,true].entries()){
    p=addResults(p,[[q1.id,ok]],today)
    assert.equal(pointStatus(p.history[q1.id]),states[i])
  }
  assert.equal(active(p.history[q1.id]),false)
  assert.equal(p.days[key].ids.length,1)
  assert.equal(p.days[key].total,5)
  assert.deepEqual(splitGrade(p,questions),{attempted:1,total:5,right:3,solved:1,pending:0})
  assert.equal(pct(3,5),'60%')
  assert.equal(pct(0,0),'—')
  for(const [ok,status] of [[true,'solid'],[false,'lab'],[true,'lab'],[true,'solid']]){
    p=addResults(p,[[lab.id,ok]],today)
    assert.equal(pointStatus(p.history[q1.id],p.history[lab.id]),status)
  }
  assert.equal(p.days[key].ids.length,2)
  assert.deepEqual(copy(p),p)
})
test('Review intervals, fresh questions and recommendations limited to visited material',()=>{
  for(const [i,delay] of [1,3,7,14,30,30].entries()){
    const h={date:key,wrong:0,chain:i+1}
    assert(!reviewDue(h,dayKey(dayAt(delay-1,today))))
    assert(reviewDue(h,dayKey(dayAt(delay,today))))
  }
  const initial=dailyPlan(empty(),theory,key)
  assert.equal(initial.items.length,3)
  assert(initial.items.every(q=>q.lesson===1))
  let p=addResults(empty(),[[q1.id,false],[q2.id,true],[q3.id,true]],dayAt(-1,today))
  p=complete(p,1,2,today)
  const plan=dailyPlan(p,theory,key,4)
  assert.equal(plan.items[0].id,q1.id)
  assert.equal(plan.newCount,2)
  assert.equal(new Set(plan.items.map(q=>q.id)).size,4)
  assert(plan.items.every(q=>[1,2].includes(q.lesson)))
  assert(fresh(p,theory,20).every(q=>!p.history[q.id]))
  assert.deepEqual(shuffle(theory).map(q=>q.id).sort(),theory.map(q=>q.id))
})
test('Submissions are idempotent, unanswered practice stays ungraded and long queues survive reload',()=>{
  let p={...empty(),session:series('顺练',theory,'knowledge/2')}
  assert.equal(p.session.ids.length,20)
  assert.equal(p.session.queue.length,160)
  assert.equal(submitOne(p,q1,today),p)
  p.session.answers[q1.id]=q1.answer
  assert.equal(submitOne(p,q2,today),p)
  p=submitOne(p,q1,today)
  assert.equal(p.history[q1.id].total,1)
  assert.equal(submitOne(p,q1,today),p)
  p=finish(copy(p),bank,today)
  assert.equal(finish(p,bank,today),p)
  assert.deepEqual(p.session.marks,{[q1.id]:true})
  assert.deepEqual(copy(p),p)
})
test('Timed quizzes mark blanks wrong but skip them in the progress log, and retain 50 results',()=>{
  let p=empty()
  for(let i=0;i<52;i++){
    const s=session('限时',[q1,q2,q3],'bank',5)
    s.answers={[q1.id]:q1.answer,[q2.id]:'错误'}
    p={...p,session:s}
    assert.equal(submitOne(p,q1,today),p)
    p=finish(p,bank,today)
  }
  assert.equal(p.exams.length,50)
  assert.equal(p.exams[0].correct,1)
  assert.equal(p.session.marks[q3.id],false)
  assert.equal(p.history[q3.id],undefined)
  assert.equal(p.history[q1.id].total,52)
  assert.equal(p.days[key].ids.length,2)
  assert.deepEqual(copy(p),p)
})
test('Round-trip lesson, free editor, verification, coding and independent repair drafts',()=>{
  const p={...empty(),last:60,repairs:['04-04'],drafts:{'60-04':'1',L1:'2',free:'3','E01-03':'4','D04-04':'5'},notes:{'1':'课程','01-04':'练习'}}
  assert.deepEqual(copy(p),p)
  const legacy=empty()
  delete legacy.repairs
  assert.deepEqual(copy(legacy),empty())
  for(const patch of [
    {app:'JavaTrail'},{schema:0},{last:61},{goal:0},{done:[3,3]},{stars:['abc']},
    {repairs:['01-04']},{drafts:{L0:''}},{notes:{NaN:'bad'}},{drafts:{'E01-04':'bad'}},
    {days:{'2025-02-29':{total:0,correct:0,ids:[],lessons:[]}}},{drafts:{free:'x'.repeat(50001)}},
    {session:session('x',[lab])},{session:session('x',[q1],'https://invalid.example')},
    {history:{'01-04':{wrong:1,total:1,chain:1,solved:true,date:key}}}
  ])assert.throws(()=>copy({...p,...patch}),/PyGrove/)
})
