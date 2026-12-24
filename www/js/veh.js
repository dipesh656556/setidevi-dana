'use strict';
/* ========== Tractor / vehicle: trips, load & unload, fuel & oil, repair & service, driver expenses, document reminders ========== */
const VK = { chalan: '🧾 शाखा चलान पुर्‍याएको', load: '⬆️ लोड (माल चढाएको)', unload: '⬇️ अनलोड (माल झारेको)', other: '🔄 अन्य खेप' };
const FUELK = ['डिजेल', 'इन्जिन तेल', 'हाइड्रोलिक तेल', 'ग्रिस', 'अन्य'];
const SERVK = ['सर्भिसिङ', 'मर्मत', 'टायर', 'ब्याट्री', 'अन्य'];
const VEXPK = ['चालक भत्ता', 'खाजा / खाना', 'बाटो / टोल', 'पार्किङ', 'जरिवाना', 'अन्य'];
const DOCS = { ins: '🛡️ बिमा', blue: '📘 ब्लुबुक / नवीकरण', tax: '🧾 सवारी कर', poll: '💨 प्रदूषण जाँच' };
const vehs = () => live('vehs').filter(v => v.active !== false).sort(sortOrder);
const vehName = id => { const v = anyId('vehs', id); return v ? v.name + (v.no ? ' (' + v.no + ')' : '') : '?'; };
const vehOpts = () => vehs().map(v => ({ v: v.id, label: vehName(v.id) }));
const vUnit = id => (anyId('vehs', id) || {}).munit || 'घण्टा';
const firstVeh = () => (vehs()[0] || {}).id || '';
// latest meter reading of a vehicle (hours or km) from anything that records one
function meterNow(id) {
  const v = anyId('vehs', id) || {}; let m = toNum(v.meter) || 0;
  live('vfuel').filter(r => r.veh === id).forEach(r => { m = Math.max(m, +r.meter || 0); });
  live('vserv').filter(r => r.veh === id).forEach(r => { m = Math.max(m, +r.meter || 0); });
  live('vtrips').filter(r => r.veh === id).forEach(r => { m = Math.max(m, +r.m1 || 0); });
  return m;
}
const vFilter = { filter: 'veh', filterLabel: '🚜 गाडी', filterOpts: () => vehOpts() };
const chalanOpts = () => opt0('— चलान छान्नुहोस् —').concat(live('chalans').filter(c => !NOT_COUNTED.includes(stOf(c))).sort(byDate).reverse().slice(0, 40).map(c => ({ v: c.id, label: bsShort(c.date) + ' · ' + partyName(c.party) + ' · ' + (c.lines || []).map(l => itemName(l.item) + ' ' + nd(l.qty)).join(', ') })));
const chalanBora = c => (c.lines || []).reduce((a, l) => a + (+l.qty || 0), 0);

