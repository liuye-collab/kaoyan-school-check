import { VERSION, CATEGORIES, TYPES, SCOPES, STATUS, uid, today, safeUrl, escapeHtml as h, normalizeProject, normalizeEvidence, parseWorkspace, evidenceStatus, dimension, projectLabel, makePrompt, toMarkdown } from './lib/core.js';
import { STUDIES, LEVELS, validateCatalog, filterCatalog, catalogEvidence } from './lib/catalog.js';

const STORAGE = 'kaoyan-school-check:v1';
const $ = selector => document.querySelector(selector);
let state = { version: VERSION, projects: [] };
let activeId = '', currentTab = 'report', compareLeft = '', compareRight = '', toastTimer;
let catalog = null, catalogPage = 1;
const CATALOG_PAGE_SIZE = 12;

function notify(message) {
  const modalFeedback = document.querySelector('dialog[open] [data-feedback]');
  if (modalFeedback) { modalFeedback.textContent = message; modalFeedback.hidden = false; return; }
  clearTimeout(toastTimer); $('#toast').textContent = message; $('#toast').hidden = false;
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 6000);
}
try {
  const saved = localStorage.getItem(STORAGE);
  if (saved) state = parseWorkspace(saved);
} catch { notify('本机记录无法读取。可尝试导入备份；新修改仍可导出保存。'); }
activeId = state.projects[0]?.id ?? '';
const active = () => state.projects.find(p => p.id === activeId);
function save() {
  try { localStorage.setItem(STORAGE, JSON.stringify(state)); }
  catch { notify('浏览器未能保存，请立即备份工作台 JSON。'); }
  render();
}
function download(filename, content, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function switchTab(tab) {
  currentTab = tab;
  for (const b of document.querySelectorAll('[data-tab]')) {
    const selected = b.dataset.tab === tab;
    b.setAttribute('aria-selected', String(selected)); b.tabIndex = selected ? 0 : -1;
    $(`#panel-${b.dataset.tab}`).hidden = !selected;
  }
  if (tab === 'compare') renderCompare();
}
function render() {
  $('#project-count').textContent = String(state.projects.length);
  $('#project-list').innerHTML = state.projects.length ? state.projects.map(p => `<button class="target ${p.id === activeId ? 'active' : ''}" data-project="${h(p.id)}" aria-pressed="${p.id === activeId}"><strong>${h(p.school)}</strong><small>${h(p.department)} · ${h(p.program)}</small><small>${p.year} · ${p.study === 'full' ? '全日制' : '非全日制'}</small>${p.demo ? '<span class="tag">虚构演示</span>' : ''}</button>`).join('') : '<p class="sidebar-empty">还没有目标项目。添加一个，开始整理你的择校依据。</p>';
  renderReport();
  if (currentTab === 'compare') renderCompare();
}
const HINTS = {
  scoring: '记录科目代码、满分、试卷变化及成绩分布。复试名单仅覆盖进入复试者，不能代表全体报考者。',
  first: '核对录取顺序、排名方式、统考名额与缺额。调剂人数较多本身不能说明排斥一志愿。',
  interview: '分别记录成绩公式、单项合格要求、随机安排和匿名措施。随机抽签不等于隐藏本科信息。',
  eligibility: '核对学历、专业、同等学力、跨考、工作年限等限制，先确认自己能否报考。',
  timeline: '记录复试及结果发布时间。历史日期只供参考，不能保证下一年不影响调剂。',
};
function renderEvidence(p, e) {
  const status = evidenceStatus(p, e);
  return `<article class="evidence"><div class="evidence-title"><strong>${h(e.title)}</strong><span class="badge ${status === 'checked' ? 'checked' : ''}">${STATUS[status]}</span></div><div class="meta">${TYPES[e.type]} · ${e.year} · ${SCOPES[e.scope]}<br>记录日期 ${h(e.checkedAt)}（用户填写）</div><p>${h(e.summary)}</p><div class="evidence-foot">${p.demo ? '<span class="quiet">演示材料，无真实原文</span>' : `<a href="${h(safeUrl(e.url))}" target="_blank" rel="noopener noreferrer">打开来源原文</a>`}<div><button class="text-button" data-edit-evidence="${h(e.id)}">编辑</button><button class="text-button danger" data-remove-evidence="${h(e.id)}">删除</button></div></div></article>`;
}
function renderReport() {
  const p = active();
  if (!p) {
    $('#panel-report').innerHTML = '<div class="empty"><div class="empty-icon">⌕</div><h3>先选一个你想报的专业</h3><p>把规则和反馈放回具体年份、学院与专业，再做判断。你也可以先用虚构案例了解核查流程。</p><div class="empty-actions"><button class="primary" data-action="new">添加目标项目</button><button class="secondary" data-action="demo">浏览虚构演示</button></div></div>';
    return;
  }
  const count = p.evidence.filter(e => evidenceStatus(p, e) === 'checked').length;
  $('#panel-report').innerHTML = `<div class="report-head"><div class="report-title"><div><span class="tag">${p.year} 年招生项目</span><h3>${h(p.school)}</h3></div><button class="text-button" data-action="edit-project">编辑目标</button></div><p class="report-sub">${h(p.department)} · ${h(p.program)} ${h(p.code)} · ${p.study === 'full' ? '全日制' : '非全日制'}</p>${p.demo ? '<div class="demo-notice">虚构演示：学校、规则和反馈均为示意，不可用于真实择校判断。所有导出将保留演示标记。</div>' : ''}<p class="report-question">${h(p.question || '尚未填写关注问题，可编辑目标补充。')}</p><div class="report-actions"><button class="primary" data-action="evidence">添加材料</button><button class="secondary" data-action="prompt">生成 AI 核查指令</button><button class="secondary" data-action="export-report">导出报告</button><button class="text-button danger" data-action="remove-project">删除项目</button></div><div class="coverage"><div><b>${p.evidence.length}</b><span>条材料记录<br>含历史与反馈</span></div><div><b>${count}</b><span>条目标范围原文<br>由用户标记核对</span></div></div><p class="status-note">材料条数不代表风险分数；用户核对不等于平台认证，来源之间的冲突仍需人工判断。</p></div>${Object.entries(CATEGORIES).map(([key, title]) => { const d = dimension(p, key); return `<section class="dimension"><div class="dimension-head"><h4>${title}</h4><span class="badge ${d.exact ? 'checked' : ''}">${d.label}</span></div><p class="hint">${HINTS[key]}</p>${d.evidence.length ? d.evidence.map(e => renderEvidence(p, e)).join('') : '<p class="quiet">尚无材料。缺少信息不能用于判断学校是否存在问题。</p>'}<button class="text-button" data-add-category="${key}">＋ 补充这一项</button></section>`; }).join('')}`;
}
function renderCompare() {
  const projects = state.projects;
  if (projects.length < 2) { $('#panel-compare').innerHTML = '<div class="empty"><div class="empty-icon">⇄</div><h3>添加两个目标，再并排比较</h3><p>对比的是各项目的规则与证据，不生成院校公平度排名或上岸概率。</p><button class="primary" data-action="new">添加目标项目</button></div>'; return; }
  if (!projects.some(p => p.id === compareLeft)) compareLeft = activeId || projects[0].id;
  if (!projects.some(p => p.id === compareRight) || compareRight === compareLeft) compareRight = projects.find(p => p.id !== compareLeft).id;
  const left = projects.find(p => p.id === compareLeft), right = projects.find(p => p.id === compareRight);
  const options = selected => projects.map(p => `<option value="${h(p.id)}" ${p.id === selected ? 'selected' : ''}>${h(projectLabel(p))}${p.demo ? '【虚构演示】' : ''}</option>`).join('');
  const cell = (p, key) => { const d = dimension(p, key); return `<td><span class="badge ${d.exact ? 'checked' : ''}">${d.label}</span>${d.evidence.length ? `<ul>${d.evidence.map(e => `<li><b>${h(e.title)}</b><small>${e.year} · ${STATUS[evidenceStatus(p, e)]} · ${SCOPES[e.scope]}</small><div>${h(e.summary)}</div>${p.demo ? '' : `<a href="${h(e.url)}" target="_blank" rel="noopener noreferrer">来源原文</a>`}</li>`).join('')}</ul>` : '<small>需补齐对应材料</small>'}</td>`; };
  $('#panel-compare').innerHTML = `<div class="panel-padding"><h3>把两份依据放在一起看</h3><p class="quiet">不同专业课成绩不能直接横向比较；年份或学习方式不同时，请特别核对适用条件。</p><div class="compare-selects"><label>项目 A<select id="compare-left">${options(compareLeft)}</select></label><label>项目 B<select id="compare-right">${options(compareRight)}</select></label></div>${left.demo || right.demo ? '<div class="demo-notice">当前对比包含虚构演示项目，不代表真实院校情况。</div>' : ''}<div class="table-scroll"><table class="compare-table"><caption class="quiet">${h(left.school)} 与 ${h(right.school)}：规则及证据对比</caption><thead><tr><th scope="col">核查维度</th><th scope="col">${h(projectLabel(left))}</th><th scope="col">${h(projectLabel(right))}</th></tr></thead><tbody>${Object.entries(CATEGORIES).map(([key, label]) => `<tr><th scope="row">${label}</th>${cell(left, key)}${cell(right, key)}</tr>`).join('')}</tbody></table></div></div>`;
}
function openProject(edit = false) {
  $('#project-dialog [data-feedback]').hidden = true;
  const form = $('#project-form'); form.reset(); form.elements.id.value = ''; form.elements.catalogId.value = '';
  if (edit && active()) for (const field of ['id', 'school', 'department', 'program', 'code', 'study', 'year', 'question']) form.elements[field].value = active()[field];
  $('#project-dialog-title').textContent = edit ? '编辑目标项目' : '添加目标项目';
  $('#project-dialog').showModal();
}
function openEvidence(category = 'scoring', id = '') {
  $('#evidence-dialog [data-feedback]').hidden = true;
  const p = active(); if (!p) return openProject();
  const form = $('#evidence-form'); form.reset();
  const e = p.evidence.find(e => e.id === id);
  form.elements.id.value = id;
  form.elements.year.value = p.year;
  form.elements.category.value = category;
  form.elements.checkedAt.value = today(); form.elements.checkedAt.max = today();
  if (e) for (const field of ['id', 'category', 'type', 'scope', 'year', 'title', 'summary', 'url', 'checkedAt']) form.elements[field].value = e[field];
  if (e) form.elements.checked.checked = e.checked;
  $('#evidence-dialog-title').textContent = e ? '编辑核查材料' : '添加核查材料';
  $('#evidence-dialog').showModal();
}
async function loadDemo() {
  const response = await fetch('./data/demo.json');
  if (!response.ok) throw new Error('演示数据读取失败，请通过本地 HTTP 服务或线上网站打开');
  const data = parseWorkspace(await response.text());
  const additions = data.projects.filter(p => !state.projects.some(old => old.id === p.id));
  if (state.projects.length + additions.length > 30) throw new Error('项目数量将超过30个，请先备份并移除不需要的项目');
  state.projects.push(...additions); activeId = 'demo-a'; switchTab('report'); save();
  $('#workspace').scrollIntoView({ behavior: 'smooth' }); notify('已载入两份虚构演示，现有项目保持不变。');
}
const actions = {
  new: () => openProject(), demo: loadDemo,
  'edit-project': () => openProject(true), evidence: () => openEvidence(),
  prompt: () => { if (!active()) return; $('#prompt-dialog [data-feedback]').hidden = true; $('#prompt-text').value = makePrompt(active()); $('#prompt-dialog').showModal(); },
  'export-report': () => { if (active()) download(`择校核查_${active().school.replace(/[\\/:*?"<>|]/g, '_')}_${active().year}${active().demo ? '_虚构演示' : ''}.md`, toMarkdown(active())); },
  'remove-project': () => { const p = active(); if (!p || !confirm(`删除“${p.school}”及其材料？可用之前导出的备份恢复。`)) return; state.projects = state.projects.filter(item => item.id !== p.id); activeId = state.projects[0]?.id || ''; save(); notify('已删除项目。'); },
};
document.addEventListener('click', async event => {
  const button = event.target.closest('button'); if (!button) return;
  try {
    if (button.dataset.close) $(`#${button.dataset.close}`).close();
    else if (button.dataset.action) await actions[button.dataset.action]?.();
    else if (button.dataset.catalog) openCatalogProject(button.dataset.catalog);
    else if (button.dataset.catalogPage) { catalogPage = Number(button.dataset.catalogPage); renderCatalog(); $('#catalog-result-count').scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    else if (button.dataset.tab) switchTab(button.dataset.tab);
    else if (button.dataset.project) { activeId = button.dataset.project; switchTab('report'); render(); }
    else if (button.dataset.addCategory) openEvidence(button.dataset.addCategory);
    else if (button.dataset.editEvidence) openEvidence('scoring', button.dataset.editEvidence);
    else if (button.dataset.removeEvidence && active() && confirm('删除这条材料？可用之前的备份恢复。')) { active().evidence = active().evidence.filter(e => e.id !== button.dataset.removeEvidence); save(); }
  } catch (error) { notify(error.message || '操作未完成，请稍后重试。'); }
});
$('.tabs').addEventListener('keydown', event => {
  const tabs = [...document.querySelectorAll('[data-tab]')];
  const i = tabs.indexOf(event.target); if (i < 0) return;
  const next = event.key === 'ArrowRight' ? (i + 1) % tabs.length : event.key === 'ArrowLeft' ? (i + tabs.length - 1) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1;
  if (next >= 0) { event.preventDefault(); switchTab(tabs[next].dataset.tab); tabs[next].focus(); }
});
$('#project-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const old = state.projects.find(p => p.id === values.id);
    if (!old && state.projects.length >= 30) throw new Error('最多保存30个项目，请先备份并移除不需要的项目');
    const sourceEntry = !old && catalog?.entries.find(p => p.id === values.catalogId);
    const importedEvidence = sourceEntry ? catalogEvidence(sourceEntry, catalog.sources, { ...values, code: values.code.trim().toUpperCase(), year: Number(values.year) }) : [];
    const p = normalizeProject({ ...values, id: old?.id || uid(), demo: old?.demo || false, evidence: old?.evidence || importedEvidence });
    // A changed target must not silently inherit evidence from a different scope.
    const changedScope = old && ['school', 'department', 'program', 'code', 'study'].some(k => old[k] !== p[k]);
    if (changedScope && old.evidence.length) throw new Error('已有材料的项目不可更改学校、学院、专业或学习方式，请新建目标；年份和关注问题可修改。');
    if (old) state.projects[state.projects.indexOf(old)] = p; else state.projects.push(p);
    activeId = p.id; $('#project-dialog').close(); switchTab('report'); save();
    $('#workspace').scrollIntoView({ behavior: 'smooth' }); notify('已保存目标。接下来添加材料，或生成 AI 核查指令。');
  } catch (error) { notify(error.message); }
});
$('#evidence-form').addEventListener('submit', event => {
  event.preventDefault();
  try {
    const p = active(); if (!p) throw new Error('请先添加目标项目');
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form));
    const e = normalizeEvidence({ ...values, id: values.id || uid(), checked: form.elements.checked.checked });
    const index = p.evidence.findIndex(item => item.id === e.id);
    if (index < 0 && p.evidence.length >= 100) throw new Error('每个项目最多100条材料，请先备份整理');
    if (index >= 0) p.evidence[index] = e; else p.evidence.push(e);
    $('#evidence-dialog').close(); save(); notify('材料已保存。核对标记由用户填写，不代表平台认证。');
  } catch (error) { notify(error.message); }
});
document.addEventListener('change', event => {
  if (event.target.id === 'compare-left') { compareLeft = event.target.value; renderCompare(); }
  if (event.target.id === 'compare-right') { compareRight = event.target.value; if (compareRight === compareLeft) compareLeft = state.projects.find(p => p.id !== compareRight).id; renderCompare(); }
});
$('#backup-button').addEventListener('click', () => download(`择校有据_工作台_${today()}.json`, JSON.stringify(state, null, 2), 'application/json'));
$('#import-button').addEventListener('click', () => $('#import-file').click());
$('#import-file').addEventListener('change', async event => {
  try {
    const file = event.target.files[0]; if (!file) return;
    if (file.size > 2_000_000) throw new Error('请选择2MB以内的 JSON 文件');
    const incoming = parseWorkspace(await file.text());
    if (!incoming.projects.length) throw new Error('文件中没有可导入的项目');
    if (state.projects.length + incoming.projects.length > 30) throw new Error('合并后超过30个项目，请先备份整理');
    // Import as new copies; existing research is never replaced.
    const projects = incoming.projects.map(p => ({ ...p, id: uid() }));
    state.projects.push(...projects); activeId = projects[0].id; switchTab('report'); save(); notify(`已导入${projects.length}个项目副本，未覆盖现有记录。请人工核对来源。`);
  } catch (error) { notify(error instanceof SyntaxError ? 'JSON 无法解析，请使用工作台导出的格式。' : error.message); }
  finally { event.target.value = ''; }
});
$('#copy-prompt').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText($('#prompt-text').value); notify('已复制，可粘贴到支持联网的 AI 工具。'); }
  catch { $('#prompt-text').focus(); $('#prompt-text').select(); notify('浏览器未允许自动复制，指令已选中，请手动复制。'); }
});
async function loadSources() {
  try {
    const response = await fetch('./data/sources.json'); if (!response.ok) throw new Error();
    const sources = await response.json();
    $('#source-list').innerHTML = sources.map(s => `<article class="source"><span class="tag">${h(s.kind)}</span><p><a href="${h(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">${h(s.title)}</a></p><p>${h(s.note)}</p><small>开发时访问核对：${h(s.accessedAt)}；使用时请重新确认。</small></article>`).join('');
  } catch { $('#source-list').textContent = '资料入口暂时无法读取，请从学校研究生院官网或研招网查找。'; }
}
function openCatalogProject(id) {
  const entry = catalog?.entries.find(p => p.id === id); if (!entry) return;
  openProject();
  const form = $('#project-form');
  for (const key of ['school', 'department', 'program', 'code', 'year']) form.elements[key].value = entry[key];
  form.elements.study.value = entry.study === 'unknown' ? '' : entry.study;
  form.elements.catalogId.value = entry.id;
  form.elements.question.value = '核对2027年报考条件、专业课、统考名额与复试规则；补查2024—2026年同专业的复试及拟录取材料。';
  const feedback = $('#project-dialog [data-feedback]');
  feedback.textContent = `${LEVELS[entry.level]}。请确认学院和学习方式后保存；目录来源会作为“尚未核对原文”的材料加入。`;
  feedback.hidden = false;
}
function renderCatalog() {
  if (!catalog) return;
  const filters = Object.fromEntries(['degree', 'province', 'study', 'level'].map(key => [key, $(`#catalog-${key}`).value]));
  filters.query = $('#catalog-search').value;
  const results = filterCatalog(catalog.entries, filters), pages = Math.max(1, Math.ceil(results.length / CATALOG_PAGE_SIZE));
  catalogPage = Math.min(Math.max(1, catalogPage), pages);
  $('#catalog-result-count').textContent = `找到 ${new Set(results.map(p => p.school)).size} 所院校 · ${results.length} 条记录（学院、专业和学习方式分别计条）`;
  $('#catalog-results').innerHTML = results.length ? results.slice((catalogPage - 1) * CATALOG_PAGE_SIZE, catalogPage * CATALOG_PAGE_SIZE).map(p => `<article class="catalog-card"><div class="catalog-card-top"><span class="tag">${p.code.startsWith('0403') ? '学硕' : '专硕'} · ${p.year}</span><span class="quiet">${h(p.province || '地区待核实')}</span></div><h3>${h(p.school)}</h3><p class="catalog-program">${h(p.program)} <code>${h(p.code)}</code></p><p class="quiet">${h(p.department || '招生学院待核实')} · ${STUDIES[p.study]}</p><p class="catalog-level">${LEVELS[p.level]}</p><details><summary>查看科目与官方出处</summary><p><strong>已收集的初试科目</strong><br>${p.exams.length ? p.exams.map(h).join('<br>') : '本次尚未核实，不能套用其他学校科目。'}</p>${p.directions.length ? `<p><strong>已读取方向</strong><br>${p.directions.map(h).join('、')}<br><small>可能只覆盖公开页面部分方向，请查看原文。</small></p>` : ''}<p>${h(p.notes || '报考条件、名额和复试办法需另行核对。')}</p>${p.sourceIds.map(id => { const s = catalog.sources.find(s => s.id === id); return `<p class="catalog-source"><a href="${h(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">${h(s.title)}</a><br><small>${s.year} 年 · 收集于 ${h(s.accessedAt)} · ${s.readLevel === 'full' ? '已读对应条目' : s.readLevel === 'index' ? '仅目录入口' : '仅检索线索'}</small>${s.note ? `<br><span>${h(s.note)}</span>` : ''}</p>`; }).join('')}</details><button class="secondary" data-catalog="${h(p.id)}">加入我的核查目标</button></article>`).join('') : '<p class="catalog-empty">没有匹配记录。可减少筛选条件；当前目录尚未覆盖全国所有招生院校。</p>';
  $('#catalog-pagination').innerHTML = `<button class="secondary" data-catalog-page="${catalogPage - 1}" ${catalogPage <= 1 ? 'disabled' : ''}>上一页</button><span>第 ${catalogPage} / ${pages} 页</span><button class="secondary" data-catalog-page="${catalogPage + 1}" ${catalogPage >= pages ? 'disabled' : ''}>下一页</button>`;
}
async function loadCatalog() {
  try {
    const response = await fetch('./data/sports-2027.json'); if (!response.ok) throw new Error();
    catalog = validateCatalog(await response.json());
    const schools = new Set(catalog.entries.map(p => p.school)).size;
    $('#catalog-summary').textContent = `截至 ${catalog.asOf} · 已收录 ${schools} 所院校、${catalog.entries.length} 条记录。${catalog.coverage.description}`;
    $('#catalog-province').innerHTML += [...new Set(catalog.entries.map(p => p.province).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'zh-CN')).map(p => `<option value="${h(p)}">${h(p)}</option>`).join('');
    $('#catalog-coverage').innerHTML = `<p>${h(catalog.coverage.detail)}</p><p>本次另有 ${catalog.pending.length} 所院校存在已记录的详情缺口（部分院校已收录其他条目）。</p><ul>${catalog.pending.map(p => `<li>${h(p.school)}：${h(p.reason)}${safeUrl(p.url) ? ` <a href="${h(safeUrl(p.url))}" target="_blank" rel="noopener noreferrer">核查入口</a>` : ''}</li>`).join('')}</ul><h3>历史资料入口</h3>${catalog.history.map(s => `<p><a href="${h(safeUrl(s.url))}" target="_blank" rel="noopener noreferrer">${h(s.title)}</a><br><small>${h(s.note)}</small></p>`).join('')}<p><a href="./data/sports-coverage.json" target="_blank" rel="noopener">查看检索覆盖台账</a>（包含未完成的查询与缺失范围）</p>`;
    renderCatalog();
  } catch { $('#catalog-summary').textContent = '体育目录暂时无法读取，请刷新重试；你仍可使用下方工作台自行整理资料。'; }
}
for (const key of ['search', 'degree', 'province', 'study', 'level']) $(`#catalog-${key}`).addEventListener(key === 'search' ? 'input' : 'change', () => { catalogPage = 1; renderCatalog(); });
$('#catalog-reset').addEventListener('click', () => { for (const key of ['search', 'degree', 'province', 'study', 'level']) $(`#catalog-${key}`).value = ''; catalogPage = 1; renderCatalog(); });
render(); loadSources(); loadCatalog();
