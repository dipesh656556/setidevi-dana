'use strict';
/* ========== Who may do what · approval workflow · landed cost · cost per Bora · alerts ========== */

/* ---------- levels ---------- */
// 1 owner / super admin · 2 top management · 3 department manager / supervisor · 4 operator / employee
const LV = { admin: 1, top: 2, sup: 3, staff: 3, op: 4, br: 4, farm: 4, drv: 4 };
const LVNAME = { 1: '👑 मालिक / एडमिन', 2: '🏢 उच्च व्यवस्थापन', 3: '👔 सुपरभाइजर / विभाग प्रमुख', 4: '👷 अपरेटर / कर्मचारी' };
const ROLES = [{ v: 'admin', label: LVNAME[1] }, { v: 'top', label: LVNAME[2] }, { v: 'sup', label: LVNAME[3] }, { v: 'op', label: LVNAME[4] }, { v: 'br', label: '🏪 शाखा प्रमुख' }, { v: 'farm', label: '🐄 फार्म प्रमुख' }, { v: 'drv', label: '🚜 ट्र्याक्टर चालक' }, { v: 'bod', label: '👥 BOD सदस्य' }, { v: 'mem', label: '🧑‍🌾 कृषक' }, { v: 'cnt', label: '💵 काउन्टर कर्मचारी' }];
const roleName = r => r === 'br' ? '🏪 शाखा प्रमुख' : r === 'farm' ? '🐄 फार्म प्रमुख' : r === 'drv' ? '🚜 ट्र्याक्टर चालक' : r === 'bod' ? '👥 BOD सदस्य' : r === 'mem' ? '🧑‍🌾 कृषक' : r === 'cnt' ? '💵 काउन्टर कर्मचारी' : LVNAME[LV[r] || 4];
// a branch manager sees only the own branch: its things, the dana chalans it got, messages
const isFarm = () => cloud().role === 'farm', isDrv = () => cloud().role === 'drv';
const isBr = () => cloud().role === 'br' || isFarm();   // branch-like: sees only the own branch's things and chalans, no prices (the farm manager is a branch manager of the cow farm)
const myBranch = () => isBr() ? cloud().dept || '' : '';
const BR_OK = ['home', 'binv', 'mem', 'memv', 'per', 'pered', 'psub', 'nreq', 'dsale', 'help', 'bmove', 'inbox', 'msg', 'msgnew', 'notices', 'settings', 'cloud', 'menu', 'chalans', 'chview', 'rep', 'reports'];
const FARM_OK = ['cows', 'cow', 'fmilk', 'fmsale', 'ftreat', 'fbreed', 'fvacc', 'ffeed', 'fexp', 'fdue', 'fmore'], DRV_OK = ['help', 'home', 'inbox', 'msg', 'msgnew', 'notices', 'settings', 'cloud', 'menu', 'rep', 'reports'];
function lvl() {
  const c = cloud(); return c.role ? LV[c.role] || 4 : 1;   // a phone that was never connected is its owner's own book
}
const myRole = () => isCnt() ? 'cnt' : isMem() ? 'mem' : isBod() ? 'bod' : isDrv() ? 'drv' : isFarm() ? 'farm' : isBr() ? 'br' : ({ 1: 'admin', 2: 'top', 3: 'sup', 4: 'op' }[lvl()]);
const myDept = () => cloud().dept || '';
// lowest level that may open each screen (not listed = everyone)
const ACC = {
  chalan: 3, chalans: 3, chview: 3, purchase: 3, purchases: 3, stock: 3, item: 3, items: 3, itemedit: 2, adjust: 3, adjusts: 3, parties: 3, party: 3, partyedit: 3, pay: 3, payments: 3,
  staff: 3, sview: 3, sedit: 2, spay: 3, salary: 3, reports: 3, rday: 3, rsales: 3, rstock: 3, rep: 3, sales: 3, costing: 2, formula: 2, backup: 2, users: 1, audits: 2, approvals: 3, masters: 2, machedit: 2, org: 2, cashbook: 2,
};
const locked = r => ['approved', 'completed'].includes(stOf(r));
const isMine = r => !!r && r.uid === myId();
function canEdit(r) {
  const l = lvl(); if (l <= 2) return true; if (locked(r)) return false;
  return l === 3 ? isMine(r) || !r.dept || !myDept() || r.dept === myDept() : isMine(r);
}

