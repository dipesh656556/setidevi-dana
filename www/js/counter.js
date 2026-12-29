'use strict';
/* ========== काउन्टर: counter staff's cash entries, cash balance (with note denominations), day close, journal for the upper level ==========
 * ctx : one cash transaction (receipt / payment) with the note denominations
 * cdy : one day's close by one counter user (opening, receipts, payments, counted cash, difference) → upper level approves
 */
LV.cnt = 4;
const isCnt = () => cloud().role === 'cnt';
const CNT_OK = ['home', 'cnt', 'cntday', 'inbox', 'msg', 'msgnew', 'notices', 'settings', 'cloud', 'menu', 'help'];
ACC.cnt = 4; ACC.cntday = 4; ACC.cntrep = 2;
const bkn = (e, k) => 'बैंक – ' + ((k === 2 ? e.bkn2 : e.bkn) || 'खाता');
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
  { v: 'sadv', l: '👤 कर्मचारी पेश्की दिएको', d: -1, adv: 'staff', afx: 1, lines: (e) => [['कर्मचारी पेश्की', e.amt, 0], ['नगद', 0, e.amt]] },
  { v: 'sadr', l: '👤 कर्मचारी पेश्की फिर्ता आएको', d: 1, adv: 'staff', afx: -1, lines: (e) => [['नगद', e.amt, 0], ['कर्मचारी पेश्की', 0, e.amt]] },
  { v: 'sadj', l: '👤 कर्मचारी पेश्की खर्चमा मिलान (नगद फरक पर्दैन)', d: 0, nc: 1, adv: 'staff', afx: -1, lines: (e) => [['खर्च', e.amt, 0], ['कर्मचारी पेश्की', 0, e.amt]] },
  { v: 'sal', l: '💼 तलब / भत्ता भुक्तानी', d: -1, ac: 'तलब खर्च', lines: (e) => [['तलब खर्च', e.amt, 0], ['नगद', 0, e.amt]] },
  { v: 'oadv', l: '🤝 अन्य पेश्की / उधारो दिएको', d: -1, adv: 'other', afx: 1, lines: (e) => [['अन्य पेश्की', e.amt, 0], ['नगद', 0, e.amt]] },
  { v: 'oadr', l: '🤝 अन्य पेश्की / उधारो फिर्ता आएको', d: 1, adv: 'other', afx: -1, lines: (e) => [['नगद', e.amt, 0], ['अन्य पेश्की', 0, e.amt]] },
  { v: 'oadj', l: '🤝 अन्य पेश्की खर्चमा मिलान (नगद फरक पर्दैन)', d: 0, nc: 1, adv: 'other', afx: -1, lines: (e) => [['खर्च', e.amt, 0], ['अन्य पेश्की', 0, e.amt]] },
  { v: 'bdp', l: '🏛️ बैंकमा जम्मा गरेको (नगद)', d: -1, bank: 1, bfx: 1, lines: (e) => [[bkn(e), e.amt, 0], ['नगद', 0, e.amt]] },
  { v: 'bwd', l: '🏛️ बैंकबाट झिकेको (नगद)', d: 1, bank: 1, bfx: -1, lines: (e) => [['नगद', e.amt, 0], [bkn(e), 0, e.amt]] },
  { v: 'bci', l: '🏛️ बैंकमा सिधै प्राप्त (चेक/ट्रान्सफर/ब्याज) — नगद फरक पर्दैन', d: 0, nc: 1, bank: 1, bfx: 1, lines: (e) => [[bkn(e), e.amt, 0], ['अन्य आम्दानी', 0, e.amt]] },
  { v: 'bpo', l: '🏛️ बैंकबाट सिधै भुक्तानी (चेक/ट्रान्सफर/शुल्क) — नगद फरक पर्दैन', d: 0, nc: 1, bank: 1, bfx: -1, lines: (e) => [['खर्च', e.amt, 0], [bkn(e), 0, e.amt]] },
  { v: 'btr', l: '🔁 बैंकबाट बैंक सारेको — नगद फरक पर्दैन', d: 0, nc: 1, bank: 2, lines: (e) => [[bkn(e, 2), e.amt, 0], [bkn(e), 0, e.amt]] },
];
const mkCust = c => ({ v: c.v, l: c.l, d: c.d, ac: c.ac, cust: 1, lines: e => c.d > 0 ? [['नगद', e.amt, 0], [c.ac, 0, e.amt]] : [[c.ac, e.amt, 0], ['नगद', 0, e.amt]] });
const cntCust = ph => { const r = (live('cdy').find(x => x.id === 'ctyp_' + ph) || {}).list || []; return r.map(mkCust); };
const cntTypes = () => CNT_TYPES.concat(cntCust(cntMine()));
const cntType = v => cntTypes().find(t => t.v === v) || CNT_TYPES[0];
const cntTypeOf = e => CNT_TYPES.find(t => t.v === e.type) || (e.tl ? mkCust({ v: e.type, l: e.tl, d: e.td || 1, ac: e.tac || 'अन्य' }) : cntCust(e.ph).find(t => t.v === e.type) || CNT_TYPES[0]);
const cntMine = () => cloud().phone;
let CNT_EX = null;
const cntAll = () => live('ctx').filter(e => e.id !== CNT_EX), cntDays = () => live('cdy');
const cntBk = ph => { const r = live('cdy').find(x => x.id === 'cbank_' + ph) || {}; return { names: [0, 1, 2, 3, 4].map(i => (r.names || [])[i] || 'बैंक खाता ' + nd(i + 1)), open: [0, 1, 2, 3, 4].map(i => +((r.open || [])[i]) || 0), set: !!r.id }; };
const cntBkBal = (ph, upto) => { const b = cntBk(ph), bal = b.open.slice(); cntAll().filter(e => e.ph === ph && (!upto || e.date <= upto)).forEach(e => { const t = cntTypeOf(e); if (t.bank === 1 && t.bfx) bal[e.bk] += t.bfx * e.amt; else if (e.mode === 'bank' && !t.bank) bal[e.bk] += t.d * e.amt; if (t.v === 'btr') { bal[e.bk] -= e.amt; bal[e.bk2] += e.amt; } }); return { names: b.names, open: b.open, bal, set: b.set }; };
const cntAdv = (phs, upto) => { const m = {}; cntAll().filter(e => (!phs || phs.includes(e.ph)) && (!upto || e.date <= upto)).forEach(e => { const t = cntTypeOf(e); if (!t.adv) return; const k = t.adv + '|' + (e.name || '').trim(), x = m[k] = m[k] || { adv: t.adv, name: (e.name || '').trim(), given: 0, back: 0 }; if (t.afx > 0) x.given += e.amt; else x.back += e.amt; }); return Object.values(m).map(x => Object.assign(x, { bal: x.given - x.back })).sort((a, b) => a.adv < b.adv ? -1 : a.adv > b.adv ? 1 : b.bal - a.bal); };
const advTbl = a => a.length ? '<div class="report"><table class="tbl"><thead><tr><th>किसिम</th><th>नाम</th><th class="n">दिएको</th><th class="n">फिर्ता / मिलान</th><th class="n">बाँकी</th></tr></thead><tbody>' + a.map(x => '<tr><td>' + (x.adv === 'staff' ? '👤 कर्मचारी' : '🤝 अन्य') + '</td><td>' + esc(x.name) + '</td><td class="n">' + num(x.given) + '</td><td class="n">' + num(x.back) + '</td><td class="n" style="color:' + (x.bal > 0 ? '#c0392b' : '#1b7f3b') + '"><b>' + num(x.bal) + '</b></td></tr>').join('') + '</tbody></table></div>' : '';
const denSum = o => DEN.reduce((t, k) => t + k * (+((o || {})[k]) || 0), 0);
const denAdd = (a, b, sign) => { const o = Object.assign({}, a); DEN.forEach(k => { o[k] = (+o[k] || 0) + sign * (+((b || {})[k]) || 0); }); return o; };
// the cash position of one counter user on one day: opening (= last close, or the first-day opening), receipts, payments, notes in hand
function cntPos(ph, date) {
  const days = cntDays().filter(x => x.ph === ph && x.date < date && x.counted).sort((a, b) => a.date < b.date ? 1 : -1);
  const dr = cntDays().find(x => x.ph === ph && x.date === date) || {}, opn = dr.openOv ? (dr.open || {}) : days[0] ? days[0].counted : (dr.open || {});
  const es = cntAll().filter(e => e.ph === ph && e.date === date); let den = Object.assign({}, opn), rin = 0, rout = 0;
  es.forEach(e => { const t = cntTypeOf(e); if (t.nc || e.mode === 'bank') return; if (t.d > 0) { rin += e.amt; den = denAdd(denAdd(den, e.den, 1), e.chg, -1); } else { rout += e.amt; den = denAdd(denAdd(den, e.den, -1), e.chg, 1); } });
  return { opn, open: denSum(opn), rin, rout, den, exp: denSum(opn) + rin - rout, es, fromPrev: !!days[0] };
}
const cntDen = (name, val) => '<div class="report"><table class="tbl"><thead><tr><th>नोट</th><th class="n">सङ्ख्या</th><th class="n">रकम</th></tr></thead><tbody>' + DEN.map(k => '<tr><td>रु. ' + nd(k) + '</td><td class="n"><input class="inp num" style="width:70px" inputmode="numeric" data-d="' + k + '" data-n="' + name + '" value="' + ((val || {})[k] || '') + '"></td><td class="n" data-ds="' + name + k + '">०</td></tr>').join('') + '<tr><td><b>जम्मा</b></td><td></td><td class="n"><b data-dt="' + name + '">०</b></td></tr></tbody></table></div>';
const cntRead = name => { const o = {}; document.querySelectorAll('[data-n="' + name + '"]').forEach(el => { const v = +toNum(el.value) || 0; if (v) o[el.dataset.d] = v; }); return o; };
const cntBind = (name, onTot) => { const upd = () => { let t = 0; document.querySelectorAll('[data-n="' + name + '"]').forEach(el => { const v = (+toNum(el.value) || 0) * +el.dataset.d; t += v; const c = document.querySelector('[data-ds="' + name + el.dataset.d + '"]'); if (c) c.textContent = nd(v); }); const c = document.querySelector('[data-dt="' + name + '"]'); if (c) c.textContent = nd(t); if (onTot) onTot(t); }; document.querySelectorAll('[data-n="' + name + '"]').forEach(el => { el.oninput = upd; }); upd(); };

