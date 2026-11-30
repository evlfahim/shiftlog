const $ = (s) => document.querySelector(s);
const api = async (path, opts = {}) => {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json', ...(opts.headers || {}) },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (!res.ok) {
    let msg = res.statusText;
    try { const j = await res.json(); msg = j.error || msg; } catch {}
    throw new Error(msg);
  }
  if (res.status === 204) return null;
  const ct = res.headers.get('content-type') || '';
  return ct.includes('application/json') ? res.json() : res.text();
};

const fmtDur = (min) => {
  if (min == null) return '—';
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
};
const fmtDate = (iso) => iso ? new Date(iso).toLocaleString([], { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' }) : '';
const todayISO = () => new Date().toISOString().slice(0, 10);
const fmtTime = (d) => d.toLocaleTimeString([], { hour:'2-digit', minute:'2-digit', second:'2-digit' });

// theme
const themeBtn = $('#theme-toggle');
const applyTheme = (t) => { document.documentElement.dataset.theme = t; localStorage.setItem('shiftlog-theme', t); themeBtn.textContent = t === 'dark' ? '☀️' : '🌙'; };
applyTheme(localStorage.getItem('shiftlog-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));
themeBtn.onclick = () => applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');

// state
let tasks = [], sessions = [], notes = [], weekOffset = 0;

async function refreshAll() {
  await Promise.all([loadTasks(), loadSessions(), loadNotes()]);
  renderCalendar();
}

// ---- tasks ----
async function loadTasks() {
  tasks = await api('/tasks');
  renderTasks();
  renderTaskSelect();
}
function renderTasks() {
  const el = $('#tasks-list');
  el.innerHTML = '';
  if (!tasks.length) { el.innerHTML = '<p class="muted">No tasks yet.</p>'; return; }
  for (const t of tasks) {
    const div = document.createElement('div');
    div.className = 'item';
    div.innerHTML = `
      <div class="item-row">
        <div>
          <div class="item-title">${escapeHtml(t.title)}</div>
          <div class="item-meta">${t.due_date ? 'Due ' + t.due_date : 'No due date'}</div>
        </div>
        <span class="badge ${t.status}">${t.status.replace('_',' ')}</span>
        ${t.overdue ? '<span class="badge overdue">overdue</span>' : ''}
      </div>
      <div class="item-actions">
        ${t.status !== 'in_progress' ? `<button class="secondary" data-act="start" data-id="${t.id}">Start</button>` : ''}
        ${t.status !== 'done' ? `<button class="secondary" data-act="done" data-id="${t.id}">Done</button>` : ''}
        <button class="danger" data-act="del" data-id="${t.id}">Delete</button>
      </div>`;
    el.appendChild(div);
  }
}
$('#tasks-list').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-act]');
  if (!btn) return;
  const id = Number(btn.dataset.id);
  const act = btn.dataset.act;
  if (act === 'start') await api(`/tasks/${id}`, { method:'PATCH', body:{ status:'in_progress' } });
  if (act === 'done') await api(`/tasks/${id}`, { method:'PATCH', body:{ status:'done' } });
  if (act === 'del') await api(`/tasks/${id}`, { method:'DELETE' });
  await loadTasks();
});
$('#task-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = $('#task-title').value.trim();
  if (!title) return;
  await api('/tasks', { method:'POST', body:{ title, due_date: $('#task-due').value || null } });
  $('#task-title').value = ''; $('#task-due').value = '';
  await loadTasks();
});
function renderTaskSelect() {
  const sel = $('#session-task');
  const cur = sel.value;
  sel.innerHTML = '<option value="">— no task —</option>' + tasks.filter(t => t.status !== 'done').map(t => `<option value="${t.id}">${escapeHtml(t.title)}</option>`).join('');
  sel.value = cur;
}