/* ---------- status ---------- */
const ST = {
  draft: { name: 'मस्यौदा', ic: '📝', cls: 'st-draft' }, submitted: { name: 'पठाइएको', ic: '📨', cls: 'st-sub' }, review: { name: 'जाँच हुँदै', ic: '🔍', cls: 'st-rev' },
  approved: { name: 'स्वीकृत', ic: '✅', cls: 'st-ok' }, rejected: { name: 'अस्वीकृत', ic: '⛔', cls: 'st-bad' }, returned: { name: 'सच्याउन फिर्ता', ic: '↩️', cls: 'st-ret' }, completed: { name: 'सम्पन्न', ic: '🏁', cls: 'st-ok' },
};
const stBadge = r => { const s = ST[stOf(r)] || ST.approved; return '<span class="stb ' + s.cls + '">' + s.ic + ' ' + s.name + '</span>'; };
const stMini = r => stOf(r) === 'approved' ? '' : ' ' + stBadge(r);
function askText(title, ph = '', must = true) {
  return new Promise(res => {
    const m = modal('<form onsubmit="return false"><h3>' + esc(title) + '</h3><textarea class="inp" name="t" rows="3" placeholder="' + esc(ph) + '"></textarea><div class="row2"><button class="btn green" id="at1">✔ ठीक छ</button><button type="button" class="btn grey" id="at0">रद्द</button></div></form>');
    const done = v => { closeModal(); res(v); };
    $('textarea', m).focus(); $('#at0').onclick = () => done(null); m.onclick = e => { if (e.target === m) done(null); };
    $('#at1').onclick = () => { const v = $('textarea', m).value.trim(); if (must && !v) { toast('कारण लेख्नुहोस्'); return; } done(v); };
  });
}
const stamp = (rec, st, note) => { rec.st = st; rec.appr = (rec.appr || []).concat([{ st, by: me(), at: new Date().toISOString(), note: note || '' }]); return rec; };
// Every business record is saved through here
async function saveTx(col, rec, opt = {}) {
  const old = byId(col, rec.id), l = lvl(); let why = '';
  if (old && !canEdit(old)) { toast('🔒 स्वीकृत भइसकेको रेकर्ड सच्याउन मिल्दैन — व्यवस्थापनलाई भन्नुहोस्'); return null; }
  if (old && locked(old)) { why = await askText('✏️ स्वीकृत रेकर्ड किन सच्याउने? (पुरानो विवरण इतिहासमा रहन्छ)', 'जस्तै: परिमाण गलत परेको'); if (why === null) return null; }
  if (!rec.uid) rec.uid = myId();
  if (!rec.dept && myDept()) rec.dept = myDept();
  let st;
  if (opt.draft) st = 'draft';
  else if (l <= 2) st = old && ['submitted', 'review', 'approved', 'completed'].includes(stOf(old)) ? stOf(old) : 'approved';
  else st = 'submitted';
  if (!old || stOf(old) !== st) stamp(rec, st); else rec.st = st;
  saveRec(col, rec, why);
  if (st === 'submitted' && l >= 3) toast('📨 स्वीकृतिको लागि पठाइयो');
  return rec;
}
async function delTx(col, id) {
  const r = byId(col, id); if (!r) return false;
  if (lvl() > 2) {
    if (!(isMine(r) && stOf(r) === 'draft')) { toast('🔒 मेटाउने अधिकार व्यवस्थापनलाई मात्र छ'); return false; }
    delRec(col, id); return true;
  }
  const why = await askText('🗑️ किन मेटाउने?', 'कारण'); if (why === null) return false;
  delRec(col, id, why); toast('मेटाइयो (इतिहासमा रहन्छ)'); return true;
}
function setSt(col, id, st, note) { const r = byId(col, id); if (!r) return; const n = clone(r); stamp(n, st, note); saveRec(col, n); }
// what this person may do with a record's status
function stActions(col, r) {
  const l = lvl(), s = stOf(r), out = [];
  if (l <= 2) {
    if (['submitted', 'review'].includes(s)) out.push(['approved', '✅ स्वीकृत', 'green'], ['returned', '↩️ सच्याउन फिर्ता', 'grey'], ['rejected', '⛔ अस्वीकृत', 'red']);
    if (['returned', 'rejected'].includes(s)) out.push(['approved', '✅ स्वीकृत', 'green']);
    if (s === 'approved' && col === 'reports') out.push(['completed', '🏁 काम सम्पन्न', 'blue']);
  } else if (l === 3 && s === 'submitted' && !isMine(r)) out.push(['review', '🔍 जाँचेर माथि पठाउने', 'green'], ['returned', '↩️ सच्याउन फिर्ता', 'grey']);
  return out;
}
async function doSt(col, id, st) {
  let note = '';
  if (st === 'returned' || st === 'rejected') { note = await askText(st === 'returned' ? 'के सच्याउनुपर्ने?' : 'अस्वीकृत गर्ने कारण'); if (note === null) return false; }
  setSt(col, id, st, note); toast(ST[st].ic + ' ' + ST[st].name); return true;
}
const when = iso => { try { const d = new Date(iso); return bsShort(BS.fromAD(d)) + ' ' + nd(d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })); } catch (e) { return ''; } };
// status + history + comments + photos, shown under any business record
function stBox(col, r) {
  const cm = live('comments').filter(c => c.col === col && c.rid === r.id).sort((a, b) => (a.at || a.u) < (b.at || b.u) ? -1 : 1);
  const hist = lvl() <= 2 ? live('audits').filter(a => a.col === col && a.rid === r.id).length : 0;
  const acts = stActions(col, r);
  return '<div class="card stbox" data-col="' + col + '" data-id="' + r.id + '"><div class="kv"><span>अवस्था</span><b>' + stBadge(r) + '</b></div>' +
    (r.appr || []).map(a => '<div class="hist">' + (ST[a.st] || ST.draft).ic + ' <b>' + (ST[a.st] || ST.draft).name + '</b> — ' + esc(a.by) + ' · ' + when(a.at) + (a.note ? '<br>💬 ' + esc(a.note) : '') + '</div>').join('') +
    (acts.length ? '<div class="acts">' + acts.map(a => '<button type="button" class="btn ' + a[2] + '" data-st="' + a[0] + '">' + a[1] + '</button>').join('') + '</div>' : '') +
    cm.map(c => '<div class="hist cm">💬 <b>' + esc(c.by) + '</b> · ' + when(c.at || c.u) + '<br>' + esc(c.text) + '</div>').join('') +
    '<button type="button" class="btn grey" data-cm="1">💬 टिप्पणी / स्पष्टीकरण</button>' +
    (hist ? '<a class="btn grey" href="#/audits?col=' + col + '&rid=' + r.id + '">🕘 परिवर्तन इतिहास (' + nd(hist) + ')</a>' : '') + '</div>';
}
document.addEventListener('click', async e => {
  const box = e.target.closest('.stbox'); if (!box) return; const { col, id } = box.dataset;
  const b = e.target.closest('[data-st]'); if (b) { if (await doSt(col, id, b.dataset.st)) render(); return; }
  if (e.target.closest('[data-cm]')) { const t = await askText('💬 टिप्पणी', ''); if (t) { const r = byId(col, id); saveRec('comments', { id: 'k' + uid(), col, rid: id, text: t, at: new Date().toISOString(), date: BS.today(), to: r.uid || '' }); render(); } }
});

