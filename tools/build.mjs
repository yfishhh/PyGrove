import {csp,workerPayload} from './runtime.mjs'
import * as esbuild from 'esbuild'
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs'
import {content} from './content.mjs'
import {Resvg} from '@resvg/resvg-js'
const partial=process.argv.includes('--partial')
mkdirSync('build',{recursive:true})
const data=content({partial})
writeFileSync('build/content.json',JSON.stringify(data))
const r=await esbuild.build({
  entryPoints:['src/main.jsx'],bundle:true,minify:true,write:false,outdir:'build',legalComments:'external',
  jsx:'automatic',target:'chrome114',define:{'process.env.NODE_ENV':'"production"'},
  loader:{'.png':'dataurl','.woff2':'dataurl','.svg':'dataurl'},
  logLevel:'warning',charset:'utf8'
})
const pick=ext=>r.outputFiles.find(f=>f.path.endsWith(ext))?.text||''
const code=pick('.js').replaceAll(/<\/script/gi,'<\\/script')
const css=pick('.css')
const svg=readFileSync('assets/mark.svg','utf8')
const fav='data:image/svg+xml;base64,'+Buffer.from(svg).toString('base64')
const html=`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<link rel="icon" href="${fav}"><title>PyGrove</title>
<style>${css}</style></head><body>${workerPayload()}<div id="root"></div><script>${code}</script></body></html>`
writeFileSync('index.html',html)
writeFileSync('build/js-licenses.txt',pick('.js.LEGAL.txt')+pick('.css.LEGAL.txt'))
const sizes=[16,24,32,48,64,128,256]
const images=sizes.map(width=>new Resvg(svg.replace(/(<svg.*?>)/,'$1<rect width="48" height="48" rx="11" fill="white"/>'),{fitTo:{mode:'width',value:width}}).render().asPng())
const head=Buffer.alloc(6+16*images.length)
head.writeUInt16LE(1,2)
head.writeUInt16LE(images.length,4)
let offset=head.length
images.forEach((buf,i)=>{
  const k=6+i*16
  head[k]=head[k+1]=sizes[i]%256;head[k+4]=1;head[k+6]=32
  head.writeUInt32LE(buf.length,k+8)
  head.writeUInt32LE(offset,k+12);offset+=buf.length
})
writeFileSync('build/PyGrove.ico',Buffer.concat([head,...images]))
console.log('Built '+data.lessons.length+' lessons, '+data.questions.length+' questions, '+(Buffer.byteLength(html)/1048576).toFixed(2)+' MiB')