R.cnt = (a, q) => {
  const ph = cntMine(), td = BS.today(), date = (q && q.d && BS.valid(q.d) && q.d <= td) ? q.d : td, pos = cntPos(ph, date), dy = cntDays().find(x => x.ph === ph && x.date === date), closed = dy && dy.st && dy.st !== 'open' && dy.counted, locked = !!(dy && dy.st === 'approved');
  const needOpen = !pos.fromPrev && !pos.open && !pos.es.length;
  const bk = cntBkBal(ph, date), bkOpts = bk.names.map((n, i) => ({ v: String(i), label: n }));
  const types = cntTypes().map(t => ({ v: t.v, label: t.l })).concat([{ v: '__new', label: '➕ नयाँ किसिम थप्ने…' }]);
  const kp = '<div class="kpis">' + kpi('सुरु नगद', num(pos.open), '', '#/cnt') + kpi('आम्दानी (प्राप्त)', num(pos.rin), '', '#/cnt') + kpi('भुक्तानी (दिएको)', num(pos.rout), '', '#/cnt') + kpi('हालको नगद', num(pos.exp), '', '#/cnt', 'big') + '</div>';
  const bkT = '<h3>🏛️ बैंक खाताहरू (५)</h3><div class="report"><table class="tbl"><thead><tr><th>खाता</th><th class="n">सुरु रकम</th><th class="n">हालको बाँकी</th></tr></thead><tbody>' + bk.names.map((n, i) => '<tr><td>' + esc(n) + '</td><td class="n">' + num(bk.open[i]) + '</td><td class="n"><b>' + num(bk.bal[i]) + '</b></td></tr>').join('') + '</tbody></table></div><details class="card"' + (bk.set ? '' : ' open') + '><summary><b>⚙️ बैंक खाताको नाम र सुरु रकम राख्ने / सच्याउने</b></summary><form id="bkf" onsubmit="return false">' + bk.names.map((n, i) => '<div class="row2">' + txtIn('bn' + i, 'खाता ' + nd(i + 1) + ' को नाम', bk.set ? n : '') + numIn('bo' + i, 'सुरु रकम (रु.)', bk.open[i] || '') + '</div>').join('') + '<button class="btn green" id="bks">💾 बैंक विवरण राख्ने</button></form></details>';
  const advA = cntAdv([ph], date), advT = advA.length ? '<h3>📒 पेश्की खाता (बाँकी)</h3>' + advTbl(advA) : '';
  const denT = '<h3>💵 हातमा भएका नोट</h3><div class="report"><table class="tbl"><thead><tr><th>नोट</th><th class="n">सङ्ख्या</th><th class="n">रकम</th></tr></thead><tbody>' + DEN.map(k => '<tr><td>रु. ' + nd(k) + '</td><td class="n" style="' + ((pos.den[k] || 0) < 0 ? 'color:#c0392b' : '') + '">' + nd(pos.den[k] || 0) + '</td><td class="n">' + num((pos.den[k] || 0) * k) + '</td></tr>').join('') + '<tr><td><b>जम्मा</b></td><td></td><td class="n"><b>' + num(denSum(pos.den)) + '</b></td></tr></tbody></table></div>';
  const list = pos.es.length ? '<h3>🧾 आजका प्रविष्टि</h3><div class="report"><table class="tbl"><thead><tr><th>#</th><th>किसिम</th><th>खाता / नाम</th><th class="n">रकम</th><th></th></tr></thead><tbody>' + pos.es.map((e, i) => { const t = cntTypeOf(e); return '<tr><td>' + nd(i + 1) + '</td><td>' + esc(t.l) + ((t.bank || e.mode === 'bank') ? '<br><small>' + esc(bkn(e)) + (t.bank === 2 ? ' → ' + esc(bkn(e, 2)) : '') + '</small>' : '') + (t.split ? '<br><small>सावाँ ' + num(e.sawa || 0) + ' · ब्याज ' + num(e.byaj || 0) + '</small>' : '') + '</td><td>' + esc(e.acct || '') + '<br><small>' + esc(e.name || '') + '</small></td><td class="n" style="color:' + (t.d > 0 ? '#1b7f3b' : '#c0392b') + '">' + (t.d ? (t.d > 0 ? '+' : '−') : '') + num(e.amt) + ((t.nc || e.mode === 'bank') ? '<br><small>नगद फरक छैन</small>' : '') + '</td><td>' + ((closed || locked) ? '' : '<button class="btn grey xed" data-id="' + esc(e.id) + '">सच्याउने</button> <button class="btn grey xdel" data-id="' + esc(e.id) + '">हटाउने</button>') + '</td></tr>'; }).join('') + '</tbody></table></div>' : '';
  const openBox = needOpen ? '<div class="card"><b>🌅 पहिलो दिन — सुरु नगद (नोट अनुसार)</b><small> — अघिल्लो दिनको बन्द नगदबाट आफैं आउँछ; पहिलोपटक मात्र भर्नुहोस्।</small>' + cntDen('op') + '<button class="btn green" id="opsv">💾 सुरु नगद राख्ने</button></div>' : '';
  const form = closed ? '<div class="alert green">✔ आजको हिसाब बन्द गरी पठाइसकिएको छ (' + esc(String(dy.at || '').slice(0, 16).replace('T', ' ')) + ')। अर्को दिन नयाँ प्रविष्टि गर्न मिल्छ।<br>अपेक्षित नगद ' + num(dy.exp || 0) + ' · गन्ती ' + num(dy.ctot || 0) + ' · फरक ' + num(dy.diff || 0) + '</div>' + (locked ? '<div class="alert orange">माथिल्लो तहले स्वीकृत गरिसकेकाले सच्याउन मिल्दैन।</div>' : '<button class="btn grey" id="reopen">सच्याउनका लागि दिन फेरि खोल्ने</button>') :
    '<div class="card"><form id="cf" onsubmit="return false"><h3>➕ नयाँ प्रविष्टि</h3>' + selIn('type', 'किसिम', types, 'sdep') + '<div id="modebox">' + selIn('mode', 'भुक्तानी माध्यम (नगद कि बैंक?)', [{ v: 'cash', label: '💵 नगद' }, { v: 'bank', label: '🏛️ बैंक' }], 'cash') + '</div>' + '<div class="row2">' + txtIn('acct', 'खाता नं. / दूध नं.', '') + txtIn('name', 'नाम', '') + '</div>' +
    '<div id="newt" class="card" style="display:none;background:#fffbe6"><b>➕ नयाँ किसिम</b>' + txtIn('tn', 'किसिमको नाम (जस्तै: बीमा प्रिमियम)', '') + selIn('td', 'नगद आउँछ कि जान्छ?', [{ v: '1', label: '⬇️ नगद आउँछ (प्राप्त)' }, { v: '-1', label: '⬆️ नगद जान्छ (भुक्तानी)' }], '1') + txtIn('ta', 'जर्नलमा खाताको नाम (जस्तै: बीमा खर्च)', '') + '<button class="btn green" type="button" id="tsv">💾 किसिम राख्ने</button> <button class="btn grey" type="button" id="tcx">रद्द</button></div><div id="bkbox" style="display:none">' + selIn('bk', 'बैंक खाता', bkOpts, '0') + '<div id="bk2box">' + selIn('bk2', 'यो खाताबाट सारेर पठाउने → प्राप्त गर्ने खाता', bkOpts, '1') + '</div></div><div id="amtbox">' + numIn('amt', 'रकम (रु.)', '') + '</div><div id="splbox" style="display:none"><div class="row2">' + numIn('sawa', 'सावाँ', '') + numIn('byaj', 'ब्याज', '') + '</div><div class="muted">जम्मा = सावाँ + ब्याज: <b id="spt">०</b></div></div>' + txtIn('note', 'कैफियत', '') +
    '<div id="denbox"><h4 id="denh">नोट विवरण</h4>' + cntDen('en') + '<h4 id="chh">फिर्ता नोट (ग्राहकलाई फिर्ता दिएको)</h4><div class="muted">जस्तै: ९८० को बिलमा १००० लिएमा २० फिर्ता — फिर्ता भए मात्र भर्नुहोस्।</div>' + cntDen('ch') + '</div>' + '<div class="alert orange" id="dmsg" style="display:none"></div><button class="btn big green" id="sv">💾 प्रविष्टि सुरक्षित गर्ने</button></form></div>';
  const dbar = '<div class="card ctl"><div class="chips"><a class="chip ' + (date === td ? 'on' : '') + '" href="#/cnt">आज</a><a class="chip ' + (date === BS.addDays(td, -1) ? 'on' : '') + '" href="#/cnt?d=' + BS.addDays(td, -1) + '">हिजो</a></div>' + dateField('d', date, 'मिति छान्नुहोस् (पुरानो मितिको प्रविष्टि / सच्याउन)') + '</div>';
  const dayEd = locked ? '' : '<details class="card"><summary>यो दिनको नोट (सुरु / बन्द) सच्याउने</summary><h4>सुरु नोट</h4>' + cntDen('eo', pos.opn) + '<button class="btn green" id="eos">सुरु नोट सच्याउने</button>' + (dy && dy.counted ? '<h4>बन्द गर्दाको गन्ती नोट</h4>' + cntDen('ec', dy.counted) + '<button class="btn green" id="ecs">बन्द गन्ती सच्याउने</button>' : '') + '</details>';
  const closeBox = closed ? '' : '<div class="card"><h3>🔒 दिन बन्द र माथिल्लो तहलाई रिपोर्ट</h3><p class="help">दराजमा भएको नगद नोट अनुसार गनेर भर्नुहोस्। हिसाब पठाएपछि अपेक्षित नगद र फरक माथिल्लो तहले हेर्छ।</p>' + cntDen('cl') + txtIn('cnote', 'फरक भए कारण / कैफियत', '') + '<button class="btn big blue" id="cls">📤 दिन बन्द गरी पठाउने</button></div>';
  return {
    title: '💵 काउन्टर', html: dbar + (date !== td ? '<div class="alert orange">तपाईं ' + esc(nd(String(date).replace(/-/g, '/'))) + ' को हिसाब हेर्दै / सच्याउँदै हुनुहुन्छ।</div>' : '') + openBox + form + bkT + advT + list + '<details class="card"><summary>नगद र नोट बाँकी हेर्ने (थिचेमा मात्र देखिन्छ)</summary>' + kp + denT + '</details>' + dayEd + closeBox + '<p class="help">नोट: हरेक प्रविष्टिको नोट विवरण रकमसँग मिल्नुपर्छ। प्रविष्टिहरू कार्यालयमा सिङ्क भएर जर्नल बन्छ।</p>',
    after() {
      const dI = document.querySelector('.ctl input[name=d]'); if (dI) dI.addEventListener('change', ev => go('#/cnt?d=' + ev.target.value));
      window.__cntEdit = null;
      if ($('#eos')) cntBind('eo'); if ($('#ecs')) cntBind('ec');
      if ($('#eos')) $('#eos').onclick = () => { const o = cntRead('eo'); if (!denSum(o) && !confirm('सुरु नोट शून्य राख्ने?')) return; const rec = Object.assign({ id: 'cd_' + date + '_' + ph, date, ph, name: me(), st: 'open' }, dy || {}, { open: o, openOv: 1 }); if (rec.counted) { const ex = denSum(o) + pos.rin - pos.rout; Object.assign(rec, { opening: denSum(o), exp: ex, diff: (rec.ctot || 0) - ex }); } putRec('cdy', rec); persist(); cloudSync(); toast('सुरु नोट सच्याइयो'); render(); };
      if ($('#ecs')) $('#ecs').onclick = () => { const c = cntRead('ec'), ct = denSum(c), diff = ct - pos.exp; putRec('cdy', Object.assign({}, dy, { counted: c, ctot: ct, exp: pos.exp, opening: pos.open, rin: pos.rin, rout: pos.rout, diff, note: dy.note || (diff ? 'गन्ती सच्याइएको' : '') })); persist(); cloudSync(); toast('बन्द गन्ती सच्याइयो'); render(); };
      if ($('#reopen')) $('#reopen').onclick = () => { if (!confirm('यो दिन फेरि खोलेर सच्याउने? सच्याएपछि फेरि बन्द गरी पठाउनुपर्छ।')) return; putRec('cdy', Object.assign({}, dy, { st: 'open', counted: null })); persist(); cloudSync(); render(); };
      if (needOpen) { cntBind('op'); $('#opsv').onclick = () => { const o = cntRead('op'); if (!denSum(o)) { toast('नोट सङ्ख्या भर्नुहोस्'); return; } putRec('cdy', { id: 'cd_' + date + '_' + ph, date, ph, name: me(), open: o, st: 'open' }); persist(); cloudSync(); render(); }; }
      if (closed) return;
      const f = document.getElementById('cf'), tsel = f.elements.type;
      const tot = () => { const t = cntType(tsel.value); return t.split ? (+toNum(f.elements.sawa.value) || 0) + (+toNum(f.elements.byaj.value) || 0) : +toNum(f.elements.amt.value) || 0; };
      const isBk = () => { const tt = cntType(tsel.value); return !tt.bank && f.elements.mode.value === 'bank'; };
      const chk = () => { const tt = cntType(tsel.value); if (tt.nc || isBk()) { $('#dmsg').style.display = 'none'; return; } const am = tot(), dt = denSum(cntRead('en')), ct = denSum(cntRead('ch')), m = $('#dmsg'); if (am && dt - ct !== am) { m.style.display = ''; m.textContent = 'नोट जम्मा ' + num(dt) + ' − फिर्ता ' + num(ct) + ' = ' + num(dt - ct) + ' ≠ रकम ' + num(am) + (dt > am ? ' · फिर्ता गर्नुपर्ने रकम: ' + num(dt - am) : ''); } else m.style.display = 'none'; $('#spt').textContent = num((+toNum(f.elements.sawa.value) || 0) + (+toNum(f.elements.byaj.value) || 0)); };
      const sync = () => { const tb = cntType(tsel.value), mb = isBk(); $('#modebox').style.display = tb.bank ? 'none' : ''; $('#bkbox').style.display = (tb.bank || mb) ? '' : 'none'; $('#bk2box').style.display = tb.bank === 2 ? '' : 'none'; $('#denbox').style.display = (tb.nc || mb) ? 'none' : ''; $('#newt').style.display = tsel.value === '__new' ? '' : 'none'; const t = cntType(tsel.value); $('#splbox').style.display = t.split ? '' : 'none'; $('#amtbox').style.display = t.split ? 'none' : ''; $('#denh').textContent = t.d > 0 ? 'ग्राहकबाट लिएको नोट (पूरै दिएको नोट)' : 'ग्राहकलाई दिएको नोट (पूरै दिएको नोट)'; $('#chh').textContent = t.d > 0 ? 'फिर्ता नोट (ग्राहकलाई फिर्ता दिएको)' : 'फिर्ता नोट (ग्राहकबाट फिर्ता पाएको)'; chk(); };
      $('#tcx').onclick = () => { tsel.value = 'sdep'; sync(); };
      $('#tsv').onclick = () => {
        const v = vals(f), nm = String(v.tn).trim(), ac = String(v.ta).trim() || nm; if (!nm) { toast('किसिमको नाम लेख्नुहोस्'); return; }
        if (cntTypes().some(t => t.l.replace(/^\S+\s/, '') === nm)) { toast('यो किसिम पहिल्यै छ'); return; }
        const id = 'ctyp_' + ph, old = (cntDays().find(x => x.id === id) || {}).list || [], nt = { v: 'c' + uid(), l: '🔹 ' + nm, d: +v.td < 0 ? -1 : 1, ac };
        putRec('cdy', { id, ph, list: old.concat([nt]) }); persist(); cloudSync(); toast('✔ किसिम थपियो'); render();
      };
      tsel.onchange = sync; f.elements.mode.onchange = sync; ['amt', 'sawa', 'byaj'].forEach(n => { f.elements[n].oninput = chk; }); cntBind('en', chk); cntBind('ch', chk); sync();
      $('#bks').onclick = () => { const bf = document.getElementById('bkf'), v = vals(bf), names = [], open = []; for (let i = 0; i < 5; i++) { names.push(String(v['bn' + i] || '').trim() || 'बैंक खाता ' + nd(i + 1)); open.push(+toNum(v['bo' + i]) || 0); } putRec('cdy', { id: 'cbank_' + ph, ph, names, open }); persist(); cloudSync(); toast('✔ बैंक विवरण राखियो'); render(); };
      const svBody = () => {
        const edId = window.__cntEdit || null, posx = cntPos(ph, date), bkx = cntBkBal(ph, date), oldE = edId ? live('ctx').find(x => x.id === edId) : null;
        const t = cntType(tsel.value), am = tot(), mb = isBk(), nc = t.nc || mb, dn = nc ? {} : cntRead('en'), ch = nc ? {} : cntRead('ch'), v = vals(f);
        if (tsel.value === '__new') { toast('पहिले नयाँ किसिम राख्नुहोस्'); return; }
        if (!am || am <= 0) { toast('रकम भर्नुहोस्'); return; }
        if (!nc && denSum(dn) - denSum(ch) !== am) { toast('नोट (लिएको − फिर्ता) रकमसँग मिलेन'); return; }
        if (t.bank === 2 && v.bk === v.bk2) { toast('दुई खाता फरक छान्नुहोस्'); return; }
        if (mb && t.d < 0 && am > bkx.bal[+v.bk]) { toast('बैंक खाताको बाँकी अपुग — ' + num(bkx.bal[+v.bk])); return; }
        if (t.bank && t.bfx < 0 && am > bkx.bal[+v.bk]) { toast('बैंक खाताको बाँकी अपुग — ' + num(bkx.bal[+v.bk])); return; }
        if (t.v === 'btr' && am > bkx.bal[+v.bk]) { toast('बैंक खाताको बाँकी अपुग — ' + num(bkx.bal[+v.bk])); return; }
        if (!nc && t.d < 0 && am > posx.exp) { toast('नगद अपुग'); return; }
        if (!nc) { const sg = t.d > 0 ? 1 : -1, nd2 = denAdd(denAdd(posx.den, dn, sg), ch, -sg); if (DEN.some(k => nd2[k] < 0)) { toast('हातमा त्यति नोट छैन (नोट विवरण जाँच्नुहोस्)'); return; } }
        if (t.adv && !String(v.name).trim()) { toast('पेश्की पाउने/फिर्ता गर्नेको नाम लेख्नुहोस्'); return; }
        if (t.adv && t.afx < 0) { const cur = cntAdv([ph]).find(x => x.adv === t.adv && x.name === String(v.name).trim()); if (!cur || am > cur.bal) { toast('पेश्की बाँकी ' + num(cur ? cur.bal : 0) + ' मात्र छ'); return; } }
        if (['sdep', 'swd', 'lnd', 'lnr', 'shr'].includes(t.v) && !String(v.acct).trim() && !String(v.name).trim()) { toast('खाता नं. वा नाम लेख्नुहोस्'); return; }
        CNT_EX = null;
        const e = { id: edId || 'cx' + uid(), date, ph, cname: me(), type: t.v, acct: String(v.acct).trim(), name: String(v.name).trim(), amt: am, den: dn, chg: ch, note: String(v.note).trim(), at: oldE ? oldE.at : nowIso() };
        if (mb) e.mode = 'bank';
        if (t.bank || mb) { e.bk = +v.bk; e.bkn = bk.names[e.bk]; if (t.bank === 2) { e.bk2 = +v.bk2; e.bkn2 = bk.names[e.bk2]; } }
        if (t.cust) { e.tl = t.l; e.td = t.d; e.tac = t.ac; }
        if (t.split) { e.sawa = +toNum(v.sawa) || 0; e.byaj = +toNum(v.byaj) || 0; }
        putRec('ctx', e); window.__cntEdit = null; persist(); cloudSync(); toast('✔ सुरक्षित भयो'); render();
      };
      $('#sv').onclick = () => { CNT_EX = window.__cntEdit || null; try { svBody(); } finally { CNT_EX = null; } };
      document.querySelectorAll('.xed').forEach(b => b.onclick = () => {
        const e = pos.es.find(x => x.id === b.dataset.id); if (!e) return; window.__cntEdit = e.id; const t = cntTypeOf(e);
        if (!cntTypes().some(x => x.v === e.type)) { toast('यो किसिम सच्याउन मिल्दैन'); return; }
        tsel.value = e.type; f.elements.mode.value = e.mode === 'bank' ? 'bank' : 'cash'; ['acct', 'name', 'note'].forEach(n => { f.elements[n].value = e[n] || ''; }); f.elements.amt.value = t.split ? '' : e.amt; if (t.split) { f.elements.sawa.value = e.sawa || 0; f.elements.byaj.value = e.byaj || 0; }
        if (e.bk != null) f.elements.bk.value = String(e.bk); if (e.bk2 != null) f.elements.bk2.value = String(e.bk2);
        ['en', 'ch'].forEach(nm => document.querySelectorAll('[data-n="' + nm + '"]').forEach(el => { el.value = ((nm === 'en' ? e.den : e.chg) || {})[el.dataset.d] || ''; el.dispatchEvent(new Event('input')); }));
        sync(); $('#sv').textContent = 'सच्याएको प्रविष्टि सुरक्षित गर्ने'; f.scrollIntoView({ behavior: 'smooth' });
      });
      
      document.querySelectorAll('.xdel').forEach(b => b.onclick = () => { if (!confirm('यो प्रविष्टि हटाउने?')) return; const e = pos.es.find(x => x.id === b.dataset.id); e.del = true; putRec('ctx', e); persist(); cloudSync(); render(); });
      cntBind('cl');
      $('#cls').onclick = () => {
        const cn = cntRead('cl'), ct = denSum(cn); if (!ct && pos.exp) { if (!confirm('गन्ती खाली छ। नगद शून्य मान्ने?')) return; }
        const diff = ct - pos.exp, note = document.querySelector('[name=cnote]').value.trim(); if (diff && !note) { toast('गन्ती अपेक्षित नगदसँग मिलेन — कैफियतमा कारण लेख्नुहोस्'); return; }
        if (!confirm('दिन बन्द गरी माथिल्लो तहलाई पठाउने?\nगन्ती नगद: ' + num(ct))) return;
        const old = cntDays().find(x => x.ph === ph && x.date === date) || {};
        putRec('cdy', { id: 'cd_' + date + '_' + ph, date, ph, name: me(), open: pos.opn, opening: pos.open, rin: pos.rin, rout: pos.rout, exp: pos.exp, counted: cn, ctot: ct, diff, note, st: 'submitted', at: nowIso(), n: pos.es.length, uid: old.uid });
        persist(); cloudSync(); toast('✔ पठाइयो'); render();
      };
    },
  };
};