/* ---------- landed cost of raw material ---------- */
const landedExtras = p => r2(['customs', 'trans', 'load', 'otherx'].reduce((a, k) => a + (+p[k] || 0), 0));
const fxOf = p => (p.cur && p.cur !== 'NPR' ? +p.fx || 1 : 1);
// split extra costs over the lines by value (or by quantity when there is no price)
function landedLines(p) {
  const ls = p.lines || [], fx = fxOf(p), vals = ls.map(l => r2((+l.qty || 0) * (+l.rate || 0) * fx)), tv = vals.reduce((a, b) => a + b, 0), tq = ls.reduce((a, l) => a + recvQty(l), 0), ex = landedExtras(p);
  return ls.map((l, i) => { const q = recvQty(l), share = ex * (tv ? vals[i] / tv : tq ? q / tq : 0), cost = vals[i] + share, kg = q * kgPer(anyId('items', l.item)); return { item: l.item, qty: q, value: vals[i], extra: r2(share), cost: r2(cost), rate: q ? cost / q : 0, kg, perKg: kg ? cost / kg : 0 }; });
}
function landed(p) { const l = landedLines(p), kg = l.reduce((a, x) => a + x.kg, 0), purchase = r2(l.reduce((a, x) => a + x.value, 0)), total = r2(purchase + landedExtras(p)); return { purchase, extras: landedExtras(p), total, kg: r3(kg), perKg: kg ? total / kg : 0, lines: l }; }
// cost of one unit of an item: weighted average landed cost; a product we make ourselves costs what it cost to make
function itemCost(id, upto = '9999', seen = []) {
  const key = 'ic|' + id + '|' + upto + '|' + seen.join(','); if (_cc.has(key)) return _cc.get(key);
  const it = anyId('items', id); let v = 0;
  if (it) {
    let q = toNum(it.opening) > 0 && toNum(it.buyRate) ? toNum(it.opening) : 0, c = q * toNum(it.buyRate);
    cnt('purchases').forEach(p => { if (p.date <= upto && (p.lines || []).some(l => l.item === id)) landedLines(p).forEach(l => { if (l.item === id) { q += l.qty; c += l.cost; } }); });
    if (isFG(it) && !seen.includes(id)) { const to = upto === '9999' ? BS.today() : upto, r = costing(BS.fyStart(BS.fyOf(to)), to, seen.concat(id)).by[id]; v = r ? r.perBora : 0; }
    if (!v) v = q > 0 ? c / q : toNum(it.buyRate);
  }
  _cc.set(key, v); return v;
}