// ---- sessions ----
async function loadSessions() {
  sessions = await api('/sessions');
  renderSessions();
  renderCalendar();
}
function renderSessions() {
  const open = sessions.find(s => !s.ended_at);
  const el = $('#active-session');
  if (open) {
    el.innerHTML = `<div class="muted">Running: ${escapeHtml(open.title)}</div><div class="elapsed" id="elapsed">--:--:--</div><button id="stop-btn">Stop</button>`;
    $('#stop-btn').onclick = async () => { await api(`/sessions/${open.id}/stop`, { method:'POST', body:{} }); await loadSessions(); };
    tickElapsed(open);
  } else {
    el.innerHTML = '<div class="muted">No active session. Start one above.</div>';
  }
  const list = $('#sessions-list');
  list.innerHTML = '';
  for (const s of sessions.slice(0, 8)) {
    const div = document.createElement('div');
    div.className = 'item';
    div.innerHTML = `<div class="item-row"><div><div class="item-title">${escapeHtml(s.title)}</div><div class="item-meta">${fmtDate(s.started_at)} · ${fmtDur(s.duration_minutes)}</div></div><button class="danger" data-id="${s.id}">✕</button></div>`;
    list.appendChild(div);
  }
}
$('#sessions-list').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-id]');
  if (!btn) return;
  await api(`/sessions/${btn.dataset.id}`, { method:'DELETE' });
  await loadSessions();
});
let elapsedTimer = null;
function tickElapsed(s) {
  if (elapsedTimer) clearInterval(elapsedTimer);
  const el = $('#elapsed');
  if (!el) return;
  const started = new Date(s.started_at).getTime();
  const update = () => {
    const ms = Date.now() - started;
    const h = Math.floor(ms/3600000), m = Math.floor(ms%3600000/60000), sec = Math.floor(ms%60000/1000);
    el.textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;
  };
  update();
  elapsedTimer = setInterval(update, 1000);
}
$('#start-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = $('#session-title').value.trim();
  if (!title) return;
  const task_id = $('#session-task').value ? Number($('#session-task').value) : null;
  await api('/sessions', { method:'POST', body:{ title, task_id } });
  $('#session-title').value = '';
  await loadSessions();
});
$('#manual-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = $('#manual-title').value.trim();
  const start = $('#manual-start').value, end = $('#manual-end').value;
  if (!title || !start || !end) return;
  await api('/sessions/manual', { method:'POST', body:{ title, started_at: new Date(start).toISOString(), ended_at: new Date(end).toISOString() } });
  $('#manual-title').value = ''; $('#manual-start').value = ''; $('#manual-end').value = '';
  await loadSessions();
});

// ---- calendar ----
function weekRange(offset) {
  const d = new Date();
  const day = (d.getDay() + 6) % 7; // Monday=0
  d.setDate(d.getDate() - day + offset * 7);
  d.setHours(0,0,0,0);
  const days = [];
  for (let i = 0; i < 7; i++) { const x = new Date(d); x.setDate(d.getDate() + i); days.push(x); }
  return days;
}
function renderCalendar() {
  const days = weekRange(weekOffset);
  const label = `${days[0].toLocaleDateString([], { month:'short', day:'numeric' })} – ${days[6].toLocaleDateString([], { month:'short', day:'numeric', year:'numeric' })}`;
  $('#week-label').textContent = label;
  const grid = $('#week-grid');
  grid.innerHTML = '';
  const today = todayISO();
  for (const d of days) {
    const key = d.toISOString().slice(0,10);
    const cell = document.createElement('div');
    cell.className = 'day' + (key === today ? ' today' : '');
    const daySessions = sessions.filter(s => s.started_at.slice(0,10) === key);
    const dayTasks = tasks.filter(t => t.due_date === key);
    cell.innerHTML = `<h4>${d.toLocaleDateString([], { weekday:'short', day:'numeric' })}</h4>`;
    for (const s of daySessions) {
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.textContent = `⏱ ${s.title}`;
      dot.title = `${s.title} · ${fmtDur(s.duration_minutes)}`;
      cell.appendChild(dot);
    }
    for (const t of dayTasks) {
      const dot = document.createElement('span');
      dot.className = 'dot';
      dot.textContent = `✓ ${t.title}`;
      dot.title = `Task due: ${t.title}`;
      cell.appendChild(dot);
    }
    grid.appendChild(cell);
  }
}
$('#week-prev').onclick = () => { weekOffset--; renderCalendar(); };
$('#week-next').onclick = () => { weekOffset++; renderCalendar(); };

