/** 制度图解的数据格式：数据在 src/systems/名称.json，每个专题分几个时期，每期一张图。 */
export type SystemItem = { name: string; note?: string; /** 这一期新设的。 */ fresh?: boolean };
/** 机构图：最上面是皇帝或执政，下面几支，每支带若干下属；chain 是从中央到地方的层级。 */
export type OrgFigure = {
  type: 'org';
  top: SystemItem;
  branches: Array<SystemItem & { role: string; children: SystemItem[] }>;
  chain?: { title: string; steps: SystemItem[] };
  /** 上一期有、这一期没了或只剩空名的。 */
  gone?: string[];
};
/** 流程图：一条或几条路，每条几步。 */
export type FlowFigure = {
  type: 'flow';
  lanes: Array<{ name: string; note?: string; steps: Array<SystemItem & { who?: string; where?: string; gain?: string }> }>;
};
/** 账单：一户人家要交什么。kind 定颜色和图案。 */
export type LedgerKind = 'grain' | 'cloth' | 'coin' | 'silver' | 'labor' | 'other';
export type LedgerFigure = {
  type: 'ledger';
  payer: string;
  items: Array<SystemItem & { kind: LedgerKind; amount: string; by: string }>;
};
/** 军队：兵从哪来 → 编成什么军 → 谁来带。 */
export type ForceFigure = {
  type: 'force';
  sources: SystemItem[];
  units: Array<SystemItem & { place: string }>;
  command: SystemItem[];
};
/** 钱币：谁发的 → 长什么样、值多少 → 日常怎么用。shape 定画法，mm 是真实的最大尺寸（毫米），图上按同一比例画。 */
export type MoneyShape = 'shell' | 'spade' | 'knife' | 'ring' | 'coin' | 'note' | 'ingot' | 'dollar' | 'cloth';
export type MoneyFigure = {
  type: 'money';
  issuer: SystemItem[];
  coins: Array<SystemItem & { shape: MoneyShape; mm?: number; /** 钱面上的字，最多四个，按上、下、右、左或自右向左写。 */ face?: string; metal: string; worth: string }>;
  use: SystemItem[];
};
export type SystemFigure = OrgFigure | FlowFigure | LedgerFigure | ForceFigure | MoneyFigure;
export type SystemStage = {
  title: string;
  time: string;
  /** 起止年，前 221 年写 -221；用来和史事页对应。 */
  years: [number, number];
  /** 选时期的按钮上的一句话。 */
  short: string;
  text: string;
  figure: SystemFigure;
  /** 和上一期比变了什么。 */
  changes: string[];
  events: string[];
  source: string;
};
export type SystemTopic = {
  name: string;
  order: number;
  /** 目录里的一字印。 */
  seal: string;
  lead: string;
  /** 对应的专题线。 */
  theme: string;
  stages: SystemStage[];
  /** 历代对照表：每个时期一行，columns 是列名，rows[i] 对应第 i 期。 */
  matrix: { title: string; note: string; columns: string[]; rows: string[][] };
  chart?: { title: string; note: string; unit: string; source: string; bars: Array<{ name: string; time: string; value: number; text?: string; step?: number }> };
  terms: Array<{ name: string; text: string }>;
  note: string;
  source: string;
};

