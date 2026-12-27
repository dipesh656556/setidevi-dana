'use strict';
/* ========== शाखा हिसाब: each period's milk payment, loan, savings sheets (from the office Excel files) ========== */
ACC.per = 3; ACC.perall = 2;
const PERKIND = { milkpay: '🥛 दूध भुक्तानी', loan: '🏦 ऋण कट्टी', msave: '💰 मासिक बचत', bsave: '🧒 बाल बचत', osave: '🎉 अन्य बचत' };
const perAll = () => live('per');
const MN = ['', 'बैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज', 'कार्तिक', 'मंसिर', 'पुष', 'माघ', 'फागुन', 'चैत'];
const perLabel = p => { const m = String(p).match(/^(\d+)-(\d+)-(\d+)\.\.(?:(\d+)-)?(\d+)$/); if (!m) return String(p); const a = MN[+m[2]] + ' ' + nd(+m[3]), b = (m[4] ? MN[+m[4]] + ' ' : '') + nd(+m[5]); return a + ' – ' + b; };
const perPeriods = (kind, br) => kind === 'osave' ? perPeriods('msave', br) : [...new Set(perAll().filter(r => r.kind === kind && (!br || r.br === br || r.br === 'all')).map(r => r.per))].sort().reverse();
const perRec0 = (kind, per, br) => perAll().find(r => r.kind === kind && r.per === per && r.br === br);
// the branch manager's own corrections (pup records) sit on top of the office sheet
const perRec = (kind, per, br) => {
  const pu = (S.pup || []).find(x => x.id === 'pu_' + kind + '_' + per + '_' + br && !x.del);
  if (kind === 'osave') return pu && (pu.add || []).length ? { kind, per, br, rows: pu.add } : null;
  let r = perRec0(kind, per, br); if (!r) return r;
  const ix = kind === 'loan' ? 5 : (kind === 'msave' || kind === 'bsave') ? 3 : -1;
  if (pu && pu.ed && ix >= 0) r = Object.assign({}, r, { rows: r.rows.map((x, i) => { if (pu.ed[i] === undefined) return x; const y = x.slice(); y[ix] = pu.ed[i]; return y; }) });
  if (kind === 'milkpay') return dsaleOverlay(psubOverlay(kind, r, per, br), per, br);
  return kind === 'loan' || kind === 'msave' ? psubOverlay(kind, r, per, br) : r;
};
const perName = (br, no) => { const m = memAll().find(x => x.br === br && +x.fno === +no); return m ? m.name : ''; };
const f0 = v => (v === '' || v == null ? '' : num(Math.round(+v || 0)));
const sumc = (rows, i) => rows.reduce((t, r) => t + (+r[i] || 0), 0);
// the table of one branch / kind / period → {cols, rows, foot}
function perTable(kind, br, per) {
  const rec = perRec(kind, per, br) || (kind === 'bsave' && !myBranch() ? perRec(kind, per, 'all') : null); if (!rec) return null; const rs = rec.rows || [], C = (h, r) => ({ h, r: r ? 1 : 0 });
  if (kind === 'milkpay') return { cols: [C('दूध नं'), C('कृषक'), C('दूध लि.', 1), C('औसत दर', 1), C('दूध रकम', 1), C('चाडपर्व', 1), C('मासिक बचत', 1), C('ऋण कट्टी', 1), C('अन्य कट्टी', 1), C('भुक्तानी रकम', 1)], rows: rs.map(r => [nd(r[0]), r[1], num(r[2]), num(r[4]), f0(r[6]), f0(r[7]), f0(r[8]), f0(r[9]), f0(r[10]), f0(r[11])]), foot: [['जम्मा', nd(rs.length) + ' कृषक', num(sumc(rs, 2)), '', f0(sumc(rs, 6)), f0(sumc(rs, 7)), f0(sumc(rs, 8)), f0(sumc(rs, 9)), f0(sumc(rs, 10)), f0(sumc(rs, 11))]] };
  if (kind === 'loan') { const rem = r => Math.max(0, (+r[2] || 0) - Math.max(0, (+r[5] || 0) - (+r[3] || 0) - (+r[4] || 0))); return { cols: [C('दूध नं'), C('शेयर'), C('सदस्य'), C('सुरु बाँकी ऋण', 1), C('पा.प ब्याज', 1), C('यस ब्याज', 1), C('ऋण कट्टी', 1), C('कट्टी पछि बाँकी', 1)], rows: rs.map(r => [nd(r[1]), nd(r[0]), perName(br, r[1]), f0(r[2]), f0(r[3]), f0(r[4]), f0(r[5]), f0(rem(r))]), foot: [['जम्मा', '', nd(rs.length) + ' सदस्य', f0(sumc(rs, 2)), f0(sumc(rs, 3)), f0(sumc(rs, 4)), f0(sumc(rs, 5)), f0(rs.reduce((t, r) => t + rem(r), 0))]] }; }
  if (kind === 'msave') return { cols: [C('दूध नं'), C('शेयर'), C('सदस्य'), C('खाता नं'), C('रकम', 1)], rows: rs.map(r => [nd(r[0]), nd(r[1]), perName(br, r[0]), r[2], f0(r[3])]), foot: [['जम्मा', '', nd(rs.length) + ' खाता', '', f0(sumc(rs, 3))]] };
  if (kind === 'bsave') return { cols: [C('खाता नं'), C('नाम'), C('कसको दूध भुक्तानीबाट कट्टी'), C('रकम', 1)], rows: rs.map(r => [r[0], r[1], r[2], f0(r[3])]), foot: [['जम्मा', nd(rs.length) + ' खाता', '', f0(sumc(rs, 3))]] };
  if (kind === 'osave') return { cols: [C('दूध नं'), C('सदस्य'), C('रकम', 1)], rows: rs.map(r => [nd(r[0]), perName(br, r[0]), f0(r[2])]), foot: [['जम्मा', nd(rs.length) + ' जना', f0(sumc(rs, 2))]] };
  return null;
}
R.per = (a, q) => {
  const mine = myBranch(), brs = branches().filter(b => b.id !== 'main' && b.type === 'center'), br = mine || q.b || (brs[0] || {}).id || '', kinds = Object.keys(PERKIND), kind = kinds.includes(q.k) ? q.k : 'milkpay';
  const pers = perPeriods(kind, br), per = pers.includes(q.p) ? q.p : pers[0], t = per ? perTable(kind, br, per) : null;
  const spec = t ? { title: PERKIND[kind].replace(/^[^\p{L}]+/u, '') + ' — ' + brName(br), sub: perLabel(per), table: { cols: t.cols, rows: t.rows, foot: t.foot } } : null, file = 'shakha_' + kind + '_' + (per || '');
  const lnk = k => '#/per?b=' + br + '&k=' + k;
  return {
    title: '📑 शाखा हिसाब',
    html: '<div class="card ctl"><form onsubmit="return false">' + (mine ? '' : selIn('b', '🏪 शाखा', brs.map(b => ({ v: b.id, label: b.name })), br)) + (pers.length ? selIn('p', '📅 अवधि', pers.map(p => ({ v: p, label: perLabel(p) })), per) : '') + '</form></div>' +
      '<div class="chips">' + kinds.map(k => '<a class="chip' + (k === kind ? ' on' : '') + '" href="' + lnk(k) + (per ? '' : '') + '">' + PERKIND[k] + '</a>').join('') + '</div>' +
      (['loan', 'msave', 'osave'].includes(kind) && lvl() <= 3 ? '<a class="btn big green" href="#/pered?k=' + kind + '&b=' + br + '&p=' + (per || '') + '">✏️ कट्टी सुधार्ने</a>' : '') + (t ? '<div class="acts"><button class="btn blue" id="pxl">📊 Excel</button><button class="btn blue" id="ppdf">📄 PDF</button></div>' +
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
  const allp = perPeriods('milkpay', ''), per = allp.includes(q.p) ? q.p : allp[0], brs = branches().filter(b => b.id !== 'main' && b.type === 'center');
  if (!per) return { title: '📊 सबै शाखा', html: '<div class="card">अहिले हिसाब आएको छैन।</div>' };
  const lp = perPeriods('loan', '')[0] || '', C = (h, r) => ({ h, r: r ? 1 : 0 }), g = (k, p, b) => { const r = perRec(k, p, b); return r ? r.rows : []; };
  const raw = brs.map(b => { const m = g('milkpay', per, b.id), l = g('loan', lp, b.id), s = g('msave', per, b.id), rem = r => Math.max(0, (+r[2] || 0) - Math.max(0, (+r[5] || 0) - (+r[3] || 0) - (+r[4] || 0))); return [m.length, sumc(m, 2), sumc(m, 6), sumc(m, 7), sumc(m, 8), sumc(m, 9), sumc(m, 10), sumc(m, 11), l.length, sumc(l, 2), sumc(l, 5), l.reduce((t, r) => t + rem(r), 0), sumc(s, 3)]; });
  const T = raw.reduce((t, r) => r.map((v, i) => (t[i] || 0) + v), []), bp = perPeriods('bsave', '')[0], bs = perAll().filter(r => r.kind === 'bsave' && r.per === bp && r.br !== 'all').reduce((t, r) => t + sumc(r.rows, 3), 0);
  const cols = [C('शाखा'), C('कृषक', 1), C('दूध लि.', 1), C('दूध रकम', 1), C('चाडपर्व', 1), C('मासिक बचत', 1), C('ऋण कट्टी', 1), C('अन्य कट्टी', 1), C('भुक्तानी', 1), C('ऋणी सदस्य', 1), C('बाँकी ऋण (सुरु)', 1), C('ऋण असुली', 1), C('कट्टी पछि बाँकी ऋण', 1), C('मासिक बचत (फाइल)', 1)];
  const fm = r => [nd(r[0]), num(r[1]), f0(r[2]), f0(r[3]), f0(r[4]), f0(r[5]), f0(r[6]), f0(r[7]), nd(r[8]), f0(r[9]), f0(r[10]), f0(r[11]), f0(r[12])];
  const rows = brs.map((b, i) => [b.name].concat(fm(raw[i]))), foot = [['जम्मा'].concat(fm(T))];
  const spec = { title: 'सबै शाखाको सारांश', sub: 'दूध भुक्तानी: ' + perLabel(per) + (lp ? ' · ऋण: ' + perLabel(lp) : ''), table: { cols, rows, foot } }, file = 'sabai_shakha_' + per;
  return {
    title: '📊 सबै शाखाको सारांश',
    html: '<div class="card ctl"><form onsubmit="return false">' + selIn('p', '📅 दूध भुक्तानी अवधि', allp.map(p => ({ v: p, label: perLabel(p) })), per) + '</form></div>' +
      '<div class="kpis">' + kpi('दूध भुक्तानी (रु.)', f0(T[7]), perLabel(per), '#/perall') + kpi('ऋण / बचत कट्टी', f0(T[5] + T[4]), 'ऋण ' + f0(T[5]) + ' · बचत ' + f0(T[4]), '#/perall') + kpi('बाँकी ऋण (रु.)', f0(T[11]), lp ? perLabel(lp) + ' पछि' : '', '#/perall', 'warn') + kpi('बाल बचत कट्टी गर्नुपर्ने', f0(bs), bp ? perLabel(bp) : '', '#/per?k=bsave') + '</div>' +
      '<div class="acts"><button class="btn blue" id="pxl">📊 Excel</button><button class="btn blue" id="ppdf">📄 PDF</button><a class="btn grey" href="#/per">📑 शाखा अनुसार हेर्ने</a><button class="btn green" id="bodp">📤 BOD लाई पठाउने</button></div>' +
      '<div class="report"><table class="tbl"><thead><tr>' + cols.map(c => '<th' + (c.r ? ' class="n"' : '') + '>' + esc(c.h) + '</th>').join('') + '</tr></thead><tbody>' + rows.map(r => '<tr>' + r.map((v, i) => '<td' + (cols[i].r ? ' class="n"' : '') + '>' + esc(v) + '</td>').join('') + '</tr>').join('') + '<tr class="tot">' + foot[0].map((v, i) => '<td' + (cols[i].r ? ' class="n"' : '') + '><b>' + esc(v) + '</b></td>').join('') + '</tr></tbody></table></div>' +
      '<div class="card"><b>📝 पाक्षिक हिसाब पेश स्थिति</b>' + brs.map(b => { const d = psOf(per, b.id); return '<div class="kv"><span>' + esc(b.name) + '</span><b>' + (d ? '✔ ' + esc(String(d.at || '').slice(5, 16).replace('T', ' ')) : '⏳ बाँकी') + '</b></div>'; }).join('') + '</div>' +
      '<p class="muted">ऋणको हिसाब छुट्टै अवधिको (' + esc(lp ? perLabel(lp) : '—') + ') फाइलबाट हो। कट्टी पछि बाँकी = सुरु बाँकी − (असुली − ब्याज)।</p>',
    after() { const f = document.querySelector('.ctl form'); f.elements.p.onchange = () => go('#/perall?p=' + f.elements.p.value); $('#pxl').onclick = () => exportXlsx(spec, file); $('#ppdf').onclick = () => exportPdf(spec, file); $('#bodp').onclick = () => { bodPublish(); toast('✔ BOD रिपोर्ट तयार भयो'); cloudSync(true); }; },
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
