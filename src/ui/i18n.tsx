import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';

export type Locale = 'en' | 'zh';
export const LOCALE_STORAGE_KEY = 'algo-viz-locale';

const en = {
  appTitle: 'Algorithm Trace Sandbox', language: 'Language', workspace: 'Trace workspace',
  graph: 'Graph algorithms', dp: 'Dynamic programming', neural: 'Micro-MLP', demo: 'Snapshot demo',
  timeline: 'Timeline', timelineStep: 'Timeline step', noSteps: 'No steps',
  play: 'Play', pause: 'Pause', replay: 'Replay', previousStep: 'Previous step', nextStep: 'Next step', speed: 'Speed',
  keyframes: (count: number) => `${count} keyframes`,
  deltas: (count: number) => `${count} deltas`,
  snapshotStorage: (frames: string, deltas: string) => `Snapshot storage, ${frames} and ${deltas}`,
  stepOf: (step: number, total: number) => `Step ${step} of ${total}`,
  step: (step: number) => `Step ${step}`,
  inspector: 'Trace inspector', currentStep: 'Current step', noStepLoaded: 'No step loaded.',
  codeLine: (line: number) => `Code line ${line}`,
  idle: 'Idle', playing: 'Playing', paused: 'Paused', ended: 'Ended',

  graphEditor: 'Graph editor', graphMode: 'Graph', obstacleGrid: 'Obstacle grid',
  obstacleEditor: 'Obstacle grid editor', weightedEditor: 'Weighted graph editor',
  gridSize: (rows: number, cols: number) => `${rows} × ${cols} grid`,
  graphSize: (nodes: number, edges: number) => `${nodes} nodes · ${edges} edges`,
  mode: 'Mode', algorithm: 'Algorithm', heuristic: 'Heuristic', preset: 'Preset', loadPreset: 'Load preset',
  dijkstra: 'Dijkstra', astar: 'A*', maxFlow: 'Edmonds–Karp',
  manhattan: 'Manhattan', euclidean: 'Euclidean',
  weightedGraph: 'Weighted graph', flowPreset: 'Six-node flow network', obstacleCourse: 'Obstacle course',
  editingTools: 'Editing tools', move: 'Move', addNode: 'Add node', addEdge: 'Add edge', delete: 'Delete',
  setStart: 'Set start', setTarget: 'Set target', paintWalls: 'Paint walls', eraseWalls: 'Erase walls', clearWalls: 'Clear walls',
  moveHelp: 'Drag a node to reposition it.', nodeHelp: 'Select an empty spot on the graph.',
  edgeHelp: 'Select the source node, then the target node.', deleteHelp: 'Select a node or edge to remove it.',
  startNodeHelp: 'Select the start node.', targetNodeHelp: 'Select the target node.',
  startCellHelp: 'Select an open start cell.', targetCellHelp: 'Select an open target cell.',
  paintHelp: 'Drag over cells to add walls.', eraseHelp: 'Drag over cells to remove walls.',
  newEdge: 'New edge', undirected: 'Undirected', directed: 'Directed', weight: 'Weight', capacity: 'Capacity',
  active: 'Active', frontier: 'Frontier', visited: 'Visited', path: 'Path', endpoints: 'S start · T target',

  dpMatrix: 'DP matrix', matrixSize: (rows: number, cols: number) => `${rows} rows · ${cols} columns`,
  editDistance: 'Edit distance', knapsack: '0–1 knapsack',
  source: 'Source', target: 'Target', weights: 'Weights', values: 'Values',
  runTrace: 'Run trace', scrollableMatrix: 'Scrollable DP matrix', matrixDescription: 'DP table with dependency arrows',
  activeCell: 'Active cell', chosenPath: 'Chosen transition and optimal path', otherPredecessors: 'Other predecessors',
  commaNumbers: 'Enter a number between each pair of commas.',
  weightValuePairs: 'Enter one value per weight, with at most 12 items.',
  capacityRange: 'Capacity must be an integer from 0 to 28.',
  item: (index: number) => `Item ${index}`,

  dataset: 'Dataset', xor: 'XOR', linear: 'Linear Separable', circle: 'Circle',
  hiddenLayers: 'Hidden layers', layerCount: (count: number) => count === 1 ? '1 layer' : `${count} layers`,
  layerNeurons: (index: number) => `Layer ${index} neurons`, learningRate: 'Learning rate', epochs: 'Epochs',
  neuralDescription: 'Neural network activations, weights, and gradient flow',
  positiveWeight: 'Positive weight', negativeWeight: 'Negative weight',
  showDelta: 'Node values show δ', showActivation: 'Node values show activation',
  inputLayer: 'Input', outputLayer: 'Output', hiddenLayer: (index: number) => `Hidden ${index}`,
  forward: 'Forward', loss: 'Loss', backward: 'Backward', update: 'Update',
  trainingLoss: 'Training loss', noLoss: 'No loss points yet.', seekLoss: 'Seek to a loss sample',
  beforeFirstLoss: 'Before the first loss sample',
  lossSummary: (epoch: number, mse: string) => `Epoch ${epoch} · MSE ${mse}`,
  lossPosition: (epoch: number, step: number, loss: string) => `Epoch ${epoch}, step ${step}, loss ${loss}`,

  auxiliary: 'Auxiliary structures', empty: 'Empty', heapOrder: 'Heap array order',
  variableWatch: 'Variable watch', noVariables: 'No variables at this step.', name: 'Name', value: 'Value', changed: 'Changed',
  codeSandbox: 'Code sandbox', line: (line: number) => `Line ${line}`,
  codeInputs: 'Inputs', codeReturn: 'Return a number.', editableRule: 'Editable algorithm rule',
  hotReload: 'Run / Hot Reload', resetCode: 'Reset Default Code', running: 'Running…',
  SYNTAX: 'SYNTAX', RUNTIME: 'RUNTIME', STEP_LIMIT: 'STEP_LIMIT', TIMEOUT: 'TIMEOUT',
  syntaxHelp: 'Check the syntax and supported operations in your rule.',
  runtimeHelp: 'Check the inputs and the value returned by your rule.',
  stepLimitHelp: 'The run exceeded its step budget.',
  timeoutHelp: 'The worker was stopped because the run took too long.',
  technicalDetails: 'Technical details',
};

