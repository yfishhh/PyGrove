export const stages=[
  ['你好，编程','打印第一行文字，读入数据，用表达式把问题算清楚。','Terminal','blue'],
  ['分支与判断','比较、布尔值、条件分支与模式匹配。','GitFork','orange'],
  ['循环与遍历','用 for 和 while 处理一串数据，学会提前退出与嵌套。','Repeat2','teal'],
  ['字符串与格式化','从切片和清洗到拆分、拼接与排版。','TextCursorInput','purple'],
  ['列表与元组','增删元素，辨认共享引用，用推导式处理表格。','ListOrdered','green'],
  ['字典、集合与排序','为信息建索引、计数、去重并选择合适的排序规则。','Boxes','blue'],
  ['函数与作用域','设计参数与返回值，让函数保存状态并复用。','Braces','purple'],
  ['错误处理与文件','定位异常，读写文本，用路径与 JSON 管理数据。','Files','orange'],
  ['类与对象','从第一份实例到属性约束、继承、组合和数据类。','Layers3','teal'],
  ['迭代与函数工具','理解惰性求值、生成器、装饰器和上下文管理。','Workflow','blue'],
  ['日常数据处理','处理日期与金额，提取文本，读写 CSV 数据。','Table2','orange'],
  ['常用数据结构','用标准库计数、维护队列、二分定位和滑动窗口。','ListTree','purple'],
  ['算法与问题分解','递归、缓存、广度优先搜索与动态规划。','Network','teal'],
  ['程序设计与测试','类型提示、单元测试、异步协作和命令行参数。','ClipboardCheck','blue'],
  ['数据库与综合项目','在内存中使用 SQLite，完成带事务的借阅台账。','Database','green']
].map(([name,description,icon,color],i)=>({id:i+1,order:i+1,name,description,icon,color,lang:'py'}))
export const standards={py:'Python 3.14'}
export const grades=['','入门','进阶','挑战']
export const types={m:'单选题',b:'填空题',o:'读程序',c:'编程题'}
