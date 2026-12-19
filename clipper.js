// Clip coach – Clipper
// Cuts vertical 9:16 clips from a source video, entirely in the browser.
// The video is drawn onto a 1080×1920 canvas (cropped, or fitted over a blurred copy),
// hook text and a bottom line are drawn on top, and the canvas plus the video's audio
// are recorded with MediaRecorder. Nothing is uploaded anywhere.
{
const $ = s => document.querySelector(s);
const W = 1080, H = 1920;
const CC = () => window.ClipCoach;
let srcUrl = '', srcName = '', busy = false, stopFlag = false;
const outputs = [];

/* ---------- time helpers ---------- */
function parseT(s) {
  s = String(s || '').trim();
  if (!s) return NaN;
  const p = s.split(':').map(Number);
  if (p.some(isNaN)) return NaN;
  return p.reduce((a, n) => a * 60 + n, 0);
}
function fmtT(t) {
  t = Math.max(0, Math.round(t));
  const h = Math.floor(t / 3600), m = Math.floor(t % 3600 / 60), s = t % 60;
  return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0');
}
const safeName = s => String(s || 'clip').replace(/[^\w\- ]+/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'clip';

/* ---------- output format ---------- */
function pickType() {
  const opts = ['video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
  if (!window.MediaRecorder) return '';
  return opts.find(t => MediaRecorder.isTypeSupported(t)) || '';
}

/* ---------- drawing ---------- */
const small = document.createElement('canvas');
small.width = 54; small.height = 96;
function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/).filter(Boolean), lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}
function drawText(ctx, text, y, size, bg) {
  if (!text) return;
  ctx.font = `800 ${size}px Archivo, system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
  const lines = wrap(ctx, text, W - 140), lh = size * 1.15;
  let top = y - (lines.length - 1) * lh / 2;
  if (bg) {
    const w = Math.min(W - 80, Math.max(...lines.map(l => ctx.measureText(l).width)) + 70);
    ctx.fillStyle = bg;
    ctx.beginPath(); ctx.roundRect((W - w) / 2, top - lh / 2 - 18, w, lines.length * lh + 36, 26); ctx.fill();
  }
  for (const l of lines) {
    ctx.lineWidth = size * 0.16; ctx.strokeStyle = '#000'; ctx.strokeText(l, W / 2, top);
    ctx.fillStyle = '#fff'; ctx.fillText(l, W / 2, top);
    top += lh;
  }
}
function drawFrame(ctx, v, o, t) {
  const vw = v.videoWidth || 16, vh = v.videoHeight || 9;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (o.layout === 'fill') {
    const s = Math.max(W / vw, H / vh), dw = vw * s, dh = vh * s;
    ctx.drawImage(v, (W - dw) * o.pos, (H - dh) / 2, dw, dh);
  } else {
    // blurred background: draw tiny, then scale up
    const sc = small.getContext('2d'), s0 = Math.max(54 / vw, 96 / vh);
    sc.drawImage(v, (54 - vw * s0) / 2, (96 - vh * s0) / 2, vw * s0, vh * s0);
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(small, 0, 0, W, H);
    ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(0, 0, W, H);
    const s = (W / vw) * o.zoom, dw = vw * s, dh = vh * s;
    ctx.drawImage(v, (W - dw) / 2, (H - dh) / 2, dw, dh);
  }
  if (o.hook && t < o.hookSecs) drawText(ctx, o.hook, H * 0.2, 86, 'rgba(0,0,0,.55)');
  if (o.bottom) drawText(ctx, o.bottom, H * 0.84, 54, null);
}

/* ---------- options from the form ---------- */
function opts() {
  return {
    start: parseT($('#cl-start').value), end: parseT($('#cl-end').value),
    name: $('#cl-name').value.trim(), hook: $('#cl-hook').value.trim(), bottom: $('#cl-bottom').value.trim(),
    hookSecs: Math.max(0, Number($('#cl-hooksecs').value) || 3),
    layout: $('#cl-fill').checked ? 'fill' : 'fit',
    pos: Number($('#cl-pos').value) / 100, zoom: Number($('#cl-zoom').value) / 100
  };
}
function check(o) {
  const v = $('#cl-src');
  if (!srcUrl) return 'Choose your source video first.';
  if (isNaN(o.start) || isNaN(o.end)) return 'Enter a start and end time, like 12:05 and 12:48.';
  if (o.end <= o.start) return 'The end time must be after the start time.';
  if (v.duration && o.start >= v.duration) return `The start is past the end of the video (${fmtT(v.duration)}).`;
  if (o.end - o.start > 180) return 'Keep clips to 3 minutes or less.';
  return '';
}

/* ---------- live preview ---------- */
let pvPending = false;
function preview() {
  const v = $('#cl-src'), c = $('#cl-canvas');
  if (busy || !srcUrl || !v.videoWidth) return;
  const o = opts();
  drawFrame(c.getContext('2d'), v, o, isNaN(o.start) ? 0 : Math.max(0, v.currentTime - o.start));
}
function schedulePreview() { if (pvPending) return; pvPending = true; requestAnimationFrame(() => { pvPending = false; preview(); }); }
function toggleLayout() { const f = $('#cl-fill').checked; $('#cl-pos-row').hidden = !f; $('#cl-zoom-row').hidden = f; }

/* ---------- rendering ---------- */
async function render(o, label) {
  const type = pickType();
  if (!type) throw new Error('This browser can\'t record video. Use Chrome or Edge on a computer.');
  if (document.fonts) { try { await document.fonts.load('800 80px Archivo'); } catch (e) {} }
  const v = document.createElement('video');
  v.src = srcUrl; v.playsInline = true; v.preload = 'auto';
  await new Promise((res, rej) => { v.onloadedmetadata = res; v.onerror = () => rej(new Error('Couldn\'t read the video.')); });
  const end = Math.min(o.end, v.duration || o.end), len = end - o.start;
  const ac = new AudioContext(); await ac.resume();
  const dest = ac.createMediaStreamDestination();
  try { ac.createMediaElementSource(v).connect(dest); } catch (e) {}
  const c = $('#cl-canvas'), ctx = c.getContext('2d');
  const stream = new MediaStream([...c.captureStream(30).getVideoTracks(), ...dest.stream.getAudioTracks()]);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 8e6, audioBitsPerSecond: 160e3 });
  const chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
  const stopped = new Promise(r => { rec.onstop = r; });
  v.currentTime = o.start;
  await new Promise(r => { v.onseeked = r; });
  drawFrame(ctx, v, o, 0);
  rec.start(500);
  await v.play();
  let stalled = false;
  await new Promise(resolve => {
    // Driven by a timer, so Stop always works; a watchdog catches playback that has stopped moving.
    let lastT = -1, lastMove = Date.now();
    const id = setInterval(() => {
      const t = v.currentTime - o.start;
      drawFrame(ctx, v, o, t);
      setProgress(Math.min(1, t / len), `${label}: ${fmtT(t)} of ${fmtT(len)}`);
      if (v.currentTime !== lastT) { lastT = v.currentTime; lastMove = Date.now(); }
      else if (Date.now() - lastMove > 8000) { stalled = true; }
      if (v.paused && !v.ended && !stalled) v.play().catch(() => {});
      if (stopFlag || stalled || v.currentTime >= end || v.ended) { clearInterval(id); resolve(); }
    }, 33);
  });
  v.pause(); rec.stop(); await stopped;
  stream.getTracks().forEach(t => t.stop()); ac.close();
  v.removeAttribute('src'); v.load();
  if (stalled) throw new Error('The video stopped playing. Keep this window open and on screen while clips are made, then try again.');
  if (stopFlag) return null;
  return new Blob(chunks, { type: type.split(';')[0] });
}
function setProgress(f, text) {
  $('#cl-bar').style.width = (f * 100).toFixed(1) + '%';
  $('#cl-status').textContent = text;
}
function setBusy(b) {
  busy = b;
  for (const id of ['#cl-make', '#cl-batch', '#cl-find', '#cl-file']) $(id).disabled = b;
  $('#cl-stop').hidden = !b; $('#cl-progress').hidden = false;
}
function addOutput(blob, name, link) {
  const url = URL.createObjectURL(blob), ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  outputs.unshift({ url, file: name + '.' + ext, size: blob.size, link });
  renderOutputs();
}
function renderOutputs() {
  const el = $('#cl-out');
  el.innerHTML = '';
  if (!outputs.length) { el.innerHTML = '<p class="small">Finished clips appear here.</p>'; return; }
  for (const o of outputs) {
    const row = document.createElement('div'); row.className = 'cl-item';
    const vid = document.createElement('video'); vid.src = o.url; vid.controls = true; vid.playsInline = true; vid.preload = 'metadata';
    const info = document.createElement('div');
    const b = document.createElement('b'); b.textContent = o.file;
    const s = document.createElement('span'); s.className = 'small'; s.textContent = (o.size / 1048576).toFixed(1) + ' MB';
    const a = document.createElement('a'); a.className = 'btn sm'; a.href = o.url; a.download = o.file; a.textContent = 'Download';
    info.append(b, s, a);
    row.append(vid, info); el.append(row);
  }
}
function markEdited(link) {
  if (!link || !CC()) return;
  const c = CC().get(link.c), x = c && c.clips.find(k => k.id === link.x);
  if (x && !x.edited) { x.edited = true; CC().save(c); CC().refresh(); }
}
async function makeOne() {
  const o = opts(), err = check(o);
  if (err) { $('#cl-err').textContent = err; return; }
  $('#cl-err').textContent = ''; setBusy(true); stopFlag = false;
  try {
    const name = o.name || (srcName + '-' + fmtT(o.start).replace(/:/g, '-'));
    const blob = await render(o, name);
    if (blob) { addOutput(blob, safeName(name), linked()); markEdited(linked()); setProgress(1, 'Done. Download it below.'); }
    else setProgress(0, 'Stopped.');
  } catch (e) { $('#cl-err').textContent = e.message || 'Something went wrong making the clip.'; setProgress(0, ''); }
  setBusy(false); preview();
}
async function makeAll() {
  const sel = $('#cl-pick').value, cid = sel.split('|')[0];
  const c = (cid && CC() && CC().get(cid)) || (CC() && CC().current());
  if (!srcUrl) { $('#cl-err').textContent = 'Choose your source video first.'; return; }
  if (!c) { $('#cl-err').textContent = 'Pick a clip from a campaign above, so the Clipper knows which campaign to make.'; return; }
  const list = c.clips.filter(x => !isNaN(parseT(x.start)) && parseT(x.end) > parseT(x.start));
  if (!list.length) { $('#cl-err').textContent = 'None of this campaign\'s clips have start and end times yet.'; return; }
  $('#cl-err').textContent = ''; setBusy(true); stopFlag = false;
  const base = opts();
  let n = 0;
  for (const x of list) {
    if (stopFlag) break;
    n++;
    const o = { ...base, start: parseT(x.start), end: parseT(x.end), hook: x.hook || '', name: x.title };
    const label = `Clip ${n} of ${list.length} (${x.title || 'untitled'})`;
    try {
      const blob = await render(o, label);
      if (blob) { addOutput(blob, safeName((CC().title(c)) + '-' + (x.title || 'clip-' + n)), { c: c.id, x: x.id }); markEdited({ c: c.id, x: x.id }); }
    } catch (e) { $('#cl-err').textContent = `Clip ${n}: ${e.message || 'failed'}`; }
  }
  setProgress(stopFlag ? 0 : 1, stopFlag ? 'Stopped.' : `Done: ${n} clip${n === 1 ? '' : 's'} made. Download them below.`);
  setBusy(false); preview();
}

/* ---------- find moments (audio energy) ---------- */
async function findMoments() {
  const f = $('#cl-file').files[0], out = $('#cl-moments');
  if (!f) { out.textContent = 'Choose your source video first.'; return; }
  if (f.size > 350 * 1048576) { out.textContent = 'This video is too large to scan here (over 350 MB). Trim it shorter, or paste the transcript into the campaign\'s “Find the moments” step on the Claude version.'; return; }
  const len = Number($('#cl-len').value) || 30;
  setBusy(true); setProgress(0.1, 'Reading the audio…'); out.textContent = '';
  try {
    const ac = new AudioContext();
    const audio = await ac.decodeAudioData(await f.arrayBuffer());
    ac.close();
    setProgress(0.6, 'Scoring moments…');
    const sr = audio.sampleRate, hop = Math.floor(sr / 2), ch = [];
    for (let i = 0; i < audio.numberOfChannels; i++) ch.push(audio.getChannelData(i));
    const n = Math.floor(audio.length / hop), e = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      let s = 0;
      for (let j = k * hop; j < (k + 1) * hop; j += 8) { let v = 0; for (const c of ch) v += c[j]; v /= ch.length; s += v * v; }
      e[k] = Math.sqrt(s / (hop / 8));
    }
    const win = Math.max(2, Math.round(len * 2));
    if (n <= win) { out.textContent = 'The video is shorter than the clip length you picked.'; setBusy(false); return; }
    const mean = e.reduce((a, b) => a + b, 0) / n;
    const scores = [];
    for (let k = 0; k + win <= n; k++) {
      let s = 0, s2 = 0, quiet = 0;
      for (let j = k; j < k + win; j++) { s += e[j]; s2 += e[j] * e[j]; if (e[j] < mean * 0.25) quiet++; }
      const m = s / win, sd = Math.sqrt(Math.max(0, s2 / win - m * m));
      scores.push({ k, v: m + 0.6 * sd - (quiet / win) * mean });
    }
    scores.sort((a, b) => b.v - a.v);
    const picks = [];
    for (const s of scores) { if (picks.length >= 5) break; if (picks.every(p => Math.abs(p.k - s.k) >= win)) picks.push(s); }
    const top = picks.length ? Math.max(...picks.map(p => p.v)) : 1;
    picks.splice(0, picks.length, ...picks.filter(p => p.v > 0 && p.v >= top * 0.35));
    picks.sort((a, b) => b.v - a.v);
    out.innerHTML = '';
    picks.forEach((p, i) => {
      const st = Math.max(0, p.k / 2 - 0.5), en = st + len;
      const row = document.createElement('div'); row.className = 'cl-mom';
      const t = document.createElement('span'); t.innerHTML = `<b></b><span class="small"></span>`;
      t.querySelector('b').textContent = `${fmtT(st)}–${fmtT(en)}`;
      t.querySelector('.small').textContent = ` energy ${Math.round(p.v / top * 100)}%`;
      const use = document.createElement('button'); use.className = 'sm ghost'; use.textContent = 'Use';
      use.onclick = () => { $('#cl-pick').value = ''; $('#cl-start').value = fmtT(st); $('#cl-end').value = fmtT(en); $('#cl-name').value = `${srcName}-moment-${i + 1}`; $('#cl-src').currentTime = st; schedulePreview(); };
      row.append(t, use);
      const c = CC() && CC().current();
      if (c) {
        const add = document.createElement('button'); add.className = 'sm ghost'; add.textContent = 'Add to ' + CC().title(c);
        add.onclick = () => { CC().addClip(c.id, { title: `Moment at ${fmtT(st)}`, start: fmtT(st), end: fmtT(en) }); add.textContent = 'Added'; add.disabled = true; fillPick(); };
        row.append(add);
      }
      out.append(row);
    });
    if (!picks.length) out.textContent = 'No stand-out moments found: the audio is fairly even all the way through. Set the times by hand instead.';
    setProgress(1, 'Found the loudest, most active parts. Watch each one before you use it.');
  } catch (e) {
    out.textContent = 'Couldn\'t scan this video\'s audio. ' + (e && e.message ? e.message : '');
    setProgress(0, '');
  }
  setBusy(false);
}

/* ---------- campaign clip picker ---------- */
function linked() {
  const v = $('#cl-pick').value; if (!v) return null;
  const [c, x] = v.split('|'); return { c, x };
}
function fillPick() {
  const sel = $('#cl-pick'), keep = sel.value, cc = CC();
  const groups = cc ? cc.camps().filter(c => c.clips.length) : [];
  sel.innerHTML = '<option value="">None – set times by hand</option>' + groups.map(c => {
    const g = document.createElement('optgroup'); g.label = cc.title(c);
    for (const x of c.clips) { const o = document.createElement('option'); o.value = c.id + '|' + x.id; o.textContent = `${x.title || 'Untitled clip'} (${x.start || '?'}–${x.end || '?'})`; g.append(o); }
    return g.outerHTML;
  }).join('');
  if (keep && [...sel.options].some(o => o.value === keep)) sel.value = keep;
  else { const c = cc && cc.current(); const first = c && c.clips[0]; if (first) { sel.value = c.id + '|' + first.id; applyPick(); } }
}
function applyPick() {
  const l = linked(); if (!l || !CC()) return;
  const c = CC().get(l.c), x = c && c.clips.find(k => k.id === l.x); if (!x) return;
  $('#cl-start').value = x.start || ''; $('#cl-end').value = x.end || ''; $('#cl-hook').value = x.hook || ''; $('#cl-name').value = (CC().title(c) + '-' + (x.title || 'clip'));
  const st = parseT(x.start); if (srcUrl && !isNaN(st)) $('#cl-src').currentTime = st;
  schedulePreview();
}

/* ---------- wiring ---------- */
$('#cl-file').addEventListener('change', () => {
  const f = $('#cl-file').files[0]; if (!f) return;
  if (srcUrl) URL.revokeObjectURL(srcUrl);
  srcUrl = URL.createObjectURL(f); srcName = safeName(f.name.replace(/\.[^.]+$/, ''));
  const v = $('#cl-src'); v.src = srcUrl; v.hidden = false;
  v.onloadedmetadata = () => { $('#cl-info').textContent = `${f.name} · ${fmtT(v.duration)} · ${v.videoWidth}×${v.videoHeight}`; const st = parseT($('#cl-start').value); v.currentTime = isNaN(st) ? Math.min(1, v.duration / 2) : st; };
  $('#cl-moments').textContent = '';
});
$('#cl-src').addEventListener('seeked', schedulePreview);
$('#cl-src').addEventListener('timeupdate', schedulePreview);
$('#cl-src').addEventListener('loadeddata', schedulePreview);
$('#cl-setstart').addEventListener('click', () => { $('#cl-start').value = fmtT($('#cl-src').currentTime); schedulePreview(); });
$('#cl-setend').addEventListener('click', () => { $('#cl-end').value = fmtT($('#cl-src').currentTime); });
$('#cl-pick').addEventListener('change', applyPick);
for (const id of ['cl-hook', 'cl-bottom', 'cl-pos', 'cl-zoom', 'cl-hooksecs', 'cl-start']) $('#' + id).addEventListener('input', schedulePreview);
for (const id of ['cl-fit', 'cl-fill']) $('#' + id).addEventListener('change', () => { toggleLayout(); schedulePreview(); });
$('#cl-make').addEventListener('click', makeOne);
$('#cl-batch').addEventListener('click', makeAll);
$('#cl-find').addEventListener('click', findMoments);
$('#cl-stop').addEventListener('click', () => { stopFlag = true; });
if (!pickType()) $('#cl-err').textContent = 'This browser can\'t record video. Open the app in Chrome or Edge on a computer to make clips.';

window.ClipperView = { render() { fillPick(); renderOutputs(); toggleLayout(); preview(); } };
if (location.hash === "#clipper") window.ClipperView.render();
}