/* ---------- upper level: who closed what, journal, approval ---------- */
const cntJournal = es => {
  const g = {}; let cash = 0;
  es.forEach(e => cntVoucher(e).forEach(l => { if (l[0] === 'नगद') { cash += l[1] - l[2]; return; } const x = g[l[0]] = g[l[0]] || [0, 0]; x[0] += l[1]; x[1] += l[2]; }));
  const L = [], Rr = []; Object.keys(g).forEach(k => { if (g[k][0]) L.push([k, g[k][0]]); if (g[k][1]) Rr.push([k, g[k][1]]); });
  if (cash > 0) L.push(['नगद (दिनभरिको जम्मा)', cash]); else if (cash < 0) Rr.push(['नगद (दिनभरिको जम्मा)', -cash]);
  const n = Math.max(L.length, Rr.length), tl = L.reduce((t, x) => t + x[1], 0), tr = Rr.reduce((t, x) => t + x[1], 0); let rows = '';
  for (let i = 0; i < n; i++) rows += '<tr><td>' + (L[i] ? esc(L[i][0]) : '') + '</td><td class="n">' + (L[i] ? num(L[i][1]) : '') + '</td><td>' + (Rr[i] ? esc(Rr[i][0]) : '') + '</td><td class="n">' + (Rr[i] ? num(Rr[i][1]) : '') + '</td></tr>';
  return '<div class="report"><table class="tbl jt"><thead><tr><th>डेबिट (Dr) खाता</th><th class="n">रकम</th><th>क्रेडिट (Cr) खाता</th><th class="n">रकम</th></tr></thead><tbody>' + rows + '<tr><td><b>जम्मा</b></td><td class="n"><b>' + num(tl) + '</b></td><td><b>जम्मा</b></td><td class="n"><b>' + num(tr) + '</b></td></tr></tbody></table></div>' + (Math.abs(tl - tr) > 0.5 ? '<div class="alert red">डेबिट र क्रेडिट मिलेन</div>' : '');
};
const cntVoucher = e => { const t = cntTypeOf(e); return t.lines(e).map(l => (e.mode === 'bank' && l[0] === 'नगद') ? [bkn(e), l[1], l[2]] : l).filter(l => l[1] || l[2]); };
R.cntrep = (a, q) => {
  const [from, to] = getRange(q), es = cntAll().filter(e => e.date >= from && e.date <= to).sort((x, y) => (x.date + x.at) < (y.date + y.at) ? -1 : 1), ds = cntDays().filter(x => x.date >= from && x.date <= to).sort((x, y) => x.date < y.date ? 1 : -1);
  const byT = {}; es.forEach(e => { const t = cntTypeOf(e); byT[t.v] = byT[t.v] || { n: 0, amt: 0 }; byT[t.v].n++; byT[t.v].amt += e.amt; });
  const led = {}; es.forEach(e => cntVoucher(e).forEach(l => { const x = led[l[0]] = led[l[0]] || [0, 0]; x[0] += l[1]; x[1] += l[2]; }));
  const lt = Object.values(led).reduce((t, x) => [t[0] + x[0], t[1] + x[1]], [0, 0]);
  const stl = { open: '🟡 खुला', submitted: '📤 पठाइएको', approved: '✔ स्वीकृत' };
  const phs = [...new Set(es.map(e => e.ph).concat(cntDays().filter(x => x.id && x.id.indexOf('cbank_') === 0).map(x => x.ph)))];
  const bT = phs.length ? '<h3>🏛️ बैंक खाता बाँकी (' + esc(nd(String(to).replace(/-/g, '/'))) + ' सम्म)</h3><div class="report"><table class="tbl"><thead><tr><th>काउन्टर</th><th>खाता</th><th class="n">सुरु</th><th class="n">बाँकी</th></tr></thead><tbody>' + phs.map(p => { const b = cntBkBal(p, to), nm = (es.find(e => e.ph === p) || {}).cname || p; return b.names.map((n, i) => (b.open[i] || b.bal[i]) ? '<tr><td>' + esc(nm) + '</td><td>' + esc(n) + '</td><td class="n">' + num(b.open[i]) + '</td><td class="n"><b>' + num(b.bal[i]) + '</b></td></tr>' : '').join(''); }).join('') + '</tbody></table></div>' : '';
  const advR = cntAdv(null, to), advRep = advR.length ? '<h3>📒 पेश्की खाता (' + esc(nd(String(to).replace(/-/g, '/'))) + ' सम्म बाँकी)</h3>' + advTbl(advR) : '';
  const dT = ds.length ? '<h3>📅 दिनको बन्द हिसाब</h3><div class="report"><table class="tbl"><thead><tr><th>मिति</th><th>काउन्टर</th><th class="n">सुरु</th><th class="n">प्राप्त</th><th class="n">दिएको</th><th class="n">अपेक्षित</th><th class="n">गन्ती</th><th class="n">फरक</th><th>स्थिति</th></tr></thead><tbody>' + ds.map(x => '<tr><td>' + esc(nd(String(x.date).replace(/-/g, '/'))) + '</td><td>' + esc(x.name || x.ph) + '</td><td class="n">' + num(x.opening || 0) + '</td><td class="n">' + num(x.rin || 0) + '</td><td class="n">' + num(x.rout || 0) + '</td><td class="n">' + num(x.exp || 0) + '</td><td class="n">' + num(x.ctot || 0) + '</td><td class="n" style="color:' + (x.diff ? '#c0392b' : '') + '">' + (x.diff ? num(x.diff) + (x.note ? '<br><small>' + esc(x.note) + '</small>' : '') : '०') + '</td><td>' + (x.st === 'submitted' ? '<button class="btn green apv" data-id="' + esc(x.id) + '">✔ स्वीकृत</button>' : esc(stl[x.st] || '')) + '</td></tr>').join('') + '</tbody></table></div>' : '<div class="card">यो अवधिमा बन्द गरिएको दिन छैन।</div>';
  const tT = '<h3>📊 किसिम अनुसार</h3><div class="report"><table class="tbl"><thead><tr><th>किसिम</th><th class="n">सङ्ख्या</th><th class="n">रकम</th></tr></thead><tbody>' + Object.keys(byT).map(k => { const t = cntTypeOf(es.find(e => e.type === k)); return t; }).map(t => '<tr><td>' + esc(t.l) + '</td><td class="n">' + nd(byT[t.v].n) + '</td><td class="n">' + num(byT[t.v].amt) + '</td></tr>').join('') + '</tbody></table></div>';
  const dts = [...new Set(es.map(e => e.date))].sort(), jT = '<h3>जर्नल — दिन अनुसार (डेबिट र क्रेडिट छुट्टाछुट्टै; नगद दिनभरिको एउटै जम्मा)</h3>' + dts.map(d => '<h4>मिति ' + esc(nd(String(d).replace(/-/g, '/'))) + '</h4>' + cntJournal(es.filter(e => e.date === d))).join('') + (dts.length > 1 ? '<h4>अवधिको कुल जर्नल</h4>' + cntJournal(es) : '');
  const jTold = '<h3>📒 जर्नल (खाता अनुसार जम्मा)</h3><div class="report"><table class="tbl"><thead><tr><th>खाता</th><th class="n">डेबिट (Dr)</th><th class="n">क्रेडिट (Cr)</th></tr></thead><tbody>' + Object.keys(led).map(k => '<tr><td>' + esc(k) + '</td><td class="n">' + (led[k][0] ? num(led[k][0]) : '') + '</td><td class="n">' + (led[k][1] ? num(led[k][1]) : '') + '</td></tr>').join('') + '<tr><td><b>जम्मा</b></td><td class="n"><b>' + num(lt[0]) + '</b></td><td class="n"><b>' + num(lt[1]) + '</b></td></tr></tbody></table></div>' + (Math.abs(lt[0] - lt[1]) > 0.5 ? '<div class="alert red">⚠️ डेबिट र क्रेडिट मिलेन</div>' : '');
  const vT = '<h3>🧾 भाउचर (प्रविष्टि अनुसार जर्नल)</h3><div class="report"><table class="tbl"><thead><tr><th>मिति</th><th>विवरण</th><th>खाता</th><th class="n">Dr</th><th class="n">Cr</th></tr></thead><tbody>' + es.map(e => { const t = cntTypeOf(e), ls = cntVoucher(e); return ls.map((l, i) => '<tr><td>' + (i ? '' : esc(nd(String(e.date).replace(/-/g, '/')))) + '</td><td>' + (i ? '' : esc(t.l) + '<br><small>' + esc((e.acct || '') + ' ' + (e.name || '')) + ' · ' + esc(e.cname || '') + '</small>') + '</td><td>' + esc(l[0]) + '</td><td class="n">' + (l[1] ? num(l[1]) : '') + '</td><td class="n">' + (l[2] ? num(l[2]) : '') + '</td></tr>').join(''); }).join('') + '</tbody></table></div>';
  return {
    title: '📘 काउन्टर रिपोर्ट / जर्नल', html: rangeBar(from, to, 'cntrep') + dT + bT + advRep + tT + jT + (es.length ? vT : '<div class="card">यो अवधिमा प्रविष्टि छैन।</div>'),
    after() { bindRange('cntrep'); document.querySelectorAll('.apv').forEach(b => b.onclick = () => { const x = cntDays().find(r => r.id === b.dataset.id); if (!x) return; x.st = 'approved'; x.appr = me(); x.apprAt = nowIso(); putRec('cdy', x); persist(); cloudSync(); render(); }); },
  };
};

