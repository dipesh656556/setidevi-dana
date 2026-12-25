'use strict';
/* ========== शाखा हिसाब: each period's milk payment, loan, savings sheets (from the office Excel files) ========== */
ACC.per = 3; ACC.perall = 2;
const PERKIND = { milkpay: '🥛 दूध भुक्तानी', loan: '🏦 ऋण कट्टी', msave: '💰 मासिक बचत', bsave: '🧒 बाल बचत', osave: '🎉 अन्य बचत' };
const perAll = () => live('per');
const MN = ['', 'बैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज', 'कार्तिक', 'मंसिर', 'पुष', 'माघ', 'फागुन', 'चैत'];
const perLabel = p => { const m = String(p).match(/^(\d+)-(\d+)-(\d+)\.\.(?:(\d+)-)?(\d+)$/); if (!m) return String(p); const a = MN[+m[2]] + ' ' + nd(+m[3]), b = (m[4] ? MN[+m[4]] + ' ' : '') + nd(+m[5]); return a + ' – ' + b; };
const perPeriods = (kind, br) => [...new Set(perAll().filter(r => r.kind === kind && (!br || r.br === br || r.br === 'all')).map(r => r.per))].sort().reverse();
const perRec = (kind, per, br) => perAll().find(r => r.kind === kind && r.per === per && r.br === br);
const perName = (br, no) => { const m = memAll().find(x => x.br === br && +x.fno === +no); return m ? m.name : ''; };
const f0 = v => (v === '' || v == null ? '' : num(Math.round(+v || 0)));
const sumc = (rows, i) => rows.reduce((t, r) => t + (+r[i] || 0), 0);
// the table of one branch / kind / period → {cols, rows, foot}
function perTable(kind, br, per) {
  const rec = perRec(kind, per, kind === 'bsave' ? 'all' : br); if (!rec) return null; const rs = rec.rows || [], C = (h, r) => ({ h, r: r ? 1 : 0 });
  if (kind === 'milkpay') return { cols: [C('दूध नं'), C('कृषक'), C('दूध लि.', 1), C('औसत दर', 1), C('दूध रकम', 1), C('चाडपर्व', 1), C('मासिक बचत', 1), C('ऋण कट्टी', 1), C('अन्य कट्टी', 1), C('भुक्तानी रकम', 1)], rows: rs.map(r => [nd(r[0]), r[1], num(r[2]), num(r[4]), f0(r[6]), f0(r[7]), f0(r[8]), f0(r[9]), f0(r[10]), f0(r[11])]), foot: [['जम्मा', nd(rs.length) + ' कृषक', num(sumc(rs, 2)), '', f0(sumc(rs, 6)), f0(sumc(rs, 7)), f0(sumc(rs, 8)), f0(sumc(rs, 9)), f0(sumc(rs, 10)), f0(sumc(rs, 11))]] };
  if (kind === 'loan') { const rem = r => Math.max(0, (+r[2] || 0) - Math.max(0, (+r[5] || 0) - (+r[3] || 0) - (+r[4] || 0))); return { cols: [C('दूध नं'), C('शेयर'), C('सदस्य'), C('सुरु बाँकी ऋण', 1), C('पा.प ब्याज', 1), C('यस ब्याज', 1), C('ऋण कट्टी', 1), C('कट्टी पछि बाँकी', 1)], rows: rs.map(r => [nd(r[1]), nd(r[0]), perName(br, r[1]), f0(r[2]), f0(r[3]), f0(r[4]), f0(r[5]), f0(rem(r))]), foot: [['जम्मा', '', nd(rs.length) + ' सदस्य', f0(sumc(rs, 2)), f0(sumc(rs, 3)), f0(sumc(rs, 4)), f0(sumc(rs, 5)), f0(rs.reduce((t, r) => t + rem(r), 0))]] }; }
  if (kind === 'msave') return { cols: [C('दूध नं'), C('शेयर'), C('सदस्य'), C('खाता नं'), C('रकम', 1)], rows: rs.map(r => [nd(r[0]), nd(r[1]), perName(br, r[0]), r[2], f0(r[3])]), foot: [['जम्मा', '', nd(rs.length) + ' खाता', '', f0(sumc(rs, 3))]] };
  if (kind === 'bsave') return { cols: [C('खाता नं'), C('नाम'), C('बाट (अभिभावक)'), C('रकम', 1)], rows: rs.map(r => [r[0], r[1], r[2], f0(r[3])]), foot: [['जम्मा', nd(rs.length) + ' खाता', '', f0(sumc(rs, 3))]] };
  return null;
}
R.per = (a, q) => {
  const mine = myBranch(), brs = branches().filter(b => b.id !== 'main' && b.type === 'center'), br = mine || q.b || (brs[0] || {}).id || '', kinds = Object.keys(PERKIND).filter(k => k !== 'osave' && (k !== 'bsave' || !mine)), kind = kinds.includes(q.k) ? q.k : 'milkpay';
  const pers = perPeriods(kind, br), per = pers.includes(q.p) ? q.p : pers[0], t = per ? perTable(kind, br, per) : null;
  const spec = t ? { title: PERKIND[kind].replace(/^[^\p{L}]+/u, '') + (kind === 'bsave' ? '' : ' — ' + brName(br)), sub: perLabel(per), table: { cols: t.cols, rows: t.rows, foot: t.foot } } : null, file = 'shakha_' + kind + '_' + (per || '');
  const lnk = k => '#/per?b=' + br + '&k=' + k;
  return {
    title: '📑 शाखा हिसाब',
    html: '<div class="card ctl"><form onsubmit="return false">' + (mine || kind === 'bsave' ? '' : selIn('b', '🏪 शाखा', brs.map(b => ({ v: b.id, label: b.name })), br)) + (pers.length ? selIn('p', '📅 अवधि', pers.map(p => ({ v: p, label: perLabel(p) })), per) : '') + '</form></div>' +
      '<div class="chips">' + kinds.map(k => '<a class="chip' + (k === kind ? ' on' : '') + '" href="' + lnk(k) + (per ? '' : '') + '">' + PERKIND[k] + '</a>').join('') + '</div>' +
      (t ? '<div class="acts"><button class="btn blue" id="pxl">📊 Excel</button><button class="btn blue" id="ppdf">📄 PDF</button></div>' +
        '<div class="report"><table class="tbl"><thead><tr>' + t.cols.map(c => '<th' + (c.r ? ' class="n"' : '') + '>' + esc(c.h) + '</th>').join('') + '</tr></thead><tbody>' + t.rows.map(r => '<tr>' + r.map((v, i) => '<td' + (t.cols[i].r ? ' class="n"' : '') + '>' + esc(v) + '</td>').join('') + '</tr>').join('') + t.foot.map(r => '<tr class="tot">' + r.map((v, i) => '<td' + (t.cols[i].r ? ' class="n"' : '') + '><b>' + esc(v) + '</b></td>').join('') + '</tr>').join('') + '</tbody></table></div>'
        + (kind === 'loan' ? '<p class="muted">कट्टी पछि बाँकी = सुरु बाँकी ऋण − (ऋण कट्टी − ब्याज)। अन्तिम हिसाब FINMAN अनुसार।</p>' : '')
        : '<div class="card">यो शाखा / किसिमको हिसाब अहिले आएको छैन।</div>') +
      (lvl() <= 2 ? '<div class="acts"><a class="btn green" href="#/perall">📊 सबै शाखाको सारांश (एडमिन)</a></div>' : ''),
    after() {
      const f = document.querySelector('.ctl form'), go2 = () => go('#/per?b=' + (f.elements.b ? f.elements.b.value : br) + '&k=' + kind + '&p=' + (f.elements.p ? f.elements.p.value : ''));
      if (f.elements.b) f.elements.b.onchange = go2; if (f.elements.p) f.elements.p.onchange = go2;
      if (spec) { $('#pxl').onclick = () => exportXlsx(spec, file); $('#ppdf').onclick = () => exportPdf(spec, file); }
    },
  };
};
// admin: all branches together for one period
R.perall = (a, q) => {
  const allp = [...new Set(perAll().map(r => r.per))].sort().reverse(), per = allp.includes(q.p) ? q.p : allp[0], brs = branches().filter(b => b.id !== 'main' && b.type === 'center');
  if (!per) return { title: '📊 सबै शाखा', html: '<div class="card">अहिले हिसाब आएको छैन।</div>' };
  const C = (h, r) => ({ h, r: r ? 1 : 0 }), pay = [], loan = [], sv = [];
  const rows = brs.map(b => { const m = perRec('milkpay', per, b.id), l = perRec('loan', per, b.id), s = perRec('msave', per, b.id), mr = m ? m.rows : [], lr = l ? l.rows : [], sr = s ? s.rows : [];
    return [b.name, nd(mr.length), num(sumc(mr, 2)), f0(sumc(mr, 6)), f0(sumc(mr, 7)), f0(sumc(mr, 8)), f0(sumc(mr, 9)), f0(sumc(mr, 10)), f0(sumc(mr, 11)), f0(sumc(lr, 2)), f0(sumc(lr, 5)), f0(sumc(sr, 3))]; });
  const tot = i => rows.reduce((t, r) => t + (+String(r[i]).replace(/[^\d.\-०-९]/g, '') || 0), 0); void tot;
  const raw = brs.map(b => { const m = perRec('milkpay', per, b.id), l = perRec('loan', per, b.id), s = perRec('msave', per, b.id); return [m ? m.rows.length : 0, m ? sumc(m.rows, 2) : 0, m ? sumc(m.rows, 6) : 0, m ? sumc(m.rows, 7) : 0, m ? sumc(m.rows, 8) : 0, m ? sumc(m.rows, 9) : 0, m ? sumc(m.rows, 10) : 0, m ? sumc(m.rows, 11) : 0, l ? sumc(l.rows, 2) : 0, l ? sumc(l.rows, 5) : 0, s ? sumc(s.rows, 3) : 0]; });
  const T = raw.reduce((t, r) => r.map((v, i) => (t[i] || 0) + v), []), bs = perAll().filter(r => r.kind === 'bsave').reduce((t, r) => t + sumc(r.rows, 3), 0);
  const cols = [C('शाखा'), C('कृषक', 1), C('दूध लि.', 1), C('दूध रकम', 1), C('चाडपर्व', 1), C('मासिक बचत', 1), C('ऋण कट्टी', 1), C('अन्य कट्टी', 1), C('भुक्तानी', 1), C('जम्मा बाँकी ऋण', 1), C('ऋण कट्टी (ऋण अवधि)', 1), C('मासिक बचत फाइल', 1)];
  const foot = [['जम्मा', nd(T[0]), num(T[1]), f0(T[2]), f0(T[3]), f0(T[4]), f0(T[5]), f0(T[6]), f0(T[7]), f0(T[8]), f0(T[9]), f0(T[10])]];
  const spec = { title: 'सबै शाखाको सारांश', sub: perLabel(per), table: { cols, rows, foot } }, file = 'sabai_shakha_' + per;
  return {
    title: '📊 सबै शाखाको सारांश',
    html: '<div class="card ctl"><form onsubmit="return false">' + selIn('p', '📅 अवधि', allp.map(p => ({ v: p, label: perLabel(p) })), per) + '</form></div>' +
      '<div class="kpis">' + kpi('भुक्तानी रकम', f0(T[7]), '', '#/perall') + kpi('जम्मा ऋण कट्टी', f0(T[5]), '', '#/perall') + kpi('जम्मा बाँकी ऋण', f0(T[8]), '', '#/perall', 'warn') + kpi('बाल बचत फाइल', f0(bs), '', '#/per?k=bsave') + '</div>' +
      '<div class="acts"><button class="btn blue" id="pxl">📊 Excel</button><button class="btn blue" id="ppdf">📄 PDF</button><a class="btn grey" href="#/per">📑 शाखा अनुसार हेर्ने</a></div>' +
      '<div class="report"><table class="tbl"><thead><tr>' + cols.map(c => '<th' + (c.r ? ' class="n"' : '') + '>' + esc(c.h) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map((v, i) => '<td' + (cols[i].r ? ' class="n"' : '') + '>' + esc(v) + '</td>').join('') + '</tr>').join('') + '<tr class="tot">' + foot[0].map((v, i) => '<td' + (cols[i].r ? ' class="n"' : '') + '><b>' + esc(v) + '</b></td>').join('') + '</tr></tbody></table></div>' +
      '<p class="muted">ऋण (बाँकी र कट्टी) अर्कै अवधिको फाइलबाट आएको हुन सक्छ — शाखा हिसाबमा अवधि हेर्नुहोस्।</p>',
    after() { const f = document.querySelector('.ctl form'); f.elements.p.onchange = () => go('#/perall?p=' + f.elements.p.value); $('#pxl').onclick = () => exportXlsx(spec, file); $('#ppdf').onclick = () => exportPdf(spec, file); },
  };
};
// owner: read the period file (milk payment / loan / savings sheets) made from the office Excel files
function perImport(list) {
  const now = new Date().toISOString(); let n = 0;
  list.forEach(p => {
    const id = 'pr_' + p.kind + '_' + p.per + '_' + p.br, rec = { id, kind: p.kind, per: p.per, br: p.br, rows: p.rows, imp: now }, old = anyId('per', id);
    if (old && JSON.stringify(old.rows) === JSON.stringify(rec.rows)) return;
    rec.u = now; rec.by = me(); rec.uid = (old && old.uid) || myId(); const i = S.per.findIndex(r => r.id === id); if (i >= 0) S.per[i] = rec; else S.per.push(rec); S.dirty['per:' + id] = 1; n++;
  });
  persist(); return n;
}
