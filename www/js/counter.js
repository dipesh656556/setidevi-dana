'use strict';
/* ========== काउन्टर: counter staff's cash entries, cash balance (with note denominations), day close, journal for the upper level ==========
 * ctx : one cash transaction (receipt / payment) with the note denominations
 * cdy : one day's close by one counter user (opening, receipts, payments, counted cash, difference) → upper level approves
 */
LV.cnt = 4;
const isCnt = () => cloud().role === 'cnt';
const CNT_OK = ['home', 'cnt', 'cntday', 'inbox', 'msg', 'msgnew', 'notices', 'settings', 'cloud', 'menu', 'help'];
ACC.cnt = 4; ACC.cntday = 4; ACC.cntrep = 2;
const DEN = [1000, 500, 100, 50, 20, 10, 5, 2, 1];
// d: +1 cash comes in (receipt), −1 cash goes out (payment); lines = journal [account, dr, cr]
const CNT_TYPES = [
  { v: 'sdep', l: '💰 बचत जम्मा', d: 1, ac: 'सदस्य बचत', lines: (e) => [['नगद', e.amt, 0], ['सदस्य बचत', 0, e.amt]] },
  { v: 'swd', l: '🏧 बचत झिकाइ (निकासी)', d: -1, ac: 'सदस्य बचत', lines: (e) => [['सदस्य बचत', e.amt, 0], ['नगद', 0, e.amt]] },
  { v: 'shr', l: '📈 शेयर जम्मा', d: 1, ac: 'शेयर पुँजी', lines: (e) => [['नगद', e.amt, 0], ['शेयर पुँजी', 0, e.amt]] },
  { v: 'lnd', l: '🏦 ऋण वितरण', d: -1, ac: 'सदस्य ऋण', lines: (e) => [['सदस्य ऋण', e.amt, 0], ['नगद', 0, e.amt]] },
  { v: 'lnr', l: '✅ ऋण असुली (सावाँ + ब्याज)', d: 1, split: true, ac: 'सदस्य ऋण', lines: (e) => [['नगद', e.amt, 0], ['सदस्य ऋण (सावाँ)', 0, e.sawa || 0], ['ब्याज आम्दानी', 0, e.byaj || 0]] },
  { v: 'oin', l: '➕ अन्य आम्दानी', d: 1, ac: 'अन्य आम्दानी', lines: (e) => [['नगद', e.amt, 0], ['अन्य आम्दानी', 0, e.amt]] },
  { v: 'oex', l: '➖ अन्य खर्च', d: -1, ac: 'खर्च', lines: (e) => [['खर्च', e.amt, 0], ['नगद', 0, e.amt]] },
  { v: 'bdp', l: '🏛️ बैंकमा जम्मा गरेको', d: -1, ac: 'बैंक', lines: (e) => [['बैंक', e.amt, 0], ['नगद', 0, e.amt]] },
  { v: 'bwd', l: '🏛️ बैंकबाट झिकेको', d: 1, ac: 'बैंक', lines: (e) => [['नगद', e.amt, 0], ['बैंक', 0, e.amt]] },
];
const mkCust = c => ({ v: c.v, l: c.l, d: c.d, ac: c.ac, cust: 1, lines: e => c.d > 0 ? [['नगद', e.amt, 0], [c.ac, 0, e.amt]] : [[c.ac, e.amt, 0], ['नगद', 0, e.amt]] });
const cntCust = ph => { const r = (live('cdy').find(x => x.id === 'ctyp_' + ph) || {}).list || []; return r.map(mkCust); };
const cntTypes = () => CNT_TYPES.concat(cntCust(cntMine()));
const cntType = v => cntTypes().find(t => t.v === v) || CNT_TYPES[0];
const cntTypeOf = e => CNT_TYPES.find(t => t.v === e.type) || (e.tl ? mkCust({ v: e.type, l: e.tl, d: e.td || 1, ac: e.tac || 'अन्य' }) : cntCust(e.ph).find(t => t.v === e.type) || CNT_TYPES[0]);
const cntMine = () => cloud().phone;
const cntAll = () => live('ctx'), cntDays = () => live('cdy');
const denSum = o => DEN.reduce((t, k) => t + k * (+((o || {})[k]) || 0), 0);
const denAdd = (a, b, sign) => { const o = Object.assign({}, a); DEN.forEach(k => { o[k] = (+o[k] || 0) + sign * (+((b || {})[k]) || 0); }); return o; };
// the cash position of one counter user on one day: opening (= last close, or the first-day opening), receipts, payments, notes in hand
function cntPos(ph, date) {
  const days = cntDays().filter(x => x.ph === ph && x.date < date && x.counted).sort((a, b) => a.date < b.date ? 1 : -1);
  const opn = days[0] ? days[0].counted : ((cntDays().find(x => x.ph === ph && x.date === date) || {}).open || {});
  const es = cntAll().filter(e => e.ph === ph && e.date === date); let den = Object.assign({}, opn), rin = 0, rout = 0;
  es.forEach(e => { const t = cntTypeOf(e); if (t.d > 0) { rin += e.amt; den = denAdd(den, e.den, 1); } else { rout += e.amt; den = denAdd(den, e.den, -1); } });
  return { opn, open: denSum(opn), rin, rout, den, exp: denSum(opn) + rin - rout, es, fromPrev: !!days[0] };
}
const cntDen = (name, val) => '<div class="report"><table class="tbl"><thead><tr><th>नोट</th><th class="n">सङ्ख्या</th><th class="n">रकम</th></tr></thead><tbody>' + DEN.map(k => '<tr><td>रु. ' + nd(k) + '</td><td class="n"><input class="inp num" style="width:70px" inputmode="numeric" data-d="' + k + '" data-n="' + name + '" value="' + ((val || {})[k] || '') + '"></td><td class="n" data-ds="' + name + k + '">०</td></tr>').join('') + '<tr><td><b>जम्मा</b></td><td></td><td class="n"><b data-dt="' + name + '">०</b></td></tr></tbody></table></div>';
const cntRead = name => { const o = {}; document.querySelectorAll('[data-n="' + name + '"]').forEach(el => { const v = +toNum(el.value) || 0; if (v) o[el.dataset.d] = v; }); return o; };
const cntBind = (name, onTot) => { const upd = () => { let t = 0; document.querySelectorAll('[data-n="' + name + '"]').forEach(el => { const v = (+toNum(el.value) || 0) * +el.dataset.d; t += v; const c = document.querySelector('[data-ds="' + name + el.dataset.d + '"]'); if (c) c.textContent = nd(v); }); const c = document.querySelector('[data-dt="' + name + '"]'); if (c) c.textContent = nd(t); if (onTot) onTot(t); }; document.querySelectorAll('[data-n="' + name + '"]').forEach(el => { el.oninput = upd; }); upd(); };