recRoute('vtrips', Object.assign({
  title: '🚜 खेप / लोड–अनलोड', add: 'खेप लेख्ने', back: 'vtrips', pre: 'vt',
  def: q => ({ veh: q.veh || firstVeh(), kind: q.k || 'chalan', chalan: '', place: '', what: '', bora: '', n: 1, m0: '', m1: '', fare: '', note: '' }),
  html: d => selIn('veh', '🚜 गाडी', vehOpts(), d.veh) + '<div class="lb">के गरेको?</div>' + choice('kind', Object.entries(VK).map(([v, label]) => ({ v, label })), d.kind, 'wrap') +
    '<div id="chb">' + selIn('chalan', '🧾 कुन चलान', chalanOpts(), d.chalan) + '</div>' + txtIn('place', '📍 कहाँबाट → कहाँसम्म (शाखा / ठाउँ)', d.place) + txtIn('what', '📦 माल (जस्तै: दाना ४० बोरा)', d.what) +
    '<div class="row2">' + numIn('bora', 'बोरा / परिमाण', nz(d.bora)) + numIn('n', 'खेप सङ्ख्या', nz(d.n || 1)) + '</div><div class="row2">' + numIn('m0', 'सुरुको मिटर', nz(d.m0)) + numIn('m1', 'अन्तिम मिटर', nz(d.m1)) + '</div><p class="help" id="hint"></p>' + numIn('fare', '💵 भाडा / आम्दानी (भए, रु.)', nz(d.fare)) + txtIn('note', '📝 कैफियत', d.note),
  after: (f, d) => {
    const u = () => { const v = vals(f), un = vUnit(v.veh); $('#chb').hidden = v.kind !== 'chalan'; const use = toNum(v.m1) - toNum(v.m0); $('#hint').textContent = (toNum(v.m0) ? '' : 'अहिलेको मिटर: ' + num(meterNow(v.veh)) + ' ' + un + ' · ') + (use > 0 ? 'चलेको: ' + num(r3(use)) + ' ' + un : ''); };
    f.addEventListener('change', e => { if (e.target.name === 'chalan') { const c = byId('chalans', e.target.value); if (c) { f.elements.place.value = 'कारखाना → ' + partyName(c.party); f.elements.what.value = (c.lines || []).map(l => itemName(l.item) + ' ' + nd(l.qty)).join(', '); f.elements.bora.value = nd(chalanBora(c)); } } u(); });
    f.addEventListener('click', () => setTimeout(u, 0)); f.addEventListener('input', u); if (!d.m0 && !d.id) { const n = meterNow(d.veh); if (n) f.elements.m0.value = nd(n); } u();
  },
  read: v => !v.veh ? 'गाडी छान्नुहोस्' : v.kind === 'chalan' && !v.chalan ? 'चलान छान्नुहोस् (वा "अन्य खेप" छान्नुहोस्)' : toNum(v.m1) && toNum(v.m0) && toNum(v.m1) < toNum(v.m0) ? 'अन्तिम मिटर सुरुको भन्दा सानो भयो' : !v.what.trim() && !v.place.trim() && v.kind !== 'chalan' ? 'माल वा ठाउँ लेख्नुहोस्' :
    { veh: v.veh, kind: v.kind, chalan: v.kind === 'chalan' ? v.chalan : '', place: v.place.trim(), what: v.what.trim(), bora: r3(toNum(v.bora)) || '', n: toNum(v.n) || 1, m0: toNum(v.m0) || '', m1: toNum(v.m1) || '', fare: r2(toNum(v.fare)) || '', note: v.note.trim() },
  row: r => [({ chalan: '🧾', load: '⬆️', unload: '⬇️', other: '🔄' })[r.kind] || '🚜', '<b>' + esc(r.what || r.place || VK[r.kind]) + '</b><small>' + bsLabel(r.date) + ' · ' + (VK[r.kind] || '').replace(/^\S+\s/, '') + (r.place ? ' · ' + esc(r.place) : '') + ' · ✍️ ' + esc(r.by || '') + '</small>', (r.bora ? num(r.bora) + ' <small>बोरा</small>' : '') + (r.n > 1 ? '<br><small>' + nd(r.n) + ' खेप</small>' : '')],
  top: l => '<div class="kpis">' + kpi('खेप', nd(sumBy(l, r => +r.n || 1)), '', '#/vtrips') + kpi('बोरा ओसारेको', num(sumBy(l, 'bora')), '', '#/vtrips') + kpi('चलेको', num(r3(sumBy(l, r => (+r.m1 && +r.m0) ? r.m1 - r.m0 : 0))), 'घण्टा / किमी', '#/rep/v_cost') + '</div>',
}, vFilter));
recRoute('vfuel', Object.assign({
  title: '⛽ तेल / इन्धन', add: 'तेल भरेको लेख्ने', back: 'vfuel', pre: 'vf',
  def: q => ({ veh: q.veh || firstVeh(), what: FUELK[0], lit: '', rate: '', amount: '', meter: '', place: '', note: '' }),
  html: d => selIn('veh', '🚜 गाडी', vehOpts(), d.veh) + '<div class="lb">के भरेको?</div>' + choice('what', FUELK.map(x => ({ v: x, label: x })), d.what, 'wrap') + numIn('lit', '🛢️ लिटर', nz(d.lit)) + '<div class="row2">' + numIn('rate', 'दर (रु./लि.)', nz(d.rate)) + numIn('amount', 'जम्मा रु.', nz(d.amount)) + '</div>' + numIn('meter', '🔢 अहिलेको मिटर (घण्टा / किमी)', nz(d.meter)) + txtIn('place', '⛽ कहाँबाट (पम्प)', d.place) + txtIn('note', '📝 कैफियत', d.note),
  read: v => !v.veh ? 'गाडी छान्नुहोस्' : !(toNum(v.lit) > 0) ? 'लिटर लेख्नुहोस्' : { veh: v.veh, what: v.what, lit: r3(toNum(v.lit)), rate: toNum(v.rate) || '', amount: r2(toNum(v.amount) || toNum(v.lit) * toNum(v.rate)) || '', meter: toNum(v.meter) || '', place: v.place.trim(), note: v.note.trim() },
  row: r => ['⛽', '<b>' + esc(r.what) + '</b><small>' + bsLabel(r.date) + (r.place ? ' · ' + esc(r.place) : '') + (r.meter ? ' · मिटर ' + num(r.meter) : '') + '</small>', num(r.lit) + ' <small>लि.</small>' + (r.amount ? '<br><small>' + money(r.amount, false) + '</small>' : '')],
  top: l => '<div class="kpis">' + kpi('डिजेल', num(sumBy(l.filter(r => r.what === FUELK[0]), 'lit')) + ' <small>लि.</small>', '', '#/vfuel') + kpi('जम्मा खर्च', money(sumBy(l, 'amount'), false), '', '#/vfuel') + '</div>',
}, vFilter));
recRoute('vserv', Object.assign({
  title: '🔧 मर्मत / सर्भिसिङ', add: 'मर्मत लेख्ने', back: 'vserv', pre: 'vs',
  def: q => ({ veh: q.veh || firstVeh(), kind: SERVK[0], desc: '', cost: '', meter: '', shop: '', nextm: '', note: '' }),
  html: d => selIn('veh', '🚜 गाडी', vehOpts(), d.veh) + '<div class="lb">के गरेको?</div>' + choice('kind', SERVK.map(x => ({ v: x, label: x })), d.kind, 'wrap') + txtIn('desc', '🛠️ के बिग्रेको / के फेरेको', d.desc) + numIn('cost', '💰 खर्च (रु.)', nz(d.cost)) + numIn('meter', '🔢 अहिलेको मिटर', nz(d.meter)) + txtIn('shop', '🏬 कहाँ बनाएको (वर्कशप)', d.shop) + numIn('nextm', '🔁 अर्को सर्भिस कति मिटरमा (भए)', nz(d.nextm)) + txtIn('note', '📝 कैफियत', d.note),
  read: v => !v.veh ? 'गाडी छान्नुहोस्' : !v.desc.trim() ? 'के गरेको लेख्नुहोस्' : { veh: v.veh, kind: v.kind, desc: v.desc.trim(), cost: r2(toNum(v.cost)) || '', meter: toNum(v.meter) || '', shop: v.shop.trim(), nextm: toNum(v.nextm) || '', note: v.note.trim() },
  row: r => [r.kind === 'टायर' ? '🛞' : '🔧', '<b>' + esc(r.desc) + '</b><small>' + bsLabel(r.date) + ' · ' + esc(r.kind) + (r.shop ? ' · ' + esc(r.shop) : '') + '</small>', r.cost ? money(r.cost, false) : ''],
  top: l => '<div class="kpis">' + kpi('मर्मत खर्च', money(sumBy(l, 'cost'), false), nd(l.length) + ' पटक', '#/vserv') + '</div>',
}, vFilter));
recRoute('vexp', Object.assign({
  title: '💸 चालक भत्ता / खर्च', add: 'खर्च लेख्ने', back: 'vexp', pre: 'vx',
  def: q => ({ veh: q.veh || firstVeh(), kind: VEXPK[0], amount: '', note: '' }),
  html: d => selIn('veh', '🚜 गाडी', vehOpts(), d.veh) + selIn('kind', 'प्रकार', ops(VEXPK), d.kind) + numIn('amount', '💰 रकम (रु.)', nz(d.amount)) + txtIn('note', '📝 विवरण', d.note),
  read: v => !(toNum(v.amount) > 0) ? 'रकम लेख्नुहोस्' : { veh: v.veh, kind: v.kind, amount: r2(toNum(v.amount)), note: v.note.trim() },
  row: r => ['💸', '<b>' + esc(r.kind) + '</b><small>' + bsLabel(r.date) + (r.note ? ' · ' + esc(r.note) : '') + '</small>', money(r.amount, false)],
  top: l => '<div class="kpis">' + kpi('जम्मा', money(sumBy(l, 'amount'), false), '', '#/vexp') + '</div>',
}, vFilter));
['vtrips', 'vfuel', 'vserv', 'vexp', 'vehs', 'veh', 'vdue'].forEach(k => { ACC[k] = 3; ACC[k + '_e'] = 3; DRV_OK.push(k, k + '_e'); });