/* ---------- cost per Bora ---------- */
const BUCKETS = { raw: 'कच्चा पदार्थ', labour: 'ज्याला / तलब', elec: 'बिजुली', maint: 'मेसिन मर्मत सम्भार', trans: 'ढुवानी / इन्धन', pack: 'प्याकिङ', other: 'अन्य खर्च' };
const METHODS = { actual: 'वास्तविक खर्च', bora: 'रु. प्रति बोरा (तोकिएको)', kg: 'रु. प्रति केजी (तोकिएको)', off: 'नजोड्ने' };
const inCostStaff = s => s && s.inCost !== false;
function staffCost(from, to) {   // wages of registered staff that belong to a period
  if (S.settings.labourMode === 'earned') return r2(live('staff').filter(inCostStaff).reduce((a, s) => a + earnIn(s, from, to), 0));
  return r2(cnt('staffpay').filter(p => p.type !== 'deduct' && inRange(p.date, from, to) && inCostStaff(anyId('staff', p.staff))).reduce((a, p) => a + (+p.amount || 0), 0));
}
const xBucket = e => (anyId('xcats', e.cat) || {}).bucket || 'other';
/*
 Total Production Expenses = raw + labour + electricity + maintenance + transport + packing + other
 Cost per Bora = total ÷ Bora made.  Spending tied to a product goes to it; tied to a machine → split by what that
 machine made; the rest → split over all products by KG made.  A bucket can instead use a fixed rate per Bora/KG.
*/
function costing(from, to, seen = []) {
  const key = 'co|' + from + '|' + to + '|' + seen.join(','); if (_cc.has(key)) return _cc.get(key);
  const by = {}, B = Object.keys(BUCKETS), zero = () => B.reduce((o, b) => (o[b] = 0, o), {});
  live('items').filter(isFG).forEach(it => { by[it.id] = Object.assign({ it, bora: 0, kg: 0, waste: 0, reject: 0, hours: 0, units: 0, internal: 0, direct: zero(), noRate: [] }, zero()); });
  const prods = cnt('prods').filter(p => inRange(p.date, from, to) && by[p.item]), mk = {};
  let usedInternal = 0;
  prods.forEach(p => {
    const r = by[p.item]; r.bora += +p.bora || 0; r.kg += +p.kg || 0; r.waste += +p.waste || 0; r.reject += +p.reject || 0; r.hours += +p.hours || 0; r.units += +p.units || 0;
    if (p.machine) { const m = mk[p.machine] = mk[p.machine] || {}; m[p.item] = (m[p.item] || 0) + (+p.kg || 0); }
    (p.raws || []).forEach(l => { if (!+l.used) return; const c = itemCost(l.item, to, seen.concat(p.item)), v = l.used * c; r.direct.raw += v; if (!c && !r.noRate.includes(l.item)) r.noRate.push(l.item); if (isFG(anyId('items', l.item))) { r.internal += v; usedInternal += +l.used; } });
  });
  const pool = zero(), list = Object.values(by).filter(r => r.kg > 0);
  cnt('expenses').filter(e => inRange(e.date, from, to)).forEach(e => {
    const b = xBucket(e), a = +e.amount || 0, m = !by[e.item] && mk[e.machine];
    if (by[e.item]) by[e.item].direct[b] += a;
    else if (m) { const t = Object.values(m).reduce((x, y) => x + y, 0); if (t) Object.keys(m).forEach(i => { by[i].direct[b] += a * m[i] / t; }); else pool[b] += a; }
    else pool[b] += a;
  });
  pool.labour += staffCost(from, to);
  const unalloc = zero();
  B.forEach(b => {
    const how = r => ((r.it.formula || {})[b] || {}).m || 'actual';
    const act = list.filter(r => how(r) === 'actual'), tk = act.reduce((a, r) => a + r.kg, 0);
    Object.values(by).forEach(r => {
      const m = how(r), rate = toNum(((r.it.formula || {})[b] || {}).r);
      r[b] = r2(m === 'bora' ? rate * r.bora : m === 'kg' ? rate * r.kg : m === 'off' ? 0 : r.direct[b] + (tk && r.kg ? pool[b] * r.kg / tk : 0));
    });
    if (!tk && !list.length) unalloc[b] = r2(pool[b]);
  });
  const tot = Object.assign({ bora: 0, kg: 0, waste: 0, reject: 0, hours: 0, total: 0 }, zero());
  Object.values(by).forEach(r => {
    r.total = r2(B.reduce((a, b) => a + r[b], 0)); r.perBora = r.bora ? r.total / r.bora : 0; r.perKg = r.kg ? r.total / r.kg : 0;
    r.sale = toNum(r.it.saleRate); r.profit = r.sale && r.bora ? r.sale - r.perBora : 0;
    ['bora', 'kg', 'waste', 'reject', 'hours'].concat(B).forEach(k => { tot[k] += r[k]; });
  });
  // products used inside other products are already inside those products' cost: count them once
  const internal = list.reduce((a, r) => a + (((r.it.formula || {}).raw || {}).m && r.it.formula.raw.m !== 'actual' ? 0 : r.internal), 0);
  tot.internal = r2(internal); tot.raw = r2(tot.raw - internal);
  B.forEach(b => { tot[b] = r2(tot[b] + unalloc[b]); }); tot.total = r2(B.reduce((a, b) => a + tot[b], 0));
  tot.netBora = r3(tot.bora - usedInternal); tot.perBora = tot.netBora > 0 ? tot.total / tot.netBora : 0; tot.perKg = tot.kg ? tot.total / tot.kg : 0;
  const out = { by, tot, list }; _cc.set(key, out); return out;
}