const zh = {
  appTitle: '算法演进演示台', language: '界面语言', workspace: '演示工作台',
  graph: '图算法', dp: '动态规划', neural: '微型多层感知机', demo: '快照演示',
  timeline: '时间轴', timelineStep: '时间轴步数', noSteps: '暂无步骤',
  play: '播放', pause: '暂停', replay: '重播', previousStep: '上一步', nextStep: '下一步', speed: '播放速度',
  keyframes: (count: number) => `${count} 个关键帧`,
  deltas: (count: number) => `${count} 个增量`,
  snapshotStorage: (frames: string, deltas: string) => `快照存储，${frames}和 ${deltas}`,
  stepOf: (step: number, total: number) => `第 ${step} 步，共 ${total} 步`,
  step: (step: number) => `第 ${step} 步`,
  inspector: '轨迹检查器', currentStep: '当前步骤', noStepLoaded: '尚未加载步骤。',
  codeLine: (line: number) => `代码第 ${line} 行`,
  idle: '就绪', playing: '播放中', paused: '已暂停', ended: '已结束',

  graphEditor: '图编辑器', graphMode: '图', obstacleGrid: '障碍网格',
  obstacleEditor: '障碍网格编辑器', weightedEditor: '带权图编辑器',
  gridSize: (rows: number, cols: number) => `${rows} × ${cols} 网格`,
  graphSize: (nodes: number, edges: number) => `${nodes} 个节点 · ${edges} 条边`,
  mode: '模式', algorithm: '算法', heuristic: '启发函数', preset: '预设', loadPreset: '加载预设',
  dijkstra: '迪杰斯特拉', astar: 'A*', maxFlow: 'Edmonds–Karp 最大流',
  manhattan: '曼哈顿距离', euclidean: '欧氏距离',
  weightedGraph: '带权图', flowPreset: '六节点流网络', obstacleCourse: '障碍地图',
  editingTools: '编辑工具', move: '移动', addNode: '添加节点', addEdge: '添加边', delete: '删除',
  setStart: '设置起点', setTarget: '设置终点', paintWalls: '绘制障碍', eraseWalls: '擦除障碍', clearWalls: '清除障碍',
  moveHelp: '拖动节点可调整位置。', nodeHelp: '在图中选择一个空白位置。',
  edgeHelp: '先选择源节点，再选择目标节点。', deleteHelp: '选择要删除的节点或边。',
  startNodeHelp: '选择起点节点。', targetNodeHelp: '选择终点节点。',
  startCellHelp: '选择一个可通行的起点格。', targetCellHelp: '选择一个可通行的终点格。',
  paintHelp: '拖过单元格以添加障碍。', eraseHelp: '拖过单元格以移除障碍。',
  newEdge: '新建边', undirected: '无向', directed: '有向', weight: '权重', capacity: '容量',
  active: '当前', frontier: '待探索', visited: '已访问', path: '路径', endpoints: 'S 起点 · T 终点',

  dpMatrix: '动态规划矩阵', matrixSize: (rows: number, cols: number) => `${rows} 行 · ${cols} 列`,
  editDistance: '编辑距离', knapsack: '0–1 背包',
  source: '源字符串', target: '目标字符串', weights: '重量', values: '价值',
  runTrace: '运行演示', scrollableMatrix: '可滚动的动态规划矩阵', matrixDescription: '带依赖箭头的动态规划矩阵',
  activeCell: '当前单元格', chosenPath: '选中的转移与最优路径', otherPredecessors: '其他前驱状态',
  commaNumbers: '请在相邻逗号之间输入一个数字。',
  weightValuePairs: '每个重量须有一个对应的价值，最多输入 12 件物品。',
  capacityRange: '容量须为 0 至 28 之间的整数。',
  item: (index: number) => `物品 ${index}`,

  dataset: '数据集', xor: '异或（XOR）', linear: '线性可分', circle: '圆形分布',
  hiddenLayers: '隐藏层', layerCount: (count: number) => `${count} 层`,
  layerNeurons: (index: number) => `第 ${index} 层神经元数`, learningRate: '学习率', epochs: '训练轮数',
  neuralDescription: '神经网络的激活值、权重和梯度流向',
  positiveWeight: '正权重', negativeWeight: '负权重',
  showDelta: '节点显示误差信号 δ', showActivation: '节点显示激活值',
  inputLayer: '输入层', outputLayer: '输出层', hiddenLayer: (index: number) => `隐藏层 ${index}`,
  forward: '前向传播', loss: '损失计算', backward: '反向传播', update: '参数更新',
  trainingLoss: '训练损失', noLoss: '暂无损失数据。', seekLoss: '跳转至损失采样点',
  beforeFirstLoss: '尚未到达第一个损失采样点',
  lossSummary: (epoch: number, mse: string) => `第 ${epoch} 轮 · 均方误差 ${mse}`,
  lossPosition: (epoch: number, step: number, loss: string) => `第 ${epoch} 轮，第 ${step} 步，损失 ${loss}`,

  auxiliary: '辅助结构', empty: '空', heapOrder: '堆的数组顺序',
  variableWatch: '变量监视', noVariables: '当前步骤没有变量。', name: '名称', value: '值', changed: '已变化',
  codeSandbox: '代码沙箱', line: (line: number) => `第 ${line} 行`,
  codeInputs: '输入参数', codeReturn: '请返回一个数值。', editableRule: '可编辑的算法规则',
  hotReload: '运行 / 热重载', resetCode: '恢复默认代码', running: '运行中…',
  SYNTAX: '语法错误', RUNTIME: '运行错误', STEP_LIMIT: '超出步数限制', TIMEOUT: '运行超时',
  syntaxHelp: '请检查规则的语法和所用操作是否受支持。',
  runtimeHelp: '请检查输入以及规则返回的值。',
  stepLimitHelp: '本次运行超出了步数限制。',
  timeoutHelp: '执行时间超出限制，工作线程已停止。',
  technicalDetails: '技术详情',
} satisfies typeof en;

export type Dictionary = typeof en;
export const dictionaries: Readonly<Record<Locale, Dictionary>> = { en, zh };

interface I18nContextValue {
  readonly locale: Locale;
  readonly setLocale: (locale: Locale) => void;
  readonly text: Dictionary;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function initialLocale(): Locale {
  if (typeof window !== 'undefined') {
    try {
      const saved = window.localStorage.getItem(LOCALE_STORAGE_KEY);
      if (saved === 'en' || saved === 'zh') return saved;
    } catch {
      // Storage may be disabled by the browser.
    }
  }
  return typeof navigator !== 'undefined' && navigator.language.startsWith('zh') ? 'zh' : 'en';
}

export function I18nProvider({ children }: { readonly children: ReactNode }) {
  const [locale, setLocale] = useState<Locale>(initialLocale);
  const value = useMemo(() => ({ locale, setLocale, text: dictionaries[locale] }), [locale]);
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
      document.title = dictionaries[locale].appTitle;
    }
    try {
      if (typeof window !== 'undefined') window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
    } catch {
      // Keep the in-memory preference when storage writes are unavailable.
    }
  }, [locale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n requires I18nProvider');
  return context;
}