/* ---------- formal look: smaller type, plain headings, no emoji ---------- */
const CNT_CSS = '<style>.cnt-formal{font-size:12px;line-height:1.4;color:#222}.cnt-formal h3{font-size:13px;margin:14px 0 5px;padding-bottom:3px;border-bottom:1.5px solid #34495e;color:#2c3e50;font-weight:700}.cnt-formal h4{font-size:12px;margin:9px 0 4px;color:#34495e}.cnt-formal table.tbl{font-size:11.5px;border-collapse:collapse;width:100%}.cnt-formal table.tbl th,.cnt-formal table.tbl td{border:1px solid #c8ccd2;padding:3px 5px}.cnt-formal table.tbl thead th{background:#eceff3;font-weight:600}.cnt-formal .card{padding:8px;border:1px solid #d5d9de;box-shadow:none;border-radius:3px;margin:8px 0}.cnt-formal .btn{font-size:12px;padding:6px 10px;border-radius:3px}.cnt-formal .btn.big{font-size:12.5px;padding:8px 12px}.cnt-formal input,.cnt-formal select{font-size:12px!important;height:30px!important;min-height:0!important;padding:2px 8px!important;border-radius:4px!important;box-sizing:border-box}.cnt-formal input[name]{width:100%!important}.cnt-formal .field,.cnt-formal .fld{margin:0 0 6px}.cnt-formal table.tbl td{height:auto!important}.cnt-formal .inp.num{height:24px!important;width:60px!important;text-align:right}.cnt-formal .row2{gap:8px}.cnt-formal label{font-size:11.5px}.cnt-formal .help,.cnt-formal small,.cnt-formal .muted{font-size:11px}.cnt-formal summary{cursor:pointer;font-weight:600}.cnt-formal .kpis{font-size:12px}.cnt-formal .inp.num{width:58px!important}</style>';
const cntPlain = s => String(s).replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{FE0F}]/gu, '').replace(/>\s+/g, '>');
['cnt', 'cntrep'].forEach(k => { const f0 = R[k]; R[k] = (a, q) => { const r = f0(a, q); r.html = CNT_CSS + '<div class="cnt-formal">' + cntPlain(r.html) + '</div>'; r.title = cntPlain(r.title).trim(); return r; }; });
