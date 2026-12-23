// Each model produces an interactive diagram and a short, independently runnable Python program.
const range=(label,min,max,start)=>({label,min,max,start})
const choice=(label,options,start=0)=>({label,options,start})
const tiles=(xs,test=()=>true,labels=i=>i)=>xs.map((text,i)=>[text,labels(i),test(i)])
const show=(tiles,code,answer,note)=>({tiles,code,answer:String(answer),note})
const seq=[2,4,4,7,9,10]
const models=[
  [4,'整除与余数','把松果分装到同样大的袋子里。',[range('松果数',0,36,17),range('每袋容量',2,9,5)],(n,size)=>{
    const bags=Math.floor(n/size),left=n%size
    return show([[n,'总数'],[bags,'装满',true],[left,'剩余',true]],`q, r = divmod(${n}, ${size})\nprint(q, r)`,bags+' '+left,
      `${bags} × ${size} + ${left} = ${n}。余数总比每袋容量小。`)
  }],
  [6,'条件分支的边界','改变气温，找到每条规则开始生效的位置。',[range('气温 ℃',-5,35,18)],x=>{
    const k=x<5?0:x<20?1:2
    const names=['厚外套','薄外套','短袖']
    return show(tiles(names,i=>i===k,i=>['< 5','5 至 19','≥ 20'][i]),
      `t = ${x}\nif t < 5:\n    print("厚外套")\nelif t < 20:\n    print("薄外套")\nelse:\n    print("短袖")`,names[k],
      '从上到下只选择第一个符合条件的分支。试试 4、5、19 和 20。')
  }],
  [9,'range 的两个方向','选择起点和步长，观察停止值为什么取不到。',[range('起点',0,8,1),range('终点',0,8,8),choice('步长',['1','2','3','-1','-2'],1)],(a,b,i)=>{
    const step=[1,2,3,-1,-2][i],res=[]
    for(let x=a;step>0?x<b:x>b;x+=step)res.push(x)
    return show(tiles([...Array(9).keys()],i=>res.includes(i),i=>res.includes(i)?'第 '+(res.indexOf(i)+1)+' 项':i===b?'停止值':'跳过'),
      `print(list(range(${a}, ${b}, ${step})))`,'['+res.join(', ')+']',res.length?'绿色表示依次取到的值，终点本身不会被取到。':'起点已达到终点或方向不对，结果是空序列。')
  }],
  [13,'字符串切片','选取起点、终点和步长，观察字符与下标。',[range('起点',-6,6,1),range('终点',-6,6,6),range('步长',1,3,2)],(a,b,s)=>{
    const word='Python',v=Array.from(word)
    const lo=a<0?a+6:a,hi=b<0?b+6:b
    const on=i=>i>=lo&&i<hi&&(i-lo)%s===0
    return show(tiles(v,on,i=>i+' / '+(i-6)),`s = "Python"\nprint(repr(s[${a}:${b}:${s}]))`,"'"+v.filter((_,i)=>on(i)).join('')+"'",
      '每个格子下方是正向和负向索引。先确定左闭右开的范围，再按步长跳着取。')
  }],
  [18,'两个名字，一份列表？','先选择复制方式，再改变第二个名字指向的列表。',[choice('赋值方式',['b = a','b = a.copy()']),range('新数值',3,9,7)],(copy,n)=>{
    const a=copy?1:n
    return show([['['+a+', 2]','a',!copy],['['+n+', 2]','b',true],[copy?'False':'True','a is b',!copy]],
      `a = [1, 2]\nb = a${copy?'.copy()':''}\nb[0] = ${n}\nprint(a, b, a is b)`,
      `[${a}, 2] [${n}, 2] ${copy?'False':'True'}`,copy?'浅拷贝创建新外层列表。这里每个成员都是整数。':'两个名字指向同一个列表，所以更改 b[0] 也会从 a 中看见。')
  }],
  [23,'集合运算','两条路线经过的站点，哪里重合、哪里不同？',[choice('运算',['交集','并集','差集 A − B','对称差集'])],k=>{
    const a=[1,2,4],b=[2,3,4,5],all=[1,2,3,4,5]
    const yes=x=>[a.includes(x)&&b.includes(x),true,!b.includes(x),a.includes(x)!==b.includes(x)][k]
    return show(tiles(all,i=>yes(all[i]),i=>[a.includes(i+1)?'A':'',b.includes(i+1)?'B':''].join(' ').trim()),
      `a, b = {1, 2, 4}, {2, 3, 4, 5}\nprint(sorted(a ${['&','|','-','^'][k]} b))`,'['+all.filter(yes).join(', ')+']',
      ['同时出现在两条路线。','任一条路线经过的全部站点。','A 经过且 B 没有经过。','只被其中一条路线经过。'][k]+' 用 sorted 固定输出顺序。')
  }],
  [28,'闭包记住了什么','重复调用同一个计数函数，观察外层变量的变化。',[range('初值',0,9,1),range('调用次数',1,6,3)],(a,n)=>{
    const values=Array.from({length:n},(_,i)=>a+i+1)
    return show(tiles(values,()=>true,i=>'调用 '+(i+1)),
      `def counter(x):\n    def bump():\n        nonlocal x\n        x += 1\n        return x\n    return bump\n\nf = counter(${a})\nprint([f() for _ in range(${n})])`,'['+values.join(', ')+']','同一个 f 一直访问同一个外层的 x。重新创建计数器才会回到初值。')
  }],
  [29,'异常处理的路径','依次试一个有效整数、零和错误文本。',[choice('输入',['3','0','abc'])],k=>{
    const s=['3','0','abc'][k],result=['4','不能除零','不是整数'][k]
    return show(tiles(['尝试','值错误','除零','结束'],i=>i===0||i===3||i===3-k,i=>['try','except','except','finally'][i]),
      `try:\n    print(12 // int("${s}"))\nexcept ValueError:\n    print("不是整数")\nexcept ZeroDivisionError:\n    print("不能除零")\nfinally:\n    print("完成")`,result+'\n完成','异常只进入匹配的处理分支。无论是否触发异常，这里的 finally 都会执行。')
  }],
  [33,'实例各自的状态','给两只背包放入物品，检查属性是否相互独立。',[range('背包 A',0,9,3),range('背包 B',0,9,2)],(a,b)=>
    show([[a,'a.count',true],[b,'b.count',true],[a+b,'物品总数']],`class Bag:\n    def __init__(self, n):\n        self.count = n\n\na = Bag(${a})\nb = Bag(${b})\nprint(a.count, b.count)`,a+' '+b,'调用构造方法两次，得到不同的实例。self.count 被保存在各自的对象上。')],
  [38,'生成器取到哪里','选择提前消费多少项，看看再次遍历还剩什么。',[range('调用 next 次数',0,5,2)],n=>{
    const squares=[1,4,9,16,25]
    return show(tiles(squares,i=>i>=n,i=>i<n?'已取走':'还可取'),
      `g = (x*x for x in range(1, 6))\nfor _ in range(${n}):\n    next(g)\nprint(list(g))`,'['+squares.slice(n).join(', ')+']','已经取出的项不会再出现。耗尽后对同一个生成器调用 list 得到空列表。')
  }],
  [41,'闰年与跨月','从二月末往后数几天，看看哪一年有 2 月 29 日。',[choice('年份',['2024','2025']),range('向后数天数',0,5,2)],(k,n)=>{
    const year=2024+k
    const dates=Array.from({length:6},(_,i)=>new Date(Date.UTC(year,1,27+i)).toISOString().slice(0,10))
    return show(tiles(dates.map(s=>s.slice(-5)),i=>i===n,i=>'+'+i+' 天'),`from datetime import date, timedelta\nprint(date(${year}, 2, 27) + timedelta(days=${n}))`,dates[n],'日期加 timedelta 会处理月份长度及闰日。2024 年是闰年，2025 年是平年。')
  }],
  [47,'二分查找的左右界','定位一个值可以插入的左右两个插入点。',[range('目标',1,11,4)],n=>{
    const lo=seq.filter(v=>v<n).length,hi=seq.filter(v=>v<=n).length
    return show(tiles(seq,i=>i>=lo&&i<hi,i=>'索引 '+i),
      `from bisect import bisect_left, bisect_right\nxs = [2, 4, 4, 7, 9, 10]\nprint(bisect_left(xs, ${n}), bisect_right(xs, ${n}))`,lo+' '+hi,
      `相同的值落在 [${lo}, ${hi}) 区间里，出现 ${hi-lo} 次。插入点可以等于列表长度。`)
  }],
  [52,'爬楼梯的递推表','一次能走一级或两级，共有多少种走法？',[range('台阶数',1,8,5)],n=>{
    const dp=[1,1]
    for(let i=2;i<=n;i++)dp[i]=dp[i-1]+dp[i-2]
    return show(tiles(dp,i=>i===n,i=>'n='+i),`ways = [1, 1]\nfor i in range(2, ${n}+1):\n    ways.append(ways[-1] + ways[-2])\nprint(ways[${n}])`,dp[n],n===1?'只有一步一种走法。':'最后一次迈一级或两级，两个来源互斥，所以把前两项相加。')
  }],
  [54,'用断言捕获边界错误','比较「大于」和「大于等于」，寻找能发现问题的测试。',[choice('程序条件',['年龄 > 12','年龄 >= 12']),range('年龄',10,14,12)],(k,n)=>{
    const actual=k?n>=12:n>12, expected=n>=12
    return show([[actual?'True':'False','程序返回',true],[expected?'True':'False','规则期望',true],[actual===expected?'通过':'失败','断言',actual===expected]],
      `age = ${n}\nactual = age ${k?'>=':'>'} 12\ntry:\n    assert actual == (age >= 12)\n    print("通过")\nexcept AssertionError:\n    print("失败")`,actual===expected?'通过':'失败','规则是年满 12 岁即可。11 岁与 13 岁两种条件都给出相同判断，恰好 12 岁才有区别。')
  }],
  [58,'查询筛选与排序','调节库存门槛，比较 SQL 的筛选和最终顺序。',[range('最低库存',0,10,5),choice('排序',['从小到大','从大到小'])],(n,k)=>{
    const stocks=[6,2,9,4],xs=stocks.filter(x=>x>=n).sort((a,b)=>k?b-a:a-b)
    return show(tiles(stocks,i=>stocks[i]>=n,i=>'记录 '+(i+1)),
      `import sqlite3\ncon = sqlite3.connect(":memory:")\ncon.execute("CREATE TABLE stock(n INTEGER)")\ncon.executemany("INSERT INTO stock VALUES (?)", [(6,), (2,), (9,), (4,)])\nrows = con.execute("SELECT n FROM stock WHERE n >= ? ORDER BY n ${k?'DESC':'ASC'}", (${n},))\nprint([r[0] for r in rows])\ncon.close()`,'['+xs.join(', ')+']','WHERE 决定保留哪些记录，ORDER BY 决定这些记录的返回顺序。')
  }]
]
export const experiments=Object.fromEntries(models.map(([id,title,question,params,compute])=>[id,{id,title,question,params,compute}]))
