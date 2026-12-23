// One deliberately broken variant of each stage project, tied to an existing regression case.
// [one-based case, reproduction, nudge, explanation, original, replacement]
const bugs=[
  [1,'计时器超过一小时后，分钟数就不对了。','分出小时后，下一次 divmod 应该处理哪一个值？','小时已经拆出去，余下不足一小时的秒数才该继续拆成分钟和秒。','divmod(rest, 60)','divmod(seconds, 60)'],
  [3,'刚满 12 岁的孩子买 B 票，机器仍然按半价收费。','把题面中的「未满」翻译成一个比较符。','未满 12 岁只包括严格小于 12 的情况。','age < 12','age <= 12'],
  [1,'正方形看着正常，矩形的右边框却偏了。','画一张 3 行 5 列的图，列下标最大是多少？','右边界取决于列数，下边界取决于行数。','c == cols - 1','c == rows - 1'],
  [2,'商品总价为 5 分，小票看起来却像是 5 角。','个位分不足两位时应当往哪侧补零？','元和分之间的小数点后恰好保留两位，用 02d 左侧补零。','{cents:02d}','{cents}'],
  [2,'整天仪器都故障时，程序给出了负的雨量。','有效读数的条件应该逐项检查，还是对总量检查？','先排除所有负数，再进行求和。空列表的和为 0。','sum([x for x in row if x >= 0])','sum(row)'],
  [4,'同分选手的顺序随着报名先后改变。','除了分数，还需要比较哪项数据？','只按分数排序会保留同分记录的输入顺序。再加入名字作为次要排序键。','lambda row: (-row[1], row[0])','lambda row: -row[1]'],
  [1,'拒绝一笔超额消费后，钱包无法支付原本足够的金额。','先逐步运行，观察返回 DENIED 之前余额是否已被更改。','先比较金额，确定能支付才更新闭包中的余额。','if cost > balance:\n            return "DENIED"\n        balance -= cost','balance -= cost\n        if balance < 0:\n            return "DENIED"'],
  [2,'进度文件中的 true 居然被当成了题目数量。','在实验室分别打印 type(True) 和 isinstance(True, int)。','布尔值是 int 的子类实例。需要严格整数时直接比较具体类型。','type(n) is int','isinstance(n, int)'],
  [1,'每样物资的小计都正确，总计却只等于最后一行。','观察 total 在循环第二轮写入前后发生了什么。','应该把当前小计累加到原来的总额上，直接赋值会覆盖之前的金额。','total += value','total = value'],
  [2,'正常退出能恢复模式，出现异常时却一直停留在临时模式。','当异常回到 yield 所在行，下一行普通语句还有机会执行吗？','把恢复逻辑放到 finally，异常向外传播时也会执行清理。','try:\n        yield\n    finally:\n        cfg["mode"] = old','yield\n    cfg["mode"] = old'],
  [3,'数量或单价中只有一项为负，程序仍把订单计入总额。','列举两个条件一真一假的情况，比较 and 和 or。','任意一项不合规就要拒绝，所以条件由 or 连接。','if q < 0 or p < 0:','if q < 0 and p < 0:'],
  [3,'最大总和正确，但并列时选了最后一个窗口。','新窗口与当前最优完全相等时，还应更新位置吗？','只有严格更大时更新记录，才能保留最早的起点。','if current > best:','if current >= best:'],
  [4,'第一级禁止落脚时，明明能直接跳到第二级，程序却说没有走法。','到第 2 级时，来自第 0 级的贡献有没有被漏掉？','从 i 等于 2 开始，就能走两级。ways[0] 正好代表一步未走的空方案。','if i >= 2:','if i > 2:'],
  [2,'带空格的标签会触发参数错误，只有一个词时又没问题。','比较普通 split 和 shlex.split 得到的两份列表。','shlex.split 会按引号把中间含空格的标题保留成一个参数。','parts = shlex.split(input())','parts = input().split()'],
  [1,'重复借书已经被拒绝，下一位读者却发现少了一本。','找出库存更新与登记借书之间有没有提前提交。','库存变更和新增登记属于同一笔事务，等二者都成功再提交。','db.execute("INSERT INTO loan VALUES (?)", (name,))','db.commit()\n                db.execute("INSERT INTO loan VALUES (?)", (name,))']
]
export function debugCase(q){
  if(!q.project)return null
  const [number,problem,tip,fix,from,to]=bugs[q.stage-1]
  if(q.solution.split(from).length!==2||!q.cases[number-1])throw Error('Invalid debug variant for '+q.id)
  return {problem,tip,fix,number,code:q.solution.replace(from,to),test:q.cases[number-1]}
}
