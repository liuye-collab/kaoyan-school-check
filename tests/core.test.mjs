import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { normalizeProject, normalizeEvidence, parseWorkspace, evidenceStatus, dimension, safeUrl, escapeHtml, makePrompt, toMarkdown, today } from '../lib/core.js';
const base = () => ({ id: 'p1', school: '测试大学', department: '测试学院', program: '测试专业', code: '040300', study: 'full', year: 2027, question: '复试规则如何？', demo: false, evidence: [] });
const record = (changes = {}) => ({ id: 'e1', category: 'interview', type: 'official', scope: 'program', year: 2027, title: '复试办法', summary: '原文记录，不代表对学校公平性的认证。', url: 'https://example.edu.cn/policy', checked: true, checkedAt: '2026-12-01', ...changes });
test('only the exact target year, program scope and checked non-feedback source count', () => {
  const p = base(); const e = record();
  assert.equal(evidenceStatus(p, e), 'checked');
  for (const [change, expected] of [[{ year: 2026 }, 'history'], [{ scope: 'school' }, 'context'], [{ checked: false }, 'pending'], [{ type: 'feedback' }, 'feedback']]) assert.equal(evidenceStatus(p, record(change)), expected);
});
test('demo cannot be upgraded to verified evidence by checking a box', () => {
  const p = { ...base(), demo: true, evidence: [record()] };
  assert.equal(evidenceStatus(p, p.evidence[0]), 'demo');
  assert.equal(dimension(p, 'interview').exact, 0);
  assert.match(toMarkdown(p), /虚构演示/);
});
test('missing and partial evidence never generate a school risk verdict', () => {
  const p = base(); assert.equal(dimension(p, 'interview').label, '缺少材料');
  p.evidence.push(record({ checked: false }));
  assert.equal(dimension(p, 'interview').label, '需进一步核查');
  assert.equal(dimension(p, 'interview').exact, 0);
});
test('feedback remains a lead even when user marks it checked', () => {
  const p = { ...base(), evidence: [record({ type: 'feedback' })] };
  assert.equal(dimension(p, 'interview').exact, 0);
  assert.match(toMarkdown(p), /个人反馈待交叉核实/);
});
test('historical evidence stays visible with its year and source', () => {
  const p = { ...base(), evidence: [record({ year: 2026 })] };
  const md = toMarkdown(p);
  assert.match(md, /其他年份参考/); assert.match(md, /https:\/\/example.edu.cn\/policy/); assert.match(md, /2026/);
});
test('reject executable links and URL-embedded credentials', () => {
  for (const url of ['javascript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', 'https://user:pass@example.com', '//example.com']) {
    assert.equal(safeUrl(url), ''); assert.throws(() => normalizeEvidence(record({ url })));
  }
  assert.equal(safeUrl('https://example.com/a?q=1'), 'https://example.com/a?q=1');
});
test('escape every HTML metacharacter in untrusted text', () => {
  assert.equal(escapeHtml('<img src=x onerror="alert(1)">&\''), '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;&amp;&#39;');
});
test('import keeps only schema fields and does not accept string verification flags', () => {
  const data = parseWorkspace(JSON.stringify({ version: 1, projects: [{ ...base(), secret: 'ignored', evidence: [record({ checked: 'true' })] }] }));
  assert.equal(data.projects[0].secret, undefined); assert.equal(data.projects[0].evidence[0].checked, false);
});
test('reject duplicate projects, duplicate evidence and excessive records', () => {
  assert.throws(() => parseWorkspace(JSON.stringify({ version: 1, projects: [base(), base()] })), /重复/);
  assert.throws(() => normalizeProject({ ...base(), evidence: [record(), record()] }), /重复/);
  assert.throws(() => normalizeProject({ ...base(), evidence: Array(101).fill(record()) }), /100/);
  assert.throws(() => parseWorkspace(JSON.stringify({ version: 1, projects: Array(31).fill(base()) })), /30/);
});
test('reject malformed or unsupported imported workspaces', () => {
  for (const raw of ['null', '{', '{"version":2,"projects":[]}', '{"version":1,"projects":{}}']) assert.throws(() => parseWorkspace(raw));
  assert.throws(() => parseWorkspace(' '.repeat(2_000_001)), /过大/);
});
test('validate year, code, enum and actual calendar date', () => {
  assert.throws(() => normalizeProject({ ...base(), year: 2027.5 }));
  assert.throws(() => normalizeProject({ ...base(), code: 'abc' }));
  assert.throws(() => normalizeProject({ ...base(), study: '__proto__' }));
  assert.throws(() => normalizeEvidence(record({ category: 'constructor' })));
  assert.throws(() => normalizeEvidence(record({ checkedAt: '2026-02-30' })));
  assert.throws(() => normalizeEvidence(record({ checkedAt: '2099-01-01' })));
  assert.match(today(), /^\d{4}-\d{2}-\d{2}$/);
});
test('all shipped demo projects have explicit demo flags and valid schema', async () => {
  const data = parseWorkspace(await readFile(new URL('../data/demo.json', import.meta.url), 'utf8'));
  assert.equal(data.projects.length, 2);
  for (const p of data.projects) { assert.equal(p.demo, true); assert.match(toMarkdown(p), /虚构演示/); }
});
test('AI handoff includes exact target and uncertainty requirements', () => {
  const prompt = makePrompt(base());
  for (const text of ['测试大学', '测试学院', '040300', '2027', '无法联网', 'checked 必须为 false', '低分不能单独证明']) assert.ok(prompt.includes(text));
});
test('round trip preserves source, scope, year and demo markers', () => {
  const original = { version: 1, projects: [{ ...base(), evidence: [record()] }] };
  assert.deepEqual(parseWorkspace(JSON.stringify(original)), original);
});
