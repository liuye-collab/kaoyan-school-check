import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateCatalog, filterCatalog, catalogEvidence } from '../lib/catalog.js';
import { normalizeProject, evidenceStatus } from '../lib/core.js';
const catalog = validateCatalog(JSON.parse(await readFile(new URL('../data/sports-2027.json', import.meta.url), 'utf8')));
const audit = JSON.parse(await readFile(new URL('../data/sports-coverage.json', import.meta.url), 'utf8'));
test('shipped catalog has unique in-scope projects, same-year traceable sources and explicit coverage limits', () => {
  assert.ok(catalog.entries.length > 100);
  assert.equal(catalog.coverage.nationalComplete, false);
  assert.equal(audit.entryCount, catalog.entries.length);
  assert.equal(audit.schoolCount, new Set(catalog.entries.map(p => p.school)).size);
  assert.ok(audit.publicQueries.some(q => q.complete === false));
  for (const p of catalog.entries) {
    for (const id of p.sourceIds) assert.equal(catalog.sources.find(s => s.id === id).year, p.year);
  }
});
test('filters match all words and respect independent degree, region, learning format and detail scope', () => {
  const matches = filterCatalog(catalog.entries, { query: '山东 0403Z1', degree: '0403', province: '山东', study: 'full' });
  assert.ok(matches.some(p => p.program === '体育工程学'));
  assert.equal(filterCatalog(catalog.entries, { query: '山东 0403Z1', degree: '0452' }).length, 0);
  assert.ok(filterCatalog(catalog.entries, { study: 'unknown' }).every(p => p.study === 'unknown'));
  assert.ok(filterCatalog(catalog.entries, { level: 'lead' }).every(p => p.level === 'lead'));
  assert.equal(filterCatalog(catalog.entries, { query: '<script>' }).length, 0);
});
test('catalog-to-workbench keeps provenance unconfirmed and downgrades changed scope', () => {
  const p = catalog.entries.find(p => p.level === 'detail');
  const project = normalizeProject({ ...p, id: 'target', question: '', evidence: catalogEvidence(p, catalog.sources, p) });
  assert.ok(project.evidence.length);
  for (const e of project.evidence) { assert.equal(e.checked, false); assert.equal(evidenceStatus(project, e), 'pending'); }
  const changed = catalogEvidence(p, catalog.sources, { ...p, department: '另一个学院' });
  assert.ok(changed.every(e => e.scope === 'school'));
  assert.equal(catalogEvidence(p, catalog.sources, { ...p, year: 2026 }).length, 0);
  assert.equal(catalogEvidence(p, catalog.sources, { ...p, school: '别的学校' }).length, 0);
});
test('unknown learning formats require user choice instead of silently becoming full time', () => {
  const p = catalog.entries.find(p => p.study === 'unknown');
  assert.ok(p);
  assert.throws(() => normalizeProject({ ...p, department: '待确认', evidence: [] }), /学习方式/);
});
test('self-defined alphanumeric codes work without weakening other code validation', () => {
  const p = catalog.entries.find(p => p.code === '0403Z1');
  assert.equal(normalizeProject({ ...p, department: '学院', code: '0403z1', evidence: [] }).code, '0403Z1');
  for (const code of ['04x3Z1', '0403<1', '0403Z123']) assert.throws(() => normalizeProject({ ...p, department: '学院', code, evidence: [] }));
});
test('catalog validation rejects silent cross-year substitution, duplicate projects and executable sources', () => {
  const copy = () => structuredClone(catalog);
  let bad = copy(); bad.sources[0].year = 2026; assert.throws(() => validateCatalog(bad), /年份/);
  bad = copy(); bad.entries.push(bad.entries[0]); assert.throws(() => validateCatalog(bad), /重复/);
  bad = copy(); bad.sources[0].url = 'javascript:alert(1)'; assert.throws(() => validateCatalog(bad), /来源/);
});