/* ---------- the vehicle itself (owner / management edit; the driver only sees it) ---------- */
R.veh = (id) => {
  const old = id && id !== 'new' ? byId('vehs', id) : null;
  if (id && id !== 'new' && !old) return { title: 'गाडी', html: '<div class="empty">भेटिएन</div>' };
  const v = old || { name: '', no: '', fuel: 'डिजेल', munit: 'घण्टा', meter: '', ins: '', blue: '', tax: '', poll: '', svcEvery: 250, active: true };
  return {
    title: old ? '🚜 ' + esc(old.name) : '➕ नयाँ गाडी',
    html: '<form id="f" class="card" onsubmit="return false">' + txtIn('name', '🚜 नाम (जस्तै: सेतीदेवी ट्याक्टर)', v.name) + txtIn('no', '🔢 गाडी नं.', v.no) + selIn('fuel', 'इन्धन', ops(['डिजेल', 'पेट्रोल']), v.fuel) + '<div class="lb">मिटर कसरी चल्छ?</div>' + choice('munit', [{ v: 'घण्टा', label: 'घण्टा (ट्याक्टर)' }, { v: 'किमी', label: 'किमी (ट्रक)' }], v.munit, 'two') +
      numIn('meter', '🔢 सुरुको मिटर', nz(v.meter)) + numIn('svcEvery', '🔧 कति घण्टा / किमीमा सर्भिस गर्ने', nz(v.svcEvery)) + '<div class="lb">📅 कागजात सकिने मिति</div>' + Object.entries(DOCS).map(([k, n]) => optDate(k, n, v[k])).join('') +
      '<label class="check"><input type="checkbox" name="active" ' + (v.active !== false ? 'checked' : '') + '> चलनमा छ</label><button class="btn big green" id="save">💾 सेभ</button></form>',
    after() {
      const f = $('#f'); bindOpt(f);
      $('#save').onclick = () => { const x = vals(f); if (!x.name.trim()) { toast('नाम लेख्नुहोस्'); return; } const o = { name: x.name.trim(), no: x.no.trim(), fuel: x.fuel, munit: x.munit, meter: toNum(x.meter) || '', svcEvery: toNum(x.svcEvery) || '', active: x.active }; Object.keys(DOCS).forEach(k => { o[k] = readOpt(x, k); }); saveRec('vehs', Object.assign(old ? clone(old) : { id: 'v' + uid(), order: live('vehs').length + 1 }, o)); toast('✔ सेभ भयो'); go('#/vehs'); };
    },
  };
};
ACC.veh = 2;

