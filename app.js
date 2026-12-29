/* CaseVault front-end logic — talks to the five REST endpoints + the SAS function.
   Aligned with the final CW1: multipart upload, fileLocator, soft delete, audit rows. */

const CFG = window.CASEVAULT_CONFIG;
let currentDoc = null;

/* ---------- helpers ---------- */
function $(id){ return document.getElementById(id); }

/* Single-item URLs: config may hold a full template with {id}, or a plain base. */
// Logic App 端点：id 走 query 参数（新版设计器 Relative path 不能填 files/{id}）
function appUrl(template, id){
  if (!template) throw new Error('endpoint not configured');
  return withQuery(template, 'id', id);
}

// Function 路由 sas/{fileId}：id 走路径，保留占位符替换与路径追加
function urlFor(template, id){
  if (!template) throw new Error('endpoint not configured');
  if (template.indexOf('{id}') >= 0) return template.replace(/\{id\}/g, encodeURIComponent(id));
  return template.replace(/\/$/, '') + '/' + encodeURIComponent(id);
}

function withQuery(url, key, value){
  return url + (url.indexOf('?') >= 0 ? '&' : '?') + key + '=' + encodeURIComponent(value);
}

function showView(name){
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  $('view-' + name).classList.add('active');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toast(msg, isError){
  const el = $('toast');
  el.textContent = msg;
  el.className = 'toast show' + (isError ? ' err' : '');
  clearTimeout(el._t);
  el._t = setTimeout(() => { el.className = 'toast'; }, 3600);
}

function fmtSize(bytes){
  if (!bytes && bytes !== 0) return '—';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return mb.toFixed(1) + ' MB';
  return Math.round(bytes / 1024) + ' KB';
}

function fmtDate(iso){
  if (!iso) return '—';
  return String(iso).slice(0, 10);
}

function fileKind(contentType){
  if (!contentType) return 'File';
  if (contentType.includes('pdf')) return 'PDF';
  if (contentType.startsWith('audio')) return 'Audio';
  if (contentType.startsWith('video')) return 'Video';
  if (contentType.startsWith('image')) return 'Image';
  if (contentType.includes('word')) return 'Document';
  return 'File';
}

/* ---------- list (RAI: GET /files?caseId=) ---------- */
async function loadFiles(){
  const body = $('fileBody');
  body.innerHTML = '<tr><td colspan="7" class="empty">Loading…</td></tr>';
  try {
    const res = await fetch(withQuery(CFG.listUrl, 'caseId', CFG.caseId));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    let docs = await res.json();
    if (docs && docs.Documents) docs = docs.Documents;   // Logic App wrapper
    if (docs && docs.value) docs = docs.value;           // Cosmos V5 query returns { value: [...] }
    if (!Array.isArray(docs)) docs = [];
    renderFiles(docs);
  } catch (e) {
    body.innerHTML = '<tr><td colspan="7" class="empty">Could not load files — ' + e.message + '</td></tr>';
    toast('Load failed: ' + e.message, true);
  }
}

function renderFiles(docs){
  const body = $('fileBody');
  const q = ($('search').value || '').toLowerCase().trim();
  const shown = docs
    .filter(d => d.status !== 'deleted')
    .filter(d => {
      if (!q) return true;
      return (d.fileName || '').toLowerCase().includes(q) ||
             (d.caseId || '').toLowerCase().includes(q);
    });
  $('count').textContent = shown.length + ' file' + (shown.length === 1 ? '' : 's');

  if (!shown.length){
    body.innerHTML = '<tr><td colspan="7" class="empty">No files yet. Upload one to begin.</td></tr>';
    return;
  }
  body.innerHTML = '';
  shown.forEach(d => {
    const tr = document.createElement('tr');
    tr.innerHTML =
      '<td class="file-name">' + (d.fileName || '—') + '</td>' +
      '<td>' + (d.caseId || '—') + '</td>' +
      '<td>' + fileKind(d.contentType) + '</td>' +
      '<td>' + fmtSize(d.sizeBytes) + '</td>' +
      '<td>' + (d.userName || '—') + ' <span class="muted">' + (d.userId || '') + '</span></td>' +
      '<td>' + (d.status || 'sealed') + '</td>' +
      '<td>' + fmtDate(d.retentionUntil) + '</td>';
    tr.addEventListener('click', () => openDetail(d));
    body.appendChild(tr);
  });
}

/* ---------- detail ---------- */
function openDetail(doc){
  currentDoc = doc;
  $('detailName').textContent = doc.fileName || 'File detail';
  $('detailCase').textContent = 'Case ' + (doc.caseId || '—');
  $('detailMeta').innerHTML =
    '<dt>Document ID</dt><dd>' + (doc.id || '—') + '</dd>' +
    '<dt>Case ID</dt><dd>' + (doc.caseId || '—') + '</dd>' +
    '<dt>Type</dt><dd>' + (doc.contentType || '—') + '</dd>' +
    '<dt>Size</dt><dd>' + fmtSize(doc.sizeBytes) + '</dd>' +
    '<dt>Uploaded by</dt><dd>' + (doc.userName || '—') + ' (' + (doc.userId || '—') + ')</dd>' +
    '<dt>Uploaded at</dt><dd>' + fmtDate(doc.uploadedAt) + '</dd>' +
    '<dt>Status</dt><dd>' + (doc.status || 'sealed') + '</dd>' +
    '<dt>Retained until</dt><dd>' + fmtDate(doc.retentionUntil) + '</dd>' +
    '<dt>File locator</dt><dd class="wrap">' + (doc.fileLocator || '—') + '</dd>';
  $('editRetention').value = fmtDate(doc.retentionUntil);
  $('preview').innerHTML = '<span>Preview appears here after you request a secure link.</span>';
  showView('detail');
}

/* GET one — proves the record is stored server-side (RIPS) */
async function fetchOne(id){
  const res = await fetch(appUrl(CFG.getOneUrl, id));
  if (!res.ok) throw new Error('HTTP ' + res.status);
  let doc = await res.json();
  if (doc && doc.Documents && doc.Documents[0]) doc = doc.Documents[0];
  return doc;
}

/* ---------- 30-minute SAS link (Function) ---------- */
async function getSecureLink(){
  if (!currentDoc) return;
  const btn = $('btn-get-link');
  btn.disabled = true;
  try {
    const url = withQuery(urlFor(CFG.sasBaseUrl, currentDoc.id), 'actor', CFG.userName || 'Linhan Wang');
    const res = await fetch(url);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!data.url) throw new Error(data.error || 'no link returned');
    const ct = currentDoc.contentType || '';
    $('preview').innerHTML = ct.startsWith('image')
      ? '<img src="' + data.url + '" alt="preview">'
      : ct.includes('pdf')
        ? '<iframe src="' + data.url + '" title="preview"></iframe>'
        : '<a class="btn" href="' + data.url + '" target="_blank" rel="noopener">Open secure link (expires in 30 minutes)</a>';
    toast('Link issued, read-only, 30 minutes. An audit row was written.');
  } catch (e) {
    toast('Could not create link: ' + e.message, true);
  } finally {
    btn.disabled = false;
  }
}