/* ---------- sales, profit, cash ---------- */
function salesOf(from, to) {
  const o = { total: 0, fg: 0, other: 0, disc: 0, ret: 0, otherCost: 0, qty: {}, amt: {}, n: 0 };
  cnt('chalans').filter(c => inRange(c.date, from, to)).forEach(c => { o.n++; o.total += c.total; o.disc += +c.disc || 0; (c.lines || []).forEach(l => { const a = r2(l.qty * l.rate); o.qty[l.item] = (o.qty[l.item] || 0) + l.qty; o.amt[l.item] = (o.amt[l.item] || 0) + a; if (isFG(anyId('items', l.item))) o.fg += a; else { o.other += a; o.otherCost += l.qty * itemCost(l.item, to); } }); });
  cnt('adjusts').filter(a => stOf(a) === 'approved' && a.type === 'ret' && inRange(a.date, from, to)).forEach(a => { o.ret += +a.amount || 0; if (!isFG(anyId('items', a.item))) o.otherCost -= a.qty * itemCost(a.item, to); });
  o.net = r2(o.total - o.ret); o.otherCost = r2(o.otherCost); return o;
}
function profitOf(from, to) {
  const s = salesOf(from, to), c = costing(from, to);
  const margin = r2(Object.keys(s.qty).reduce((a, id) => isFG(anyId('items', id)) ? a + (s.amt[id] - s.qty[id] * ((c.by[id] && c.by[id].perBora) || itemCost(id, to))) : a, 0) - (s.fg ? s.disc * s.fg / (s.fg + s.other) : 0));
  return { s, c, cost: c.tot.total, profit: r2(s.net - c.tot.total - s.otherCost), margin };
}
// which chalans are paid: money received clears the oldest first
function payStatus(pid) {
  const p = anyId('parties', pid) || {}, out = {}; let credit = 0;
  partyEntries(pid).forEach(e => { credit += e.cr; if (!(e.ref.lines && e.ref.fy)) credit -= e.dr; });
  credit -= toNum(p.opening);
  cnt('chalans').filter(c => c.party === pid).sort(byDate).forEach(c => { const pd = Math.max(0, Math.min(c.total, credit)); credit -= c.total; out[c.id] = { paid: r2(pd), due: r2(c.total - pd), st: pd >= c.total - 0.005 ? 'paid' : pd > 0.005 ? 'part' : 'due' }; });
  return out;
}
const PAYST = { paid: '<span class="ok">✔ भुक्तान</span>', part: '<span class="st-rev stb">आंशिक</span>', due: '<span class="bad">बाँकी</span>' };
function cashEntries() {
  const e = [], add = (date, text, mode, i, o, u) => { if (i || o) e.push({ date, text, mode: mode === 'bank' ? 'bank' : 'cash', in: i || 0, out: o || 0, u }); };
  cnt('chalans').forEach(c => add(c.date, '🧾 चलान ' + chalanNo(c) + ' — ' + partyName(c.party), 'cash', +c.recv, 0, c.u));
  cnt('payments').forEach(p => add(p.date, (p.dir === 'out' ? '💸 भुक्तानी — ' : '💰 प्राप्त — ') + partyName(p.party), p.mode, p.dir === 'out' ? 0 : +p.amount, p.dir === 'out' ? +p.amount : 0, p.u));
  cnt('purchases').forEach(p => { add(p.date, '📥 खरिद भुक्तानी' + (p.party ? ' — ' + partyName(p.party) : ''), p.pmode, 0, +p.paid, p.u); add(p.date, '🌍 भन्सार / ढुवानी आदि (खरिद)', p.pmode, 0, landedExtras(p), p.u); });
  cnt('expenses').forEach(x => { if (x.mode !== 'credit') add(x.date, '💸 ' + xcatName(x.cat) + (x.desc ? ' — ' + x.desc : ''), x.mode, 0, +x.amount, x.u); });
  cnt('staffpay').forEach(p => { if (p.type !== 'deduct') add(p.date, '👷 ' + staffName(p.staff), p.mode, 0, +p.amount, p.u); });
  return e.sort(byDate);
}

/* ---------- machines ---------- */
const MST = { run: { name: 'चलिरहेको', ic: '🟢' }, idle: { name: 'बन्द / खाली', ic: '⚪' }, repair: { name: 'मर्मतमा', ic: '🔴' } };
const serviceDue = m => { if (!toNum(m.serviceDays)) return null; const d = BS.addDays(m.lastService && BS.valid(m.lastService) ? m.lastService : BS.today(), toNum(m.serviceDays)); return { date: d, left: BS.diffDays(BS.today(), d) }; };
// made ÷ what the machine (or product) should make in those hours
function effOf(p) { const m = anyId('machines', p.machine), it = anyId('items', p.item), cap = toNum(it && it.prodRate) || toNum(m && m.cap); return cap && +p.hours ? r2((+p.kg || 0) / (cap * p.hours) * 100) : null; }
function hoursBetween(a, b) { const t = x => { const m = /^(\d{1,2}):(\d{2})$/.exec(x || ''); return m ? +m[1] * 60 + +m[2] : null; }; const s = t(a), e = t(b); if (s === null || e === null) return 0; return r2(((e - s + 1440) % 1440) / 60); }
const DAY = (b, q) => cnt('prods').filter(p => p.date === b && (!q || q(p)));

