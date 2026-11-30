/**
 * dsh-skill-manager — Host half (v2: environment skill library + per-session scope).
 *
 * - scans the environment for skills: ~/.agents/skills (domain SKILL.md + references/<skill>/GUIDE.md),
 *   ~/.workbuddy/skills suites, DSH built-in/plugin skills (via ctx.skills registry),
 * - groups items into folders by category, supports soft delete/restore and optional source-file delete,
 * - per-session "skill scope": bound workspace + target files + selected skills/folders,
 *   persisted in ~/.dsh/skill-manager-scope.json and injected into the system prompt.
 */
import { homedir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { existsSync, readFileSync, readdirSync, statSync, mkdirSync, writeFileSync, unlinkSync, openSync, readSync, closeSync } from 'node:fs';

export const inject = ['webServer', 'connection', 'systemPrompt'];

const HOME = homedir();
const DSH_DIR = join(HOME, '.dsh');
const LIB_FILE = join(DSH_DIR, 'skill-manager-library.json');
const SCOPE_FILE = join(DSH_DIR, 'skill-manager-scope.json');
const OLD_PINS_FILE = join(DSH_DIR, 'skill-manager-pins.json');
const AGENTS_SKILLS = join(HOME, '.agents', 'skills');
const WORKBUDDY_SKILLS = join(HOME, '.workbuddy', 'skills');
const CS_RESEARCH_DIR = join(AGENTS_SKILLS, 'cs-research');
const GUIDE_MAX_BYTES = 400000;
const HEAD_BYTES = 2600;
const MAX_FILES_LIST = 4000;

const STAGE_LABELS = {
  topic: '选题与假设', lit: '文献检索与综述', eval: '实验设计与评测',
  'ml-1': '模型算法与训练（上）', 'ml-2': '模型算法与训练（下）',
  data: '数据算力与可复现', code: '代码实现与工程质量',
  write: '论文写作与投稿', trust: '结论核验与AI安全',
};
const STAGE_ORDER = ['topic', 'lit', 'eval', 'ml-1', 'ml-2', 'data', 'code', 'write', 'trust'];

const DOMAIN_LABELS = {
  'ag-agents': '智能体系统合集', 'ag-ai-ml': 'ML 与 LLM 工程合集', 'ag-arch-api': '架构与集成合集',
  'ag-backend-db': '后端与数据库合集', 'ag-business': '商业运营与职能管理合集', 'ag-cloud': '云平台合集',
  'ag-coding': '编程实现合集', 'ag-content': '内容写作合集', 'ag-data-viz-eng': '数据工程合集',
  'ag-design-media': '设计与多媒体合集', 'ag-devops': 'DevOps 合集', 'ag-doc-trust': '文档处理与取证合集',
  'ag-frontend': '前端合集', 'ag-marketing': '营销合集', 'ag-mobile-games': '移动端与游戏合集',
  'ag-offsec': '进攻性安全合集', 'ag-quality': '测试与质量保障合集', 'ag-research-other': '研究与其他领域合集',
  'ag-security': '防御性安全合集', 'ag-seo': 'SEO 合集', 'ag-skill-meta': '元技能合集',
  'ag-workflow-automation': '自动化与生产力合集', 'cs-research': 'CS科研总入口',
  'hindsight-coding-agent': '编码记忆与上下文',
  'sci-cheminformatics': '化学信息学与药物发现', 'sci-clinical': '临床科研与证据',
  'sci-communication': '文献检索与科学交流', 'sci-data-viz': '数据分析与可视化',
  'sci-databases': '科学数据库与本体检索', 'sci-genomics': '基因组学与多组学',
  'sci-imaging-pathology': '显微与医学影像', 'sci-infrastructure': '计算基础设施与复现',
  'sci-lab-automation': '实验室自动化', 'sci-methodology': '研究方法与规划评估',
  'sci-ml-ai': '机器学习与统计建模', 'sci-neuroscience': '神经科学与电生理',
  'sci-paper-craft': '论文写作与科研方法', 'sci-physics-eng': '物理材料与工程仿真',
  'sci-protein-design': '蛋白质工程与结构', 'sci-regulatory': '法规与标准',
};

const WB_SUITES = [
  { dir: 'academic-research-skills', label: '学术论文框架' },
  { dir: 'research-superpower', label: '研究增强流程' },
  { dir: 'scholaraio', label: 'Scholaraio 学术工具' },
  { dir: 'ppt-master', label: '学术演示' },
  { dir: 'dev-god__skillhub', label: 'Dev God 全栈' },
];

const BUILTIN_FILES = [
  'node_modules/@deepseek-ai/dsh-skill-office/assets/office/SKILL.md',
  'node_modules/@deepseek-ai/dsh-skill-office/assets/office-docx/SKILL.md',
  'node_modules/@deepseek-ai/dsh-skill-office/assets/office-pptx/SKILL.md',
  'node_modules/@deepseek-ai/dsh-skill-office/assets/office-xlsx/SKILL.md',
  'node_modules/@deepseek-ai/dsh-sandbox-windows-acl/assets/diagnose-windows-sandbox-acl/SKILL.md',
  'node_modules/@deepseek-ai/dsh-agent-preset/skills/dsh-doc/SKILL.md',
  'node_modules/dsh-ppt/skills/dsh-ppt/SKILL.md',
  'node_modules/dsh-image-generation/skills/generate-image/SKILL.md',
];

const DSH_FOLDER_LABEL = 'DSH 内置与插件技能';

function norm(p) { return String(p).replace(/\\/g, '/'); }

function readHead(p, limit) {
  let fd = -1;
  try {
    fd = openSync(p, 'r');
    const buf = Buffer.alloc(limit || HEAD_BYTES);
    const n = readSync(fd, buf, 0, buf.length, 0);
    return buf.subarray(0, n).toString('utf8');
  } catch (e) {
    return '';
  } finally {
    if (fd >= 0) { try { closeSync(fd); } catch (e) { } }
  }
}

function cleanText(s, max) {
  const lim = max || 220;
  let t = String(s == null ? '' : s).replace(/\r/g, '').replace(/\s+/g, ' ').trim();
  if (t.length > lim) t = t.slice(0, lim - 1) + '…';
  return t;
}

function parseFrontmatter(txt) {
  const out = { name: '', desc: '' };
  if (!txt || txt.indexOf('---') !== 0) return out;
  const end = txt.indexOf('\n---', 3);
  const fm = end < 0 ? txt : txt.slice(0, end);
  const nm = fm.match(/^name:\s*([^\n]+)$/m);
  if (nm) out.name = nm[1].trim().replace(/^['"]|['"]$/g, '').trim();
  const dm = fm.match(/^description:\s*([\s\S]*?)(?=\n[a-zA-Z_][a-zA-Z0-9_-]*:|\n?$)/m);
  if (dm) {
    let v = dm[1].trim();
    if (v.charAt(0) === '|' || v.charAt(0) === '>') {
      v = v.replace(/^[|>][-+]?\s*\n?/, '').split('\n').map(function (line) { return line.trim(); }).join(' ');
    } else {
      v = v.replace(/^(['"])([\s\S]*)\1$/, '$2').replace(/\\n/g, ' ').replace(/\\"/g, '"');
    }
    out.desc = cleanText(v, 240);
  }
  return out;
}

function safeRead(p, limit) {
  const lim = limit || GUIDE_MAX_BYTES;
  try {
    if (!existsSync(p) || !statSync(p).isFile()) return null;
    const buf = readFileSync(p);
    if (buf.length > lim) return buf.subarray(0, lim).toString('utf8') + '\n\n…（内容过长，已截断）';
    return buf.toString('utf8');
  } catch (e) { return null; }
}

function loadJson(file, fallback) {
  try {
    const raw = JSON.parse(readFileSync(file, 'utf8'));
    return raw && typeof raw === 'object' ? raw : fallback;
  } catch (e) { return fallback; }
}

function saveJson(file, value) {
  try { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, JSON.stringify(value, null, 1)); return true; }
  catch (e) { return false; }
}

function loadLib() {
  const raw = loadJson(LIB_FILE, null);
  if (!raw || raw.version !== 2 || !Array.isArray(raw.skills)) return null;
  return {
    version: 2,
    scannedAt: typeof raw.scannedAt === 'string' ? raw.scannedAt : '',
    skills: raw.skills.filter(function (s) { return s && typeof s.id === 'string' && typeof s.name === 'string'; }),
    deleted: Array.isArray(raw.deleted) ? raw.deleted.filter(function (x) { return typeof x === 'string'; }) : [],
    scanMeta: raw.scanMeta && typeof raw.scanMeta === 'object' ? raw.scanMeta : {},
  };
}
function saveLib(lib) { saveJson(LIB_FILE, lib); }

function loadScopes() {
  const raw = loadJson(SCOPE_FILE, null);
  const sessions = raw && typeof raw.sessions === 'object' && raw.sessions ? raw.sessions : {};
  return { version: 2, sessions: sessions };
}
function saveScopes(scopes) { saveJson(SCOPE_FILE, scopes); }

function loadCsIndex() {
  const map = new Map();
  const stageDir = join(CS_RESEARCH_DIR, 'references', '_stage');
  if (!existsSync(stageDir)) return map;
  let files = [];
  try { files = readdirSync(stageDir).filter(function (f) { return f.slice(-3) === '.md'; }); } catch (e) { return map; }
  files.forEach(function (f) {
    const key = f.slice(0, -3);
    const label = STAGE_LABELS[key];
    if (!label) return;
    let txt = '';
    try { txt = readFileSync(join(stageDir, f), 'utf8'); } catch (e) { return; }
    const lines = txt.split('\n');
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/^\|\s*([^|]+?)\s*\|\s*(.+?)\s*\|\s*([^|]+?)\s*\|\s*$/);
      if (!m) continue;
      const rel = norm(m[3].trim()).replace(/^[`'\"]/, '').replace(/[`'\"]$/, '').replace(/^\.\//, '');
      if (!rel || rel.indexOf('/references/') < 0 || rel.slice(-8) !== 'GUIDE.md') continue;
      if (!map.has(rel)) map.set(rel, { stage: key, label: label, when: cleanText(m[2], 200) });
    }
  });
  return map;
}

function scanAgents(csIndex) {
  const items = [];
  if (!existsSync(AGENTS_SKILLS)) return items;
  let top = [];
  try { top = readdirSync(AGENTS_SKILLS, { withFileTypes: true }); } catch (e) { return items; }
  top.forEach(function (ent) {
    if (!ent.isDirectory() || ent.name.charAt(0) === '.' || ent.name === 'node_modules') return;
    const dir = ent.name;
    const ddir = join(AGENTS_SKILLS, dir);
    const skillFile = join(ddir, 'SKILL.md');
    if (existsSync(skillFile)) {
      const fm = parseFrontmatter(readHead(skillFile, HEAD_BYTES));
      items.push({
        id: 'agents:skill:' + dir + '/SKILL.md', name: fm.name || dir, desc: fm.desc || '',
        folder: 'domain:' + dir, source: 'agents', kind: 'skill',
        rel: dir + '/SKILL.md', abs: norm(skillFile),
      });
    }
    const refDir = join(ddir, 'references');
    if (!existsSync(refDir)) return;
    let subs = [];
    try { subs = readdirSync(refDir, { withFileTypes: true }); } catch (e) { return; }
    subs.forEach(function (sub) {
      if (!sub.isDirectory() || sub.name.charAt(0) === '.' || sub.name === '_stage') return;
      const gFile = join(refDir, sub.name, 'GUIDE.md');
      if (!existsSync(gFile)) return;
      const rel = dir + '/references/' + sub.name + '/GUIDE.md';
      const indexed = csIndex.get(rel);
      let name = sub.name;
      let desc = '';
      if (indexed) {
        desc = '[' + indexed.label + '] ' + indexed.when;
      } else {
        const fm = parseFrontmatter(readHead(gFile, HEAD_BYTES));
        name = fm.name || sub.name;
        desc = fm.desc || '';
      }
      const item = {
        id: 'agents:guide:' + rel, name: name, desc: desc,
        folder: indexed ? 'stage:' + indexed.stage : 'domain:' + dir,
        source: 'agents', kind: 'guide', rel: rel, abs: norm(gFile),
      };
      if (indexed) item.dshSkill = 'cs-research';
      items.push(item);
    });
  });
  return items;
}

function collectSkillDirs(dir, depth, out) {
  if (depth < 0) return;
  let ents = [];
  try { ents = readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  ents.forEach(function (e) {
    if (!e.isDirectory()) return;
    const n = e.name;
    if (n.charAt(0) === '.' && n !== '.claude') return;
    if (['node_modules', '.git', '__pycache__', '.venv', 'venv', 'site-packages', '.pytest_cache'].indexOf(n) >= 0) return;
    const p = join(dir, n);
    if (existsSync(join(p, 'SKILL.md'))) { out.push(p); return; }
    collectSkillDirs(p, depth - 1, out);
  });
}

function scanWorkbuddy() {
  const items = [];
  if (!existsSync(WORKBUDDY_SKILLS)) return items;
  WB_SUITES.forEach(function (suite) {
    const base = join(WORKBUDDY_SKILLS, suite.dir);
    if (!existsSync(base)) return;
    const dirs = [];
    if (existsSync(join(base, 'SKILL.md'))) dirs.push(base);
    collectSkillDirs(base, 4, dirs);
    const seen = new Set();
    dirs.forEach(function (d) {
      const key = norm(d);
      if (seen.has(key)) return;
      seen.add(key);
      const rel = norm(d.slice(WORKBUDDY_SKILLS.length + 1));
      const fm = parseFrontmatter(readHead(join(d, 'SKILL.md'), HEAD_BYTES));
      items.push({
        id: 'wb:skill:' + rel + '/SKILL.md', name: fm.name || basename(d), desc: fm.desc || '',
        folder: 'wb:' + suite.dir, source: 'workbuddy', kind: 'skill',
        rel: rel + '/SKILL.md', abs: norm(join(d, 'SKILL.md')),
      });
    });
  });
  return items;
}

function resolveAsarRoot() {
  const cands = [];
  try { if (process.resourcesPath) cands.push(join(process.resourcesPath, 'app.asar')); } catch (e) { }
  try { cands.push(join(dirname(dirname(dirname(process.execPath || ''))), 'resources', 'app.asar')); } catch (e) { }
  cands.push('D:/DSH/DSH Desktop/resources/app.asar');
  for (let i = 0; i < cands.length; i++) {
    const c = cands[i];
    if (c && existsSync(join(c, 'node_modules'))) return norm(c);
  }
  return '';
}

function scanBuiltin() {
  const items = [];
  const asar = resolveAsarRoot();
  if (!asar) return items;
  BUILTIN_FILES.forEach(function (rel) {
    const abs = asar + '/' + rel;
    if (!existsSync(abs)) return;
    const fm = parseFrontmatter(readHead(abs, HEAD_BYTES));
    items.push({
      id: 'dsh:file:' + rel, name: fm.name || basename(dirname(abs)), desc: fm.desc || '',
      folder: 'dsh', source: 'dsh', kind: 'skill', rel: rel, abs: abs,
    });
  });
  const bizDir = asar.replace(/\/app\.asar$/, '') + '/office-runtime/business-skills';
  if (existsSync(bizDir)) {
    let subs = [];
    try { subs = readdirSync(bizDir, { withFileTypes: true }); } catch (e) { subs = []; }
    subs.forEach(function (e) {
      if (!e.isDirectory()) return;
      const f = join(bizDir, e.name, 'SKILL.md');
      if (!existsSync(f)) return;
      const fm = parseFrontmatter(readHead(f, HEAD_BYTES));
      const rel = 'office-runtime/business-skills/' + e.name + '/SKILL.md';
      items.push({
        id: 'dsh:file:' + rel, name: fm.name || e.name, desc: fm.desc || '',
        folder: 'dsh', source: 'dsh', kind: 'skill', rel: rel, abs: norm(f),
      });
    });
  }
  return items;
}

async function registrySummaries(ctx) {
  try {
    let svc = null;
    try { if (typeof ctx.get === 'function') svc = ctx.get('skills'); } catch (e) { svc = null; }
    if (!svc) svc = ctx.skills;
    if (!svc || typeof svc.list !== 'function') return null;
    const list = await svc.list({});
    if (Array.isArray(list)) return list;
    if (list && Array.isArray(list.skills)) return list.skills;
    return null;
  } catch (e) { return null; }
}

function applyRegistrations(items, summaries) {
  if (!summaries || !summaries.length) return;
  const byPath = new Map();
  const byDir = new Map();
  summaries.forEach(function (r) {
    if (!r || typeof r.name !== 'string') return;
    const p = typeof r.path === 'string' && r.path ? norm(r.path) : '';
    const rb = r.resourceBase;
    const d = rb && rb.kind === 'directory' && typeof rb.path === 'string' ? norm(rb.path) : '';
    if (p) { byPath.set(p, r.name); byDir.set(dirname(p), r.name); }
    if (d) byDir.set(d, r.name);
  });
  items.forEach(function (it) {
    if (it.dshSkill) return;
    const hit = byPath.get(it.abs);
    if (hit) { it.dshSkill = hit; return; }
    const seg = it.rel.split('/')[0];
    const root = it.source === 'agents' ? AGENTS_SKILLS : it.source === 'workbuddy' ? WORKBUDDY_SKILLS : '';
    if (root && seg) {
      const dd = norm(join(root, seg));
      if (byDir.has(dd)) it.dshSkill = byDir.get(dd);
    }
  });
  const dshNames = items.filter(function (it) { return it.folder === 'dsh'; }).map(function (it) { return it.name; });
  summaries.forEach(function (r) {
    if (!r || typeof r.name !== 'string') return;
    const name = r.displayName || r.name;
    if (dshNames.some(function (n) { return String(n).toLowerCase() === String(name).toLowerCase(); })) return;
    const p = typeof r.path === 'string' && r.path ? norm(r.path) : '';
    if (p) {
      const hit = items.filter(function (it) { return it.abs === p; })[0];
      if (hit) { if (!hit.dshSkill) hit.dshSkill = r.name; return; }
    }
    const rb = r.resourceBase;
    const dir = rb && rb.kind === 'directory' && typeof rb.path === 'string' ? norm(rb.path) : '';
    const item = {
      id: 'dsh:reg:' + r.name, name: name, desc: cleanText(r.description || '', 240),
      folder: 'dsh', source: 'dsh', kind: 'skill', rel: '', abs: p || dir, dshSkill: r.name,
    };
    dshNames.push(name);
    items.push(item);
  });
}

function folderInfo(id) {
  if (id.indexOf('stage:') === 0) {
    const key = id.slice(6);
    return { id: id, label: STAGE_LABELS[key] || key, order: STAGE_ORDER.indexOf(key) };
  }
  if (id.indexOf('domain:') === 0) {
    const d = id.slice(7);
    return { id: id, label: DOMAIN_LABELS[d] || d, order: 200 };
  }
  if (id.indexOf('wb:') === 0) {
    const d = id.slice(3);
    let label = d;
    WB_SUITES.forEach(function (s) { if (s.dir === d) label = s.label; });
    return { id: id, label: 'WorkBuddy · ' + label, order: 500 };
  }
  if (id === 'dsh') return { id: id, label: DSH_FOLDER_LABEL, order: 900 };
  return { id: id, label: id, order: 1000 };
}

async function scanLibrary(ctx) {
  const csIndex = loadCsIndex();
  const items = scanAgents(csIndex);
  const agentsCount = items.length;
  const wb = scanWorkbuddy();
  const wbCount = wb.length;
  wb.forEach(function (it) { items.push(it); });
  const builtin = scanBuiltin();
  const builtinCount = builtin.length;
  builtin.forEach(function (it) { items.push(it); });
  const summaries = await registrySummaries(ctx);
  applyRegistrations(items, summaries);

  const uniq = [];
  const seen = new Map();
  items.forEach(function (it) {
    if (seen.has(it.id)) {
      const other = seen.get(it.id);
      if (!other.dshSkill && it.dshSkill) other.dshSkill = it.dshSkill;
      return;
    }
    seen.set(it.id, it);
    uniq.push(it);
  });

  const prev = loadLib();
  const deleted = prev ? prev.deleted.slice(-20000) : [];
  const lib = {
    version: 2,
    scannedAt: new Date().toISOString(),
    skills: uniq,
    deleted: deleted,
    scanMeta: { agents: agentsCount, workbuddy: wbCount, builtin: builtinCount, registry: summaries ? summaries.length : null },
  };
  saveLib(lib);
  return lib;
}

function libraryView(lib) {
  if (!lib) {
    return { hasLibrary: false, scannedAt: '', folders: [], skills: [], deleted: [],
      stats: { folders: 0, skills: 0, deleted: 0, raw: 0, scanMeta: {} } };
  }
  const deletedSet = new Set(lib.deleted);
  const active = lib.skills.filter(function (s) { return !deletedSet.has(s.id); });
  const counts = new Map();
  active.forEach(function (s) { counts.set(s.folder, (counts.get(s.folder) || 0) + 1); });
  const folders = [];
  counts.forEach(function (count, id) {
    const meta = folderInfo(id);
    folders.push({ id: id, label: meta.label, order: meta.order, count: count });
  });
  folders.sort(function (a, b) { return a.order - b.order || b.count - a.count || a.label.localeCompare(b.label); });
  const deleted = [];
  lib.deleted.forEach(function (id) {
    const s = lib.skills.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    const meta = folderInfo(s.folder);
    deleted.push({ id: id, name: s.name, folder: s.folder, folderLabel: meta.label, abs: s.abs, kind: s.kind });
  });
  const skills = active.map(function (s) {
    return { id: s.id, name: s.name, desc: s.desc || '', folder: s.folder, source: s.source,
      kind: s.kind, rel: s.rel || '', abs: s.abs || '', dshSkill: s.dshSkill || '' };
  });
  return {
    hasLibrary: true, scannedAt: lib.scannedAt, folders: folders, skills: skills, deleted: deleted,
    stats: { folders: folders.length, skills: skills.length, deleted: deleted.length, raw: lib.skills.length, scanMeta: lib.scanMeta || {} },
  };
}

function folderLabelOf(id) { return folderInfo(id).label; }

function scopeSkillList(lib, scope) {
  if (!lib || !scope) return [];
  const deletedSet = new Set(lib.deleted);
  const folderIds = Array.isArray(scope.folders) ? scope.folders : [];
  const skillIds = Array.isArray(scope.skills) ? scope.skills : [];
  const out = [];
  const seen = new Set();
  lib.skills.forEach(function (s) {
    if (deletedSet.has(s.id) || seen.has(s.id)) return;
    if (folderIds.indexOf(s.folder) >= 0 || skillIds.indexOf(s.id) >= 0) { seen.add(s.id); out.push(s); }
  });
  skillIds.forEach(function (id) {
    if (seen.has(id) || deletedSet.has(id)) return;
    const s = lib.skills.filter(function (x) { return x.id === id; })[0];
    if (s) { seen.add(id); out.push(s); }
  });
  return out;
}

function buildScopePrompt(lib, scope) {
  if (!scope || typeof scope !== 'object') return '';
  const workspace = scope.workspace && typeof scope.workspace === 'object' ? scope.workspace : null;
  const files = Array.isArray(scope.files) ? scope.files.filter(function (f) { return typeof f === 'string' && f; }) : [];
  const skills = scopeSkillList(lib, scope);
  if (!skills.length && !files.length && !(workspace && workspace.path)) return '';
  const lines = ['【技能作用域】本会话已绑定用户选择的技能与工作文件（由聊天框下方「技能作用域」面板设置）。'];
  if (workspace && typeof workspace.path === 'string' && workspace.path) {
    const title = typeof workspace.title === 'string' && workspace.title ? workspace.title : basename(workspace.path);
    lines.push('工作区：' + title + '（' + workspace.path + '）');
  }
  if (files.length) {
    lines.push('重点工作文件（相对工作区）：');
    files.slice(0, 20).forEach(function (f) { lines.push('- ' + f); });
    if (files.length > 20) lines.push('- …共 ' + files.length + ' 个文件');
  } else if (workspace && workspace.path) {
    lines.push('重点工作文件：工作区内与本任务相关的文件。');
  }
  if (skills.length) {
    lines.push('启用技能（' + skills.length + ' 个）：');
    skills.slice(0, 30).forEach(function (s) {
      lines.push('- ' + s.name + '（' + folderLabelOf(s.folder) + '，规则文件 ' + (s.abs || '（内置）') + '）');
    });
    if (skills.length > 30) {
      const extra = skills.slice(30);
      const groups = [];
      const seen = new Set();
      extra.forEach(function (s) { if (!seen.has(s.folder)) { seen.add(s.folder); groups.push(s.folder); } });
      lines.push('- …另有 ' + extra.length + ' 个技能（' + groups.map(function (g) { return folderLabelOf(g); }).join('、') + '）');
    }
    lines.push('处理上述文件或相关任务时，优先按这些技能的规则执行；需要完整规则时读取对应的规则文件。');
  } else {
    lines.push('处理上述文件或相关任务时，按环境技能的一般规则执行。');
  }
  let text = lines.join('\n');
  if (text.length > 7000) text = text.slice(0, 6900) + '\n…（更多内容已省略）';
  return text;
}

function scopeOfSession(sessionId) {
  const scopes = loadScopes();
  const scope = scopes.sessions[sessionId];
  return scope && typeof scope === 'object' ? scope : null;
}

function scopeCard(scope) {
  if (!scope) return null;
  return {
    workspace: scope.workspace && typeof scope.workspace === 'object'
      ? { path: String(scope.workspace.path || ''), title: String(scope.workspace.title || '') } : null,
    files: Array.isArray(scope.files) ? scope.files.filter(function (f) { return typeof f === 'string'; }) : [],
    folders: Array.isArray(scope.folders) ? scope.folders.filter(function (f) { return typeof f === 'string'; }) : [],
    skills: Array.isArray(scope.skills) ? scope.skills.filter(function (f) { return typeof f === 'string'; }) : [],
    updatedAt: typeof scope.updatedAt === 'string' ? scope.updatedAt : '',
  };
}

function sanitizePathList(list, maxLen) {
  const lim = maxLen || 2000;
  if (!Array.isArray(list)) return [];
  const out = [];
  list.slice(0, 5000).forEach(function (v) {
    if (typeof v !== 'string') return;
    const t = v.replace(/\0/g, '').trim();
    if (!t || t.length > lim || t.indexOf('..') >= 0) return;
    out.push(t);
  });
  return out.slice(0, 5000);
}

function listFilesUnder(root) {
  const out = [];
  let truncated = false;
  const skipped = ['node_modules', '.git', '__pycache__', '.venv', 'venv', 'site-packages', '.next', '.cache',
    'dist', 'build', 'target', 'coverage', '.idea', '.vscode', '.gradle', '.pnpm-store'];
  const rootLen = norm(root).length;
  function walk(dir, depth) {
    if (truncated || depth > 8) return;
    let ents = [];
    try { ents = readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
    ents.forEach(function (e) {
      if (truncated) return;
      if (e.isDirectory()) {
        if (skipped.indexOf(e.name) >= 0) return;
        walk(join(dir, e.name), depth + 1);
      } else if (e.isFile()) {
        if (out.length >= MAX_FILES_LIST) { truncated = true; return; }
        const p = join(dir, e.name);
        let size = 0;
        try { size = statSync(p).size; } catch (e) { size = 0; }
        out.push({ rel: norm(p).slice(rootLen + 1), size: size, mtime: 0 });
      }
    });
  }
  walk(root, 0);
  return { files: out, truncated: truncated };
}

function send(res, body, status) {
  if (res.writableEnded) return;
  res.statusCode = status || 200;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 300000) throw new Error('body too large');
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
  catch (e) { return {}; }
}

export function apply(ctx) {
  const webServer = ctx.webServer;
  const connection = ctx.connection;
  const systemPrompt = ctx.systemPrompt;
  let promptDispose = null;
  try { if (existsSync(OLD_PINS_FILE)) unlinkSync(OLD_PINS_FILE); } catch (e) { }

  if (systemPrompt && typeof systemPrompt.section === 'function') {
    try {
      let order = 260;
      try { if (typeof systemPrompt.getSectionOrder === 'function') order = systemPrompt.getSectionOrder('SKILLS') == null ? 260 : systemPrompt.getSectionOrder('SKILLS'); } catch (e) { order = 260; }
      promptDispose = systemPrompt.section({
        name: 'skill-manager:scope',
        order: order,
        interpolate: false,
        text: function (context) {
          try {
            const sessionId = context && context.agent && context.agent.id;
            if (typeof sessionId !== 'string' || !sessionId) return '';
            const scope = scopeOfSession(sessionId);
            if (!scope) return '';
            return buildScopePrompt(loadLib(), scope);
          } catch (e) { return ''; }
        },
      });
    } catch (e) { promptDispose = null; }
  }

  function isDeletableSource(abs) {
    if (typeof abs !== 'string' || !abs) return false;
    const n = norm(abs);
    return n.indexOf(norm(AGENTS_SKILLS) + '/') === 0 || n.indexOf(norm(WORKBUDDY_SKILLS) + '/') === 0;
  }

  const dispose = webServer.register({
    kind: 'prefix',
    path: '/skill-manager',
    handler: async function (req, res) {
      try {
        let rejection;
        try { if (connection && typeof connection.requestRejection === 'function') rejection = connection.requestRejection(req); } catch (e) { rejection = undefined; }
        if (rejection !== undefined && rejection !== null) return send(res, { error: { code: 'E_FORBIDDEN', message: 'request rejected' } }, 403);

        const url = new URL(req.url, 'http://localhost');
        const p = url.pathname.replace(/^\/skill-manager/, '');
        const lib = loadLib();

        if (req.method === 'GET' && p === '/api/library') {
          return send(res, libraryView(lib));
        }

        if (req.method === 'POST' && p === '/api/scan') {
          const body = await readJson(req);
          void body;
          const scanned = await scanLibrary(ctx);
          return send(res, libraryView(scanned));
        }

        if (req.method === 'GET' && p === '/api/guide') {
          const id = url.searchParams.get('id') || '';
          const skill = lib ? lib.skills.filter(function (s) { return s.id === id; })[0] : null;
          if (!skill || typeof skill.abs !== 'string' || !skill.abs) return send(res, { error: { code: 'E_NOT_FOUND', message: 'skill not found' } }, 404);
          const txt = safeRead(skill.abs, GUIDE_MAX_BYTES);
          if (txt === null) return send(res, { error: { code: 'E_NOT_FOUND', message: 'file not readable' } }, 404);
          return send(res, { id: id, name: skill.name, abs: skill.abs, content: txt });
        }

        if (req.method === 'POST' && p === '/api/delete') {
          const body = await readJson(req);
          if (!lib) return send(res, { error: { code: 'E_NO_LIBRARY', message: '请先点击扫描技能库' } }, 409);
          const mode = body && body.mode === 'source' ? 'source' : 'library';
          let ids = Array.isArray(body && body.ids) ? body.ids.filter(function (x) { return typeof x === 'string'; }) : [];
          const folder = body && typeof body.folder === 'string' ? body.folder : '';
          if (folder) ids = lib.skills.filter(function (s) { return s.folder === folder; }).map(function (s) { return s.id; });
          const deletedSet = new Set(lib.deleted);
          const okIds = [];
          const failed = [];
          ids.forEach(function (id) {
            const skill = lib.skills.filter(function (s) { return s.id === id; })[0];
            if (!skill) return;
            if (mode === 'source') {
              if (!isDeletableSource(skill.abs)) { failed.push({ id: id, error: '内置或插件技能不支持删除源文件，仅可从库中移除' }); return; }
              try { unlinkSync(skill.abs); } catch (e) { failed.push({ id: id, error: cleanText(e && e.message, 200) }); return; }
            }
            okIds.push(id);
            deletedSet.add(id);
          });
          if (okIds.length) {
            lib.deleted = Array.from(deletedSet).slice(-20000);
            saveLib(lib);
          }
          return send(res, { ok: okIds.length > 0, deleted: okIds, failed: failed, mode: mode, library: libraryView(lib) });
        }

        if (req.method === 'POST' && p === '/api/restore') {
          const body = await readJson(req);
          if (!lib) return send(res, { error: { code: 'E_NO_LIBRARY', message: '请先点击扫描技能库' } }, 409);
          const ids = Array.isArray(body && body.ids) ? body.ids.filter(function (x) { return typeof x === 'string'; }) : [];
          const set = new Set(lib.deleted);
          const restored = [];
          ids.forEach(function (id) { if (set.delete(id)) restored.push(id); });
          if (restored.length) { lib.deleted = Array.from(set).slice(-20000); saveLib(lib); }
          return send(res, { ok: restored.length > 0, restored: restored, library: libraryView(lib) });
        }

        if (req.method === 'GET' && p === '/api/files') {
          const root = url.searchParams.get('root') || '';
          if (!root) return send(res, { error: { code: 'E_INVALID_ARGUMENT', message: 'root required' } }, 400);
          let st = null;
          try { st = statSync(root); } catch (e) { st = null; }
          if (!st || !st.isDirectory()) return send(res, { error: { code: 'E_NOT_DIRECTORY', message: '目录不存在或不可读' } }, 400);
          const listed = listFilesUnder(root);
          return send(res, { root: root, files: listed.files, truncated: listed.truncated });
        }

        if (req.method === 'GET' && p === '/api/scope') {
          const session = url.searchParams.get('session') || '';
          if (!session) return send(res, { error: { code: 'E_INVALID_ARGUMENT', message: 'session required' } }, 400);
          return send(res, { session: session, scope: scopeCard(scopeOfSession(session)) });
        }

        if (req.method === 'POST' && p === '/api/scope') {
          const body = await readJson(req);
          const session = body && typeof body.session === 'string' ? body.session : '';
          if (!session) return send(res, { error: { code: 'E_INVALID_ARGUMENT', message: 'session required' } }, 400);
          const scopes = loadScopes();
          if (body.action === 'clear') {
            delete scopes.sessions[session];
            saveScopes(scopes);
            return send(res, { session: session, scope: null });
          }
          if (body.action !== 'set') return send(res, { error: { code: 'E_INVALID_ARGUMENT', message: 'action must be set|clear' } }, 400);
          const workspaceIn = body.workspace && typeof body.workspace === 'object' ? body.workspace : null;
          const workspace = workspaceIn ? {
            path: typeof workspaceIn.path === 'string' ? workspaceIn.path.replace(/\0/g, '').slice(0, 2000) : '',
            title: typeof workspaceIn.title === 'string' ? cleanText(workspaceIn.title, 120) : '',
          } : null;
          const scope = {
            workspace: workspace && (workspace.path || workspace.title) ? workspace : null,
            files: sanitizePathList(body.files),
            folders: sanitizePathList(body.folders, 300),
            skills: sanitizePathList(body.skills, 300),
            updatedAt: new Date().toISOString(),
          };
          if (!scope.files.length && !scope.folders.length && !scope.skills.length && !scope.workspace) {
            delete scopes.sessions[session];
            saveScopes(scopes);
            return send(res, { session: session, scope: null });
          }
          scopes.sessions[session] = scope;
          saveScopes(scopes);
          return send(res, { session: session, scope: scopeCard(scope) });
        }

        if (req.method === 'GET' && p === '/api/preview') {
          const session = url.searchParams.get('session') || '';
          if (!session) return send(res, { error: { code: 'E_INVALID_ARGUMENT', message: 'session required' } }, 400);
          const scope = scopeOfSession(session);
          return send(res, { session: session, text: scope ? buildScopePrompt(lib, scope) : '' });
        }

        return send(res, { error: { code: 'E_NOT_FOUND', message: p } }, 404);
      } catch (e) {
        return send(res, { error: { code: 'E_INTERNAL', message: String((e && e.message) || e) } }, 500);
      }
    },
  });

  return function () {
    try { if (promptDispose) promptDispose(); } catch (e) { }
    try { if (dispose) dispose(); } catch (e) { }
  };
}
