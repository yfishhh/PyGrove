// The worker is loaded from this page. No editor content is sent to a server.
let workerUrl='', idle=null, timer=0
function makeWorker(){
  if(!workerUrl){
    const text=document.getElementById('python-worker').textContent
    workerUrl=URL.createObjectURL(new Blob([text],{type:'text/javascript'}))
  }
  const worker=new Worker(workerUrl,{name:'PyGrove-Python'})
  const task={worker,claimed:false}
  task.ready=new Promise((ok,fail)=>{
    let limit=setTimeout(()=>fail(Error('Python 启动时间过长，请关闭其他页面后重试。')),25000)
    worker.onerror=e=>{clearTimeout(limit);fail(Error(e.message||'无法启动离线解释器，请使用新版 Edge 或 Chrome。'))}
    worker.onmessage=({data})=>{
      clearTimeout(limit)
      if(data.type==='ready')ok(data.version)
      else fail(Error(data.message||'离线解释器初始化失败。'))
    }
  })
  task.ready.catch(()=>{worker.terminate();if(idle===task)idle=null})
  return task
}
export function warmUp(){
  clearTimeout(timer)
  if(!idle){try{idle=makeWorker()}catch{return}}
  timer=setTimeout(()=>{idle?.worker.terminate();idle=null},120000)
}
export function runPython({source,inputs,trace=false,files=[],inspect=true},progress=()=>{}){
  let task=idle,worker,finish,deadline,stopped=false
  idle=null
  clearTimeout(timer)
  const promise=new Promise((resolve,reject)=>{
    finish=(value,error)=>{
      if(stopped)return
      stopped=true
      clearTimeout(deadline)
      worker?.terminate()
      if(error)reject(error)
      else resolve(value)
    }
    if(!task)task=makeWorker()
    worker=task.worker
    task.claimed=true
    progress('正在准备离线 Python…')
    task.ready.then(()=>{
      if(stopped)return
      const rows=[]
      const watchdog=()=>{clearTimeout(deadline);deadline=setTimeout(()=>finish(null,Error('运行超过 5 秒，已停止。请检查循环终点、递归和输入规模。')),5000)}
      worker.onerror=e=>finish(null,Error(e.message||'程序提前退出，请减少数据量并重新运行。'))
      worker.onmessage=({data:r})=>{
        if(!r||stopped)return
        if(r.type==='start'){
          watchdog()
          progress(inputs.length>1?'正在检验用例 '+(r.index+1)+' / '+inputs.length:'正在执行 Python…')
        }
        if(r.type==='case'&&r.index===rows.length)rows.push(r.value)
        if(r.type==='error')finish(null,Error(r.message))
        if(r.type==='done'){
          if(!rows.length||(!rows[0]?.syntax&&rows.length!==inputs.length))finish(null,Error('没有收到完整结果，请检查程序。'))
          else finish(rows)
        }
      }
      watchdog()
      worker.postMessage({source,inputs,trace,files,inspect})
    }).catch(e=>finish(null,e))
  })
  return {promise,stop:()=>finish?.(null,Error('已停止运行。'))}
}
export function advice(kind='',message=''){
  if(kind==='SyntaxError'){
    if(/expected ':'/.test(message))return '检查 if、for、while、def 或 class 这一行的末尾，通常需要英文冒号。'
    if(/unterminated/.test(message))return '字符串可能缺少结束引号。检查引号是否配对，以及内部引号是否需要转义。'
    if(/never closed|unmatched|does not match/.test(message))return '检查这行和上一行的括号。先找最近的开括号，再看右边是否有对应的闭括号。'
    if(/invalid character/.test(message))return '检查是否输入了中文标点。语法符号使用半角，引号里的文字可以是中文。'
    return '检查此行和上一行的拼写、括号、引号与冒号。读报错时先看最后一行。'
  }
  return ({
    IndentationError:'属于同一段的语句需要对齐。在冒号后换行并缩进 4 个空格，只有占位时可以写 pass。',
    TabError:'不要混用制表符和空格。用 4 个空格重新缩进同一层的代码。',
    TypeError:'确认运算对象和参数的类型。input() 返回字符串，做算术前可以先用 int 或 float 转换。',
    ValueError:'值的格式可能不符合要求。检查数字文本、拆分结果、解包长度以及输入行的内容。',
    NameError:'检查名字是否已经赋值，注意大小写和作用域。如果是文字，请给它加引号。',
    UnboundLocalError:'检查函数内变量的赋值顺序，尤其是只在某个分支里赋值的情况。',
    IndexError:'从 0 开始计数。长度为 n 的序列最后一个正向索引是 n - 1，空序列没有可用下标。',
    KeyError:'字典里没有这个键。检查大小写，或用 get 设置默认值。',
    AttributeError:'先用 type() 看看手中的对象，确认这个类型提供你调用的方法。注意 append() 等方法会返回 None。',
    ZeroDivisionError:'除数或取余的右侧是 0。可先用 if 分支处理没有数据的情况。',
    FileNotFoundError:'运行目录是临时的。使用相对路径，并在本次运行中创建文件，或把文本粘贴到「练习文件」。',
    EOFError:'程序还需要输入。展开「标准输入」，按 input() 的调用次数补足行数，再点运行。',
    ModuleNotFoundError:'检查模块名。离线 Python 包含本课程需要的标准库，不支持在线安装扩展。',
    ImportError:'核对所用模块中的名字及大小写。部分依赖操作系统的功能在浏览器里不可用。',
    RecursionError:'先检查递归是否有能抵达的终点，再检查每一步是否让问题规模变小。',
    AssertionError:'断言没有成立。试着逐步运行，比较断言两边的实际值。',
    RuntimeError:message.includes('running event loop')?'当前解释器已经有事件循环。在这里可以直接使用 await 等待协程。':'查看出错位置及最后一次函数调用。',
    OperationalError:'请检查 SQLite 的表名、列名和 SQL 语法。每次重新运行都需要准备数据。',
    IntegrityError:'检查主键、唯一性和字段约束。写入多行数据时可以用事务统一提交。'
  })[kind]||''
}
