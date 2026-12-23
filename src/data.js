import content from '../build/content.json'
import {standards} from '../data/stages.mjs'
export {types,grades,standards} from '../data/stages.mjs'
export const {questions,lessons,stages}=content
export const bank=Object.fromEntries(questions.map(q=>[q.id,q]))
export const byId=Object.fromEntries(lessons.map(l=>[l.id,l]))
export const labs=questions.filter(q=>q.t==='c')
export const theory=questions.filter(q=>q.t!=='c')
export const pad=(n,w=2)=>String(n).padStart(w,'0')
export const concept=q=>q.point>=0?byId[q.lesson].items[q.point][0]:'综合编程'
export const labFor=Object.fromEntries(labs.map(q=>[q.lesson,q]))
export const searchable=q=>[standards[q.lang],concept(q),q.title,q.prompt,q.code,q.no,pad(q.no,4),byId[q.lesson].name,stages[q.stage-1].name].join(' ').toLowerCase()
export const lookup=new Map(questions.map(q=>[q.id,searchable(q)]))
export const matching=(q,text)=>lookup.get(q.id).includes(text.trim().toLowerCase())
export const summary=q=>q.title||(q.t==='o'?'读程序 · '+concept(q):q.prompt)
export const appKey='pygrove.learning.v1'
export const native=!!(window.chrome?.webview&&location.hostname==='pygrove.example')
let inc=0
const pending=new Map()
if(native)window.chrome.webview.addEventListener('message',e=>{
  const {id,data,error}=e.data
  const p=pending.get(id)
  if(p){clearTimeout(p.timer);pending.delete(id);if(error)p.reject(new Error(error));else p.resolve(data)}
})
export function bridge(type,args={}){
  if(!native)return Promise.reject(new Error('请使用浏览器下载功能导出。'))
  return new Promise((resolve,reject)=>{
    const id='req-'+Date.now()+'-'+(++inc)
    const timer=setTimeout(()=>{pending.delete(id);reject(new Error('桌面程序响应超时。请重试。'))},type==='export'?600000:75000)
    pending.set(id,{resolve,reject,timer})
    window.chrome.webview.postMessage({id,type,...args})
  })
}
export function downloadText(content,name,mime='text/plain'){
  if(native){
    bridge('export',{source:content,name}).then(saved=>{
      if(saved)window.dispatchEvent(new CustomEvent('export-result',{detail:'文件已保存'}))
    }).catch(e=>window.dispatchEvent(new CustomEvent('export-result',{detail:e.message})))
    return
  }
  const link=document.createElement('a')
  const url=URL.createObjectURL(new Blob([content],{type:mime+';charset=utf-8'}))
  link.href=url;link.download=name;document.body.append(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(url),30000)
}
