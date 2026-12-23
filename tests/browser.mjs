import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'

export const stateKey='pygrove.learning.v1'
export async function openApp(){
  const browser=await chromium.launch({executablePath:process.env.EDGE_PATH||'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true,args:['--disable-background-networking','--no-default-browser-check','--disable-component-update']})
  const errors=[],requests=[]
  const page=await browser.newPage({locale:'zh-CN',viewport:{width:1440,height:900},reducedMotion:'reduce',acceptDownloads:true})
  page.setDefaultTimeout(6000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  page.on('request',req=>{if(/^https?:/.test(req.url()))requests.push(req.url())})
  const loc=s=>page.locator(s)
  const btn=name=>page.getByRole('button',{name,exact:true})
  const click=name=>btn(name).click()
  const state=()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),stateKey)
  const load=async p=>{
    await page.evaluate(({k,p})=>localStorage.setItem(k,typeof p==='string'?p:JSON.stringify(p)),{k:stateKey,p})
    await page.reload()
    await loc('main').waitFor()
  }
  const shot=async name=>{
    await page.evaluate(()=>document.fonts.ready)
    await page.screenshot({path:'build/'+name+'.png'})
  }
  const go=async(path,selector)=>{
    await page.evaluate(s=>location.hash=s,path)
    await page.waitForFunction(s=>location.hash==='#'+s,path)
    await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
    if(selector)await loc(selector).first().waitFor()
  }
  const close=async()=>{
    await browser.close()
    assert.deepEqual(errors,[])
    assert.deepEqual(requests,[])
  }
  await page.goto(pathToFileURL(resolve('index.html')).href)
  await loc('.hero').waitFor()
  await page.evaluate(()=>document.fonts.ready)
  return {page,browser,loc,btn,click,state,load,go,close,shot}
}
