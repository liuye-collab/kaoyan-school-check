export const VERSION = 1;
export const CATEGORIES = {
  scoring: '专业课与成绩', first: '一志愿与调剂', interview: '复试规则',
  eligibility: '报考条件', timeline: '时间与后续选择',
};
export const TYPES = { official: '官方文件', roster: '公开名单统计', feedback: '考生反馈' };
export const SCOPES = { program: '目标学院、专业及学习方式', school: '学校层面', national: '全国政策' };
export function uid() { return globalThis.crypto.randomUUID(); }
export function today() { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()); }
export function safeUrl(value) {
  try { const u = new URL(value); return ['https:', 'http:'].includes(u.protocol) && !u.username && !u.password ? u.href : ''; }
  catch { return ''; }
}
export function escapeHtml(value = '') { return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function str(value, name, max = 600, required = true) {
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) throw new Error(`${name}缺失或过长`);
  return value.trim();
}
function year(value) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 2000 || n > 2100) throw new Error('年份须在2000—2100之间');
  return n;
}
function enumValue(value, options, name) {
  if (!Object.hasOwn(options, value)) throw new Error(`${name}不正确`);
  return value;
}
function date(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(Date.parse(value)) || new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) !== value) throw new Error('核对日期不正确');
  if (value > today()) throw new Error('核对日期不能晚于今天');
  return value;
}
export function normalizeEvidence(raw) {
  const url = safeUrl(str(raw.url, '来源链接', 2000));
  if (!url) throw new Error('来源必须是有效的 HTTP 或 HTTPS 链接');
  return {
    id: raw.id ? str(raw.id, '证据编号', 100) : uid(),
    category: enumValue(raw.category, CATEGORIES, '核查维度'),
    type: enumValue(raw.type, TYPES, '来源类型'),
    scope: enumValue(raw.scope, SCOPES, '适用范围'),
    year: year(raw.year), title: str(raw.title, '材料名称', 200),
    summary: str(raw.summary, '摘录或统计口径', 4000), url,
    checked: raw.checked === true, checkedAt: date(raw.checkedAt),
  };
}
export function normalizeProject(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.evidence) || raw.evidence.length > 100) throw new Error('每个项目最多100条证据');
  const project = {
    id: str(raw.id, '项目编号', 100), school: str(raw.school, '学校', 100),
    department: str(raw.department, '学院', 100), program: str(raw.program, '专业', 100),
    code: str(raw.code ?? '', '专业代码', 20, false).toUpperCase(),
    study: enumValue(raw.study, { full: true, part: true }, '学习方式'),
    year: year(raw.year), question: str(raw.question ?? '', '关注问题', 2000, false),
    demo: raw.demo === true, evidence: raw.evidence.map(normalizeEvidence),
  };
  if (project.code && !/^\d{4}[0-9A-Z]{2}$/.test(project.code)) throw new Error('专业代码应为6位，前4位数字，后2位可含大写字母；暂不确定可留空');
  if (new Set(project.evidence.map(e => e.id)).size !== project.evidence.length) throw new Error('证据编号重复');
  return project;
}
export function parseWorkspace(text) {
  if (text.length > 2_000_000) throw new Error('文件过大，请使用2MB以内的工作台 JSON');
  const raw = JSON.parse(text);
  if (raw?.version !== VERSION || !Array.isArray(raw.projects) || raw.projects.length > 30) throw new Error('工作台格式不正确，最多30个项目');
  const projects = raw.projects.map(normalizeProject);
  if (new Set(projects.map(p => p.id)).size !== projects.length) throw new Error('项目编号重复');
  return { version: VERSION, projects };
}
export function evidenceStatus(project, evidence) {
  if (project.demo) return 'demo';
  if (evidence.year !== project.year) return 'history';
  if (evidence.type === 'feedback') return 'feedback';
  if (!evidence.checked) return 'pending';
  if (evidence.scope !== 'program') return 'context';
  return 'checked';
}
export const STATUS = { demo: '虚构演示', history: '其他年份参考', feedback: '个人反馈待交叉核实', pending: '尚未核对原文', context: '已核对，范围较宽', checked: '用户已核对原文' };
export function dimension(project, category) {
  const evidence = project.evidence.filter(e => e.category === category);
  const exact = evidence.filter(e => evidenceStatus(project, e) === 'checked').length;
  return { evidence, exact, label: project.demo ? '虚构演示' : exact ? '有对应范围的原文记录' : evidence.length ? '需进一步核查' : '缺少材料' };
}
export function projectLabel(p) { return `${p.school} · ${p.department} · ${p.program}${p.code ? `（${p.code}）` : ''} · ${p.study === 'full' ? '全日制' : '非全日制'} · ${p.year}`; }
export function makePrompt(p) {
  return `请使用 kaoyan-school-check 的证据规则，核查以下考研招生项目。\n\n学校：${p.school}\n学院：${p.department}\n专业：${p.program}\n专业代码：${p.code || '待确认'}\n学习方式：${p.study === 'full' ? '全日制' : '非全日制'}\n报考年份（入学年份）：${p.year}\n关注问题：${p.question || '专业课与成绩、一志愿与调剂、复试规则、报考条件、时间安排'}\n\n先锁定招生项目，再检索学校与学院官网、研招网原文。逐条记录标题、URL、适用年份、范围、必要摘录与访问日期。区分官方规定、名单统计、考生反馈和推测。过去年度材料只作历史参考；尚未发布的目标年度规定不得自动沿用。名单统计说明分母、专项计划、推免、一志愿与调剂、学习方式和缺失范围。低分不能单独证明恶意压分，接收调剂不能单独证明排斥一志愿，抽签不等于匿名，高分未录取不能单独证明本科歧视。\n\n按五个维度报告已确认事实、合理推测、待核实事项与无法确认信息。每个事实附支持该结论的原文链接。给出下一步核查建议，不生成上岸概率、院校黑白名单或无依据的难度排名。如果无法联网，明确说明并提供检索清单，不编造检索结果。\n\n如需把结果导入网站，请阅读 https://github.com/liuye-collab/kaoyan-school-check/blob/main/skills/kaoyan-school-check/references/workspace-format.md 并生成 version=1 的工作台 JSON；没有实际核对的证据 checked 必须为 false。若该格式文档无法访问，先提供文字报告，不猜造 JSON 字段。只输出可公开的招生资料，不包含考生姓名、编号等个人信息。`;
}
export function toMarkdown(p) {
  const lines = [`# 择校有据 · 核查记录${p.demo ? '（虚构演示）' : ''}`, '', projectLabel(p), '', `导出日期：${today()}（北京时间）`, '', `关注问题：${p.question || '未填写'}`, '', '本报告整理用户录入的材料，不代表平台或院校认证。记录数量不代表风险分数；未发现证据不等于确认没有风险。', ''];
  for (const [key, title] of Object.entries(CATEGORIES)) {
    const d = dimension(p, key);
    lines.push(`## ${title}`, '', `材料状态：${d.label}`, '');
    if (!d.evidence.length) lines.push('尚未添加材料。需检索目标年份、学院、专业与学习方式对应文件。', '');
    for (const e of d.evidence) lines.push(`### ${e.title}`, '', `来源类型：${TYPES[e.type]}；状态：${STATUS[evidenceStatus(p, e)]}`, `适用年份：${e.year}；适用范围：${SCOPES[e.scope]}；记录日期：${e.checkedAt}`, '', e.summary, '', `来源：${e.url}`, '');
  }
  lines.push('## 下一步', '', '核对报考条件、目标年度成绩公式和复试合格标准；补齐缺失材料；向学院确认存在冲突的规定。历史成绩只按同一统计口径比较，不据此认定学校动机。');
  return lines.join('\n');
}
