// Confirm every knowledge check has a functioning editor link with its own source,
// expected preview and input, and every lab presents the correct solution dialog.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {openApp} from './browser.mjs'
import {empty,series} from '../src/engine.mjs'
const {questions,lessons}=JSON.parse(readFileSync('build/content.json'))
const {page,loc,click,go,close,load,state,shot}=await openApp()
const clean=s=>s.replace(/\r\n?/g,'\n')
try{
  let demos=0,labs=0
  for(const q of questions){
    if(q.t==='c'){
      await go('code/'+q.id,'.statement')
      assert.equal(await loc('.statement h1').textContent(),q.title)
      assert.equal(await loc('.stdin').inputValue(),q.cases[0].input)
      assert.equal(await loc('.idea').count(),2)
      assert.match(await loc('.ide-head>div').first().textContent(),/main\.py\b/)
      await loc('.idea summary').first().click()
      await click('查看参考解法')
      const code=await loc('dialog .code-block').textContent()
      assert.equal(clean(code),q.solution,q.id)
      await page.keyboard.press('Escape')
      ++labs
    }else{
      await go('play/'+q.id,'.sandbox')
      assert.equal(await loc('.console pre').textContent(),q.expected,q.id)
      assert.equal(await loc('.stdin').inputValue(),q.stdin,q.id)
      assert.match(await loc('.ide-head>div').first().textContent(),/main\.py\b/)
      assert((await loc('.sandbox>.notice').textContent()).includes(q.note))
      ++demos
    }
  }
  console.log('Catalog: '+demos+' demonstrations and '+labs+' solutions, all matching the verified data.')
  let steps=0
  for(const l of lessons){
    await go('lesson/'+l.id,'.article')
    assert.equal(await loc('.article h1').innerText(),l.name)
    assert.equal(await loc('.console pre').textContent(),l.expected)
    assert.equal(await loc('.stdin').count()?await loc('.stdin').inputValue():'',l.stdin)
    await loc('.walk-head .btn').click()
    await loc('dialog.walk-dialog').waitFor()
    for(const [i,step] of l.steps.entries()){
      if(i)await page.keyboard.press('ArrowRight')
      await loc('.walk-detail h3').filter({hasText:step.title}).waitFor()
      assert.equal(await loc('.walk-line.lit').count(),step.focus.length)
      steps++
    }
    await page.keyboard.press('Escape')
  }
  console.log('Guided steps matched for '+lessons.length+' lessons and '+steps+' steps.')
  const theory=questions.filter(q=>q.t!=='c')
  await go('quiz','main')
  await load({...empty(),session:series('自测',theory,'bank')})
  await loc('.question').waitFor()
  assert.equal(await loc('.sheet button').count(),20)
  for(const q of theory.slice(0,3)){
    if(q.t==='m')await loc('.option').nth(q.options.indexOf(q.answer)).click()
    else await loc('#answer').fill(q.answer)
    await click('提交答案')
    await loc('.feedback.positive').waitFor()
    await click('去实验室验证')
    await loc('.sandbox').waitFor()
    assert.equal(await loc('.console pre').textContent(),q.expected)
    await click('返回练习')
    await click('下一题')
  }
  await click('结束练习')
  await loc('dialog footer .primary').click()
  await loc('.summary').waitFor()
  await loc('.summary .btn').filter({hasText:'下一组'}).click()
  await loc('.question').waitFor()
  assert.equal((await state()).session.ids[0],theory[20].id)
  console.log('All question types return to the active quiz, and sequential practice continues correctly.')
}finally{await close()}
