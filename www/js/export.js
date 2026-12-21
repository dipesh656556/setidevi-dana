'use strict';
/* ========== Charts · PDF · Excel (.xlsx) · print — no outside library, works offline ========== */
const PAL = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
function fgColor(id) { const l = S.items.filter(isFG).sort((a, b) => (SEED_FG.findIndex(s => s[0] === a.id) + 1 || 99) - (SEED_FG.findIndex(s => s[0] === b.id) + 1 || 99) || (a.id < b.id ? -1 : 1)), i = l.findIndex(x => x.id === id); return i >= 0 && i < PAL.length ? PAL[i] : '#8a9691'; }
// Bora made per day (or per month for long periods), stacked by product; tap a bar for its numbers
function prodChart(from, to, only) {
  const byM = BS.diffDays(from, to) > 45, keys = [], its = live('items').filter(isFG).filter(i => !only || i.id === only).sort(sortOrder), D = {};
  if (byM) { let { y, m } = BS.parse(from), g = 0; while (g++ < 60) { const s = BS.monthStart(y, m); if (s > to) break; keys.push(s.slice(0, 7)); m++; if (m > 12) { m = 1; y++; } } } else for (let d = from; d <= to; d = BS.addDays(d, 1)) keys.push(d);
  cnt('prods').filter(p => inRange(p.date, from, to)).forEach(p => { const k = byM ? p.date.slice(0, 7) : p.date; D[k] = D[k] || {}; D[k][p.item] = (D[k][p.item] || 0) + (+p.bora || 0); });
  const used = its.filter(i => keys.some(k => (D[k] || {})[i.id])), max = Math.max(1, ...keys.map(k => used.reduce((a, i) => a + ((D[k] || {})[i.id] || 0), 0)));
  const st = Math.pow(10, Math.floor(Math.log10(max))), top = [1, 2, 5, 10].map(x => x * st).find(x => x >= max), W = 640, H = 220, L = 44, B = 26, w = (W - L) / keys.length, bw = Math.min(24, w * 0.66), yy = v => (H - B) - v / top * (H - B - 10);
  const lab = k => byM ? MONTHS[+k.slice(5, 7) - 1] : nd(+k.slice(8)), every = Math.ceil(keys.length / (byM ? 12 : 10));
  return '<div class="lb">🏭 उत्पादन (बोरा) — ' + (byM ? 'महिना अनुसार' : 'दिन अनुसार') + '</div>' + (used.length > 1 ? '<div class="legend">' + used.map(i => '<span><i style="background:' + fgColor(i.id) + '"></i>' + esc(i.name) + '</span>').join('') + '</div>' : '') +
    '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img">' + [0, 0.5, 1].map(f => '<line x1="' + L + '" x2="' + W + '" y1="' + yy(top * f) + '" y2="' + yy(top * f) + '" stroke="#dde3df"/><text x="' + (L - 6) + '" y="' + (yy(top * f) + 5) + '" text-anchor="end">' + num(top * f, 1) + '</text>').join('') +
    keys.map((k, n) => { let acc = 0; const x = L + n * w + (w - bw) / 2, seg = used.filter(i => (D[k] || {})[i.id]); const tip = (byM ? monthLabel(+k.slice(0, 4), +k.slice(5, 7)) : bsLabel(k)) + ': ' + (seg.length ? seg.map(i => i.name + ' ' + num(D[k][i.id])).join(' · ') + (seg.length > 1 ? ' · जम्मा ' + num(seg.reduce((a, i) => a + D[k][i.id], 0)) : '') + ' बोरा' : 'उत्पादन छैन');
      return '<g class="bar" data-tip="' + esc(tip) + '">' + seg.map((i, s) => { const v = D[k][i.id], y1 = yy(acc), y2 = yy(acc += v), h = Math.max(1, y1 - y2 - (s ? 2 : 0)); return s === seg.length - 1 && h > 4 ? '<path fill="' + fgColor(i.id) + '" d="M' + x + ' ' + (y2 + h) + 'V' + (y2 + 4) + 'q0 -4 4 -4h' + (bw - 8) + 'q4 0 4 4V' + (y2 + h) + 'z"/>' : '<rect fill="' + fgColor(i.id) + '" x="' + x + '" y="' + y2 + '" width="' + bw + '" height="' + h + '"/>'; }).join('') + '<rect x="' + (L + n * w) + '" y="0" width="' + w + '" height="' + (H - B) + '" fill="transparent"/></g>' + (n % every === 0 ? '<text x="' + (x + bw / 2) + '" y="' + (H - 6) + '" text-anchor="middle">' + lab(k) + '</text>' : ''); }).join('') + '</svg><div class="tip">👆 बार थिचे विवरण देखिन्छ</div>';
}
function bindChart() { $$('.chart .bar').forEach(g => { const f = () => { const t = g.closest('svg').nextElementSibling; t.textContent = g.dataset.tip; $$('.bar', g.parentNode).forEach(x => x.classList.toggle('dim', x !== g)); }; g.onclick = f; g.onmouseenter = f; }); }
function hbars(rows, fmt) { const mx = Math.max(1, ...rows.map(r => r[1])); return '<div class="hb2">' + rows.slice(0, 12).map(r => '<div><span>' + esc(r[0]) + '</span><b>' + fmt(r[1]) + '</b><i style="width:' + Math.max(1, r[1] / mx * 100) + '%"></i></div>').join('') + '</div>'; }

