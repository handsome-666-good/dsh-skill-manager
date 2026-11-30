/**
 * dsh-skill-manager — Client half (v2).
 * - left navigation entry "技能库" + main manager view: scan environment skills,
 *   browse them in category folders, delete (library or source file) / restore, read guides;
 * - composer dock entry (below the chat input toolbar) "技能作用域" opens an overlay panel,
 *   where folders/skills can be selected and bound to a workspace + target files for THIS session;
 * - slash-menu source in the chat box: open the panel or insert a skill directive.
 */
window.__ModuleLoader__.load({
  id: 'dsh-skill-manager',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const PKG = 'dsh-skill-manager';
    const API = '/skill-manager/api';

    const CSS = [
      '.skmgr-app { display:flex; flex-direction:column; height:100%; min-height:0; overflow:hidden; font-size:13px; }',
      '.skmgr-head { padding:12px 16px 8px; border-bottom:1px solid rgba(127,127,127,.18); }',
      '.skmgr-title { display:flex; align-items:center; gap:10px; font-size:15px; font-weight:650; }',
      '.skmgr-sub { margin:4px 0 8px; font-size:12px; opacity:.62; }',
      '.skmgr-btn { border:1px solid rgba(127,127,127,.35); background:ButtonFace; color:inherit; border-radius:7px; padding:4px 10px; cursor:pointer; font-size:12px; }',
      '.skmgr-btn:hover { background:rgba(127,127,127,.14); }',
      '.skmgr-btn:disabled { opacity:.45; cursor:default; }',
      '.skmgr-btn.primary { border-color:rgba(64,128,255,.55); background:rgba(64,128,255,.16); }',
      '.skmgr-btn.danger { border-color:rgba(220,80,80,.55); color:#d05050; }',
      '.skmgr-msg { padding:6px 16px; font-size:12px; color:#3b8f3b; }',
      '.skmgr-msg.err { color:#d05050; }',
      '.skmgr-body { flex:1; display:flex; min-height:0; }',
      '.skmgr-side { width:216px; min-width:216px; overflow-y:auto; padding:4px 0; border-right:1px solid rgba(127,127,127,.18); }',
      '.skmgr-side-item { display:flex; align-items:center; gap:6px; padding:6px 10px 6px 12px; cursor:pointer; border-radius:6px; margin:0 6px; }',
      '.skmgr-side-item:hover { background:rgba(127,127,127,.12); }',
      '.skmgr-side-item.on { background:rgba(64,128,255,.16); font-weight:600; }',
      '.skmgr-side-item span.skmgr-cnt { margin-left:auto; font-size:11px; opacity:.55; }',
      '.skmgr-main { flex:1; display:flex; flex-direction:column; min-width:0; min-height:0; }',
      '.skmgr-toolbar { display:flex; gap:8px; padding:8px 14px; border-bottom:1px solid rgba(127,127,127,.18); align-items:center; flex-wrap:wrap; }',
      '.skmgr-input { flex:1; min-width:120px; padding:5px 9px; border-radius:7px; border:1px solid rgba(127,127,127,.35); background:transparent; color:inherit; outline:none; font-size:12px; }',
      '.skmgr-list { flex:1; overflow-y:auto; padding:6px 10px 12px; }',
      '.skmgr-row { display:flex; gap:8px; align-items:flex-start; padding:7px 8px; border-radius:8px; border:1px solid transparent; }',
      '.skmgr-row:hover { background:rgba(127,127,127,.10); }',
      '.skmgr-row .b { font-weight:600; font-size:12.5px; cursor:pointer; }',
      '.skmgr-row .d { font-size:11.5px; opacity:.62; margin-top:2px; line-height:1.45; }',
      '.skmgr-row .acts { margin-left:auto; display:flex; gap:4px; opacity:.0; }',
      '.skmgr-row:hover .acts { opacity:.85; }',
      '.skmgr-mini { border:1px solid rgba(127,127,127,.3); background:transparent; color:inherit; border-radius:6px; font-size:11px; padding:1px 6px; cursor:pointer; }',
      '.skmgr-mini:hover { background:rgba(127,127,127,.14); }',
      '.skmgr-empty { opacity:.55; padding:18px; font-size:12px; text-align:center; }',
      '.skmgr-confirm { margin:8px 12px; padding:8px 10px; border:1px solid rgba(220,80,80,.4); border-radius:8px; background:rgba(220,80,80,.08); font-size:12px; }',
      '.skmgr-confirm .row { display:flex; gap:6px; margin-top:6px; flex-wrap:wrap; }',
      '.skmgr-guide { flex:1; overflow-y:auto; padding:8px 16px 16px; }',
      '.skmgr-guide pre { white-space:pre-wrap; word-break:break-word; font-family:inherit; font-size:12.5px; line-height:1.55; margin:0; }',
      '.skmgr-guide .meta { font-size:11px; opacity:.55; margin:2px 0 8px; word-break:break-all; }',
      '.skmgr-deleted-tag { color:#d05050; font-size:11px; opacity:.8; }',
      '.skmgr-overlay { position:fixed; inset:0; z-index:9999; pointer-events:auto; }',
      '.skmgr-overlay .backdrop { position:absolute; inset:0; background:rgba(0,0,0,.35); }',
      '.skmgr-panel { position:absolute; left:50%; transform:translateX(-50%); bottom:84px; width:min(880px,94vw); max-height:78vh; display:flex; flex-direction:column; background:Canvas; color:CanvasText; border:1px solid rgba(127,127,127,.45); border-radius:14px; box-shadow:0 18px 60px rgba(0,0,0,.45); overflow:hidden; }',
      '.skmgr-panel-head { display:flex; align-items:center; gap:10px; padding:10px 14px; border-bottom:1px solid rgba(127,127,127,.22); }',
      '.skmgr-panel-head .t { font-weight:650; font-size:13.5px; }',
      '.skmgr-panel-head .x { margin-left:auto; }',
      '.skmgr-panel-body { flex:1; display:flex; min-height:0; }',
      '.skmgr-col { flex:1; min-width:0; display:flex; flex-direction:column; min-height:0; border-right:1px solid rgba(127,127,127,.18); }',
      '.skmgr-col:last-child { border-right:none; }',
      '.skmgr-col-head { padding:8px 12px 4px; font-size:12px; font-weight:600; opacity:.85; }',
      '.skmgr-col-tools { display:flex; gap:6px; padding:0 10px 6px; align-items:center; }',
      '.skmgr-ws-now { margin:2px 10px 8px; padding:6px 10px; border:1px solid rgba(64,128,255,.38); background:rgba(64,128,255,.08); border-radius:8px; display:flex; flex-direction:column; gap:2px; }',
      '.skmgr-ws-now .t { font-size:12px; font-weight:650; }',
      '.skmgr-ws-now .p { font-size:11px; opacity:.78; word-break:break-all; line-height:1.4; }',
      '.skmgr-scroll { flex:1; overflow-y:auto; padding:0 8px 8px; }',
      '.skmgr-folder { display:flex; align-items:center; gap:6px; padding:5px 6px; border-radius:6px; cursor:pointer; font-size:12px; }',
      '.skmgr-folder:hover { background:rgba(127,127,127,.12); }',
      '.skmgr-folder .lbl { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }',
      '.skmgr-folder .cnt { font-size:10.5px; opacity:.55; }',
      '.skmgr-folder .cmp { font-size:10px; opacity:.6; width:10px; }',
      '.skmgr-skill { display:flex; align-items:center; gap:6px; padding:4px 6px 4px 22px; border-radius:6px; cursor:pointer; font-size:12px; }',
      '.skmgr-skill:hover { background:rgba(127,127,127,.10); }',
      '.skmgr-skill .lbl { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }',
      '.skmgr-file { display:flex; align-items:center; gap:6px; padding:3px 6px; border-radius:6px; cursor:pointer; font-size:11.5px; }',
      '.skmgr-file:hover { background:rgba(127,127,127,.10); }',
      '.skmgr-file .lbl { flex:1; min-width:0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; direction:rtl; text-align:left; }',
      '.skmgr-panel-foot { display:flex; align-items:center; gap:8px; padding:9px 14px; border-top:1px solid rgba(127,127,127,.22); flex-wrap:wrap; }',
      '.skmgr-foot-info { font-size:11.5px; opacity:.65; margin-right:auto; }',
      '.skmgr-preview { padding:8px 14px; border-top:1px solid rgba(127,127,127,.22); max-height:180px; overflow:auto; }',
      '.skmgr-preview pre { margin:0; white-space:pre-wrap; font-size:11.5px; line-height:1.5; }',
      '.skmgr-chip { display:inline-flex; align-items:center; gap:4px; border:1px solid rgba(127,127,127,.35); background:transparent; color:inherit; border-radius:999px; padding:1px 9px; font-size:11px; cursor:pointer; opacity:.72; height:22px; }',
      '.skmgr-chip:hover { opacity:1; background:rgba(127,127,127,.12); }',
      '.skmgr-chip.on { opacity:.95; border-color:rgba(64,128,255,.5); background:rgba(64,128,255,.12); }',
      '.skmgr-chip-wrap { display:flex; align-items:center; padding:2px 0; }',
    ].join('\n');

    /* ------------------------------------------------------------------ */
    /* tiny helpers                                                       */
    /* ------------------------------------------------------------------ */
    function api(method, path, body) {
      const opts = { method: method, headers: { accept: 'application/json' } };
      if (body !== undefined) {
        opts.headers['content-type'] = 'application/json';
        opts.body = JSON.stringify(body);
      }
      return fetch(path, opts).then(function (r) {
        return (r && r.json ? r.json() : null).then(function (data) { return data || {}; });
      });
    }

    function sessionIdOf(ctx, session) {
      if (session) {
        const direct = session.sessionId || session.id;
        if (typeof direct === 'string' && direct) return direct;
      }
      try {
        const snap = ctx.sessions.list.getSnapshot();
        const byId = snap.byId || {};
        const ids = Object.keys(byId);
        const main = ids.filter(function (id) { const r = byId[id]; return r && r.retainedBy && r.retainedBy.mainView > 0; });
        if (main.length === 1) return main[0];
      } catch (e) { /* non-fatal */ }
      return '';
    }

    function sessionCwdOf(ctx, sessionId) {
      try {
        const snap = ctx.sessions.list.getSnapshot();
        const row = (snap.byId || {})[sessionId];
        return row && typeof row.cwd === 'string' ? row.cwd : '';
      } catch (e) { return ''; }
    }

    let workspacesSvc = null;
    function workspaceListOf(ctx, sessionId) {
      const out = [];
      try {
        const wc = workspacesSvc || (ctx && ctx.workspaces);
        const snap = wc && wc.list && wc.list.getSnapshot ? wc.list.getSnapshot() : null;
        const items = (snap && snap.items) || [];
        items.forEach(function (it) {
          if (!it || typeof it.path !== 'string' || !it.path) return;
          out.push({
            id: String(it.workspaceId || it.path),
            title: String(it.title || it.path),
            path: it.path,
            sessionIds: Array.isArray(it.sessionIds) ? it.sessionIds : [],
          });
        });
      } catch (e) { /* non-fatal */ }
      const cwd = sessionCwdOf(ctx, sessionId);
      if (cwd && !out.some(function (w) { return w.path === cwd; })) {
        out.push({ id: 'cwd:' + cwd, title: '本会话工作目录', path: cwd, sessionIds: [sessionId] });
      }
      return out;
    }

    function shortPath(p) {
      const s = String(p || '');
      const parts = s.replace(/\\/g, '/').split('/');
      return parts[parts.length - 1] || s;
    }
    function wsOptionLabel(w) {
      return (w && w.title && w.title !== w.path) ? w.title : shortPath(w && w.path);
    }

    /* ------------------------------------------------------------------ */
    /* scope panel shared state (component-local store)                    */
    /* ------------------------------------------------------------------ */
    const scopeUi = { open: false, sessionId: '', listeners: new Set() };
    function scopeUiEmit() {
      scopeUi.listeners.forEach(function (fn) { try { fn(); } catch (e) { /* non-fatal */ } });
    }
    function openScopePanel(sessionId) {
      scopeUi.open = true;
      scopeUi.sessionId = sessionId || '';
      scopeUiEmit();
    }
    function closeScopePanel() {
      scopeUi.open = false;
      scopeUiEmit();
    }

    /* library cache shared by slash menu + panel */
    let libraryCache = null;
    let libraryValue = null;
    function loadLibrary(force) {
      if (!force && libraryCache) return libraryCache;
      libraryCache = api('GET', API + '/library')
        .then(function (d) { libraryValue = d && d.hasLibrary ? d : null; return libraryValue; })
        .catch(function () { libraryValue = null; return null; });
      return libraryCache;
    }
    function invalidateLibrary() { libraryCache = null; }

    /* ------------------------------------------------------------------ */
    /* main view: skill library manager                                    */
    /* ------------------------------------------------------------------ */
    function LibraryApp(ctx) {
      return function LibraryAppInner() {
        const [lib, setLib] = React.useState(null);
        const [busy, setBusy] = React.useState(true);
        const [msg, setMsg] = React.useState('');
        const [err, setErr] = React.useState('');
        const [q, setQ] = React.useState('');
        const [folder, setFolder] = React.useState('__all');
        const [guide, setGuide] = React.useState(null);
        const [guideBusy, setGuideBusy] = React.useState(false);
        const [pendingDelete, setPendingDelete] = React.useState(null);
        const [showDeleted, setShowDeleted] = React.useState(false);

        const refresh = React.useCallback(function (force) {
          setBusy(true); setErr('');
          const p = force ? api('POST', API + '/scan', {}) : api('GET', API + '/library');
          p.then(function (d) {
            if (d && d.folders) setLib(d); else setErr('返回数据异常');
            if (force) { invalidateLibrary(); setMsg('扫描完成：' + (d.stats ? d.stats.skills : 0) + ' 个技能，' + (d.stats ? d.stats.folders : 0) + ' 个文件夹'); }
          }).catch(function (e) { setErr('请求失败：' + e); }).finally(function () { setBusy(false); });
        }, []);

        React.useEffect(function () { refresh(false); }, []);

        const activeSkills = lib ? lib.skills : [];
        const folders = lib ? lib.folders : [];

        const filtered = React.useMemo(function () {
          let rows = activeSkills;
          if (folder !== '__all' && folder !== '__deleted') rows = rows.filter(function (s) { return s.folder === folder; });
          const query = q.trim().toLowerCase();
          if (query) {
            rows = rows.filter(function (s) {
              return (s.name + ' ' + (s.desc || '') + ' ' + (s.id || '')).toLowerCase().indexOf(query) >= 0;
            });
          }
          return rows;
        }, [activeSkills, folder, q]);

        const folderLabel = React.useMemo(function () {
          if (!folders.length) return '';
          if (folder === '__all') return '全部技能';
          if (folder === '__deleted') return '已删除';
          const f = folders.filter(function (x) { return x.id === folder; })[0];
          return f ? f.label : folder;
        }, [folders, folder]);

        function scan() { setShowDeleted(false); refresh(true); }

        function openGuide(id) {
          setGuideBusy(true); setGuide(null); setErr('');
          api('GET', API + '/guide?id=' + encodeURIComponent(id)).then(function (d) {
            if (d && d.content !== undefined) setGuide({ name: d.name, abs: d.abs, content: d.content });
            else setErr('读取指南失败');
          }).catch(function (e) { setErr('读取指南失败：' + e); }).finally(function () { setGuideBusy(false); });
        }

        function deleteNow(mode) {
          const p = pendingDelete;
          if (!p) return;
          setBusy(true); setErr(''); setMsg('');
          api('POST', API + '/delete', { ids: p.ids, folder: p.folder, mode: mode }).then(function (d) {
            if (d && d.library) setLib(d.library);
            invalidateLibrary();
            if (d && d.failed && d.failed.length) {
              setErr('部分未删除：' + d.failed.map(function (f) { return f.error; }).join('；'));
            } else {
              setMsg((mode === 'source' ? '已永久删除 ' : '已移出技能库 ') + (d.deleted ? d.deleted.length : 0) + ' 项（可在“已删除”中查看）');
            }
            if (d.deleted && d.deleted.length && guide && p.ids && p.ids.indexOf(guide.id) >= 0) setGuide(null);
            setPendingDelete(null);
          }).catch(function (e) { setErr('删除失败：' + e); }).finally(function () { setBusy(false); });
        }

        function restore(ids) {
          setBusy(true); setErr(''); setMsg('');
          api('POST', API + '/restore', { ids: ids }).then(function (d) {
            if (d && d.library) setLib(d.library);
            invalidateLibrary();
            setMsg('已恢复 ' + (d.restored ? d.restored.length : 0) + ' 项');
          }).catch(function (e) { setErr('恢复失败：' + e); }).finally(function () { setBusy(false); });
        }

        function restoreAll() {
          if (!lib) return;
          restore(lib.deleted.map(function (x) { return x.id; }));
        }

        if (!lib) {
          return h('div', { className: 'skmgr-app' },
            h('div', { className: 'skmgr-head' },
              h('div', { className: 'skmgr-title' }, '🧪 技能库', h('button', { className: 'skmgr-btn primary', disabled: busy, onClick: scan }, busy ? '扫描中…' : '扫描环境技能')),
              h('div', { className: 'skmgr-sub' }, '从 .agents / .workbuddy / DSH 内置与插件技能中识别全部 skills，按类别文件夹整理；可删除、可恢复、可预览。')),
            err ? h('div', { className: 'skmgr-msg err' }, err) : null,
            h('div', { className: 'skmgr-empty' }, busy ? '正在加载技能库…' : '还没有技能库索引。点击上方「扫描环境技能」建立索引。')
          );
        }

        const deletedRows = (lib.deleted || []);
        const inDeletedView = showDeleted || folder === '__deleted';

        return h('div', { className: 'skmgr-app' },
          h('div', { className: 'skmgr-head' },
            h('div', { className: 'skmgr-title' },
              '🧪 技能库',
              h('span', { style: { fontSize: 11, opacity: .55, fontWeight: 400 } }, (lib.stats ? lib.stats.folders : 0) + ' 个文件夹 · ' + (lib.stats ? lib.stats.skills : 0) + ' 个技能 · 已删除 ' + deletedRows.length),
              h('button', { className: 'skmgr-btn primary', style: { marginLeft: 'auto' }, disabled: busy, onClick: scan }, busy ? '扫描中…' : '重新扫描环境技能')),
            h('div', { className: 'skmgr-sub' }, '扫描时间 ' + (lib.scannedAt ? lib.scannedAt.replace('T', ' ').slice(0, 19) : '—') + '；删除默认只从技能库移除（可恢复），「永久删除源文件」会删除 .agents/.workbuddy 下的指南文件。')),
          msg ? h('div', { className: 'skmgr-msg' }, msg) : null,
          err ? h('div', { className: 'skmgr-msg err' }, err) : null,
          pendingDelete ? h('div', { className: 'skmgr-confirm' },
            h('div', null, '确认删除：' + pendingDelete.label + '（' + (pendingDelete.count || (pendingDelete.ids ? pendingDelete.ids.length : 0)) + ' 项）'),
            h('div', { className: 'row' },
              h('button', { className: 'skmgr-btn', onClick: function () { deleteNow('library'); } }, '仅移出技能库（可恢复）'),
              h('button', { className: 'skmgr-btn danger', onClick: function () { deleteNow('source'); } }, '永久删除源文件'),
              h('button', { className: 'skmgr-btn', onClick: function () { setPendingDelete(null); } }, '取消'))) : null,
          h('div', { className: 'skmgr-body' },
            h('div', { className: 'skmgr-side' },
              h('div', { className: 'skmgr-side-item' + (folder === '__all' && !inDeletedView ? ' on' : ''), onClick: function () { setFolder('__all'); setShowDeleted(false); } },
                h('span', null, '全部'), h('span', { className: 'skmgr-cnt' }, String(activeSkills.length)),
                h('button', { className: 'skmgr-mini', title: '删除该分类（仅库）', style: { marginLeft: 4 }, onClick: function (ev) { ev.stopPropagation(); setPendingDelete({ title: '全部', label: '全部技能', count: activeSkills.length, ids: activeSkills.map(function (s) { return s.id; }) }); } }, '🗑')),
              folders.map(function (f) {
                return h('div', { key: f.id, className: 'skmgr-side-item' + (folder === f.id && !inDeletedView ? ' on' : ''),
                  onClick: function () { setFolder(f.id); setShowDeleted(false); } },
                  h('span', { style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, f.label),
                  h('span', { className: 'skmgr-cnt' }, String(f.count)),
                  h('button', { className: 'skmgr-mini', title: '删除该文件夹（仅库）', style: { marginLeft: 4 },
                    onClick: function (ev) { ev.stopPropagation(); setPendingDelete({ title: f.label, label: f.label, count: f.count, folder: f.id }); } }, '🗑'));
              }),
              h('div', { className: 'skmgr-side-item' + (inDeletedView ? ' on' : ''), style: { marginTop: 8, borderTop: '1px solid rgba(127,127,127,.18)' },
                onClick: function () { setFolder('__deleted'); setShowDeleted(true); } },
                h('span', { style: { color: '#d05050' } }, '已删除'), h('span', { className: 'skmgr-cnt' }, String(deletedRows.length))),
              deletedRows.length ? h('button', { className: 'skmgr-mini', style: { margin: '4px 12px' }, onClick: restoreAll }, '全部恢复') : null),
            h('div', { className: 'skmgr-main' },
              h('div', { className: 'skmgr-toolbar' },
                h('div', { style: { fontWeight: 600, fontSize: 12.5 } }, folderLabel + ' · ' + (inDeletedView ? deletedRows.length : filtered.length) + ' 项'),
                h('input', { className: 'skmgr-input', placeholder: '按名称/描述/路径筛选…', value: q, onChange: function (ev) { setQ(ev.target.value); } }),
                h('button', { className: 'skmgr-btn', disabled: busy, onClick: function () { refresh(false); } }, '刷新')),
              inDeletedView ? h('div', { className: 'skmgr-list' },
                deletedRows.length === 0 ? h('div', { className: 'skmgr-empty' }, '没有已删除项') : null,
                deletedRows.map(function (row) {
                  const q2 = q.trim().toLowerCase();
                  if (q2 && (row.name + ' ' + row.folderLabel).toLowerCase().indexOf(q2) < 0) return null;
                  return h('div', { key: row.id, className: 'skmgr-row' },
                    h('div', { style: { flex: 1, minWidth: 0 } },
                      h('div', { className: 'b' }, row.name),
                      h('div', { className: 'd' }, row.folderLabel + ' · ' + (row.kind === 'guide' ? '指南' : '技能') + ' · ' + (row.abs || '')),
                      h('div', { className: 'd skmgr-deleted-tag' }, '已移出技能库')),
                    h('div', { style: { display: 'flex', gap: 6, alignItems: 'center' } },
                      h('button', { className: 'skmgr-btn', onClick: function () { restore([row.id]); } }, '恢复')));
                })) :
                guideBusy ? h('div', { className: 'skmgr-empty' }, '读取指南…') :
                guide ? h('div', { className: 'skmgr-guide' },
                  h('button', { className: 'skmgr-btn', onClick: function () { setGuide(null); } }, '← 返回列表'),
                  h('div', { style: { fontSize: 14, fontWeight: 650, margin: '10px 0 2px' } }, guide.name),
                  h('div', { className: 'meta' }, guide.abs),
                  h('pre', null, guide.content || '')) :
                h('div', { className: 'skmgr-list' },
                  filtered.length === 0 ? h('div', { className: 'skmgr-empty' }, '该分类下暂无技能，或筛选无结果') : null,
                  filtered.map(function (s) {
                    return h('div', { key: s.id, className: 'skmgr-row' },
                      h('div', { style: { flex: 1, minWidth: 0 } },
                        h('div', { className: 'b', onClick: function () { openGuide(s.id); } }, s.name),
                        h('div', { className: 'd' }, s.desc || '（无描述）')),
                      h('div', { className: 'acts' },
                        h('button', { className: 'skmgr-mini', onClick: function () { openGuide(s.id); } }, '📖 指南'),
                        h('button', { className: 'skmgr-mini', title: '删除', onClick: function () { setPendingDelete({ label: s.name, ids: [s.id], count: 1 }); } }, '🗑')));
                  }))
            )
          )
        );
      };
    }

    /* ------------------------------------------------------------------ */
    /* composer dock chip + scope overlay panel                            */
    /* ------------------------------------------------------------------ */
    function folderLabelFrom(lib, folderId) {
      if (lib && Array.isArray(lib.folders)) {
        const f = lib.folders.filter(function (x) { return x.id === folderId; })[0];
        if (f) return f.label;
      }
      return folderId;
    }

    function ComposerScopeChip(ctx) {
      return function ComposerScopeChipInner(props) {
        const sid = sessionIdOf(ctx, props && props.session);
        const [, force] = React.useReducer(function (x) { return x + 1; }, 0);
        const [scope, setScope] = React.useState(null);
        React.useEffect(function () {
          if (!sid) return undefined;
          let alive = true;
          function load() {
            api('GET', API + '/scope?session=' + encodeURIComponent(sid)).then(function (d) {
              if (alive) setScope(d && d.scope ? d.scope : null);
            }).catch(function () { /* non-fatal */ });
          }
          load();
          const fn = function () { load(); };
          scopeUi.listeners.add(fn);
          return function () { alive = false; scopeUi.listeners.delete(fn); };
        }, [sid]);
        if (!sid) return null;
        const skillCount = scope ? ((scope.folders ? scope.folders.length : 0) + (scope.skills ? scope.skills.length : 0)) : 0;
        const fileCount = scope && scope.files ? scope.files.length : 0;
        const label = !scope ? '🧩 技能作用域 · 未设置'
          : '🧩 技能作用域 · ' + skillCount + ' 组技能 / ' + fileCount + ' 文件';
        return h('div', { className: 'skmgr-chip-wrap' },
          h('button', { className: 'skmgr-chip' + (scope ? ' on' : ''), title: '为本会话选择技能文件夹/技能，并指定工作区与工作文件', onClick: function () { openScopePanel(sid); } }, label));
      };
    }

    function ScopePanelHost(ctx) {
      return function ScopePanelHostInner() {
        const [, force] = React.useReducer(function (x) { return x + 1; }, 0);
        React.useEffect(function () {
          const fn = function () { force(); };
          scopeUi.listeners.add(fn);
          return function () { scopeUi.listeners.delete(fn); };
        }, []);
        if (!scopeUi.open) return null;
        return h('div', { className: 'skmgr-overlay' },
          h('div', { className: 'backdrop', onClick: closeScopePanel }),
          h(ScopePanel, { key: scopeUi.sessionId, ctx: ctx, sessionId: scopeUi.sessionId }));
      };
    }

    function ScopePanel(props) {
      const ctx = props.ctx;
      const sessionId = props.sessionId;
      const [lib, setLib] = React.useState(null);
      const [scope, setScope] = React.useState(null);
      const [wsList, setWsList] = React.useState([]);
      const [wsPath, setWsPath] = React.useState('');
      const [wsTitle, setWsTitle] = React.useState('');
      const [files, setFiles] = React.useState([]);
      const [filesTruncated, setFilesTruncated] = React.useState(false);
      const [fileSel, setFileSel] = React.useState([]);
      const [fileQ, setFileQ] = React.useState('');
      const [foldersSel, setFoldersSel] = React.useState([]);
      const [skillsSel, setSkillsSel] = React.useState([]);
      const [expanded, setExpanded] = React.useState([]);
      const [skillQ, setSkillQ] = React.useState('');
      const [status, setStatus] = React.useState('');
      const [err, setErr] = React.useState('');
      const [busy, setBusy] = React.useState(false);
      const [showPreview, setShowPreview] = React.useState(false);

      function loadFiles(path) {
        if (!path) { setFiles([]); setFilesTruncated(false); return; }
        api('GET', API + '/files?root=' + encodeURIComponent(path)).then(function (d) {
          if (d && d.files) { setFiles(d.files); setFilesTruncated(!!d.truncated); }
          else { setFiles([]); setFilesTruncated(false); setErr((d && d.error && d.error.message) || '文件列表读取失败'); }
        }).catch(function (e) { setFiles([]); setErr('文件列表读取失败：' + e); });
      }

      React.useEffect(function () {
        let alive = true;
        const ws = workspaceListOf(ctx, sessionId);
        setWsList(ws);
        Promise.all([loadLibrary(), api('GET', API + '/scope?session=' + encodeURIComponent(sessionId))]).then(function (res) {
          if (!alive) return;
          const libData = res[0]; const scopeData = res[1];
          if (libData) setLib(libData);
          const sc = scopeData && scopeData.scope ? scopeData.scope : null;
          setScope(sc);
          if (sc) {
            setFoldersSel(Array.isArray(sc.folders) ? sc.folders.slice() : []);
            setSkillsSel(Array.isArray(sc.skills) ? sc.skills : []);
            setFileSel(Array.isArray(sc.files) ? sc.files.slice() : []);
          }
          let chosen = null;
          if (sc && sc.workspace && sc.workspace.path) {
            chosen = ws.filter(function (w) { return w.path === sc.workspace.path; })[0] ||
              { id: 'scope:' + sc.workspace.path, title: sc.workspace.title || sc.workspace.path, path: sc.workspace.path, sessionIds: [] };
            setWsPath(sc.workspace.path); setWsTitle(sc.workspace.title || sc.workspace.path);
          } else {
            chosen = ws.filter(function (w) { return Array.isArray(w.sessionIds) && w.sessionIds.indexOf(sessionId) >= 0; })[0] || ws[0] || null;
            if (chosen) { setWsPath(chosen.path); setWsTitle(chosen.title); }
          }
          if (chosen) loadFiles(chosen.path);
        }).catch(function (e) { if (alive) setErr('初始化失败：' + e); });
        return function () { alive = false; };
      }, []);

      function toggle(arr, setArr, value) {
        const next = arr.slice();
        const at = next.indexOf(value);
        if (at >= 0) next.splice(at, 1); else next.push(value);
        setArr(next);
      }
      function toggleFolder(id) {
        if (foldersSel.indexOf(id) >= 0) { setFoldersSel(foldersSel.filter(function (x) { return x !== id; })); return; }
        setFoldersSel(foldersSel.concat([id]));
      }
      function toggleSkill(id) { toggle(skillsSel, setSkillsSel, id); }

      const visibleSkills = React.useMemo(function () {
        if (!lib) return [];
        const q = skillQ.trim().toLowerCase();
        if (q) {
          return lib.skills.filter(function (s) { return (s.name + ' ' + (s.desc || '')).toLowerCase().indexOf(q) >= 0; });
        }
        if (expanded.length) {
          return lib.skills.filter(function (s) { return expanded.indexOf(s.folder) >= 0; });
        }
        return [];
      }, [lib, skillQ, expanded]);

      const filteredFiles = React.useMemo(function () {
        const q = fileQ.trim().toLowerCase();
        const rows = q ? files.filter(function (f) { return String(f.rel).toLowerCase().indexOf(q) >= 0; }) : files;
        return rows.slice(0, 300);
      }, [files, fileQ]);

      const selectedSkillCount = React.useMemo(function () {
        if (!lib) return 0;
        const seen = new Set();
        lib.skills.forEach(function (s) {
          if (foldersSel.indexOf(s.folder) >= 0 || skillsSel.indexOf(s.id) >= 0) seen.add(s.id);
        });
        return seen.size;
      }, [lib, foldersSel, skillsSel]);

      function apply() {
        if (!sessionId) { setErr('未识别当前会话'); return; }
        setBusy(true); setErr(''); setStatus('');
        api('POST', API + '/scope', {
          session: sessionId, action: 'set',
          workspace: wsPath ? { path: wsPath, title: wsTitle } : null,
          files: fileSel, folders: foldersSel, skills: skillsSel,
        }).then(function (d) {
          if (d && d.error) { setErr(d.error.message || '应用失败'); return; }
          scopeUiEmit();
          setStatus('已应用：' + selectedSkillCount + ' 个技能 / ' + fileSel.length + ' 个工作文件');
        }).catch(function (e) { setErr('应用失败：' + e); }).finally(function () { setBusy(false); });
      }

      function clear() {
        setBusy(true); setErr(''); setStatus('');
        api('POST', API + '/scope', { session: sessionId, action: 'clear' }).then(function () {
          setFoldersSel([]); setSkillsSel([]); setFileSel([]);
          setStatus('已清除本会话技能作用域');
          scopeUiEmit();
        }).catch(function (e) { setErr('清除失败：' + e); }).finally(function () { setBusy(false); });
      }

      function preview() {
        setShowPreview(true); setErr(''); setStatus('');
        api('GET', API + '/preview?session=' + encodeURIComponent(sessionId)).then(function (d) {
          if (d && typeof d.text === 'string') setStatus(d.text || '（当前无内容，先应用选择）');
          else setErr('预览失败');
        }).catch(function (e) { setErr('预览失败：' + e); });
      }

      function panelDelete(idsToDelete, folderId, label) {
        api('POST', API + '/delete', { ids: idsToDelete || [], folder: folderId || '', mode: 'library' }).then(function (d) {
          if (d && d.library) {
            setLib(d.library); invalidateLibrary();
            if (d.failed && d.failed.length) setErr('删除失败：' + d.failed.map(function (f) { return f.error; }).join('；'));
          }
        }).catch(function (e) { setErr('删除失败：' + e); });
      }

      if (!sessionId) {
        return h('div', { className: 'skmgr-panel' }, h('div', { className: 'skmgr-empty' }, '未识别当前会话，无法绑定技能作用域'));
      }

      const groupedForFolder = {};
      if (lib) lib.skills.forEach(function (s) { if (!groupedForFolder[s.folder]) groupedForFolder[s.folder] = []; groupedForFolder[s.folder].push(s); });

      return h('div', { className: 'skmgr-panel' },
        h('div', { className: 'skmgr-panel-head' },
          h('span', { className: 't' }, '🧩 技能作用域'),
          h('span', { style: { fontSize: 11, opacity: .6 } }, '会话 ' + sessionId.slice(0, 10) + '…'),
          h('button', { className: 'skmgr-btn x', onClick: closeScopePanel }, '关闭')),
        h('div', { className: 'skmgr-panel-body' },
          h('div', { className: 'skmgr-col' },
            h('div', { className: 'skmgr-col-head' }, '① 选择技能（可整文件夹或单选）'),
            h('div', { className: 'skmgr-col-tools' },
              h('input', { className: 'skmgr-input', placeholder: '搜索技能名/描述…', value: skillQ, onChange: function (ev) { setSkillQ(ev.target.value); } }),
              h('button', { className: 'skmgr-btn', title: '刷新技能库', onClick: function () { loadLibrary(true).then(function (d) { if (d) setLib(d); }); } }, '↻')),
            h('div', { className: 'skmgr-scroll' },
              !lib ? h('div', { className: 'skmgr-empty' }, '加载技能库…') : null,
              lib && skillQ.trim() ? visibleSkills.slice(0, 250).map(function (s) {
                return h('div', { key: s.id, className: 'skmgr-skill' },
                  h('input', { type: 'checkbox', checked: skillsSel.indexOf(s.id) >= 0, onChange: function () { toggleSkill(s.id); } }),
                  h('span', { className: 'lbl', title: s.desc || '' }, s.name),
                  h('span', { className: 'cnt', style: { fontSize: 10.5, opacity: .5 } }, folderLabelFrom(lib, s.folder)));
              }) : null,
              lib && !skillQ.trim() ? lib.folders.map(function (f) {
                const open = expanded.indexOf(f.id) >= 0;
                return h(React.Fragment, { key: f.id },
                  h('div', { className: 'skmgr-folder' },
                    h('span', { className: 'cmp' }, open ? '▾' : '▸'),
                    h('input', { type: 'checkbox', checked: foldersSel.indexOf(f.id) >= 0, onClick: function (ev) { ev.stopPropagation(); }, onChange: function () { toggleFolder(f.id); } }),
                    h('span', { className: 'lbl', title: f.label, onClick: function () { toggle(expanded, setExpanded, f.id); } }, f.label),
                    h('span', { className: 'cnt' }, String(f.count)),
                    h('button', { className: 'skmgr-mini', title: '删除该文件夹（仅库）', onClick: function (ev) { ev.stopPropagation(); panelDelete(null, f.id, f.label); } }, '🗑')),
                  open ? (groupedForFolder[f.id] || []).map(function (s) {
                    return h('div', { key: s.id, className: 'skmgr-skill' },
                      h('input', { type: 'checkbox', checked: skillsSel.indexOf(s.id) >= 0 || foldersSel.indexOf(s.folder) >= 0, disabled: foldersSel.indexOf(s.folder) >= 0, onChange: function () { toggleSkill(s.id); } }),
                      h('span', { className: 'lbl', title: s.desc || '' }, s.name),
                      h('button', { className: 'skmgr-mini', title: '删除', onClick: function (ev) { ev.stopPropagation(); panelDelete([s.id], '', s.name); } }, '🗑'));
                  }) : null);
              }) : null)),
          h('div', { className: 'skmgr-col' },
            h('div', { className: 'skmgr-col-head' }, '② 指定工作区'),
            h('div', { className: 'skmgr-col-tools' },
              h('select', { className: 'skmgr-input', title: wsPath || '不绑定工作区', value: wsPath,
                onChange: function (ev) {
                  const path = ev.target.value;
                  const w = wsList.filter(function (x) { return x.path === path; })[0];
                  setWsPath(path); setWsTitle(w ? w.title : path);
                  setFileSel([]); setFileQ(''); loadFiles(path);
                } },
                h('option', { value: '' }, '（不绑定工作区）'),
                wsList.map(function (w) { return h('option', { key: w.id, value: w.path, title: w.path }, wsOptionLabel(w)); })),
              h('button', { className: 'skmgr-btn', onClick: function () { loadFiles(wsPath); } }, '↻')),
            h('div', { className: 'skmgr-ws-now' },
              wsPath
                ? [h('div', { className: 't' }, '当前工作区：' + (wsTitle && wsTitle !== wsPath ? wsTitle : shortPath(wsPath))),
                   h('div', { className: 'p', title: wsPath }, wsPath)]
                : h('div', { className: 'p' }, '未绑定工作区：技能将作用于整个会话')),
            h('div', { className: 'skmgr-col-head' }, '③ 选择工作文件（可多选）'),
            h('div', { className: 'skmgr-col-tools' },
              h('input', { className: 'skmgr-input', placeholder: '按相对路径筛选…', value: fileQ, onChange: function (ev) { setFileQ(ev.target.value); } }),
              h('span', { style: { fontSize: 11, opacity: .6 } }, fileSel.length + ' 已选')),
            h('div', { className: 'skmgr-scroll' },
              !wsPath ? h('div', { className: 'skmgr-empty' }, '先选择工作区') : null,
              wsPath && !files.length ? h('div', { className: 'skmgr-empty' }, '（无文件或无法读取）') : null,
              wsPath && files.length ? filteredFiles.map(function (f) {
                const rel = String(f.rel);
                return h('label', { key: rel, className: 'skmgr-file' },
                  h('input', { type: 'checkbox', checked: fileSel.indexOf(rel) >= 0, onChange: function () { toggle(fileSel, setFileSel, rel); } }),
                  h('span', { className: 'lbl', title: rel }, rel));
              }) : null,
              filesTruncated ? h('div', { className: 'skmgr-empty' }, '文件过多，仅列出前 4000 个；可用筛选缩小范围') : null))
        ),
        showPreview && status ? h('div', { className: 'skmgr-preview' }, h('pre', null, status)) : null,
        err ? h('div', { className: 'skmgr-msg err' }, err) : null,
        !showPreview && status ? h('div', { className: 'skmgr-msg' }, status) : null,
        h('div', { className: 'skmgr-panel-foot' },
          h('span', { className: 'skmgr-foot-info' }, '已选 ' + selectedSkillCount + ' 个技能 · ' + fileSel.length + ' 个工作文件' + (wsPath ? ' · 工作区 ' + wsTitle : '')),
          h('button', { className: 'skmgr-btn', disabled: busy, onClick: preview }, '预览注入内容'),
          h('button', { className: 'skmgr-btn', disabled: busy, onClick: clear }, '清除'),
          h('button', { className: 'skmgr-btn primary', disabled: busy, onClick: apply }, busy ? '应用中…' : '应用到本会话')));
    }

    /* ------------------------------------------------------------------ */
    /* slash menu source                                                   */
    /* ------------------------------------------------------------------ */
    function rankItems(items, rawQuery) {
      const query = String(rawQuery || '').toLowerCase().trim();
      if (!query) return items;
      const hits = [];
      items.forEach(function (item, index) {
        const keys = [item.name, item.label].filter(Boolean).map(function (k) { return String(k).toLowerCase(); });
        let prefix = false; let score = -1;
        for (let i = 0; i < keys.length; i++) {
          const at = keys[i].indexOf(query);
          if (at < 0) continue;
          if (at === 0) prefix = true;
          score = Math.max(score, at === 0 ? 100 - Math.min(keys[i].length, 60) : 60 - Math.min(at, 50));
        }
        if (score >= 0) hits.push({ item: item, index: index, prefix: prefix, score: score });
      });
      hits.sort(function (a, b) { return Number(b.prefix) - Number(a.prefix) || b.score - a.score || a.index - b.index; });
      return hits.map(function (x) { return x.item; });
    }

    function directiveForSkill(lib, s) {
      const label = folderLabelFrom(lib, s.folder);
      const head = s.dshSkill ? '/' + s.dshSkill + ' ' : '';
      return head + '使用技能「' + s.name + '」（' + label + '）处理，先读取并遵循 ' + (s.abs || '（内置技能指南）') + ' ';
    }

    function buildSource(ctx) {
      const source = {
        trigger: '/', name: 'skmgr', order: 4, showGroupTitle: true,
        async candidates(session, req) {
          const query = (req && req.query) || '';
          const signal = req && req.signal;
          try {
            const sid = sessionIdOf(ctx, session);
            if (ctx.sessions && ctx.sessions.subagentAddress && ctx.sessions.subagentAddress(sid) !== undefined) return [];
          } catch (e) { /* non-fatal */ }
          const lib = await loadLibrary();
          if (signal && signal.aborted) return [];
          const items = [{
            name: '技能作用域', label: '技能作用域面板',
            description: '打开选择界面：按文件夹/技能选择，并指定工作区与工作文件（作用于当前会话）',
            kind: 'panel', section: '技能库',
          }];
          if (lib) {
            lib.folders.forEach(function (f) {
              items.push({ name: f.label, label: f.label, description: '📁 文件夹 · ' + f.count + ' 个技能（打开面板可整选）', kind: 'panel', section: '技能库 · 文件夹' });
            });
            lib.skills.forEach(function (s) {
              items.push({
                name: s.name, label: s.name, description: '[' + folderLabelFrom(lib, s.folder) + '] ' + (s.desc || ''),
                kind: 'skill', id: s.id, abs: s.abs, dshSkill: s.dshSkill, folder: s.folder,
                section: '技能库 · ' + folderLabelFrom(lib, s.folder),
              });
            });
          }
          return rankItems(items, query).slice(0, 30);
        },
        warm(session) {
          const sid = sessionIdOf(ctx, session);
          try { if (ctx.sessions && ctx.sessions.subagentAddress && ctx.sessions.subagentAddress(sid) !== undefined) return; } catch (e) { /* non-fatal */ }
          loadLibrary().catch(function () { /* non-fatal */ });
        },
        onPick(pick) {
          const candidate = pick && pick.candidate;
          const session = pick && pick.session;
          if (!candidate) return undefined;
          if (candidate.kind === 'panel') {
            openScopePanel(sessionIdOf(ctx, session));
            return undefined;
          }
          return { text: directiveForSkill(libraryValue, candidate) };
        },
      };
      return source;
    }

    /* ------------------------------------------------------------------ */
    function apply(ctx) {
      ctx.effect(function () {
        const tag = document.createElement('style');
        tag.dataset.plugin = PKG;
        tag.textContent = CSS;
        document.head.append(tag);
        return function () { tag.remove(); };
      }, PKG + ': styles');

      ctx.slots.inject('sidebar.panellist', function () {
        return ctx.slots.register({
          name: 'sidebar.panellist', id: 'skill-manager', order: 22,
          label: function () { return '技能库'; },
        }, function () { return h('span', { style: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center' } }, '🧪'); });
      });

      try {
        ctx.slots.inject('main', function () {
          return ctx.slots.register({ name: 'main', key: 'skill-manager' }, LibraryApp(ctx));
        });
      } catch (e) { /* non-fatal */ }

      try {
        ctx.slots.inject('conversation.composer.dock', function () {
          return ctx.slots.register({ name: 'conversation.composer.dock', id: 'skill-manager-scope', order: 6 }, ComposerScopeChip(ctx));
        });
      } catch (e) { /* non-fatal */ }

      try {
        ctx.slots.inject('shell.overlay', function () {
          return ctx.slots.register({ name: 'shell.overlay', id: 'skill-manager-scope-panel', order: 60 }, ScopePanelHost(ctx));
        });
      } catch (e) { /* non-fatal */ }

      ctx.inject(['workspaces'], function (scope) {
        scope.effect(function () {
          workspacesSvc = scope.workspaces || null;
          return function () { workspacesSvc = null; };
        }, PKG + ': workspaces');
      });

      ctx.inject(['inputTriggers'], function (scope) {
        scope.effect(function () {
          const unregister = scope.inputTriggers.registerSource(buildSource(ctx));
          return function () { unregister(); };
        }, PKG + ': composer source');
      });
    }

    return { inject: ['slots', 'sessions'], apply: apply };
  },
});
