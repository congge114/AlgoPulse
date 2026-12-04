import { rules } from '../worker/ruleDefinitions';
import type { RuleId } from '../worker/ruleDefinitions';
import type { Locale } from './i18n';

const comments: ReadonlyMap<string, string> = new Map([
  ['Initialize the frontier.', '初始化待探索队列。'],
  ['Take the nearest node.', '取出距离最近的节点。'],
  ['Visit the selected node.', '访问选中的节点。'],
  ['Inspect each outgoing edge.', '检查每条出边。'],
  ['Return its effective cost.', '返回该边的实际代价。'],
  ['Continue until the frontier is empty.', '重复直到待探索队列为空。'],
  ['Report the shortest path.', '报告最短路径。'],
  ['Report an unreachable target.', '报告终点不可达。'],
  ['Estimate the remaining cost from the start.', '估算从起点出发的剩余代价。'],
  ['Frontier priority is distance + estimate.', '优先级 = 已走距离 + 估计剩余代价。'],
  ['Visit the lowest-priority node.', '访问优先级数值最小的节点。'],
  ['dx and dy are unsigned coordinate differences.', 'dx 和 dy 是坐标差的绝对值。'],
  ['Return the estimated remaining cost.', '返回估计的剩余代价。'],
  ['Continue until the goal is selected.', '重复直到选中终点。'],
  ['Initialize edge flows.', '初始化各边的流量。'],
  ['Start residual breadth-first search.', '在残量图上开始广度优先搜索。'],
  ['Dequeue a node.', '从队列中取出一个节点。'],
  ['Explore available residual arcs.', '探索有剩余容量的弧。'],
  ['Return the amount to send on the found path.', '返回沿找到的路径发送的流量。'],
  ['Apply the augmentation to the residual graph.', '按增广结果更新残量图。'],
  ['Record the updated total.', '记录更新后的总流量。'],
  ['Report maximum flow when no path remains.', '找不到增广路径时报告最大流。'],
  ['Initialize the origin.', '初始化起始单元格。'],
  ['Return a predecessor index (0, 1, or 2).', '返回前驱状态的索引（0、1 或 2）。'],
  ['Candidates are diagonal, above, and left.', '候选位置依次是左上、上方和左侧。'],
  ['Follow the chosen predecessors.', '沿选中的前驱状态回溯。'],
  ['Report the final distance.', '报告最终的编辑距离。'],
  ['Return a predecessor index (0 or 1).', '返回前驱状态的索引（0 或 1）。'],
  ['First skips the item.', '第一个候选状态跳过该物品。'],
  ['Second takes the item if it fits.', '如果容量允许，第二个候选状态选取该物品。'],
  ['Report the final value.', '报告最终价值。'],
  ['Train one sample at a time.', '每次训练处理一个样本。'],
  ['Forward: compute layer activations.', '前向传播：计算各层的激活值。'],
  ['Loss: record the squared error.', '损失计算：记录平方误差。'],
  ['Backward: propagate gradients.', '反向传播：传递梯度。'],
  ['Update: return the learning rate (0.01 to 1).', '参数更新：返回学习率（0.01 至 1）。'],
]);

export function localizedRuleSource(algorithm: RuleId, locale: Locale): string {
  const { source } = rules[algorithm];
  if (locale === 'en') return source;
  return source.replace(/^\/\/ (.+)$/gm, (line: string, comment: string) => {
    const translation = comments.get(comment);
    return translation ? `// ${translation}` : line;
  });
}
