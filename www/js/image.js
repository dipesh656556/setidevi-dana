'use strict';
/* ========== Turn a chalan or report into a picture (PNG) and share it to WhatsApp / Messenger ========== */
const FONT = '"Noto Sans Devanagari","Mukta","Mangal",system-ui,sans-serif';
const LOGO = new Image(); LOGO.src = 'icons/logo.png';

/*
 spec = {
   title, sub,                       // big heading under the organisation name
   info: [[label, value], ...],       // two-column details block
   table: { cols: [{h, r}], rows: [[...]], foot: [[...]] },   // r = right-align
   after: [[label, value, strong]],   // totals block under the table
   note, sign: ['बुझाउने', 'बुझिलिने'], stamp: 'छापिएको मिति ...'
 }
*/
function drawDoc(spec, ctx, W) {
  const M = 36; let y = M; const st = S.settings;
  const f = (size, w = 400) => { ctx.font = w + ' ' + size + 'px ' + FONT; };
  const text = (s, x, yy, align = 'left', color = '#111') => { ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(String(s), x, yy); };
  ctx.textBaseline = 'alphabetic';
  // header band
  ctx.fillStyle = '#1b7f3b'; ctx.fillRect(0, 0, W, 8);
  if (LOGO.complete && LOGO.naturalWidth) { try { ctx.drawImage(LOGO, M, y + 4, 84, 84); } catch (e) {} }
  f(30, 800); text(st.org || '', W / 2, y + 38, 'center', '#1b5e20');
  f(21); const sub2 = [st.addr, st.phone ? tr('फोन: ') + nd(st.phone) : '', st.pan ? tr('प्यान: ') + nd(st.pan) : ''].filter(Boolean).join('  |  ');
  if (sub2) text(sub2, W / 2, y + 70, 'center', '#444');
  y += 100;
  f(30, 800); const tw = ctx.measureText(spec.title).width + 48;
  ctx.fillStyle = '#e7f5ec'; roundRect(ctx, W / 2 - tw / 2, y, tw, 50, 25); ctx.fill();
  text(spec.title, W / 2, y + 36, 'center', '#1b5e20'); y += 64;
  if (spec.sub) { f(21); text(spec.sub, W / 2, y + 10, 'center', '#555'); y += 30; }
  // info block
  if (spec.info && spec.info.length) {
    f(23); const half = (W - 2 * M) / 2; y += 8;
    for (let i = 0; i < spec.info.length; i += 2) {
      [spec.info[i], spec.info[i + 1]].forEach((p, k) => {
        if (!p) return; const x = M + k * half;
        f(22, 400); text(p[0] + ':', x, y + 26, 'left', '#555');
        const lw = ctx.measureText(p[0] + ': ').width;
        f(24, 700); text(p[1], x + lw, y + 26, 'left', '#111');
      });
      y += 38;
    }
    y += 8;
  }
  // table
  if (spec.table) {
    const t = spec.table, cols = t.cols, rows = t.rows || [], foot = t.foot || [];
    const widths = cols.map((c, i) => {
      f(22, 700); let w = ctx.measureText(c.h).width;
      f(23, 400); rows.forEach(r => { w = Math.max(w, ctx.measureText(String(r[i] ?? '')).width); });
      f(23, 800); foot.forEach(r => { w = Math.max(w, ctx.measureText(String(r[i] ?? '')).width); });
      return w + 24;
    });
    const avail = W - 2 * M, sum = widths.reduce((a, b) => a + b, 0);
    const flex = cols.findIndex(c => c.flex); if (sum < avail) widths[flex >= 0 ? flex : 1 < cols.length ? 1 : 0] += avail - sum;
    const RH = 44; let x;
    const row = (cells, bg, w8, color) => {
      if (bg) { ctx.fillStyle = bg; ctx.fillRect(M, y, avail, RH); }
      x = M; cells.forEach((v, i) => {
        f(w8 === 700 ? 22 : 23, w8 || 400);
        const r = cols[i] && cols[i].r;
        text(v ?? '', r ? x + widths[i] - 12 : x + 12, y + 30, r ? 'right' : 'left', color || '#111');
        x += widths[i];
      });
      ctx.strokeStyle = '#cfd8d3'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(M, y + RH); ctx.lineTo(M + avail, y + RH); ctx.stroke();
      y += RH;
    };
    const top = y;
    row(cols.map(c => c.h), '#1b7f3b', 700, '#fff');
    rows.forEach((r, i) => r.sub ? row(r, '#e7f5ec', 800) : row(r, i % 2 ? '#f6f8f7' : '#fff'));
    if (!rows.length) { f(22); text('— केही छैन —', W / 2, y + 30, 'center', '#888'); y += RH; }
    foot.forEach(r => row(r, '#e7f5ec', 800));
    ctx.strokeStyle = '#9fb3a8'; ctx.lineWidth = 2; ctx.strokeRect(M, top, avail, y - top);
    x = M; ctx.lineWidth = 1; ctx.strokeStyle = '#cfd8d3';
    widths.slice(0, -1).forEach(w => { x += w; ctx.beginPath(); ctx.moveTo(x, top + RH); ctx.lineTo(x, y); ctx.stroke(); });
    y += 12;
  }
  // totals block
  (spec.after || []).forEach(a => {
    f(a[2] ? 27 : 23, a[2] ? 800 : 400);
    text(a[0], W - M - 330, y + 32, 'right', a[2] ? '#111' : '#444');
    text(a[1], W - M, y + 32, 'right', a[3] || '#111'); y += a[2] ? 46 : 38;
  });
  if (spec.note) { f(22); wrapText(ctx, tr('कैफियत: ') + spec.note, M, y + 36, W - 2 * M, 32, '#333'); y += 36 + 32 * Math.ceil(ctx.measureText('कैफियत: ' + spec.note).width / (W - 2 * M)); }
  if (spec.sign) {
    y += 90; f(22, 700); const n = spec.sign.length, step = (W - 2 * M) / n;
    spec.sign.forEach((s, i) => {
      const cx = M + step * i + step / 2;
      ctx.strokeStyle = '#555'; ctx.beginPath(); ctx.moveTo(cx - 120, y); ctx.lineTo(cx + 120, y); ctx.stroke();
      text(s, cx, y + 32, 'center', '#333'); if (spec.by && spec.by[i]) text(spec.by[i], cx, y - 10, 'center', '#111');
    });
    y += 40;
  }
  f(18); text(spec.stamp || (tr('बनाइएको: ') + tr(bsLabel(BS.today())) + ' ' + new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) + (me() ? ' · ' + me() : '')), W / 2, y + 40, 'center', '#888');
  y += 60;
  return y;
}
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function wrapText(ctx, s, x, y, maxW, lh, color) {
  ctx.fillStyle = color; ctx.textAlign = 'left'; let line = '';
  String(s).split(' ').forEach(w => { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { ctx.fillText(line, x, y); y += lh; line = w; } else line = t; });
  if (line) ctx.fillText(line, x, y);
}
async function docWidth(spec) { return (await renderDoc(spec, 0)).W; }
async function renderDoc(spec0, scale, width) {
  const spec = trSpec(spec0);
  try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) {}
  if (!(LOGO.complete)) await new Promise(r => { LOGO.onload = LOGO.onerror = r; setTimeout(r, 800); });
  // measure pass: widen the page if the table is too wide
  const probe = document.createElement('canvas').getContext('2d');
  let W = width || 900;
  if (spec.table && !width) {
    probe.font = '700 23px ' + FONT;
    const need = spec.table.cols.reduce((a, c, i) => {
      let w = probe.measureText(c.h).width;
      (spec.table.rows || []).concat(spec.table.foot || []).forEach(r => { w = Math.max(w, probe.measureText(String(r[i] ?? '')).width); });
      return a + w + 24;
    }, 0) + 72;
    W = Math.min(2400, Math.max(900, Math.ceil(need)));
  }
  if (scale === 0) return { W };
  const tmp = document.createElement('canvas'); tmp.width = 8; tmp.height = 8;   // only measures the height
  const H = drawDoc(spec, tmp.getContext('2d'), W);
  const SC = scale || (H > 9000 ? 16000 / H : H > 5000 ? 1 : 1.5); const c = document.createElement('canvas'); c.width = Math.round(W * SC); c.height = Math.round(H * SC);
  const ctx = c.getContext('2d'); ctx.scale(SC, SC); ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  drawDoc(spec, ctx, W);
  return c;
}
// Show the picture with Share / Download buttons
async function showDoc(spec, fileName, shareText) {
  const m = modal('<div class="center help">⏳ फोटो बनाउँदै…</div>');
  const c = await renderDoc(spec);
  const url = c.toDataURL('image/png');
  modal('<img class="docimg" src="' + url + '" alt="">' +
    '<div class="row2"><button class="btn big green" id="docsh">📤 पठाउनुहोस्</button><button class="btn big grey" id="doccl">✖ बन्द</button></div>' +
    '<p class="help center">📤 थिचेपछि <b>WhatsApp</b> वा <b>Messenger</b> छान्नुहोस् → ग्रुप छान्नुहोस् → पठाउनुहोस्।</p>' +
    '<div class="acts"><button class="btn blue" id="docpdf">📄 PDF</button>' + (spec.table ? '<button class="btn blue" id="docxl">📊 Excel</button>' : '') + (!isNative() ? '<button class="btn grey" id="docpr">🖨️ प्रिन्ट</button><button class="btn grey" id="docdl">⬇️ फोटो</button>' : '') + '</div>');
  $('#docpdf').onclick = () => exportPdf(spec, fileName); const xl = $('#docxl'); if (xl) xl.onclick = () => exportXlsx(spec, fileName); const pr = $('#docpr'); if (pr) pr.onclick = () => printDoc(spec);
  $('#doccl').onclick = closeModal;
  $('#docsh').onclick = () => shareImage(url, fileName, shareText);
  const dl = $('#docdl'); if (dl) dl.onclick = () => { const a = document.createElement('a'); a.href = url; a.download = fileName + '.png'; a.click(); };
  void m;
}
async function shareImage(dataUrl, fileName, text) {
  const name = (fileName || 'chalan').replace(/[^\w\-]+/g, '_') + '.png';
  const msg = S.settings.shareText === false ? '' : tr(text || '');
  const C = window.Capacitor;
  if (isNative() && C.Plugins && C.Plugins.Filesystem && C.Plugins.Share) {
    try {
      const r = await C.Plugins.Filesystem.writeFile({ path: name, data: dataUrl.split(',')[1], directory: 'CACHE', recursive: true });
      await C.Plugins.Share.share({ title: fileName, text: msg || undefined, files: [r.uri], dialogTitle: 'कहाँ पठाउने?' });
    } catch (e) { if (!/cancel/i.test(e.message || '')) toast('पठाउन सकिएन: ' + e.message); }
    return;
  }
  try {
    const blob = await (await fetch(dataUrl)).blob();
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: msg || undefined, title: fileName }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = dataUrl; a.download = name; a.click();
  toast('फोटो डाउनलोड भयो — WhatsApp/Messenger मा आफैं पठाउनुहोस्');
}