/* ---------- what is due: papers and servicing ---------- */
function vehDue() {
  const out = [], add = (date, left, ic, text, href) => out.push({ date, left, ic, text, href });
  vehs().forEach(v => {
    Object.entries(DOCS).forEach(([k, n]) => { if (v[k] && BS.valid(v[k])) add(v[k], dleft(v[k]), n.split(' ')[0], vehName(v.id) + ': ' + n.replace(/^\S+\s/, '') + ' ' + (dleft(v[k]) < 0 ? 'सकियो' : 'सकिँदैछ'), isDrv() || lvl() > 2 ? '#/vdue' : '#/veh/' + v.id); });
    const ev = toNum(v.svcEvery); if (ev > 0) {
      const last = live('vserv').filter(r => r.veh === v.id && r.kind === SERVK[0]).sort(byDate).pop(), lm = last ? +last.meter || 0 : toNum(v.meter) || 0, left = r3(lm + ev - meterNow(v.id));
      out.push({ date: '', left: left, ic: '🔧', text: vehName(v.id) + ': सर्भिसिङ ' + (left < 0 ? num(-left) + ' ' + vUnit(v.id) + ' ढिलो' : num(left) + ' ' + vUnit(v.id) + ' बाँकी'), href: '#/vserv_e/new?veh=' + v.id, meter: true });
    }
  });
  return out;
}
const vehAlerts = () => vehDue().filter(x => x.meter ? x.left <= Math.max(10, 0.08 * 250) : x.left <= 30);
R.vdue = () => ({ title: '⏰ कागजात र सर्भिसिङ', html: (vehDue().sort((a, b) => a.left - b.left).map(x => listRow(x.href, x.ic, '<b>' + esc(x.text) + '</b><small>' + (x.date ? bsLabel(x.date) : 'मिटरको आधारमा') + '</small>', x.meter ? '' : '<b class="' + (x.left < 0 ? 'neg' : x.left <= 30 ? 'warn' : '') + '">' + leftTxt(x.left) + '</b>')).join('') || '<div class="empty">कागजातको मिति राखिएको छैन</div>') + (lvl() <= 2 ? '<a class="btn grey" href="#/vehs">🚜 गाडीको विवरण / कागजातको मिति राख्ने</a>' : '') });
R.vehs = () => ({
  title: '🚜 ट्र्याक्टर / गाडी',
  html: (lvl() <= 2 ? '<a class="btn green" href="#/veh/new">➕ नयाँ गाडी</a>' : '') +
    vehs().map(v => '<div class="card"><div class="kv"><span><b>' + esc(v.name) + '</b><br><small>' + esc(v.no || '') + '</small></span><b>' + num(meterNow(v.id)) + ' ' + esc(v.munit || '') + '</b></div>' +
      Object.entries(DOCS).filter(([k]) => v[k] && BS.valid(v[k])).map(([k, n]) => '<div class="kv"><span>' + n + '</span><b class="' + (dleft(v[k]) < 0 ? 'neg' : dleft(v[k]) <= 30 ? 'warn' : '') + '">' + bsShort(v[k]) + ' · ' + leftTxt(dleft(v[k])) + '</b></div>').join('') + (lvl() <= 2 ? '<a class="btn grey" href="#/veh/' + v.id + '">✏️ विवरण / कागजात</a>' : '') + '</div>').join('') +
    '<div class="mgrid">' + [['vtrips', '🚜', 'खेप / लोड–अनलोड'], ['vfuel', '⛽', 'तेल / इन्धन'], ['vserv', '🔧', 'मर्मत / सर्भिसिङ'], ['vexp', '💸', 'भत्ता / खर्च'], ['vdue', '⏰', 'कागजात / सर्भिसिङ'], ['reports', '📊', 'रिपोर्ट']].map(x => '<a href="#/' + x[0] + '"><span>' + x[1] + '</span>' + x[2] + '</a>').join('') + '</div>',
});

