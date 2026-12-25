'use strict';
/* ========== दूध बिक्री: party-wise milk sales + udharo, copied from Dairy co. (owner / top only, read-only here) ========== */
ACC.msal = 2; ACC.msalv = 2;
const msAll = () => live('msal').sort((a, b) => (+String(a.code).replace(/\D/g, '') || 0) - (+String(b.code).replace(/\D/g, '') || 0));
const msMons = l => [...new Set(l.flatMap(p => Object.keys(p.mon || {}).map(Number).concat((p.rows || []).map(r => +String(r[0]).slice(0, 2)))))].sort((x, y) => MEMMON.indexOf(x) - MEMMON.indexOf(y));
const msRows = (p, mo) => (p.rows || []).filter(r => +String(r[0]).slice(0, 2) === mo);
const msLit = (p, mo) => (mo ? msRows(p, mo) : p.rows || []).reduce((t, r) => t + (+r[1] || 0), 0);
const msAmt = (p, mo) => (mo ? msRows(p, mo) : p.rows || []).reduce((t, r) => t + (+r[8] || 0), 0);
const msFat = (p, mo) => { const rs = mo ? msRows(p, mo) : p.rows || [], q = rs.reduce((t, r) => t + (+r[1] || 0), 0); return q ? rs.reduce((t, r) => t + (+r[1] || 0) * (+r[2] || 0), 0) / q : 0; };
const msSnf = (p, mo) => { const rs = mo ? msRows(p, mo) : p.rows || [], q = rs.reduce((t, r) => t + (+r[1] || 0), 0); return q ? rs.reduce((t, r) => t + (+r[1] || 0) * (+r[3] || 0), 0) / q : 0; };
const drcr = v => num(Math.abs(v)) + (v < 0 ? ' Cr' : ' Dr');
const f2 = v => (v == null || v === '' ? '—' : (+v).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

R.msal = () => {
  const l = msAll(); if (!l.length) return { title: '🥛💰 दूध बिक्री', html: '<div class="card">अहिले बिक्रीको डाटा आएको छैन।' + (lvl() === 1 ? ' ☁️ अनलाइन पेजमा "Dairy co. बाट आएको फाइल" बटन प्रयोग गर्नुहोस्।' : '') + '</div>' };
  const months = msMons(l), first = months[0], last = months[months.length - 1];
  const open = l.reduce((t, p) => t + ((p.mon && p.mon[first] && p.mon[first][0]) || 0), 0), close = l.reduce((t, p) => t + ((p.mon && p.mon[last] && p.mon[last][3]) || 0), 0);
  const sale = l.reduce((t, p) => t + Object.keys(p.mon || {}).reduce((a, k) => a + (p.mon[k][1] || 0), 0), 0), got = l.reduce((t, p) => t + Object.keys(p.mon || {}).reduce((a, k) => a + (p.mon[k][2] || 0), 0), 0);
  const lit = l.reduce((t, p) => t + msLit(p), 0);
  const tr = (a, b, c, d, e, f, g, h) => '<tr><td>' + a + '</td><td class="n">' + b + '</td><td class="n">' + c + '</td><td class="n">' + d + '</td><td class="n">' + e + '</td><td class="n">' + f + '</td><td class="n">' + g + '</td><td class="n">' + h + '</td></tr>';
  const partyT = l.map(p => { const m = p.mon || {}, ks = Object.keys(m); const o = (m[first] || [0])[0], dr = ks.reduce((t, k) => t + (m[k][1] || 0), 0), cr = ks.reduce((t, k) => t + (m[k][2] || 0), 0), c = (m[last] || [0, 0, 0, 0])[3];
    return '<tr class="tap" onclick="go(\'#/msalv/' + esc(p.id) + '\')"><td><b>' + esc(p.name) + '</b><br><small>' + esc(p.code) + '</small></td><td class="n">' + num(msLit(p)) + '</td><td class="n">' + f2(o) + '</td><td class="n">' + f2(dr) + '</td><td class="n">' + f2(cr) + '</td><td class="n"><b>' + f2(c) + '</b></td></tr>'; }).join('');
  const monT = months.map(mo => { const lt = l.reduce((t, p) => t + msLit(p, mo), 0), am = l.reduce((t, p) => t + msAmt(p, mo), 0), dr = l.reduce((t, p) => t + (((p.mon || {})[mo] || [0, 0])[1] || 0), 0), cr = l.reduce((t, p) => t + (((p.mon || {})[mo] || [0, 0, 0])[2] || 0), 0), cl = l.reduce((t, p) => t + (((p.mon || {})[mo] || [0, 0, 0, 0])[3] || 0), 0);
    return '<tr><td>' + monName(mo) + '</td><td class="n">' + num(lt) + '</td><td class="n">' + (lt ? num(am / lt) : '') + '</td><td class="n">' + f2(dr) + '</td><td class="n">' + f2(cr) + '</td><td class="n">' + f2(cl) + '</td></tr>'; }).join('');
  return {
    title: '🥛💰 दूध बिक्री',
    html: '<div class="kpis">' + kpi('बिक्री दूध (लि.)', num(lit), '', '#/msal') + kpi('जम्मा बिक्री रकम', num(sale), '', '#/msal') + kpi('प्राप्त रकम', num(got), '', '#/msal') + kpi(monName(last) + ' सम्मको बाँकी (उधारो)', num(close), 'सुरुको: ' + num(open), '#/msal', 'warn') + '</div>' +
      '<h3>🏢 पार्टी अनुसार (' + monName(first) + ' देखि ' + monName(last) + ')</h3><div class="report"><table class="tbl"><thead><tr><th>पार्टी</th><th class="n">दूध लि.</th><th class="n">सुरु बाँकी</th><th class="n">बिक्री (Dr)</th><th class="n">प्राप्त (Cr)</th><th class="n">हालको बाँकी</th></tr></thead><tbody>' + partyT + '</tbody></table></div>' +
      '<h3>📅 महिना अनुसार बिक्री रिपोर्ट (आर्थिक वर्ष ' + esc(l[0].fy || '') + ')</h3><div class="report"><table class="tbl"><thead><tr><th>महिना</th><th class="n">दूध लि.</th><th class="n">औसत दर</th><th class="n">बिक्री (Dr)</th><th class="n">प्राप्त (Cr)</th><th class="n">महिनाको अन्त्य बाँकी</th></tr></thead><tbody>' + monT + '</tbody></table></div>' +
      '<p class="muted">यो डाटा Dairy co. बाट लिइएको हो (हेर्न मात्र)। मालिक / माथिल्लो तहका लागि मात्र। अन्तिम अपडेट: ' + esc(String(l[0].imp || '').slice(0, 10)) + '</p>',
  };
};
R.msalv = (id, q) => {
  const p = byId('msal', id); if (!p) return { title: 'बिक्री', html: '<div class="card">भेटिएन</div>' };
  const months = msMons([p]), mo = +q.m || months[months.length - 1], m = p.mon || {};
  const monT = months.map(n => { const v = m[n] || [0, 0, 0, 0]; return '<tr class="tap" onclick="go(\'#/msalv/' + esc(p.id) + '?m=' + n + '\')"><td>' + monName(n) + '</td><td class="n">' + num(msLit(p, n)) + '</td><td class="n">' + f2(v[0]) + '</td><td class="n">' + f2(v[1]) + '</td><td class="n">' + f2(v[2]) + '</td><td class="n"><b>' + f2(v[3]) + '</b></td></tr>'; }).join('');
  const rows = msRows(p, mo), led = (p.led || []).filter(r => +String(r[0]).slice(0, 2) === mo);
  const T = rows.reduce((a, r) => { a[0] += +r[1] || 0; a[1] += +r[4] || 0; a[2] += +r[5] || 0; a[3] += +r[6] || 0; a[4] += +r[7] || 0; a[5] += +r[8] || 0; return a; }, [0, 0, 0, 0, 0, 0]);
  const dT = rows.map(r => '<tr><td>' + nd(String(r[0]).replace('-', '/')) + '</td><td class="n">' + num(r[1]) + '</td><td class="n">' + r[2] + '</td><td class="n">' + r[3] + '</td><td class="n">' + f2(r[4]) + '</td><td class="n">' + f2(r[5]) + '</td><td class="n">' + f2(r[6]) + '</td><td class="n">' + f2(r[7]) + '</td><td class="n"><b>' + f2(r[8]) + '</b></td><td class="n">' + f2(r[9]) + '</td></tr>').join('');
  const lT = led.map(r => '<tr><td>' + nd(String(r[0]).replace('-', '/')) + '</td><td class="n">' + num(r[3]) + '</td><td class="n">' + f2(r[4]) + '</td><td class="n">' + drcr(r[5]) + '</td></tr>').join('');
  return {
    title: '🏢 ' + esc(p.name),
    html: '<div class="card"><b>' + esc(p.name) + '</b><br><small>कोड ' + esc(p.code) + '</small></div>' +
      '<h3>📅 महिना अनुसार खाता</h3><div class="report"><table class="tbl"><thead><tr><th>महिना</th><th class="n">दूध लि.</th><th class="n">सुरु बाँकी</th><th class="n">बिक्री (Dr)</th><th class="n">प्राप्त (Cr)</th><th class="n">अन्त्य बाँकी</th></tr></thead><tbody>' + monT + '</tbody></table></div>' +
      '<h3>🥛 ' + monName(mo) + ' — दैनिक बिक्री</h3>' + (rows.length ? '<div class="report"><table class="tbl"><thead><tr><th>मिति</th><th class="n">दूध</th><th class="n">फ्याट</th><th class="n">SNF</th><th class="n">फ्याट रकम</th><th class="n">SNF रकम</th><th class="n">TS रकम</th><th class="n">अन्य</th><th class="n">जम्मा</th><th class="n">दर</th></tr></thead><tbody>' + dT +
        '<tr><td><b>जम्मा</b></td><td class="n"><b>' + num(T[0]) + '</b></td><td class="n">' + (T[0] ? (rows.reduce((t, r) => t + r[1] * r[2], 0) / T[0]).toFixed(2) : '') + '</td><td class="n">' + (T[0] ? (rows.reduce((t, r) => t + r[1] * r[3], 0) / T[0]).toFixed(2) : '') + '</td><td class="n">' + f2(T[1]) + '</td><td class="n">' + f2(T[2]) + '</td><td class="n">' + f2(T[3]) + '</td><td class="n">' + f2(T[4]) + '</td><td class="n"><b>' + f2(T[5]) + '</b></td><td class="n">' + (T[0] ? f2(T[5] / T[0]) : '') + '</td></tr></tbody></table></div>' : '<div class="card">यो महिना दूध बिक्री छैन।</div>') +
      (led.length ? '<h3>📒 ' + monName(mo) + ' — खाता (Ledger)</h3><div class="report"><table class="tbl"><thead><tr><th>मिति</th><th class="n">दूध</th><th class="n">बिक्री</th><th class="n">बाँकी</th></tr></thead><tbody>' + lT + '</tbody></table></div>' : '') +
      '<p class="muted">Dairy co. बाट लिइएको (हेर्न मात्र)। अन्तिम अपडेट: ' + esc(String(p.imp || '').slice(0, 10)) + '</p>',
  };
};
// owner: read the sales file made from Dairy co. (Customer Statement) and add / refresh the parties
function msalImport(j) {
  const now = new Date().toISOString(); let n = 0;
  (j.sales || []).forEach(p => {
    const id = 'ms_' + p.id, rec = { id, code: p.id, name: p.name, fy: j.fy || '', mon: p.mon || {}, rows: p.rows || [], led: p.led || [], imp: now };
    const old = anyId('msal', id); if (old && JSON.stringify([old.name, old.mon, old.rows, old.led]) === JSON.stringify([rec.name, rec.mon, rec.rows, rec.led])) return;
    rec.u = now; rec.by = me(); rec.uid = (old && old.uid) || myId(); const i = S.msal.findIndex(r => r.id === id); if (i >= 0) S.msal[i] = rec; else S.msal.push(rec); S.dirty['msal:' + id] = 1; n++;
  });
  persist(); return n;
}