/* ---------- update (UIPS: PUT + ?id=) ---------- */
async function saveRetention(){
  if (!currentDoc) return;
  const val = $('editRetention').value;
  if (!val) { toast('Pick a date first', true); return; }
  try {
    const res = await fetch(appUrl(CFG.updateUrl, currentDoc.id), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ retentionUntil: val })
    });
    if (res.status === 409) throw new Error('refused — inside the six-year hold');
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const updated = await fetchOne(currentDoc.id);
    openDetail(updated);
    toast('Retention updated. Audit row written.');
    loadFiles();
  } catch (e) {
    toast('Update failed: ' + e.message, true);
  }
}

/* ---------- delete (DIPS: DELETE + ?id=, soft) ---------- */
async function deleteDoc(){
  if (!currentDoc) return;
  if (!confirm('Delete "' + currentDoc.fileName + '"?\n\nThe record is marked deleted and stops appearing. The blob is kept for the six-year hold.')) return;
  try {
    const res = await fetch(appUrl(CFG.deleteUrl, currentDoc.id), { method: 'DELETE' });
    if (res.status === 409) {
      toast('Refused: still inside the six-year retention hold. The refusal is logged.', true);
      return;
    }
    if (!res.ok && res.status !== 204) throw new Error('HTTP ' + res.status);
    toast('Marked deleted. Audit row written.');
    showView('list');
    loadFiles();
  } catch (e) {
    toast('Delete failed: ' + e.message, true);
  }
}

/* ---------- upload (IUPS: POST /files, multipart) ---------- */
async function handleUpload(ev){
  ev.preventDefault();
  const form = ev.target;
  const file = $('fileInput').files[0];
  if (!file) { toast('Choose a file first', true); return; }
  if (file.size > 100 * 1024 * 1024) {
    toast('Over 100 MB — the Logic App request cap. Split long recordings first.', true);
    return;
  }

  const btn = $('btn-submit-upload');
  btn.disabled = true;
  $('uploadHint').textContent = 'Uploading…';

  try {
    /* Fixed part order — the Logic App reads the file from part 7. */
    const fd = new FormData();
    fd.append('caseId', form.caseId.value.trim());
    fd.append('fileName', file.name);
    fd.append('contentType', file.type || 'application/octet-stream');
    fd.append('sizeBytes', String(file.size));
    fd.append('userId', form.userId.value.trim());
    fd.append('userName', form.userName.value.trim());
    fd.append('file', file);                    /* must stay last (part 7) */

    const res = await fetch(CFG.createUrl, { method: 'POST', body: fd });
    if (res.status === 413) throw new Error('rejected by the workflow — over 100 MB');
    if (!res.ok) throw new Error('HTTP ' + res.status);

    const created = await res.json();
    toast('Uploaded. id ' + (created.id || '') + ' · blob + metadata + audit written.');
    form.reset();
    $('uploadHint').textContent = '';
    showView('list');
    loadFiles();
  } catch (e) {
    $('uploadHint').textContent = '';
    toast('Upload failed: ' + e.message, true);
  } finally {
    btn.disabled = false;
  }
}

/* ---------- wire up ---------- */
document.addEventListener('DOMContentLoaded', () => {
  $('currentUser').textContent = 'signed in as ' + (CFG.userName || 'Linhan Wang');
  $('btn-open-upload').addEventListener('click', () => showView('upload'));
  $('btn-cancel-upload').addEventListener('click', () => showView('list'));
  $('btn-back').addEventListener('click', () => { showView('list'); loadFiles(); });
  $('btn-get-link').addEventListener('click', getSecureLink);
  $('btn-delete').addEventListener('click', deleteDoc);
  $('btn-save-retention').addEventListener('click', saveRetention);
  $('uploadForm').addEventListener('submit', handleUpload);
  $('search').addEventListener('input', () => loadFiles());
  loadFiles();
});