/** 检查一个专题的数据，返回问题列表（空表示没问题）。 */
export function checkSystem(topic: SystemTopic, titles: ReadonlySet<string>, themes: ReadonlySet<string>): string[] {
  const problems: string[] = [];
  const size = (text: string | undefined, max: number, where: string, min = 1) => {
    const length = (text ?? '').length;
    if (length < min || length > max) problems.push(`${where}：${length} 字，应在 ${min}—${max} 字`);
  };
  const items = (list: SystemItem[], where: string, note = 36) => list.forEach((item) => { size(item.name, 12, `${where}「${item.name}」名称`); if (item.note !== undefined) size(item.note, note, `${where}「${item.name}」说明`); });
  size(topic.lead, 110, '导语', 40);
  size(topic.seal, 1, '印');
  if (!themes.has(topic.theme)) problems.push(`没有专题线「${topic.theme}」`);
  if (topic.stages.length < 7 || topic.stages.length > 11) problems.push(`分了 ${topic.stages.length} 期，应为 7—11 期`);
  topic.stages.forEach((stage, i) => {
    const where = `第 ${i + 1} 期「${stage.title}」`;
    size(stage.title, 12, `${where}标题`, 3);
    size(stage.short, 18, `${where}短句`, 5);
    size(stage.text, 200, `${where}正文`, 90);
    size(stage.source, 80, `${where}出处`, 4);
    if (stage.years[0] > stage.years[1]) problems.push(`${where}：起止年颠倒`);
    if (i > 0 && stage.years[0] < topic.stages[i - 1].years[0]) problems.push(`${where}：没按年代排`);
    if (stage.changes.length < 1 || stage.changes.length > 3) problems.push(`${where}：变化应写 1—3 条`);
    stage.changes.forEach((text) => size(text, 34, `${where}变化`, 4));
    stage.events.forEach((title) => { if (!titles.has(title)) problems.push(`${where}：站内没有史事「${title}」`); });
    const figure = stage.figure;
    if (figure.type === 'org') {
      items([figure.top], where);
      if (figure.branches.length < 2 || figure.branches.length > 5) problems.push(`${where}：应有 2—5 支`);
      figure.branches.forEach((branch) => { items([branch], where); size(branch.role, 6, `${where}「${branch.name}」职掌`); items(branch.children, where, 22); if (branch.children.length > 9) problems.push(`${where}「${branch.name}」：下属超过 9 个`); });
      if (figure.chain) items(figure.chain.steps, where, 30);
    } else if (figure.type === 'flow') {
      if (figure.lanes.length < 1 || figure.lanes.length > 3) problems.push(`${where}：应有 1—3 条路`);
      figure.lanes.forEach((lane) => { size(lane.name, 12, `${where}路名`); if (lane.steps.length < 2 || lane.steps.length > 6) problems.push(`${where}「${lane.name}」：应有 2—6 步`); items(lane.steps, where, 44); lane.steps.forEach((step) => { [step.who, step.where, step.gain].forEach((text) => text !== undefined && size(text, 20, `${where}「${step.name}」`)); }); });
    } else if (figure.type === 'ledger') {
      size(figure.payer, 40, `${where}交税的人`);
      if (figure.items.length < 2 || figure.items.length > 7) problems.push(`${where}：应有 2—7 项`);
      items(figure.items, where, 48);
      figure.items.forEach((item) => { size(item.amount, 24, `${where}「${item.name}」数额`); size(item.by, 10, `${where}「${item.name}」计征依据`); });
    } else if (figure.type === 'money') {
      items(figure.issuer, where, 44); items(figure.coins, where, 48); items(figure.use, where, 44);
      if (!figure.issuer.length || figure.issuer.length > 3 || !figure.coins.length || figure.coins.length > 6 || !figure.use.length || figure.use.length > 4) problems.push(`${where}：谁发 1—3、钱 1—6、用法 1—4`);
      figure.coins.forEach((coin) => { size(coin.metal, 10, `${where}「${coin.name}」材质`); size(coin.worth, 24, `${where}「${coin.name}」价值`); if ((coin.face ?? '').length > 4) problems.push(`${where}「${coin.name}」：钱面文字超过四个`); if (coin.mm !== undefined && (coin.mm < 10 || coin.mm > 400)) problems.push(`${where}「${coin.name}」：尺寸 ${coin.mm} 毫米不合理`); });
    } else {
      items(figure.sources, where, 44); items(figure.units, where, 44); items(figure.command, where, 44);
      figure.units.forEach((unit) => size(unit.place, 14, `${where}「${unit.name}」驻地`));
      if (!figure.sources.length || figure.sources.length > 4 || !figure.units.length || figure.units.length > 6 || !figure.command.length || figure.command.length > 4) problems.push(`${where}：来源 1—4、军队 1—6、统领 1—4`);
    }
  });
  if (topic.matrix.columns.length < 3 || topic.matrix.columns.length > 5) problems.push('对照表应有 3—5 列');
  if (topic.matrix.rows.length !== topic.stages.length) problems.push('对照表行数和时期数不同');
  topic.matrix.rows.forEach((row, i) => { if (row.length !== topic.matrix.columns.length) problems.push(`对照表第 ${i + 1} 行列数不对`); row.forEach((cell) => size(cell, 16, `对照表第 ${i + 1} 行`)); });
  if (topic.terms.length < 4 || topic.terms.length > 8) problems.push('名词应有 4—8 个');
  topic.terms.forEach((term) => size(term.text, 90, `名词「${term.name}」`, 15));
  return problems;
}
