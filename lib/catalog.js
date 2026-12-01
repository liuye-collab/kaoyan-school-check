import { safeUrl, normalizeEvidence, uid } from './core.js';

export const STUDIES = { full: '全日制', part: '非全日制', unknown: '学习方式待核实' };
export const LEVELS = { detail: '已读具体条目', index: '部分信息待核实', lead: '招生信息待核实' };
export function catalogKey(p) {
  return [p.school, p.department, p.code, p.program, p.study, p.year].join('|');
}
export function validateCatalog(data) {
  if (data?.version !== 1 || data.targetYear !== 2027 || !Array.isArray(data.entries) || !Array.isArray(data.sources) || !Array.isArray(data.pending)) throw new Error('体育目录格式不正确');
  const sources = new Map();
  for (const source of data.sources) {
    if (!source.id || sources.has(source.id) || !safeUrl(source.url) || !source.title || !['full', 'index', 'snippet'].includes(source.readLevel)) throw new Error('目录来源缺失或重复');
    sources.set(source.id, source);
  }
  const keys = new Set(), ids = new Set();
  for (const p of data.entries) {
    if (!p.id || ids.has(p.id) || keys.has(catalogKey(p))) throw new Error('目录项目重复');
    if (!p.school || !p.program || !/^(0403|0452)[0-9A-Z]{2}$/.test(p.code) || p.year !== data.targetYear || !Object.hasOwn(STUDIES, p.study) || !Object.hasOwn(LEVELS, p.level)) throw new Error('目录项目不在本次范围');
    if (!Array.isArray(p.sourceIds) || !p.sourceIds.length || p.sourceIds.some(id => !sources.has(id) || sources.get(id).year !== p.year)) throw new Error('目录项目来源年份不匹配');
    if (p.level === 'detail' && (!p.department || p.study === 'unknown')) throw new Error('具体条目缺少学院或学习方式');
    if (!Array.isArray(p.exams) || !Array.isArray(p.directions)) throw new Error('科目与方向格式不正确');
    keys.add(catalogKey(p)); ids.add(p.id);
  }
  return data;
}
export function filterCatalog(entries, { query = '', degree = '', province = '', study = '', level = '' } = {}) {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return entries.filter(p => (!degree || p.code.startsWith(degree)) && (!province || p.province === province) && (!study || p.study === study) && (!level || p.level === level) && words.every(word => [p.school, p.department, p.code, p.program, p.province, ...p.directions, ...p.exams].join(' ').toLocaleLowerCase().includes(word)));
}
export function catalogEvidence(entry, sources, target) {
  // A source found by the catalog is never silently turned into a user's checked evidence.
  if (['school', 'code', 'program', 'year'].some(k => entry[k] !== target[k])) return [];
  return entry.sourceIds.slice(0, 3).map(id => {
    const source = sources.find(s => s.id === id);
    const exact = entry.level === 'detail' && entry.department === target.department && entry.study === target.study;
    return normalizeEvidence({ id: uid(), category: 'scoring', type: 'official', scope: exact ? 'program' : 'school', year: entry.year, title: source.title, url: source.url, checked: false, checkedAt: source.accessedAt,
      summary: `院校库收录：${entry.school} · ${entry.program}（${entry.code}）。${entry.department || '招生学院待核实'} · ${STUDIES[entry.study]}。来源读取范围：${LEVELS[entry.level]}。${entry.exams.length ? `已收集科目（不同方向可能不同）：${entry.exams.join('；')}。` : '考试科目待核实。'}${entry.notes || ''}\n来源定位说明：${source.note || '请核对链接中的具体项目。'}\n加入工作台仅保存检索材料，请自行核对目标范围及原文；不代表报考条件、名额或录取规则已完整核实。`.slice(0, 3900) });
  });
}
