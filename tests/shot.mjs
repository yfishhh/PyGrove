import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const browser=await chromium.launch({executablePath:'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',headless:true,args:['--disable-background-networking','--no-default-browser-check','--disable-component-update']})
const page=await browser.newPage({locale:'zh-CN'})
page.on('pageerror',e=>console.error(e))
page.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,500))})
await page.goto(pathToFileURL(resolve('index.html')).href)
for(const a of process.argv.slice(2)){
  const [name,route,w,h,theme]=a.split(',')
  await page.setViewportSize({width:Number(w||1410),height:Number(h||910)})
  await page.evaluate(({route,theme})=>{location.hash=route||'home';if((document.documentElement.dataset.theme==='dark')!==(theme==='dark'))document.querySelector('button[title*="模式"]').click()},{route,theme})
  await page.waitForTimeout(290)
  await page.evaluate(()=>document.fonts.ready)
  await page.screenshot({path:'build/'+name+'.png'})
  console.log(name,await page.evaluate(()=>[document.documentElement.scrollWidth,document.documentElement.scrollHeight,document.querySelector('main')?.innerText.slice(0,50)]))
}
await browser.close()