/* ---------- ready-made pictures ---------- */
function chalanSpec(c) {
  const p = anyId('parties', c.party) || {};
  const rows = (c.lines || []).map((l, i) => [nd(i + 1), itemName(l.item), num(l.qty), itemUnit(l.item), num(l.rate), money(r2(l.qty * l.rate), false)]);
  const units = [...new Set((c.lines || []).map(l => itemUnit(l.item)))];
  const qtyTot = units.length === 1 ? num((c.lines || []).reduce((a, l) => a + (+l.qty || 0), 0)) + '' : '';
  const after = [], kg = (c.lines || []).reduce((a, l) => a + l.qty * kgPer(anyId('items', l.item)), 0);
  if (kg) after.push(['जम्मा तौल', num(kg) + ' केजी']);
  if (+c.disc) { after.push(['सामानको रकम', money(linesTotal(c.lines), false)]); after.push(['छुट', '- ' + money(c.disc, false)]); }
  if (S.settings.showBal !== false && p.type !== 'farm') {
    const inBal = !NOT_COUNTED.includes(stOf(c));
    const before = r2(partyBalance(c.party, c.date) - (inBal ? c.total - (+c.recv || 0) : 0) - laterSameDay(c));
    after.push(['अघिल्लो बाँकी', money(before, false)]);
    after.push(['यो चलान', money(c.total, false)]);
    if (+c.recv) after.push(['नगद प्राप्त', '- ' + money(c.recv, false)]);
    after.push(['जम्मा बाँकी', money(r2(before + c.total - (+c.recv || 0)), false), true, '#c62828']);
  }
  return {
    title: '🧾 दाना चलान', info: [
      ['चलान नं.', chalanNo(c)], ['मिति', bsLabel(c.date)],
      ['पाउने', (p.name || '?') + (p.type === 'center' ? ' सेन्टर' : '')], ['सवारी/चालक', [c.vehicle, c.driver ? staffName(c.driver) : ''].filter(Boolean).join(' / ') || '—'],
    ].concat(c.addr || p.addr ? [['ठेगाना', c.addr || p.addr]] : [], c.contact || p.phone ? [['फोन', nd(c.contact || p.phone)]] : [], c.from ? [['कहाँबाट', unitName(c.from)]] : [], c.dest ? [['कहाँसम्म', c.dest]] : []),
    table: { cols: [{ h: 'क्र.स.' }, { h: 'सामानको नाम', flex: 1 }, { h: 'परिमाण', r: 1 }, { h: 'एकाइ' }, { h: 'दर', r: 1 }, { h: 'रकम (रु.)', r: 1 }], rows, foot: [['', 'जम्मा', qtyTot, units.length === 1 ? units[0] : '', '', money(linesTotal(c.lines), false)]] },
    by: [((c.appr || [])[0] || {}).by || c.by || '', ((c.appr || []).filter(a => a.st === 'approved').pop() || {}).by || ''], after, note: c.note, sign: ['तयार गर्ने', 'स्वीकृत गर्ने', 'बुझिलिने'],
  };
}
// chalans of the same party on the same date entered after this one (so "previous balance" is right)
function laterSameDay(c) {
  return r2(partyEntries(c.party).filter(e => e.date === c.date && e.ref !== c && String(e.u) > String(c.u)).reduce((a, e) => a + (e.dr || 0) - (e.cr || 0), 0));
}
function chalanShareText(c) {
  return '🧾 दाना चलान नं. ' + chalanNo(c) + ' | ' + bsLabel(c.date) + '\nपाउने: ' + partyName(c.party) + '\n' +
    (c.lines || []).map(l => '• ' + itemName(l.item) + ': ' + num(l.qty) + ' ' + itemUnit(l.item)).join('\n') + '\nजम्मा: ' + money(c.total);
}