// ---- notes ----
async function loadNotes() {
  notes = await api('/notes');
  renderNotes();
}
function renderNotes() {
  const el = $('#notes-list');
  el.innerHTML = '';
  if (!notes.length) { el.innerHTML = '<p class="muted">No notes yet.</p>'; return; }
  for (const n of notes) {
    const div = document.createElement('div');
    div.className = 'item';
    div.innerHTML = `<div class="item-row"><div class="item-title">${escapeHtml(n.title)}</div><button class="danger" data-id="${n.id}">✕</button></div>`;
    div.querySelector('.item-title').style.cursor = 'pointer';
    div.querySelector('.item-title').onclick = () => openNote(n.id);
    el.appendChild(div);
  }
}
$('#notes-list').addEventListener('click', async (e) => {
  const btn = e.target.closest('button[data-id]');
  if (!btn) return;
  await api(`/notes/${btn.dataset.id}`, { method:'DELETE' });
  await loadNotes();
});
$('#note-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = $('#note-title').value.trim();
  if (!title) return;
  const n = await api('/notes', { method:'POST', body:{ title, content:'' } });
  $('#note-title').value = '';
  await loadNotes();
  openNote(n.id);
});
async function openNote(id) {
  const n = await api(`/notes/${id}`);
  const content = await api(`/notes/${id}`); // getNote returns metadata; fetch content via read
  // readNote endpoint: use GET /notes/:id which returns note; content via /notes/:id/content? fallback: use list
  $('#note-editor-title').textContent = n.title;
  $('#note-content').value = n.content ?? '';
  $('#note-editor').dataset.id = id;
  $('#note-editor').classList.remove('hidden');
}
$('#note-save').onclick = async () => {
  const id = $('#note-editor').dataset.id;
  await api(`/notes/${id}`, { method:'PUT', body:{ content: $('#note-content').value } });
  $('#note-editor').classList.add('hidden');
  await loadNotes();
};
$('#note-close').onclick = () => $('#note-editor').classList.add('hidden');

// ---- export ----
$('#export-md').onclick = () => downloadExport('md');
$('#export-csv').onclick = () => downloadExport('csv');
function weekStartISO() {
  const days = weekRange(weekOffset);
  return days[0].toISOString().slice(0, 10);
}
async function downloadExport(format) {
  const btn = $(format === 'csv' ? '#export-csv' : '#export-md');
  const orig = btn.textContent;
  btn.disabled = true; btn.textContent = 'Exporting…';
  try {
    const date = weekStartISO();
    const res = await fetch(`/export/week?format=${format}&date=${date}`);
    if (!res.ok) throw new Error('Export failed: ' + res.status);
    const text = await res.text();
    const blob = new Blob([text], { type: format === 'csv' ? 'text/csv' : 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `shiftlog-week-${date}.${format === 'csv' ? 'csv' : 'md'}`;
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(a.href);
    showExportStatus(`Exported ${format.toUpperCase()} for week of ${date} (${text.length} bytes)`);
  } catch (err) {
    showExportStatus('Export failed: ' + err.message, true);
  } finally {
    btn.disabled = false; btn.textContent = orig;
  }
}
let statusTimer = null;
function showExportStatus(msg, isError = false) {
  const el = $('#export-status');
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('error', isError);
  el.classList.remove('hidden');
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => el.classList.add('hidden'), 6000);
}

function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }

refreshAll().catch(err => console.error(err));