/* ---------- instructions ---------- */
const MK = { instr: '📢 निर्देशन', target: '🎯 उत्पादन लक्ष्य', plan: '🗓️ कार्य योजना', restrict: '🚫 खर्च नियन्त्रण', stock: '📦 स्टक निर्देशन', notice: '📌 सूचना', remind: '⏰ सम्झौटी', task: '☑️ काम', req: '🙋 माग / अनुरोध' };
const forMe = m => { if (isMine(m)) return false; const t = m.to || 'all'; return t === 'all' || t === 'r:' + myRole() || (myDept() && t === 'd:' + myDept()) || t === 'u:' + myId(); };
const ackId = (m, who = myId()) => 'm_' + m.id + '_' + who;
const ackOf = (m, who) => byId('acks', ackId(m, who));
function toName(t) { if (!t || t === 'all') return 'सबैलाई'; const v = t.slice(2); return t[0] === 'r' ? roleName(v) : t[0] === 'd' ? '🏢 ' + unitName(v) : '👤 ' + userName(v); }
const userName = ph => { const u = (S.users || []).find(x => x.id === ph); return u ? u.name : ph; };

/* ---------- alerts ---------- */
const pendingFor = () => {
  const l = lvl(), out = [];
  if (l > 3) return out;
  TX.forEach(col => live(col).forEach(r => { const s = stOf(r); if (l <= 2 ? ['submitted', 'review'].includes(s) : s === 'submitted' && !isMine(r) && (!myDept() || !r.dept || r.dept === myDept())) out.push({ col, r }); }));
  return out.sort((a, b) => byDate(a.r, b.r));
};
const fixMine = () => TX.flatMap(col => live(col).filter(r => isMine(r) && stOf(r) === 'returned').map(r => ({ col, r })));
const TXNAME = { purchases: '📥 खरिद', chalans: '🧾 चलान', payments: '💰 रकम', adjusts: '🔄 समायोजन', staffpay: '👷 कर्मचारी भुक्तानी', prods: '🏭 उत्पादन', expenses: '💸 खर्च', reports: '📨 रिपोर्ट' };
const txHref = (col, r) => '#/' + ({ purchases: 'purchase/', chalans: 'chview/', payments: 'pay/', adjusts: 'adjust/', staffpay: 'spay/', prods: 'prod/', expenses: 'expense/', reports: 'report/' }[col]) + r.id;
function txText(col, r) {
  switch (col) {
    case 'purchases': return (r.party ? partyName(r.party) + ' — ' : '') + (r.lines || []).map(l => itemName(l.item) + ' ' + num(l.qty)).join(', ') + ' · ' + money(r.total);
    case 'chalans': return chalanNo(r) + ' — ' + partyName(r.party) + ' · ' + money(r.total);
    case 'payments': return partyName(r.party) + ' · ' + money(r.amount);
    case 'adjusts': return (ADJ[r.type] || ADJ.plus).name + ' — ' + itemName(r.item) + ' ' + num(r.qty);
    case 'staffpay': return staffName(r.staff) + ' · ' + money(r.amount);
    case 'prods': return itemName(r.item) + ' — ' + num(r.bora) + ' बोरा' + (r.machine ? ' · ' + machName(r.machine) : '');
    case 'expenses': return xcatName(r.cat) + (r.desc ? ' — ' + r.desc : '') + ' · ' + money(r.amount);
    case 'reports': return (RC[r.cat] || '') + ' · ' + (r.no || '');
  }
  return '';
}
// spending far above the usual for its category
function unusual(e) {
  const k = toNum(S.settings.unusual) || 2, o = cnt('expenses').filter(x => x.cat === e.cat && x.id !== e.id && x.date < e.date).slice(-60); if (o.length < 4) return false;
  return e.amount > k * o.reduce((a, x) => a + (+x.amount || 0), 0) / o.length;
}
function notices() {
  const l = lvl(), td = BS.today(), yd = BS.addDays(td, -1), n = [], add = (id, ic, text, href, sev = 'info') => n.push({ id, ic, text, href, sev });
  fixMine().forEach(x => add('fix' + x.r.id + (x.r.appr || []).length, '↩️', 'सच्याउन फिर्ता आयो: ' + txText(x.col, x.r), txHref(x.col, x.r), 'bad'));
  live('msgs').filter(forMe).forEach(m => { const a = ackOf(m); if (!a || a.st !== 'done') add('msg' + m.id, '📢', (MK[m.kind] || '') + ': ' + m.title + (m.due ? ' (' + bsLabel(m.due) + ' सम्म)' : ''), '#/msg/' + m.id, m.due && m.due < td ? 'bad' : 'info'); });
  live('comments').filter(c => c.to === myId() && !isMine(c) && c.date >= BS.addDays(td, -7)).forEach(c => { const r = byId(c.col, c.rid); if (r) add('cm' + c.id, '💬', c.by + ': ' + c.text, txHref(c.col, r)); });
  const late = new Date().toTimeString().slice(0, 5) >= (S.settings.deadline || '17:00');
  if (l >= 3 && !isBr() && late && !live('reports').some(r => isMine(r) && r.date === td)) add('dl' + td, '⏰', 'आजको रिपोर्ट पठाउन बाँकी छ', '#/report/new', 'warn');
  if (isFarm() || (l <= 3 && !isBr() && !isDrv() && live('cows').length)) farmDue().filter(x => x.left <= 7).forEach(x => add('fd' + x.href + x.date, x.ic, x.text + ' — ' + leftTxt(x.left), x.href, x.left < 0 ? 'bad' : 'warn'));
  if (isDrv() || (l <= 3 && !isBr() && live('vtrips').length + live('vfuel').length)) vehAlerts().forEach(x => add('vd' + x.text + x.date, x.ic, x.text + (x.meter ? '' : ' — ' + leftTxt(x.left)), x.href, x.left < 0 ? 'bad' : 'warn'));
  if (l <= 3) {
    const pe = pendingFor(); if (pe.length) add('pend' + pe.length + pe[pe.length - 1].r.id, '✅', nd(pe.length) + ' रेकर्ड स्वीकृति / जाँचको लागि बाँकी', '#/approvals', 'warn');
    lowStock().forEach(i => add('low' + i.id + td, '📦', (isFG(i) ? 'तयारी माल कम: ' : 'कच्चा पदार्थ कम — मगाउनुहोस्: ') + i.name + ' (' + num(stockOf(i.id)) + ' ' + i.unit + ')', '#/item/' + i.id, 'bad'));
    const pc = cnt('chalans').filter(c => c.dlv && !delivered(c) && c.date < td); if (pc.length) add('dlv' + pc.length + td, '🚚', nd(pc.length) + ' चलानको माल पुगेको पुष्टि बाँकी', '#/chalans?dl=1', 'warn');
    machines().forEach(m => { const s = serviceDue(m); if (s && s.left <= 3) add('mc' + m.id + s.date, '🔧', machName(m.id) + ': सर्भिस ' + (s.left < 0 ? nd(-s.left) + ' दिन ढिलो भयो' : s.left === 0 ? 'आज गर्नुपर्ने' : nd(s.left) + ' दिनमा'), '#/machine/' + m.id, s.left < 0 ? 'bad' : 'warn'); if (m.status === 'repair') add('mr' + m.id, '🔴', machName(m.id) + ' मर्मतमा छ', '#/machine/' + m.id, 'warn'); });
    if (live('prods').length) fgItems().forEach(i => { if (toNum(i.target)) { const b = DAY(yd, p => p.item === i.id).reduce((a, p) => a + (+p.bora || 0), 0); if (b < toNum(i.target)) add('tg' + i.id + yd, '🎯', 'हिजो लक्ष्य पुगेन: ' + i.name + ' ' + num(b) + ' / ' + num(i.target) + ' बोरा', '#/prods?item=' + i.id + '&from=' + yd + '&to=' + td, 'warn'); } });
  }
  if (l <= 2) {
    if (late && !DAY(td).length && live('prods').length) add('np' + td, '🏭', 'आजको उत्पादन प्रविष्टि आएको छैन', '#/prods', 'warn');
    cnt('expenses').filter(e => e.date >= BS.addDays(td, -7) && unusual(e)).forEach(e => add('ux' + e.id, '⚠️', 'असामान्य खर्च: ' + xcatName(e.cat) + ' ' + money(e.amount), '#/expense/' + e.id, 'bad'));
    const { y, m, d } = BS.parse(td); if (d >= 1 && d <= 10) { const pe = BS.addDays(BS.monthStart(y, m), -1); const due = activeStaff().filter(s => staffDue(s, pe) - cnt('staffpay').filter(p => p.staff === s.id && p.date > pe).reduce((a, p) => a + (+p.amount || 0), 0) > 1); if (due.length) add('sal' + pe, '👷', nd(due.length) + ' कर्मचारीको गत महिनाको तलब बाँकी', '#/salary', 'warn'); }
    live('msgs').filter(m => isMine(m) && m.due && m.due < td && m.due >= BS.addDays(td, -30)).forEach(m => { const w = msgWait(m); if (w.length) add('mw' + m.id, '⌛', 'निर्देशन पूरा भएन: ' + m.title + ' (' + nd(w.length) + ' जना)', '#/msg/' + m.id, 'warn'); });
  }
  return n;
}
const msgTargets = m => (S.users || []).filter(u => u.id !== m.uid && (m.to === 'all' || !m.to || m.to === 'r:' + (u.role === 'staff' ? 'sup' : u.role) || m.to === 'd:' + u.dept || m.to === 'u:' + u.id));
const msgWait = m => msgTargets(m).filter(u => { const a = ackOf(m, u.id); return !a || a.st !== 'done'; });
const delivered = c => byId('acks', 'dl_' + c.id);
const newNotices = () => { const seen = S.settings.seenN || []; return notices().filter(n => !seen.includes(n.id)); };
function localNotify() {   // phone notification for anything new (while the app is running) + a daily reminder that rings even when closed
  const fresh = newNotices().filter(n => !(S.settings.toldN || []).includes(n.id)); const C = window.Capacitor, LN = C && C.Plugins && C.Plugins.LocalNotifications;
  if (!fresh.length) return; S.settings.toldN = (S.settings.toldN || []).concat(fresh.map(f => f.id)).slice(-400); persist();
  const title = 'सेतीदेवी दाना', list = fresh.slice(0, 4);
  if (isNative() && LN) LN.schedule({ notifications: list.map((f, i) => ({ id: Date.now() % 1e8 + i, title, body: f.ic + ' ' + f.text })) }).catch(() => {});
  else if ('Notification' in window && Notification.permission === 'granted' && document.hidden) list.forEach(f => { try { new Notification(title, { body: f.ic + ' ' + f.text, icon: 'icons/icon-192.png' }); } catch (e) {} });
}
async function setupReminder() {
  const C = window.Capacitor, LN = C && C.Plugins && C.Plugins.LocalNotifications; if (!isNative() || !LN || isDemo()) return;
  try {
    const p = await LN.requestPermissions(); if (p.display !== 'granted') return;
    const [h, m] = (S.settings.deadline || '17:00').split(':').map(Number);
    await LN.cancel({ notifications: [{ id: 1 }] });
    await LN.schedule({ notifications: [{ id: 1, title: 'सेतीदेवी दाना', body: lvl() <= 2 ? '📊 आजको उत्पादन, खर्च र स्वीकृति हेर्नुहोस्' : '⏰ आजको रिपोर्ट पठाउनुहोस्', schedule: { on: { hour: h, minute: m }, allowWhileIdle: true } }] });
  } catch (e) {}
}