/* ---------- the driver's home ---------- */
function vehMonth(f, t, id) {
  const T = live('vtrips').filter(r => inRange(r.date, f, t) && (!id || r.veh === id)), F = live('vfuel').filter(r => inRange(r.date, f, t) && (!id || r.veh === id)), S2 = live('vserv').filter(r => inRange(r.date, f, t) && (!id || r.veh === id)), X = live('vexp').filter(r => inRange(r.date, f, t) && (!id || r.veh === id));
  const use = sumBy(T, r => (+r.m1 && +r.m0 && r.m1 >= r.m0) ? r.m1 - r.m0 : 0), dz = F.filter(r => r.what === FUELK[0]), dl = sumBy(dz, 'lit');
  return { trips: sumBy(T, r => +r.n || 1), bora: sumBy(T, 'bora'), fare: sumBy(T, 'fare'), use: r3(use), fuelL: r3(dl), fuelAmt: sumBy(F, 'amount'), serv: sumBy(S2, 'cost'), exp: sumBy(X, 'amount'), total: sumBy(F, 'amount') + sumBy(S2, 'cost') + sumBy(X, 'amount'), lph: use > 0 && dl > 0 ? r3(dl / use) : 0 };
}
function drvHome(head, alerts) {
  const td = BS.today(), { y, m } = BS.parse(td), ms = BS.monthStart(y, m), D = vehMonth(td, td), M = vehMonth(ms, td), due = vehAlerts();
  return {
    title: '🚜 ट्र्याक्टर चालक',
    html: head + alerts + '<div class="kpis">' + kpi('आजको खेप', nd(D.trips), num(D.bora) + ' बोरा', '#/vtrips', 'hero') + kpi('यो महिनाको खेप', nd(M.trips), num(M.bora) + ' बोरा', '#/vtrips') + kpi('यो महिनाको डिजेल', num(M.fuelL) + ' <small>लि.</small>', M.lph ? num(M.lph) + ' लि. प्रति ' + vUnit(firstVeh()) : '', '#/vfuel') + kpi('मिटर', num(meterNow(firstVeh())), vUnit(firstVeh()), '#/vehs') + '</div>' +
      (due.length ? '<a class="alert orange" href="#/vdue">⏰ ' + esc(due[0].text) + (due.length > 1 ? ' (अरू ' + nd(due.length - 1) + ')' : '') + '</a>' : '') +
      '<div class="tiles"><a class="tile c1" href="#/vtrips_e/new"><span class="ic">🚜</span>खेप / चलान</a><a class="tile c7" href="#/vtrips_e/new?k=load"><span class="ic">⬆️</span>लोड / अनलोड</a><a class="tile c8" href="#/vfuel_e/new"><span class="ic">⛽</span>तेल भर्ने</a><a class="tile c2" href="#/vserv_e/new"><span class="ic">🔧</span>मर्मत</a><a class="tile c5" href="#/vexp_e/new"><span class="ic">💸</span>भत्ता / खर्च</a><a class="tile c9" href="#/vdue"><span class="ic">⏰</span>कागजात / सर्भिस</a><a class="tile c3" href="#/vehs"><span class="ic">🚜</span>गाडी</a><a class="tile c6" href="#/msgnew"><span class="ic">🙋</span>माग / अनुरोध</a></div>',
  };
}

