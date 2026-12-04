import type { Locale } from './i18n';

const terms: ReadonlyMap<string, string> = new Map([
  ['Frontier · f-score', '待探索队列 · f 分数'], ['Frontier · distance', '待探索队列 · 距离'],
  ['Residual BFS queue', '残量图广度优先搜索队列'], ['Transition', '状态转移'],
  ['Top weight gradients', '绝对值最大的权重梯度'], ['Weight updates', '权重更新'],
  ['current', '当前节点'], ['distance', '距离'], ['visited', '已访问节点数'], ['totalFlow', '总流量'],
  ['bottleneck', '瓶颈容量'], ['row', '行'], ['column', '列'], ['value', '单元格值'], ['result', '结果'],
  ['above', '上方值'], ['left', '左侧值'], ['cellValue', '单元格值'],
  ['epoch', '训练轮次'], ['sample', '样本'], ['learningRate', '学习率'], ['sampleLoss', '样本损失'],
  ['Match', '匹配'], ['Replace', '替换'], ['Delete', '删除'], ['Insert', '插入'],
  ['No items', '无物品'], ['Skip item', '跳过物品'], ['Take item', '选取物品'], ['Predecessor', '前驱状态'],
  ['The target is unreachable.', '无法到达终点。'],
  ['Start a breadth-first search in the residual graph.', '在残量图中开始广度优先搜索。'],
  ['Initialize the origin to 0.', '将初始单元格设为 0。'],
  ['Apply SGD to weights and biases.', '用随机梯度下降法更新权重和偏置。'],
  ['min(above + 1, left + 1, diagonal + substitutionCost)', '最小值（上方 + 1，左侧 + 1，左上角 + 替换代价）'],
]);

// Localize the presentation of existing trace messages without changing a
// snapshot, its code line, or the text used by the worker.
const sentences: readonly (readonly [RegExp, string])[] = [
  [/^Initialize the frontier at (.*)\.$/, '从节点 $1 初始化待探索队列。'],
  [/^Visit (.*) at distance (.*)\.$/, '访问节点 $1，当前距离为 $2。'],
  [/^Shortest path distance: (.*)\.$/, '最短路径距离为 $1。'],
  [/^Update (.*) to distance (.*)\.$/, '将节点 $1 的距离更新为 $2。'],
  [/^Maximum flow: (.*)\.$/, '最大流量为 $1。'],
  [/^Explore residual neighbors of (.*)\.$/, '在残量图中探索节点 $1 的相邻节点。'],
  [/^Augmenting path with bottleneck (.*)\.$/, '找到增广路径，瓶颈容量为 $1。'],
  [/^Send (.*) units\. Total flow: (.*)\.$/, '沿路径增加 $1 单位流量，总流量为 $2。'],
  [/^Backtrack through (.*)\.$/, '回溯经过 $1。'],
  [/^Optimal value: (.*)\.$/, '最优值为 $1。'],
  [/^Set table(.*) to (.*)\.$/, '将表格 $1 设为 $2。'],
  [/^Compute activations in layer (.*)\.$/, '计算第 $1 层的激活值。'],
  [/^MSE = (.*)\.$/, '均方误差 = $1。'],
  [/^Backpropagate deltas and gradients through layer (.*)\.$/, '通过第 $1 层反向传播误差信号与梯度。'],
  [/^Item (\d+)$/, '物品 $1'],
];

export function localizeTraceText(value: string, locale: Locale): string {
  if (locale === 'en') return value;
  const exact = terms.get(value);
  if (exact !== undefined) return exact;
  for (const [pattern, translation] of sentences) {
    if (pattern.test(value)) return value.replace(pattern, translation);
  }
  if (value.startsWith('[')) {
    return value.replace(/\(weight (\S+) exceeds (\S+)\)/g, '（重量 $1 超出容量 $2）')
      .replace(/choose transition (\d+) \(([^,]+), ([^)]+)\)/g,
        (_match: string, index: string, label: string, score: string) =>
          `选择转移 ${index}（${terms.get(label) ?? label}，${score}）`);
  }
  return value;
}