/* ---------- Excel ---------- */
const CRC = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = u => { let c = 0xffffffff; for (let i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
function zip(files) {
  const te = new TextEncoder(), out = [], cen = []; let off = 0;
  const num4 = (...a) => { const b = []; a.forEach(([v, n]) => { for (let i = 0; i < n; i++) b.push((v >>> (8 * i)) & 255); }); return Uint8Array.from(b); };
  files.forEach(([name, txt]) => { const n = te.encode(name), d = te.encode(txt), c = crc32(d), h = num4([0x04034b50, 4], [20, 2], [0x800, 2], [0, 2], [0, 2], [0x5821, 2], [c, 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]); out.push(h, n, d); cen.push(num4([0x02014b50, 4], [20, 2], [20, 2], [0x800, 2], [0, 2], [0, 2], [0x5821, 2], [c, 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2], [0, 2], [0, 2], [0, 2], [0, 4], [off, 4]), n); off += h.length + n.length + d.length; });
  const cl = cen.reduce((a, b) => a + b.length, 0); return joinB(out.concat(cen, [num4([0x06054b50, 4], [0, 2], [0, 2], [files.length, 2], [files.length, 2], [cl, 4], [off, 4], [0, 2])]));
}
function joinB(a) { const o = new Uint8Array(a.reduce((s, b) => s + b.length, 0)); let p = 0; a.forEach(b => { o.set(b, p); p += b.length; }); return o; }
function b64(u) { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
const asNum = v => { const s = String(v ?? '').replace(/[०-९]/g, d => DEV.indexOf(d)).replace(/,/g, '').replace(/^रु\.\s*/, '').replace(/^-\s*/, '-').trim(); return /^-?\d+(\.\d+)?$/.test(s) ? s : null; };
function xlsx(spec) {
  const x = s => esc(s).replace(/&#39;/g, "'").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, ''), col = i => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + i % 26);
  const t = spec.table || { cols: [{ h: '' }, { h: '' }], rows: [] }, rows = []; const R1 = (cells, st, n) => rows.push([cells, st, n]);
  R1([tr(S.settings.org || '')], 1); R1([spec.title.replace(/^[^\p{L}]+/u, '')], 1); if (spec.sub) R1([spec.sub], 0); R1([], 0); const head = rows.length + 1;
  R1(t.cols.map(c => c.h), 2); (t.rows || []).forEach(r => R1(r, r.sub ? 3 : 0, 1)); (t.foot || []).forEach(r => R1(r, 3, 1)); if ((spec.after || []).length) { R1([], 0); spec.after.forEach(a => R1([a[0], a[1]], a[2] ? 3 : 0, 1)); }
  const w = t.cols.map((c, i) => Math.min(48, Math.max(9, ...rows.slice(head - 1).map(r => String(r[0][i] ?? '').length + 2))));
  const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="' + head + '" topLeftCell="A' + (head + 1) + '" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + w.map((n, i) => '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + n + '" customWidth="1"/>').join('') + '</cols><sheetData>' +
    rows.map(([cs, st, nn], r) => '<row r="' + (r + 1) + '">' + cs.map((v, i) => { if (v === '' || v === null || v === undefined) return st ? '<c r="' + col(i) + (r + 1) + '" s="' + st + '"/>' : ''; const right = nn && (r >= head + (t.rows || []).length + (t.foot || []).length ? i > 0 : t.cols[i] && t.cols[i].r), n = right ? asNum(v) : null; return n !== null ? '<c r="' + col(i) + (r + 1) + '" s="' + (st === 3 ? 5 : 4) + '"><v>' + n + '</v></c>' : '<c r="' + col(i) + (r + 1) + '" t="inlineStr" s="' + st + '"><is><t xml:space="preserve">' + x(v) + '</t></is></c>'; }).join('') + '</row>').join('') + '</sheetData></worksheet>';
  const H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return zip([['[Content_Types].xml', H + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
    ['_rels/.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
    ['xl/workbook.xml', H + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Report" sheetId="1" r:id="rId1"/></sheets></workbook>'],
    ['xl/_rels/workbook.xml.rels', H + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
    ['xl/styles.xml', H + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="14"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFCFE8D7"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF0F4F1"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="2" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="4" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="4" fontId="2" fillId="3" borderId="0" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
    ['xl/worksheets/sheet1.xml', sheet]]);
}

/* ---------- PDF: each page is a picture, so Nepali letters always print right ---------- */
async function pages(spec) {
  const t = spec.table, rows = t ? t.rows || [] : []; const probe = await renderDoc(Object.assign({}, spec, { table: t ? Object.assign({}, t, { rows: rows.slice(0, 1) }) : null }), 1);
  const wide = probe.width; let W = 900; if (t) { const full = await docWidth(spec); W = full; } void wide;
  const land = W > 1250, PW = land ? 842 : 595, PH = land ? 595 : 842, per = Math.max(8, Math.floor((W * PH / PW * 0.96 - 300) / 44)), tail = Math.ceil(((spec.after || []).length * 42 + (spec.sign ? 170 : 40) + (spec.note ? 70 : 0) + (spec.info || []).length * 20) / 44);
  const ch = []; for (let i = 0; i < rows.length; i += per) ch.push(rows.slice(i, i + per)); if (!ch.length) ch.push([]); if (ch[ch.length - 1].length + tail > per && ch[ch.length - 1].length > 6 && rows.length > 6) { const l = ch.pop(), k = Math.max(1, Math.min(l.length - 1, per - tail)); ch.push(l.slice(0, l.length - Math.min(l.length - 1, Math.max(3, l.length - k))), l.slice(l.length - Math.min(l.length - 1, Math.max(3, l.length - k)))); }
  const out = []; for (let i = 0; i < ch.length; i++) { const last = i === ch.length - 1; const c = await renderDoc(Object.assign({}, spec, { info: i ? null : spec.info, table: t ? Object.assign({}, t, { rows: ch[i], foot: last ? t.foot : [] }) : null, after: last ? spec.after : [], sign: last ? spec.sign : null, note: last ? spec.note : '', stamp: ch.length > 1 ? 'पाना ' + nd(i + 1) + ' / ' + nd(ch.length) : spec.stamp }), 1.6, W); out.push(c); }
  return { list: out, PW, PH };
}
async function makePdf(spec) { const p = await pages(spec); return pdfFromCanvases(p.list, p.PW, p.PH); }
// one picture per page, the picture filling the page (18pt margin)
function pdfFromCanvases(list, PW, PH, m = 18) {
  const te = new TextEncoder(), parts = [], offs = []; let pos = 0; const put = x => { const b = typeof x === 'string' ? te.encode(x) : x; parts.push(b); pos += b.length; }, obj = (n, f) => { offs[n] = pos; put(n + ' 0 obj\n'); f(); put('\nendobj\n'); };
  put('%PDF-1.4\n'); obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>')); obj(2, () => put('<</Type/Pages/Count ' + list.length + '/Kids[' + list.map((_, i) => (3 + i * 3) + ' 0 R').join(' ') + ']>>'));
  list.forEach((c, i) => { const n = 3 + i * 3, jpg = Uint8Array.from(atob(c.toDataURL('image/jpeg', 0.9).split(',')[1]), x => x.charCodeAt(0)), k = Math.min((PW - 2 * m) / c.width, (PH - 2 * m) / c.height), w = c.width * k, h = c.height * k, st = 'q ' + w.toFixed(2) + ' 0 0 ' + h.toFixed(2) + ' ' + ((PW - w) / 2).toFixed(2) + ' ' + (PH - m - h).toFixed(2) + ' cm /I Do Q';
    obj(n, () => put('<</Type/Page/Parent 2 0 R/MediaBox[0 0 ' + PW + ' ' + PH + ']/Resources<</XObject<</I ' + (n + 1) + ' 0 R>>>>/Contents ' + (n + 2) + ' 0 R>>')); obj(n + 1, () => { put('<</Type/XObject/Subtype/Image/Width ' + c.width + '/Height ' + c.height + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + jpg.length + '>>stream\n'); put(jpg); put('\nendstream'); }); obj(n + 2, () => put('<</Length ' + st.length + '>>stream\n' + st + '\nendstream')); });
  const xr = pos, N = 3 + list.length * 3; put('xref\n0 ' + N + '\n0000000000 65535 f \n' + Array.from({ length: N - 1 }, (_, i) => String(offs[i + 1]).padStart(10, '0') + ' 00000 n \n').join('') + 'trailer<</Size ' + N + '/Root 1 0 R>>\nstartxref\n' + xr + '\n%%EOF'); return joinB(parts);
}
const cleanName = n => (n || 'report').replace(/[^\w\-]+/g, '_');
async function exportPdf(spec, name) { toast('⏳ PDF बनाउँदै…'); await saveBin(cleanName(name) + '.pdf', b64(await makePdf(spec)), 'application/pdf'); }
async function exportXlsx(spec, name) { await saveBin(cleanName(name) + '.xlsx', b64(xlsx(trSpec(spec))), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); }
async function printDoc(spec) { const p = await pages(spec); printCanvases(p.list, p.PW > 600); }
function printCanvases(list, land, margin = '8mm') {
  const w = document.createElement('iframe'); w.style.cssText = 'position:fixed;width:0;height:0;border:0'; document.body.appendChild(w);
  w.contentDocument.write('<style>@page{size:A4 ' + (land ? 'landscape' : 'portrait') + ';margin:' + margin + '}body{margin:0}img{width:100%;page-break-after:always}img:last-child{page-break-after:auto}</style>' + list.map(c => '<img src="' + c.toDataURL('image/jpeg', 0.92) + '">').join('')); w.contentDocument.close();
  setTimeout(() => { w.contentWindow.focus(); w.contentWindow.print(); setTimeout(() => w.remove(), 60000); }, 400);
}

/* ---------- several bills on one A4 sheet ---------- */
// Picks the grid (and page turn) that lets the bills print biggest, draws dashed cutting lines between them.
const A4 = { w: 1240, h: 1754 };   // 150 dpi
function sheetGrid(n, aspect) {
  let best = null;
  for (const land of [false, true]) for (let cols = 1; cols <= n; cols++) {
    if (n % cols) continue; const rows = n / cols, W = land ? A4.h : A4.w, H = land ? A4.w : A4.h, m = 28, g = 36, cw = (W - 2 * m - (cols - 1) * g) / cols, ch = (H - 2 * m - (rows - 1) * g) / rows, k = Math.min(cw, ch * aspect);
    if (!best || k > best.k) best = { land, cols, rows, W, H, m, g, cw, ch, k };
  }
  return best;
}
async function billSheets(canvases, per) {
  per = Math.max(1, Math.round(+per) || 4);
  const aspect = canvases.reduce((a, c) => a + c.width / c.height, 0) / canvases.length, G = sheetGrid(per, aspect), out = [];
  for (let i = 0; i < canvases.length; i += per) {
    const pg = document.createElement('canvas'); pg.width = G.W; pg.height = G.H; const x = pg.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, G.W, G.H);
    x.strokeStyle = '#9aa5a0'; x.lineWidth = 2; x.setLineDash([14, 10]);
    for (let c = 1; c < G.cols; c++) { const lx = G.m + c * G.cw + (c - 0.5) * G.g; x.beginPath(); x.moveTo(lx, 8); x.lineTo(lx, G.H - 8); x.stroke(); }
    for (let r = 1; r < G.rows; r++) { const ly = G.m + r * G.ch + (r - 0.5) * G.g; x.beginPath(); x.moveTo(8, ly); x.lineTo(G.W - 8, ly); x.stroke(); }
    x.setLineDash([]); x.imageSmoothingQuality = 'high';
    canvases.slice(i, i + per).forEach((cv, j) => { const col = j % G.cols, row = Math.floor(j / G.cols), k = Math.min(G.cw / cv.width, G.ch / cv.height), w = cv.width * k, h = cv.height * k; x.drawImage(cv, G.m + col * (G.cw + G.g) + (G.cw - w) / 2, G.m + row * (G.ch + G.g), w, h); });
    out.push(pg);
  }
  return { list: out, land: G.land, PW: G.land ? 842 : 595, PH: G.land ? 595 : 842, grid: G };
}