/* ---------- vehicle reports ---------- */
Object.assign(REP, {
  v_trips: ['🚜 खेप र ढुवानी', 'गाडी', ['veh'], ({ f, t, q }) => {
    const l = live('vtrips').filter(r => inRange(r.date, f, t) && (!q.veh || r.veh === q.veh)).sort(byDate);
    return { cols: [C('मिति'), C('किसिम', 0, 1), C('माल / ठाउँ', 0, 1), C('बोरा', 1), C('खेप', 1), C('चलेको', 1), C('भाडा', 1)], rows: l.map(r => [bsLabel(r.date), (VK[r.kind] || '').replace(/^\S+\s/, ''), [r.what, r.place].filter(Boolean).join(' · '), num(r.bora || 0), nd(r.n || 1), (+r.m1 && +r.m0) ? num(r3(r.m1 - r.m0)) : '', r.fare ? M0(r.fare) : '']), foot: [['जम्मा', '', '', num(sumBy(l, 'bora')), nd(sumBy(l, r => +r.n || 1)), num(r3(sumBy(l, r => (+r.m1 && +r.m0) ? r.m1 - r.m0 : 0))), M0(sumBy(l, 'fare'))]], sign: ['चालक', 'जाँच गर्ने'] };
  }, 4],
  v_fuel: ['⛽ तेल / इन्धन', 'गाडी', ['veh'], ({ f, t, q }) => {
    const l = live('vfuel').filter(r => inRange(r.date, f, t) && (!q.veh || r.veh === q.veh)).sort(byDate);
    return { cols: [C('मिति'), C('के', 0, 1), C('लिटर', 1), C('दर', 1), C('रकम', 1), C('मिटर', 1)], rows: l.map(r => [bsLabel(r.date), r.what + (r.place ? ' · ' + r.place : ''), num(r.lit), r.rate ? M0(r.rate) : '', r.amount ? M0(r.amount) : '', r.meter ? num(r.meter) : '']), foot: [['जम्मा', '', num(sumBy(l, 'lit')), '', M0(sumBy(l, 'amount')), '']], sign: ['चालक', 'जाँच गर्ने'] };
  }, 4],
  v_serv: ['🔧 मर्मत / सर्भिसिङ', 'गाडी', ['veh'], ({ f, t, q }) => {
    const l = live('vserv').filter(r => inRange(r.date, f, t) && (!q.veh || r.veh === q.veh)).sort(byDate);
    return { cols: [C('मिति'), C('किसिम'), C('विवरण', 0, 1), C('वर्कशप'), C('मिटर', 1), C('खर्च', 1)], rows: l.map(r => [bsLabel(r.date), r.kind, r.desc, r.shop || '', r.meter ? num(r.meter) : '', r.cost ? M0(r.cost) : '']), foot: [['जम्मा', '', '', '', '', M0(sumBy(l, 'cost'))]], sign: ['चालक', 'जाँच गर्ने'] };
  }, 4],
  v_cost: ['🧮 गाडीको कुल खर्च', 'गाडी', [], ({ f, t }) => {
    const rows = vehs().map(v => { const M = vehMonth(f, t, v.id); return [vehName(v.id), nd(M.trips), num(M.bora), num(M.use), num(M.fuelL), M0(M.fuelAmt), M0(M.serv), M0(M.exp), M0(M.total), M.bora ? M0(r2(M.total / M.bora)) : '—', M.lph ? num(M.lph) : '—']; });
    return { cols: [C('गाडी', 0, 1), C('खेप', 1), C('बोरा', 1), C('चलेको', 1), C('डिजेल लि.', 1), C('इन्धन रु.', 1), C('मर्मत रु.', 1), C('भत्ता रु.', 1), C('जम्मा रु.', 1), C('रु./बोरा', 1), C('लि./घण्टा-किमी', 1)], rows, sign: ['चालक', 'जाँच गर्ने'] };
  }, 4],
  v_due: ['⏰ कागजात / सर्भिसिङ बाँकी', 'गाडी', [], () => ({ asOf: 1, cols: [C('काम', 0, 1), C('मिति'), C('बाँकी')], rows: vehDue().sort((a, b) => a.left - b.left).map(x => [x.text, x.date ? bsLabel(x.date) : '—', x.meter ? (x.left < 0 ? 'ढिलो' : 'मिटरमा') : leftTxt(x.left)]), sign: ['तयार गर्ने', 'जाँच गर्ने'] }), 4],
});
Object.assign(REPF, { veh: ['🚜 गाडी', () => vehs().map(v => [v.id, vehName(v.id)])] });
