import {writeFileSync} from 'node:fs'
import {content} from './content.mjs'
import {experiments} from '../data/models.mjs'
import {standards,types} from '../data/stages.mjs'
const {stages,lessons,questions}=content()
const num=q=>String(q.no).padStart(4,'0')
const cell=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('|','&#124;')
const rows=['# PyGrove 课程与知识点对照表','',
  'Python 路线包含 15 个阶段、60 节课。每节 3 个核心知识点，各有 1 道自测与可运行的验证程序。第 4 题是编程实战。最后一列给出本课程序通过后还需自己检查的写法。','',
  '按 Ctrl + K 搜四位题号，可直接定位练习。知识清单支持按知识点名称筛选。在「编程实战 → 排错训练」还可以分别挑战这 15 个项目的故障版本。','']
for(const s of stages){
  const section=lessons.filter(l=>l.stage===s.id)
  const model=section.map(l=>experiments[l.id]).find(Boolean)
  rows.push('## '+standards[s.lang]+' · 第 '+s.order+' 阶段　'+s.name,'',s.description,'','本阶段约 '+section.reduce((n,l)=>n+l.minutes,0)+' 分钟，配套互动实验「'+model.title+'」。','',
    '| 课次 | 课程 | 知识点与自测题号 | 编程题 | 代码自检 |','|---|---|---|---|---|')
  for(const l of section){
    const qs=questions.filter(q=>q.lesson===l.id)
    const cells=l.items.map(([name],i)=>cell(name)+'（'+num(qs[i])+' '+types[qs[i].t]+'）')
    rows.push('| '+l.id+' | '+cell(l.name)+' | '+cells.join('<br>')+' | '+num(qs[3])+' '+cell(qs[3].title)+' | '+cell(qs[3].review)+' |')
  }
  rows.push('')
}
rows.push('## 覆盖范围','',
  '这 180 项覆盖从入门到工程基础的常用知识。全套课程使用随包的 Python 3.14 标准库。操作系统编程、第三方库、科学计算和大型框架可在完成本路线后另行学习。','')
writeFileSync('课程与知识点.md',rows.join('\n'))
console.log('Syllabus: '+lessons.length+' lessons, '+questions.length+' question references.')