/* ---------- photos / bills ---------- */
// The record only keeps the photo's id. The picture is stored on the phone and uploaded to the Sheet's Files tab.
function photosField() { return ''; }   // photo / bill upload removed (Firebase free plan has no file storage)
function bindPhotos() {
  const box = $('.phs'); if (!box) return; const ids = () => box.dataset.ids ? box.dataset.ids.split(',') : [];
  const draw = async () => { box.innerHTML = ids().map(id => '<div class="ph" data-ph="' + id + '"><span>⏳</span>' + (box.dataset.ro ? '' : '<button type="button" data-rm="' + id + '">✖</button>') + '</div>').join(''); for (const id of ids()) { const d = await getPhoto(id), el = $('[data-ph="' + id + '"] span', box); if (el) el.outerHTML = !d ? '<span>📷 इन्टरनेट चाहिन्छ</span>' : /^data:image/.test(d) ? '<img src="' + d + '" onclick="modal(\'<img class=full src=\'+this.src+\'>\')">' : '<a class="pdfl" download="' + id + '.pdf" href="' + d + '">📄 PDF</a>'; } };
  box.onclick = e => { const b = e.target.closest('[data-rm]'); if (b) { box.dataset.ids = ids().filter(x => x !== b.dataset.rm).join(','); draw(); } };
  const inp = $('#phin'); if (inp) inp.onchange = async () => { for (const f of inp.files) { try { const d = await shrink(f), id = 'f' + uid(); await DB.put('file:' + id, d); S.fileq[id] = 1; box.dataset.ids = ids().concat(id).join(','); } catch (e) { toast('⚠️ ' + e.message); } } inp.value = ''; persist(); draw(); };
  draw();
}
const readPhotos = () => { const b = $('.phs'); return b && b.dataset.ids ? b.dataset.ids.split(',') : []; };
function shrink(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader(); fr.onerror = () => rej(new Error('फाइल खुलेन'));
    fr.onload = () => {
      if (!/^image\//.test(file.type)) { if (fr.result.length > 500000) return rej(new Error('फाइल ठूलो छ (PDF ३५० KB भन्दा सानो)')); return res(fr.result); }
      const im = new Image(); im.onerror = () => rej(new Error('फोटो खुलेन'));
      im.onload = () => { let w = 1280, q = 0.65, d; do { const k = Math.min(1, w / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); d = c.toDataURL('image/jpeg', q); w *= 0.8; q -= 0.05; } while (d.length > 400000 && w > 500); res(d); };
      im.src = fr.result;
    };
    fr.readAsDataURL(file);
  });
}
async function getPhoto(id) {
  const d = await DB.get('file:' + id); if (d) return d;
  if (!loggedIn() || !navigator.onLine) return null;
  try { const c = cloud(), r = await cloudCall({ action: 'getfile', phone: c.phone, token: c.token, id }); if (r.ok && r.data) { DB.put('file:' + id, r.data); return r.data; } } catch (e) {}
  return null;
}
