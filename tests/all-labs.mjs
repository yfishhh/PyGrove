// Exercise every browser grading path with the same public controls as the learner.
// Only the temporary Playwright browser context contains these generated records.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {openApp} from './browser.mjs'
import {empty,series,pointStatus,restore} from '../src/engine.mjs'
const {questions,lessons}=JSON.parse(readFileSync('build/content.json'))
const labs=questions.filter(q=>q.t==='c')
const theory=questions.filter(q=>q.t!=='c')
const {page,loc,click,go,load,state,close,shot}=await openApp()
page.setDefaultTimeout(25000)
const p=empty()
for(const q of labs)p.drafts[q.id]=q.solution
p.session=series('全部随堂练习',theory,'bank')
try{
  await load(p)
  await go('quiz','.question')
  let i=0
  for(const q of theory){
    assert.equal((await loc('.question>header small').innerText()).trim(),'题号 '+String(q.no).padStart(4,'0'))
    if(q.t==='m')await loc('.option').nth(q.options.indexOf(q.answer)).click()
    else await loc('#answer').fill(q.answer.split('∥')[0])
    await click('提交答案')
    await loc('.feedback.positive').waitFor()
    if(++i%20){
      await click('下一题')
    }else{
      await click('查看结果')
      await loc('.summary').waitFor()
      if(i<theory.length)await loc('.summary .btn').filter({hasText:'下一组'}).click()
      console.log('Verified '+i+' of '+theory.length+' non-coding exercises.')
    }
  }
  let cases=0
  for(const q of labs){
    await go('code/'+q.id,'.statement')
    await click('提交测试')
    await loc('.console .case-list,.console>div>strong.bad').first().waitFor()
    if((await loc('.case-list button.good').count())!==q.cases.length){
      throw Error(q.id+'\n'+await loc('.console').innerText())
    }
    cases+=q.cases.length
    if(q.lesson%10===0)console.log('Verified '+q.lesson+' of '+labs.length+' labs ('+cases+' cases).')
  }
  const saved=restore(await state(),questions,lessons)
  assert.equal(Object.keys(saved.history).length,240)
  assert(Object.values(saved.history).every(h=>h.total===1&&h.wrong===0&&h.solved))
  for(const q of theory){
    const task=labs.find(t=>t.lesson===q.lesson)
    assert.equal(pointStatus(saved.history[q.id],saved.history[task.id]),'solid')
  }
  await go('knowledge','.point-overview')
  assert.match(await loc('.point-overview').innerText(),/已巩固 180 \/ 180/)
  await page.reload()
  await loc('.point-overview').waitFor()
  assert.deepEqual((await state()).history,saved.history)
  console.log('All 240 verified with 180 consolidated concepts. Full browser progress survives reload.')
}catch(e){
  await shot('all-labs-failure')
  throw e
}finally{await close()}