R.cnt = (a, q) => {
  const ph = cntMine(), td = BS.today(), date = td, pos = cntPos(ph, date), dy = cntDays().find(x => x.ph === ph && x.date === date), closed = dy && dy.st && dy.st !== 'open' && dy.counted;
  const needOpen = !pos.fromPrev && !pos.open && !pos.es.length;
  const types = cntTypes().map(t => ({ v: t.v, label: t.l })).concat([{ v: '__new', label: '➕ नयाँ किसिम थप्ने…' }]);
  const kp = '<div class="kpis">' + kpi('सुरु नगद', num(pos.open), '', '#/cnt') + kpi('आम्दानी (प्राप्त)', num(pos.rin), '', '#/cnt') + kpi('भुक्तानी (दिएको)', num(pos.rout), '', '#/cnt') + kpi('हालको नगद', num(pos.exp), '', '#/cnt', 'big') + '</div>';
  const denT = '<h3>💵 हातमा भएका नोट</h3><div class="report"><table class="tbl"><thead><tr><th>नोट</th><th class="n">सङ्ख्या</th><th class="n">रकम</th></tr></thead><tbody>' + DEN.map(k => '<tr><td>रु. ' + nd(k) + '</td><td class="n" style="' + ((pos.den[k] || 0) < 0 ? 'color:#c0392b' : '') + '">' + nd(pos.den[k] || 0) + '</td><td class="n">' + num((pos.den[k] || 0) * k) + '</td></tr>').join('') + '<tr><td><b>जम्मा</b></td><td></td><td class="n"><b>' + num(denSum(pos.den)) + '</b></td></tr></tbody></table></div>';
  const list = pos.es.length ? '<h3>🧾 आजका प्रविष्टि</h3><div class="report"><table class="tbl"><thead><tr><th>#</th><th>किसिम</th><th>खाता / नाम</th><th class="n">रकम</th><th></th></tr></thead><tbody>' + pos.es.map((e, i) => { const t = cntTypeOf(e); return '<tr><td>' + nd(i + 1) + '</td><td>' + esc(t.l) + (t.split ? '<br><small>सावाँ ' + num(e.sawa || 0) + ' · ब्याज ' + num(e.byaj || 0) + '</small>' : '') + '</td><td>' + esc(e.acct || '') + '<br><small>' + esc(e.name || '') + '</small></td><td class="n" style="color:' + (t.d > 0 ? '#1b7f3b' : '#c0392b') + '">' + (t.d > 0 ? '+' : '−') + num(e.amt) + '</td><td>' + (closed ? '' : '<button class="btn grey xdel" data-id="' + esc(e.id) + '">✖</button>') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '';
  const openBox = needOpen ? '<div class="card"><b>🌅 पहिलो दिन — सुरु नगद (नोट अनुसार)</b><small> — अघिल्लो दिनको बन्द नगदबाट आफैं आउँछ; पहिलोपटक मात्र भर्नुहोस्।</small>' + cntDen('op') + '<button class="btn green" id="opsv">💾 सुरु नगद राख्ने</button></div>' : '';
  const form = closed ? '<div class="alert green">✔ आजको हिसाब बन्द गरी पठाइसकिएको छ (' + esc(String(dy.at || '').slice(0, 16).replace('T', ' ')) + ')। अर्को दिन नयाँ प्रविष्टि गर्न मिल्छ।</div>' :
    '<div class="card"><form id="cf" onsubmit="return false"><h3>➕ नयाँ प्रविष्टि</h3>' + selIn('type', 'किसिम', types, 'sdep') + '<div class="row2">' + txtIn('acct', 'खाता नं. / दूध नं.', '') + txtIn('name', 'नाम', '') + '</div>' +
    '<div id="newt" class="card" style="display:none;background:#fffbe6"><b>➕ नयाँ किसिम</b>' + txtIn('tn', 'किसिमको नाम (जस्तै: बीमा प्रिमियम)', '') + selIn('td', 'नगद आउँछ कि जान्छ?', [{ v: '1', label: '⬇️ नगद आउँछ (प्राप्त)' }, { v: '-1', label: '⬆️ नगद जान्छ (भुक्तानी)' }], '1') + txtIn('ta', 'जर्नलमा खाताको नाम (जस्तै: बीमा खर्च)', '') + '<button class="btn green" type="button" id="tsv">💾 किसिम राख्ने</button> <button class="btn grey" type="button" id="tcx">रद्द</button></div><div id="amtbox">' + numIn('amt', 'रकम (रु.)', '') + '</div><div id="splbox" style="display:none"><div class="row2">' + numIn('sawa', 'सावाँ', '') + numIn('byaj', 'ब्याज', '') + '</div><div class="muted">जम्मा = सावाँ + ब्याज: <b id="spt">०</b></div></div>' + txtIn('note', 'कैफियत', '') +
    '<h4 id="denh">नोट विवरण (नोट गन्ती)</h4>' + cntDen('en') + '<div class="alert orange" id="dmsg" style="display:none"></div><button class="btn big green" id="sv">💾 प्रविष्टि सुरक्षित गर्ने</button></form></div>';
  const closeBox = closed ? '' : '<div class="card"><h3>🔒 दिन बन्द र माथिल्लो तहलाई रिपोर्ट</h3><p class="help">दराजमा भएको नगद नोट अनुसार गनेर भर्नुहोस्। अपेक्षित नगद: <b>' + num(pos.exp) + '</b>। फरक भए कारण लेख्नुहोस्।</p>' + cntDen('cl') + '<div class="muted">फरक (गन्ती − अपेक्षित): <b id="cdf">०</b></div>' + txtIn('cnote', 'फरक भए कारण / कैफियत', '') + '<button class="btn big blue" id="cls">📤 दिन बन्द गरी पठाउने</button></div>';
  return {
    title: '💵 काउन्टर', html: kp + openBox + form + denT + list + closeBox + '<p class="help">नोट: हरेक प्रविष्टिको नोट विवरण रकमसँग मिल्नुपर्छ। प्रविष्टिहरू कार्यालयमा सिङ्क भएर जर्नल बन्छ।</p>',
    after() {
      if (needOpen) { cntBind('op'); $('#opsv').onclick = () => { const o = cntRead('op'); if (!denSum(o)) { toast('नोट सङ्ख्या भर्नुहोस्'); return; } putRec('cdy', { id: 'cd_' + date + '_' + ph, date, ph, name: me(), open: o, st: 'open' }); persist(); cloudSync(); render(); }; }
      if (closed) return;
      const f = document.getElementById('cf'), tsel = f.elements.type;
      const tot = () => { const t = cntType(tsel.value); return t.split ? (+toNum(f.elements.sawa.value) || 0) + (+toNum(f.elements.byaj.value) || 0) : +toNum(f.elements.amt.value) || 0; };
      const chk = () => { const am = tot(), dt = denSum(cntRead('en')), m = $('#dmsg'); if (am && dt !== am) { m.style.display = ''; m.textContent = 'नोट जम्मा ' + num(dt) + ' ≠ रकम ' + num(am) + ' (फरक ' + num(dt - am) + ')'; } else m.style.display = 'none'; $('#spt').textContent = num((+toNum(f.elements.sawa.value) || 0) + (+toNum(f.elements.byaj.value) || 0)); };
      const sync = () => { $('#newt').style.display = tsel.value === '__new' ? '' : 'none'; const t = cntType(tsel.value); $('#splbox').style.display = t.split ? '' : 'none'; $('#amtbox').style.display = t.split ? 'none' : ''; $('#denh').textContent = t.d > 0 ? 'नोट विवरण — प्राप्त भएको नोट' : 'नोट विवरण — दिएको नोट'; chk(); };
      $('#tcx').onclick = () => { tsel.value = 'sdep'; sync(); };
      $('#tsv').onclick = () => {
        const v = vals(f), nm = String(v.tn).trim(), ac = String(v.ta).trim() || nm; if (!nm) { toast('किसिमको नाम लेख्नुहोस्'); return; }
        if (cntTypes().some(t => t.l.replace(/^\S+\s/, '') === nm)) { toast('यो किसिम पहिल्यै छ'); return; }
        const id = 'ctyp_' + ph, old = (cntDays().find(x => x.id === id) || {}).list || [], nt = { v: 'c' + uid(), l: '🔹 ' + nm, d: +v.td < 0 ? -1 : 1, ac };
        putRec('cdy', { id, ph, list: old.concat([nt]) }); persist(); cloudSync(); toast('✔ किसिम थपियो'); render();
      };
      tsel.onchange = sync; ['amt', 'sawa', 'byaj'].forEach(n => { f.elements[n].oninput = chk; }); cntBind('en', chk); sync();
      $('#sv').onclick = () => {
        const t = cntType(tsel.value), am = tot(), dn = cntRead('en'), v = vals(f);
        if (tsel.value === '__new') { toast('पहिले नयाँ किसिम राख्नुहोस्'); return; }
        if (!am || am <= 0) { toast('रकम भर्नुहोस्'); return; }
        if (denSum(dn) !== am) { toast('नोट विवरण रकमसँग मिलेन'); return; }
        if (t.d < 0 && am > pos.exp) { toast('नगद अपुग — हालको नगद ' + num(pos.exp)); return; }
        if (t.d < 0) { const nd2 = denAdd(pos.den, dn, -1); if (DEN.some(k => nd2[k] < 0)) { toast('हातमा त्यति नोट छैन (नोट विवरण जाँच्नुहोस्)'); return; } }
        if (['sdep', 'swd', 'lnd', 'lnr', 'shr'].includes(t.v) && !String(v.acct).trim() && !String(v.name).trim()) { toast('खाता नं. वा नाम लेख्नुहोस्'); return; }
        const e = { id: 'cx' + uid(), date, ph, cname: me(), type: t.v, acct: String(v.acct).trim(), name: String(v.name).trim(), amt: am, den: dn, note: String(v.note).trim(), at: nowIso() };
        if (t.cust) { e.tl = t.l; e.td = t.d; e.tac = t.ac; }
        if (t.split) { e.sawa = +toNum(v.sawa) || 0; e.byaj = +toNum(v.byaj) || 0; }
        putRec('ctx', e); persist(); cloudSync(); toast('✔ सुरक्षित भयो'); render();
      };
      document.querySelectorAll('.xdel').forEach(b => b.onclick = () => { if (!confirm('यो प्रविष्टि हटाउने?')) return; const e = pos.es.find(x => x.id === b.dataset.id); e.del = true; putRec('ctx', e); persist(); cloudSync(); render(); });
      cntBind('cl', t => { const c = $('#cdf'); c.textContent = (t - pos.exp >= 0 ? '+' : '') + num(t - pos.exp); c.style.color = t === pos.exp ? '#1b7f3b' : '#c0392b'; });
      $('#cls').onclick = () => {
        const cn = cntRead('cl'), ct = denSum(cn); if (!ct && pos.exp) { if (!confirm('गन्ती खाली छ। नगद शून्य मान्ने?')) return; }
        const diff = ct - pos.exp, note = document.querySelector('[name=cnote]').value.trim(); if (diff && !note) { toast('फरक छ — कारण लेख्नुहोस्'); return; }
        if (!confirm('दिन बन्द गरी माथिल्लो तहलाई पठाउने?\nअपेक्षित ' + num(pos.exp) + ' · गन्ती ' + num(ct) + ' · फरक ' + num(diff))) return;
        const old = cntDays().find(x => x.ph === ph && x.date === date) || {};
        putRec('cdy', { id: 'cd_' + date + '_' + ph, date, ph, name: me(), open: pos.opn, opening: pos.open, rin: pos.rin, rout: pos.rout, exp: pos.exp, counted: cn, ctot: ct, diff, note, st: 'submitted', at: nowIso(), n: pos.es.length, uid: old.uid });
        persist(); cloudSync(); toast('✔ पठाइयो'); render();
      };
    },
  };
};

/* ---------- upper level: who closed what, journal, approval ---------- */
const cntVoucher = e => { const t = cntTypeOf(e); return t.lines(e).filter(l => l[1] || l[2]); };
R.cntrep = (a, q) => {
  const [from, to] = getRange(q), es = cntAll().filter(e => e.date >= from && e.date <= to).sort((x, y) => (x.date + x.at) < (y.date + y.at) ? -1 : 1), ds = cntDays().filter(x => x.date >= from && x.date <= to).sort((x, y) => x.date < y.date ? 1 : -1);
  const byT = {}; es.forEach(e => { const t = cntTypeOf(e); byT[t.v] = byT[t.v] || { n: 0, amt: 0 }; byT[t.v].n++; byT[t.v].amt += e.amt; });
  const led = {}; es.forEach(e => cntVoucher(e).forEach(l => { const x = led[l[0]] = led[l[0]] || [0, 0]; x[0] += l[1]; x[1] += l[2]; }));
  const lt = Object.values(led).reduce((t, x) => [t[0] + x[0], t[1] + x[1]], [0, 0]);
  const stl = { open: '🟡 खुला', submitted: '📤 पठाइएको', approved: '✔ स्वीकृत' };
  const dT = ds.length ? '<h3>📅 दिनको बन्द हिसाब</h3><div class="report"><table class="tbl"><thead><tr><th>मिति</th><th>काउन्टर</th><th class="n">सुरु</th><th class="n">प्राप्त</th><th class="n">दिएको</th><th class="n">अपेक्षित</th><th class="n">गन्ती</th><th class="n">फरक</th><th>स्थिति</th></tr></thead><tbody>' + ds.map(x => '<tr><td>' + esc(nd(String(x.date).replace(/-/g, '/'))) + '</td><td>' + esc(x.name || x.ph) + '</td><td class="n">' + num(x.opening || 0) + '</td><td class="n">' + num(x.rin || 0) + '</td><td class="n">' + num(x.rout || 0) + '</td><td class="n">' + num(x.exp || 0) + '</td><td class="n">' + num(x.ctot || 0) + '</td><td class="n" style="color:' + (x.diff ? '#c0392b' : '') + '">' + (x.diff ? num(x.diff) + (x.note ? '<br><small>' + esc(x.note) + '</small>' : '') : '०') + '</td><td>' + (x.st === 'submitted' ? '<button class="btn green apv" data-id="' + esc(x.id) + '">✔ स्वीकृत</button>' : esc(stl[x.st] || '')) + '</td></tr>').join('') + '</tbody></table></div>' : '<div class="card">यो अवधिमा बन्द गरिएको दिन छैन।</div>';
  const tT = '<h3>📊 किसिम अनुसार</h3><div class="report"><table class="tbl"><thead><tr><th>किसिम</th><th class="n">सङ्ख्या</th><th class="n">रकम</th></tr></thead><tbody>' + Object.keys(byT).map(k => { const t = cntTypeOf(es.find(e => e.type === k)); return t; }).map(t => '<tr><td>' + esc(t.l) + '</td><td class="n">' + nd(byT[t.v].n) + '</td><td class="n">' + num(byT[t.v].amt) + '</td></tr>').join('') + '</tbody></table></div>';
  const jT = '<h3>📒 जर्नल (खाता अनुसार जम्मा)</h3><div class="report"><table class="tbl"><thead><tr><th>खाता</th><th class="n">डेबिट (Dr)</th><th class="n">क्रेडिट (Cr)</th></tr></thead><tbody>' + Object.keys(led).map(k => '<tr><td>' + esc(k) + '</td><td class="n">' + (led[k][0] ? num(led[k][0]) : '') + '</td><td class="n">' + (led[k][1] ? num(led[k][1]) : '') + '</td></tr>').join('') + '<tr><td><b>जम्मा</b></td><td class="n"><b>' + num(lt[0]) + '</b></td><td class="n"><b>' + num(lt[1]) + '</b></td></tr></tbody></table></div>' + (Math.abs(lt[0] - lt[1]) > 0.5 ? '<div class="alert red">⚠️ डेबिट र क्रेडिट मिलेन</div>' : '');
  const vT = '<h3>🧾 भाउचर (प्रविष्टि अनुसार जर्नल)</h3><div class="report"><table class="tbl"><thead><tr><th>मिति</th><th>विवरण</th><th>खाता</th><th class="n">Dr</th><th class="n">Cr</th></tr></thead><tbody>' + es.map(e => { const t = cntTypeOf(e), ls = cntVoucher(e); return ls.map((l, i) => '<tr><td>' + (i ? '' : esc(nd(String(e.date).replace(/-/g, '/')))) + '</td><td>' + (i ? '' : esc(t.l) + '<br><small>' + esc((e.acct || '') + ' ' + (e.name || '')) + ' · ' + esc(e.cname || '') + '</small>') + '</td><td>' + esc(l[0]) + '</td><td class="n">' + (l[1] ? num(l[1]) : '') + '</td><td class="n">' + (l[2] ? num(l[2]) : '') + '</td></tr>').join(''); }).join('') + '</tbody></table></div>';
  return {
    title: '📘 काउन्टर रिपोर्ट / जर्नल', html: rangeBar(from, to, 'cntrep') + dT + tT + jT + (es.length ? vT : '<div class="card">यो अवधिमा प्रविष्टि छैन।</div>'),
    after() { bindRange('cntrep'); document.querySelectorAll('.apv').forEach(b => b.onclick = () => { const x = cntDays().find(r => r.id === b.dataset.id); if (!x) return; x.st = 'approved'; x.appr = me(); x.apprAt = nowIso(); putRec('cdy', x); persist(); cloudSync(); render(); }); },
  };
};
