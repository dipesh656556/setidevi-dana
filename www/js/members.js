'use strict';
/* ========== सदस्य / दूध: farmers and their daily milk, copied from Dairy co. (read-only here) ========== */
const MEMBR = { 1: 'p_c1', 2: 'p_c4', 3: 'p_c2', 4: 'p_c6', 5: 'p_c5', 6: 'p_c7', 7: 'p_c3' };   // Dairy co. centre number → our branch
const memAll = () => live('mem');
const memTot = m => (m.d || []).reduce((a, r) => a + (+r[1] || 0) + (+r[2] || 0), 0);
const monTot = (m, mo) => (m.d || []).filter(r => +String(r[0]).slice(0, 2) === mo).reduce((a, r) => a + (+r[1] || 0) + (+r[2] || 0), 0);
const MEMMON = [4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2, 3];
const monName = n => ['बैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज', 'कार्तिक', 'मंसिर', 'पुष', 'माघ', 'फागुन', 'चैत'][n - 1] || String(n);
ACC.mem = 3; ACC.memv = 3;
R.mem = (a, q) => {
  const mine = myBranch(), br = mine || q.b || '', s = (q.s || '').trim().toLowerCase();
  let l = memAll(); if (br) l = l.filter(m => m.br === br);
  const all = l; if (s) l = l.filter(m => (m.name + ' ' + m.fno + ' ' + m.mno + ' ' + (m.phone || '')).toLowerCase().includes(s));
  l = l.sort((x, y) => String(x.br).localeCompare(y.br) || (+x.fno || 0) - (+y.fno || 0));
  const months = [...new Set(all.flatMap(m => (m.d || []).map(r => +String(r[0]).slice(0, 2))))].sort((x, y) => MEMMON.indexOf(x) - MEMMON.indexOf(y));
  const last = months[months.length - 1], lit = all.reduce((t, m) => t + monTot(m, last), 0), tot = all.reduce((t, m) => t + memTot(m), 0);
  const brs = branches().filter(b => b.id !== 'main' && b.type === 'center');
  return {
    title: '👨‍🌾 सदस्य / दूध',
    html: (!memAll().length ? '<div class="card">अहिले सदस्यको डाटा आएको छैन।' + (lvl() === 1 ? ' ☁️ अनलाइन पेजमा "Dairy co. बाट आएको फाइल import" बटन प्रयोग गर्नुहोस्।' : '') + '</div>' : '') +
      '<div class="card ctl"><form onsubmit="return false">' + (mine ? '' : selIn('b', '🏪 शाखा', [{ v: '', label: 'सबै शाखा' }].concat(brs.map(b => ({ v: b.id, label: b.name }))), br)) + '<label class="fld"><span>🔎 खोज्नुहोस् (नाम / नम्बर / फोन)</span><input name="s" value="' + esc(q.s || '') + '"></label></form></div>' +
      '<div class="kpis">' + kpi('सदस्य', nd(all.length), '', '#/mem') + kpi(last ? monName(last) + ' को दूध (लि.)' : 'दूध', num(lit), '', '#/mem') + kpi('यो वर्षको जम्मा (लि.)', num(tot), '', '#/mem') + '</div>' +
      '<div class="report">' + l.slice(0, 150).map(m => listRow('#/memv/' + m.id, esc(m.fno), '<b>' + esc(m.name) + '</b><small>' + esc(brName(m.br)) + (m.phone ? ' · ' + esc(m.phone) : '') + '</small>', '<b>' + num(memTot(m)) + '</b> लि.')).join('') + '</div>' +
      (l.length > 150 ? '<p class="muted">पहिलो १५० मात्र देखाइएको छ — खोज्नुहोस् वा शाखा छान्नुहोस् (जम्मा ' + nd(l.length) + ')।</p>' : ''),
    after() {
      const f = document.querySelector('.ctl form'), go2 = () => go('#/mem?b=' + (f.elements.b ? f.elements.b.value : '') + '&s=' + encodeURIComponent(f.elements.s.value));
      if (f.elements.b) f.elements.b.onchange = go2; f.elements.s.onchange = go2;
    },
  };
};
R.memv = (id, q) => {
  const m = byId('mem', id); if (!m) return { title: 'सदस्य', html: '<div class="card">भेटिएन</div>' };
  const months = [...new Set((m.d || []).map(r => +String(r[0]).slice(0, 2)))].sort((x, y) => MEMMON.indexOf(x) - MEMMON.indexOf(y)), mo = +q.m || months[months.length - 1];
  const amt = {}; (m.mon || []).forEach(r => { if (r[4]) amt[+r[0]] = r[4]; }); Object.keys(m.pay || {}).forEach(k => { const mo = +k.split('-')[0]; if (!amt[mo] || typeof amt[mo] === 'number') amt[mo] = (amt[mo] || 0) + (+m.pay[k][2] || 0); });
  const days = (m.d || []).filter(r => +String(r[0]).slice(0, 2) === mo);
  return {
    title: '👨‍🌾 ' + esc(m.name),
    html: '<div class="card"><b>' + esc(m.name) + '</b><br><small>सदस्य नं. ' + esc(m.fno) + (m.mno ? ' · शेयर नं. ' + esc(m.mno) : '') + ' · ' + esc(brName(m.br)) + (m.phone ? ' · ☎ ' + esc(m.phone) : '') + '</small></div>' +
      (isBr() ? '<a class="btn grey" href="#/nreq?m=' + m.id + '">✏️ नाम सच्याउन अनुरोध</a>' : '') +
      '<h3>📅 महिना अनुसार</h3><div class="report"><table class="tbl"><thead><tr><th>महिना</th><th class="n">बिहान</th><th class="n">साँझ</th><th class="n">जम्मा लि.</th><th class="n">रकम</th></tr></thead><tbody>' +
      months.map(n => { const ds = (m.d || []).filter(r => +String(r[0]).slice(0, 2) === n), a = ds.reduce((t, r) => t + (+r[1] || 0), 0), e = ds.reduce((t, r) => t + (+r[2] || 0), 0); return '<tr class="tap" onclick="go(\'#/memv/' + m.id + '?m=' + n + '\')"><td>' + monName(n) + '</td><td class="n">' + num(a) + '</td><td class="n">' + num(e) + '</td><td class="n"><b>' + num(a + e) + '</b></td><td class="n">' + (amt[n] ? (typeof amt[n] === 'number' ? num(amt[n]) : esc(amt[n])) : '—') + '</td></tr>'; }).join('') +
      '<tr><td><b>जम्मा</b></td><td></td><td></td><td class="n"><b>' + num(memTot(m)) + '</b></td><td></td></tr></tbody></table></div>' +
      payTable(m) +
      '<h3>🥛 ' + monName(mo) + ' — दैनिक</h3><div class="report"><table class="tbl"><thead><tr><th>मिति</th><th class="n">बिहान</th><th class="n">फ्याट</th><th class="n">SNF</th><th class="n">साँझ</th><th class="n">फ्याट</th><th class="n">SNF</th><th class="n">जम्मा</th></tr></thead><tbody>' +
      days.map(r => { const q = v => (v == null || v === '' ? '—' : num(v)); return '<tr><td>' + nd(String(r[0]).replace('-', '/')) + '</td><td class="n">' + num(r[1]) + '</td><td class="n">' + q(r[3]) + '</td><td class="n">' + q(r[4]) + '</td><td class="n">' + num(r[2]) + '</td><td class="n">' + q(r[5]) + '</td><td class="n">' + q(r[6]) + '</td><td class="n"><b>' + num((+r[1] || 0) + (+r[2] || 0)) + '</b></td></tr>'; }).join('') + '</tbody></table></div>' +
      '<p class="muted">यो डाटा Dairy co. बाट लिइएको हो (हेर्न मात्र)। अन्तिम अपडेट: ' + esc(String(m.imp || '').slice(0, 10)) + '</p>',
  };
};
// 15-day payment sheet (from Dairy co. "Farmer Report"): milk, rate, amount, savings, loan cut, net
function payTable(m) {
  const ks = Object.keys(m.pay || {}).sort((a, b) => { const [x, y] = a.split('-').map(Number), [p, q] = b.split('-').map(Number); return MEMMON.indexOf(x) - MEMMON.indexOf(p) || y - q; });
  if (!ks.length) return '';
  const T = [0, 0, 0, 0, 0, 0, 0]; ks.forEach(k => m.pay[k].forEach((v, i) => { T[i] += +v || 0; }));
  return '<h3>💰 १५ दिनको भुक्तानी</h3><div class="report"><table class="tbl"><thead><tr><th>अवधि</th><th class="n">दूध</th><th class="n">दर</th><th class="n">रकम</th><th class="n">चाडपर्ब</th><th class="n">मासिक बचत</th><th class="n">ऋण कट्टी</th><th class="n">खुद</th></tr></thead><tbody>' +
    ks.map(k => { const [mo, se] = k.split('-').map(Number), v = m.pay[k]; return '<tr><td>' + monName(mo) + (se === 1 ? ' १–१५' : ' १६–अन्त्य') + '</td><td class="n">' + num(v[0]) + '</td><td class="n">' + num(v[1]) + '</td><td class="n">' + num(v[2]) + '</td><td class="n">' + (v[3] ? num(v[3]) : '') + '</td><td class="n">' + (v[4] ? num(v[4]) : '') + '</td><td class="n">' + (v[5] ? num(v[5]) : '') + '</td><td class="n"><b>' + num(v[6]) + '</b></td></tr>'; }).join('') +
    '<tr><td><b>जम्मा</b></td><td class="n">' + num(T[0]) + '</td><td></td><td class="n"><b>' + num(T[2]) + '</b></td><td class="n">' + num(T[3]) + '</td><td class="n">' + num(T[4]) + '</td><td class="n">' + num(T[5]) + '</td><td class="n"><b>' + num(T[6]) + '</b></td></tr></tbody></table></div>';
}
// owner: read the file made from Dairy co. and add / refresh the members
function memImport(txt) {
  const j = JSON.parse(txt); if (Array.isArray(j) && j[0] && j[0].kind) return perImport(j); if (j && j.sales && !j.farmers) return msalImport(j); if (j && j.pay && !j.farmers) return memImportPay(j);
  if (j && j.mchk) return mchkImport(j.mchk);
  if (j && j.ssn) return ssnImport(j.ssn);
  if (j && j.add && !j.farmers) return memImportAdd(j);
  if (!j || !j.farmers || !j.milk) throw new Error('bad');
  const now = new Date().toISOString(); let n = 0;
  j.farmers.forEach(f => {
    const br = MEMBR[f.cid]; if (!br) return; const mm = j.milk[f.id] || { d: [], m: [] }, id = 'mb' + f.id;
    const rec = { id, did: f.id, fno: f.fno, mno: f.mno || '', name: f.name, phone: f.phone || '', br, fy: j.fy, d: mm.d, pay: mm.pay || {}, mon: (mm.m || []).map(r => [+r[0], r[2], r[3], r[4], r[5] || '']), imp: now };
    const old = anyId('mem', id); if (old && JSON.stringify([old.name, old.phone, old.d, old.mon, old.pay]) === JSON.stringify([rec.name, rec.phone, rec.d, rec.mon, rec.pay])) return;
    rec.u = now; rec.by = me(); rec.uid = (old && old.uid) || myId(); const i = S.mem.findIndex(r => r.id === id); if (i >= 0) S.mem[i] = rec; else S.mem.push(rec); S.dirty['mem:' + id] = 1; n++;
  });
  persist(); return n;
}
// the 15-day payment file: add each member's payment rows to the member already there (matched by branch + farmer no.)
function memImportPay(j) {
  const now = new Date().toISOString(); let n = 0;
  Object.keys(j.pay).forEach(cid => {
    const br = MEMBR[cid]; if (!br) return; const mine = {}; memAll().forEach(m => { if (m.br === br) mine[String(m.fno)] = m; });
    Object.keys(j.pay[cid]).forEach(fno => {
      const m = mine[fno]; if (!m) return; const p = j.pay[cid][fno].p; if (JSON.stringify(m.pay || {}) === JSON.stringify(p)) return;
      m.pay = p; m.u = now; m.by = me(); S.dirty['mem:' + m.id] = 1; n++;
    });
  });
  persist(); return n;
}

// the daily-milk top-up file: for each member add / replace only the days in the file (other days, phone etc. stay)
function memImportAdd(j) {
  const now = new Date().toISOString(); let n = 0;
  Object.keys(j.add).forEach(cid => {
    const br = MEMBR[cid]; if (!br) return; const mine = {}; memAll().forEach(m => { if (m.br === br) mine[String(m.fno)] = m; });
    Object.keys(j.add[cid]).forEach(fno => {
      const m = mine[fno]; if (!m) return; const mp = {}; (m.d || []).forEach(r => { mp[r[0]] = r; }); j.add[cid][fno].d.forEach(r => { mp[r[0]] = r; });
      const d = Object.keys(mp).sort((a, b) => MEMMON.indexOf(+a.slice(0, 2)) - MEMMON.indexOf(+b.slice(0, 2)) || (a < b ? -1 : 1)).map(k => mp[k]);
      if (JSON.stringify(d) === JSON.stringify(m.d || [])) return;
      m.d = d; m.u = now; m.by = me(); S.dirty['mem:' + m.id] = 1; n++;
    });
  });
  persist(); return n;
}
