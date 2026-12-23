import {chromium} from 'playwright-core'
import axe from 'axe-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:process.env.EDGE_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true,args:['--disable-background-networking','--no-default-browser-check','--disable-component-update']})
const page=await browser.newPage({locale:'zh-CN',viewport:{width:1366,height:768},reducedMotion:'reduce'})
const bad=[],violations=[],external=[]
let scans=0
const routes=['home','road/15','lesson/60','lesson/47','lesson/1','knowledge','knowledge/4','bank/8','labs','code/60-04','code/30-04','code/39-04','debug/04-04','debug/60-04','code/01-04','play','exam','stats','settings','notes','errors','stars']
page.on('pageerror',e=>bad.push(e.message))
page.on('request',req=>{if(/^https?:/.test(req.url()))external.push(req.url())})
async function go(k){
  await page.evaluate(name=>location.hash=name,k)
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))))
}
async function check(route,mode){
  scans++
  const errs=await page.evaluate(()=>window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']},resultTypes:['violations']}).then(r=>r.violations.map(({id,impact,nodes})=>({id,impact,nodes:nodes.map(n=>[n.target.join(' '),n.failureSummary])}))))
  for(const v of errs)violations.push({route,mode,...v})
}
try{
  await page.goto(pathToFileURL(resolve('index.html')).href)
  await page.locator('.hero').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  await page.evaluate(axe.source)
  for(const mode of ['light','dark']){
    if(mode==='dark')await page.locator('button[title="切换深色模式"]').click()
    for(const route of routes){
      await go(route)
      await check(route,mode)
      if(route==='labs'){
        await page.locator('.intro-line .outline').click()
        await page.waitForSelector('dialog.repair-picker')
        await check('repair list',mode)
        await page.keyboard.press('Escape')
      }
      if(route==='play'){
        await page.locator('.shelf-grid button').nth(3).click()
        await page.waitForSelector('dialog.experiment-dialog')
        await check('model',mode)
        await page.keyboard.press('Escape')
        await page.locator('.trace-button').click()
        await page.waitForSelector('dialog.trace-dialog')
        await page.getByRole('button',{name:'下一步'}).click()
        await check('trace',mode)
        await page.keyboard.press('Escape')
      }
      if(route==='bank/8'){
        await page.locator('.q-row').filter({hasText:'单选题'}).first().locator('.q-title').click()
        await page.waitForSelector('.question')
        await check('quiz',mode)
        await page.locator('.option').first().click()
        await page.getByRole('button',{name:'提交答案'}).click()
        await page.waitForSelector('.feedback')
        await check('quiz-result',mode)
        await page.getByRole('button',{name:'查看结果',exact:true}).click()
        await page.waitForSelector('.summary')
        await check('summary',mode)
      }
    }
  }
  let count=0
  for(const [width,height] of [[320,610],[390,840],[740,680],[800,600],[1024,720],[1280,720],[1440,900],[1920,1080]]){
    await page.setViewportSize({width,height})
    for(const route of [...routes,'quiz']){
      await go(route)
      const rect=await page.evaluate(()=>{
        const w=document.documentElement.clientWidth
        const over=[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>w+2&&!e.closest('.cm-scroller,pre,.cm-editor,.q-title,.chart')).slice(0,5)
        return {w,s:document.documentElement.scrollWidth,over:over.map(e=>e.tagName+' '+e.className+' '+Math.round(e.getBoundingClientRect().right))}
      })
      if(rect.s>rect.w+1)bad.push([width,route,rect])
      count++
    }
    if(width<=1024){
      await go('play')
      for(const i of [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14]){
        await page.locator('.shelf-grid button').nth(i).click()
        await page.waitForSelector('.experiment-dialog')
        const report=await page.locator('.experiment-dialog').evaluate(el=>{
          const overflow=[...el.querySelectorAll('.sim-tile,.sim-stage,.sim-slider,.sim-state,.sim-choices')].filter(v=>v.scrollWidth>v.clientWidth+2).map(v=>v.className)
          if(el.scrollWidth>el.clientWidth+2)overflow.push('dialog')
          return overflow
        })
        if(report.length)bad.push({width,experiment:i+1,report})
        await page.keyboard.press('Escape')
        count++
      }
      await page.locator('.trace-button').click()
      await page.waitForSelector('.trace-dialog')
      const trace=await page.locator('.trace-dialog').evaluate(el=>{
        const footer=el.querySelector('footer')
        return {clip:el.scrollWidth>el.clientWidth+2||footer.getBoundingClientRect().bottom>el.getBoundingClientRect().bottom+2}
      })
      if(trace.clip)bad.push({width,trace})
      await page.keyboard.press('Escape')
      count++
    }
  }
  console.log('Checked '+count+' page sizes, '+scans+' WCAG scans. External requests: '+external.length)
  const issues=new Map()
  for(const v of violations){
    for(const [sel,msg] of v.nodes){
      const k=v.id+' '+msg
      if(!issues.has(k))issues.set(k,v.route+' '+v.mode+' '+sel)
    }
  }
  writeFileSync('build/layout-check.json',JSON.stringify({bad,external,violations},null,2))
  console.log('Distinct WCAG findings: '+issues.size)
  for(const [msg,sample] of issues)console.log(sample+': '+msg)
  if(bad.length)console.log(JSON.stringify(bad,null,2))
  assert.equal(external.length,0)
  assert.equal(bad.length,0)
  assert.equal(issues.size,0)
}finally{await browser.close()}
