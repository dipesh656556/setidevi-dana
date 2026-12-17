'use strict';
/* ========== Dashboard, navigation, sample-data mode ========== */
// [route, icon, name, lowest level]
const NAV = [['home', '🏠', 'ड्यासबोर्ड', 4], ['prods', '🏭', 'उत्पादन', 4], ['machines', '⚙️', 'मेसिन', 4], ['raw', '🌽', 'कच्चा पदार्थ', 3], ['stock', '📦', 'स्टक', 3], ['expenses', '💸', 'खर्च', 4], ['costing', '🧮', 'प्रति बोरा लागत', 2], ['attend', '🗓️', 'हाजिरी', 4], ['staff', '👷', 'कर्मचारी / ज्याला', 3], ['chalans', '🧾', 'चलान', 3], ['sales', '💰', 'बिक्री', 3], ['parties', '📒', 'खाता', 3], ['reports', '📊', 'रिपोर्ट', 3], ['inbox', '📨', 'रिपोर्ट र निर्देशन', 4], ['approvals', '✅', 'स्वीकृति', 3], ['notices', '🔔', 'सूचना', 4], ['users', '👥', 'प्रयोगकर्ता', 1], ['settings', '⚙️', 'सेटिङ', 4]];
const myNav = () => NAV.filter(n => lvl() <= n[3]);
const badge = n => n ? '<em>' + nd(n > 99 ? '99+' : n) + '</em>' : '';
function navCounts() { return { approvals: lvl() <= 3 ? pendingFor().length : 0, notices: newNotices().length }; }
function sideNav(route) { const c = navCounts(); return '<nav class="side">' + myNav().map(n => '<a class="' + (route === n[0] ? 'on' : '') + '" href="#/' + n[0] + '"><span>' + n[1] + '</span>' + n[2] + badge(c[n[0]]) + '</a>').join('') + '</nav>'; }
function bottomNav(route) {
  const c = navCounts(), it = lvl() <= 2 ? ['home', 'prods', 'approvals', 'reports'] : lvl() === 3 ? ['home', 'prods', 'chalans', 'approvals'] : ['home', 'prods', 'expenses', 'inbox'];
  return '<nav class="bot">' + it.map(k => NAV.find(n => n[0] === k)).map(n => '<a class="' + (route === n[0] ? 'on' : '') + '" href="#/' + n[0] + '"><span>' + n[1] + '</span>' + (n[0] === 'inbox' ? 'रिपोर्ट' : n[2]) + badge(c[n[0]]) + '</a>').join('') + '<a class="' + (route === 'menu' ? 'on' : '') + '" href="#/menu"><span>☰</span>सबै</a></nav>';
}
R.menu = () => { const c = navCounts(); return { title: '☰ सबै विभाग', html: '<div class="mgrid">' + myNav().map(n => '<a href="#/' + n[0] + '"><span>' + n[1] + '</span>' + n[2] + badge(c[n[0]]) + '</a>').join('') + '</div>' }; };
const kpi = (l, v, s, href, cls = '') => '<a class="kpi ' + cls + '" href="' + href + '"><span>' + l + '</span><b>' + v + '</b>' + (s ? '<small>' + s + '</small>' : '') + '</a>';

R.home = (a, q) => {
  const td = BS.today(), l = lvl(), head = cloudBadge() + '<a class="todaycard" href="#/' + (l <= 2 ? 'rep/mg_day' : 'prods?from=' + td + '&to=' + td) + '"><div class="big-date">' + bsLabel(td, true) + '</div><small>' + (S.settings.cal === 'ad' ? nd(td) : adLabel(td)) + '</small></a>';
  const nw = newNotices().filter(n => !n.id.startsWith('pend')), alerts = nw.slice(0, 4).map(x => '<a class="ntc ' + x.sev + ' new" href="' + x.href + '"><span>' + x.ic + '</span><b>' + esc(x.text) + '</b></a>').join('') + (nw.length > 4 ? '<a class="btn grey" href="#/notices">🔔 सबै सूचना (' + nd(nw.length) + ')</a>' : '');
  if (l === 4) {
    const mp = DAY(td, isMine), rp = live('reports').filter(r => isMine(r) && r.date === td);
    return { title: 'दाना व्यवस्थापन', html: head + alerts + '<div class="stats"><div><span>आज भरेको उत्पादन</span><b>' + num(sumBy(mp, 'bora')) + ' बोरा</b></div><div><span>आजको हाजिरी</span><b>' + nd(activeStaff().filter(s => attOf(s.id, td)).length) + '/' + nd(activeStaff().length) + '</b></div><div><span>आजको रिपोर्ट</span><b>' + (rp.length ? '✅' : '⏳') + '</b></div></div>' +
      '<div class="tiles"><a class="tile c1" href="#/prod/new"><span class="ic">🏭</span>उत्पादन भर्ने</a><a class="tile c7" href="#/attend"><span class="ic">🗓️</span>हाजिरी</a><a class="tile c8" href="#/expense/new"><span class="ic">💸</span>खर्च लेख्ने</a><a class="tile c2" href="#/report/new"><span class="ic">📨</span>रिपोर्ट पठाउने</a><a class="tile c5" href="#/inbox"><span class="ic">📢</span>निर्देशन</a><a class="tile c9" href="#/report/new?cat=maint"><span class="ic">🛠️</span>मेसिनको समस्या</a></div>' };
  }
  const per = q.p || 'day', { y, m } = BS.parse(td), f = per === 'fy' ? BS.fyStart(BS.fyOf(td)) : per === 'month' ? BS.monthStart(y, m) : td, rg = '?from=' + f + '&to=' + td, lab = { day: 'आजको', month: 'यो महिनाको', fy: 'यो आ.व. को' }[per];
  const c = costing(f, td), s = salesOf(f, td), exp = sumBy(cnt('expenses').filter(e => inRange(e.date, f, td)), 'amount'), st = allItems().map(i => ({ i, q: stockOf(i.id) })), rawV = sumBy(st.filter(x => !isFG(x.i)), x => Math.max(0, x.q) * itemCost(x.i.id)), due = sumBy(customers(), p => Math.max(0, partyBalance(p.id)));
  const P = l <= 2 ? profitOf(f, td) : null, pend = pendingFor().length;
  return {
    title: 'दाना व्यवस्थापन',
    html: head + '<div class="chips">' + [['day', 'आज'], ['month', 'यो महिना'], ['fy', 'यो आ.व.']].map(x => '<a class="chip ' + (per === x[0] ? 'on' : '') + '" href="#/home?p=' + x[0] + '">' + x[1] + '</a>').join('') + '</div>' +
      (l === 3 ? '<div class="row2"><a class="btn big green" href="#/prod/new">🏭 उत्पादन भर्ने</a><a class="btn big blue" href="#/chalan/new">🧾 नयाँ चलान</a></div>' : '') +
      '<div class="kpis">' + kpi(lab + ' जम्मा उत्पादन', num(c.tot.bora) + ' <small>बोरा</small>', num(c.tot.kg) + ' केजी', '#/prods' + rg, 'hero') + fgItems().slice(0, 8).map(i => kpi('<i class="dot" style="background:' + fgColor(i.id) + '"></i> ' + esc(i.name), num((c.by[i.id] || {}).bora || 0) + ' <small>बोरा</small>', 'चलान ' + num(s.qty[i.id] || 0) + ' · स्टक ' + num(stockOf(i.id)), '#/prods' + rg + '&item=' + i.id)).join('') + '</div>' +
      (l <= 2 ? '<div class="kpis">' + kpi('लागत प्रति बोरा', c.tot.perBora ? money(c.tot.perBora) : '—', '', '#/costing' + rg) + kpi('जम्मा उत्पादन खर्च', money(c.tot.total, false), '', '#/costing' + rg) + kpi(lab + ' खर्च', money(exp, false), '', '#/expenses' + rg) + kpi(lab + ' ज्याला', money(c.tot.labour, false), '', '#/rep/labour' + rg) + kpi(lab + ' बिक्री', money(s.net, false), nd(s.n) + ' चलान · ' + (unitTotals(Object.entries(s.qty).map(([item, qty]) => ({ item, qty }))) || '०'), '#/sales' + rg) + kpi('अनुमानित नाफा', '<span class="' + (P.profit < 0 ? 'neg' : 'pos') + '">' + money(P.profit, false) + '</span>', 'बिकेको मालको: ' + money(P.margin, false), '#/rep/pl' + rg) + kpi('उठ्न बाँकी', money(due, false), '', '#/rep/customer') + kpi('कच्चा पदार्थ स्टक', money(rawV, false), 'मूल्य रु.', '#/raw') + '</div>'
        : '<div class="kpis">' + kpi(lab + ' चलान', nd(s.n), unitTotals(Object.entries(s.qty).map(([item, qty]) => ({ item, qty }))), '#/chalans' + rg) + kpi(lab + ' खर्च', money(exp, false), '', '#/expenses' + rg) + kpi('हाजिरी', nd(activeStaff().filter(x => attOf(x.id, td)).length + '/' + activeStaff().length), '', '#/attend') + '</div>') +
      (pend ? '<a class="alert orange" href="#/approvals">✅ ' + nd(pend) + ' रेकर्ड ' + (l <= 2 ? 'स्वीकृति गर्न' : 'जाँच गर्न') + ' बाँकी</a>' : '') + alerts +
      (live('prods').length ? '<div class="card">' + prodChart(BS.addDays(td, -13), td) + '</div>' : '<a class="card gstart" href="#/masters"><b>🚀 सुरु गर्ने</b><p class="help">१. ⚙️ सेटिङमा मेसिन थप्नुहोस्। २. कच्चा पदार्थको खरिद र दर लेख्नुहोस्। ३. 🏭 उत्पादन भर्नुहोस्। लागत आफैं निस्कन्छ।</p></a>') +
      (l <= 2 && c.tot.total ? '<div class="card"><div class="lb">💸 ' + lab + ' लागत केमा गयो</div>' + hbars(Object.entries(BUCKETS).map(([b, n]) => [n, c.tot[b]]).filter(x => x[1]).sort((a, b) => b[1] - a[1]), v => money(v, false)) + '</div>' : '') +
      (machines().length ? '<h3>⚙️ मेसिन</h3><div class="kpis">' + machines().map(x => kpi((MST[x.status] || MST.run).ic + ' ' + esc(machName(x.id)), num(sumBy(DAY(td, p => p.machine === x.id), 'bora')) + ' <small>बोरा आज</small>', (MST[x.status] || MST.run).name, '#/machine/' + x.id)).join('') + '</div>' : '') +
      (l <= 2 ? '<div class="row2"><a class="btn green" href="#/chalan/new">🧾 नयाँ चलान</a><a class="btn blue" href="#/msgnew">📢 निर्देशन</a></div>' : ''),
    after() { bindChart(); },
  };
};

/* ---------- settings ---------- */
R.settings = () => {
  const st = S.settings, l = lvl(), b = (h, t, c = 'grey') => '<a class="btn ' + c + '" href="#/' + h + '">' + t + '</a>';
  return {
    title: '⚙️ सेटिङ',
    html: b('cloud', '☁️ अनलाइन (लगइन / सिंक)', 'big blue') + (l <= 2 ? '<div class="row2">' + b('items', '📦 सामान र उत्पादन') + b('costing', '🧮 लागतको सूत्र') + b('machines', '⚙️ मेसिन') + b('masters', '🗂️ विभाग, गोदाम, खर्च प्रकार') + b('parties', '🏪 सेन्टर / खाता') + b('staff', '👷 कर्मचारी') + (l === 1 ? b('users', '👥 प्रयोगकर्ता र तह') : '') + b('audits', '🕘 परिवर्तन इतिहास') + b('backup', '💾 ब्याकअप') + b('org', '🏢 संस्था र नियम') + '</div>' : '') +
      '<form id="f" class="card" onsubmit="return false"><div class="lb">🌐 भाषा / Language</div>' + choice('lang', [{ v: 'ne', label: 'नेपाली' }, { v: 'en', label: 'English' }], st.lang, 'two') + '<div class="lb">📅 मिति</div>' + choice('cal', [{ v: 'bs', label: 'नेपाली (वि.सं.)' }, { v: 'ad', label: 'अंग्रेजी (ई.सं.)' }], st.cal, 'two') + '<div class="lb">अंक</div>' + choice('digits', [{ v: 'ne', label: '१२३ नेपाली' }, { v: 'en', label: '123 English' }], st.digits, 'two') +
      '<label class="check"><input type="checkbox" name="shareText" ' + (st.shareText !== false ? 'checked' : '') + '> फोटोसँगै छोटो सन्देश पनि पठाउने</label><label class="check"><input type="checkbox" name="big" ' + (st.big ? 'checked' : '') + '> ठूलो अक्षर</label></form>' +
      '<button class="btn grey" id="demo">' + (isDemo() ? '✖ नमुना डाटाबाट बाहिर निस्कने' : '🧪 नमुना डाटामा सिक्ने / अभ्यास गर्ने') + '</button><p class="help center">सेतीदेवी दाना व्यवस्थापन · संस्करण ' + nd(APP_VERSION) + '</p>',
    after() {
      $('#f').addEventListener('change', e => { const v = vals($('#f')), was = st.lang; Object.assign(st, { lang: v.lang, cal: v.cal, digits: v.lang !== was ? (v.lang === 'en' ? 'en' : 'ne') : v.digits, shareText: v.shareText, big: v.big }); persist(); render(); });
      $('#demo').onclick = () => toggleDemo();
    },
  };
};
R.org = () => {
  const st = S.settings;
  return {
    title: '🏢 संस्था र नियम',
    html: '<form id="f" class="card" onsubmit="return false"><div class="lb">🏢 चलानमा देखिने संस्थाको विवरण</div>' + txtIn('org', 'संस्थाको नाम', st.org) + txtIn('addr', 'ठेगाना', st.addr) + '<div class="row2">' + txtIn('phone', 'फोन', st.phone, 'inputmode="tel"') + txtIn('pan', 'प्यान नं.', st.pan) + '</div>' +
      '<label class="check"><input type="checkbox" name="showBal" ' + (st.showBal !== false ? 'checked' : '') + '> चलानमा अघिल्लो बाँकी र जम्मा बाँकी देखाउने</label>' +
      fld('⏰ दैनिक रिपोर्ट पठाउने अन्तिम समय', '<input class="inp" type="time" name="deadline" value="' + esc(st.deadline || '17:00') + '">') + '<div class="row2">' + numIn('cashOpen', '💵 सुरुको नगद', st.cashOpen ? nd(st.cashOpen) : '') + numIn('bankOpen', '🏦 सुरुको बैंक', st.bankOpen ? nd(st.bankOpen) : '') + numIn('boraKg', 'कच्चा पदार्थको १ बोरा = केजी', nd(st.boraKg || 50)) + numIn('unusual', 'औसतको कति गुणा खर्च असामान्य?', nd(st.unusual || 2)) + '</div><button class="btn big green" id="save">💾 सेभ</button></form>',
    after() { $('#save').onclick = () => { const v = vals($('#f')); Object.assign(st, { org: v.org.trim(), addr: v.addr.trim(), phone: v.phone.trim(), pan: v.pan.trim(), showBal: v.showBal, deadline: v.deadline || '17:00', cashOpen: r2(toNum(v.cashOpen)), bankOpen: r2(toNum(v.bankOpen)), boraKg: toNum(v.boraKg) || 50, unusual: toNum(v.unusual) || 2 }); pushSettings(); persist(); setupReminder(); toast('✔ सेभ भयो'); history.back(); }; },
  };
};
ACC.settings = 4;

/* ---------- sample data: its own store on the phone, never uploaded, always marked ---------- */
async function toggleDemo() { await flush(); try { if (isDemo()) localStorage.removeItem('dana_demo'); else localStorage.setItem('dana_demo', '1'); } catch (e) { toast('यो ब्राउजरमा मिल्दैन'); return; } location.hash = '#/home'; location.reload(); }
const DEMO_USERS = [['9800000001', 'मालिक (नमुना)', 'admin', ''], ['9800000002', 'व्यवस्थापक (नमुना)', 'top', ''], ['9800000003', 'सुपरभाइजर (नमुना)', 'sup', 'u_prod'], ['9800000004', 'अपरेटर (नमुना)', 'op', 'u_prod']];
function demoAs(i) { const u = DEMO_USERS[i]; Object.assign(cloud(), { phone: u[0], name: u[1], role: u[2], dept: u[3] }); persist(); }
function demoBar() { if (!isDemo()) return ''; return '<div class="demobar">🧪 <b>नमुना डाटा</b> — साँचो रेकर्ड होइन<select id="demoas">' + DEMO_USERS.map((u, i) => '<option value="' + i + '"' + (cloud().role === u[2] ? ' selected' : '') + '>' + LVNAME[LV[u[2]]] + '</option>').join('') + '</select><button id="demox">✖ बाहिर</button></div>'; }
document.addEventListener('change', e => { if (e.target.id === 'demoas') { demoAs(+e.target.value); if (location.hash === '#/home') render(); else location.hash = '#/home'; } });
document.addEventListener('click', e => { if (e.target.id === 'demox') toggleDemo(); });
function buildDemo() {
  let sd = 7; const rnd = (a, b) => { sd = (sd * 1103515245 + 12345) % 2147483648; return a + (sd / 2147483648) * (b - a); }, ri = (a, b) => Math.round(rnd(a, b)), td = BS.today(), D = n => BS.addDays(td, -n), T = n => new Date(Date.now() - n * 864e5).toISOString();
  const add = (col, r, day, by = 0, st = 'approved') => { const u = DEMO_USERS[by]; S[col].push(Object.assign({ u: T(day), by: u[1], uid: u[0] }, TX.includes(col) ? { st, appr: [{ st: by > 1 ? 'submitted' : st, by: u[1], at: T(day), note: '' }].concat(by > 1 && st !== 'submitted' ? [{ st, by: DEMO_USERS[1][1], at: T(day), note: '' }] : []) } : {}, r)); };
  demoAs(0); S.users = DEMO_USERS.map(u => ({ id: u[0], name: u[1], role: u[2], dept: u[3] }));
  S.settings.org = 'नमुना दाना उद्योग (अभ्यास)'; S.settings.demoBuilt = true; S.settings.cashOpen = 150000; S.settings.bankOpen = 400000;
  const set = (id, o) => Object.assign(byId('items', id), o);
  set('i_5', { buyRate: 38, opening: 4000, minQty: 3000 }); set('i_1', { buyRate: 3900, opening: 30, minQty: 15 }); set('i_3', { buyRate: 3100, opening: 25, minQty: 10 }); set('i_2', { buyRate: 2500, opening: 40, minQty: 10 }); set('i_4', { buyRate: 85, opening: 400, minQty: 100 }); set('i_6', { buyRate: 32, opening: 600, minQty: 150 });
  set('fg_dana', { saleRate: 2350, target: 70, prodRate: 600, opening: 60, buyRate: 1900, minQty: 40, bom: [{ item: 'i_5', qty: 22 }, { item: 'i_3', qty: 0.16 }, { item: 'i_1', qty: 0.1 }, { item: 'i_4', qty: 1.2 }, { item: 'i_6', qty: 2 }] });
  set('fg_pitho', { saleRate: 2300, target: 20, prodRate: 400, opening: 20, buyRate: 2000, minQty: 10, bom: [{ item: 'i_5', qty: 51 }] }); set('fg_dhuto', { saleRate: 1500, target: 15, prodRate: 400, opening: 15, buyRate: 1200, bom: [{ item: 'i_5', qty: 30 }] }); set('fg_pina', { saleRate: 2900, target: 12, prodRate: 300, opening: 10, buyRate: 2500, bom: [{ item: 'i_1', qty: 0.6 }] });
  [['m1', 'दाना मिसाउने मेसिन', '1', 650], ['m2', 'पिठो / ढुटो मिल', '2', 450], ['m3', 'पिना पेल्ने मेसिन', '3', 320]].forEach(([id, name, no, cap], i) => add('machines', { id, name, no, cap, dept: 'u_prod', status: i === 2 ? 'repair' : 'run', serviceDays: 30, lastService: D([12, 29, 45][i]), order: i + 1, active: true }, 60));
  [['s1', 'राम (नमुना)', 'अपरेटर', 'u_prod', 18500, 'month'], ['s2', 'सीता (नमुना)', 'अपरेटर', 'u_prod', 17500, 'month'], ['s3', 'हरि (नमुना)', 'मजदुर', 'u_prod', 900, 'day'], ['s4', 'गीता (नमुना)', 'गोदामे', 'u_store', 17000, 'month'], ['s5', 'श्याम (नमुना)', 'ड्राइभर', 'u_sale', 20000, 'month']].forEach(([id, name, post, dept, salary, payType], i) => add('staff', { id, name, post, dept, salary, payType, code: 'E0' + (i + 1), join: D(45), order: i + 1, active: true, phone: i ? '' : '9800000004' }, 60));
  [['sp1', 'वीरगञ्ज अन्न भण्डार (नमुना)'], ['sp2', 'Raxaul Feeds (नमुना)']].forEach(([id, name]) => add('parties', { id, name, type: 'supplier', phone: '', opening: 0, order: 1, active: true }, 60));
  const buy = (n, d, party, lines, x = {}) => { const p = Object.assign({ id: 'db' + n, date: D(d), party, bill: String(100 + n), lines, wh: 'w_main', pmode: 'bank', paid: 0, note: '' }, x); p.total = landed(p).purchase; add('purchases', p, d); };
  buy(1, 32, 'sp1', [{ item: 'i_5', qty: 45000, rqty: 44900, rate: 37 }], { trans: 22000, load: 6000, paid: 900000 }); buy(2, 30, 'sp2', [{ item: 'i_3', qty: 320, rate: 1800 }, { item: 'i_1', qty: 480, rate: 2250 }], { country: 'भारत', cur: 'INR', fx: 1.6, customs: 95000, trans: 60000, load: 12000, otherx: 8000, paid: 1500000 }); buy(3, 14, 'sp1', [{ item: 'i_4', qty: 2000, rate: 84 }, { item: 'i_6', qty: 3500, rate: 31 }], { trans: 4500 }); buy(4, 13, 'sp1', [{ item: 'i_5', qty: 30000, rate: 38.5 }], { trans: 15000, load: 4000, paid: 500000 });
  const items = ['fg_dana', 'fg_pitho', 'fg_dhuto', 'fg_pina'], mach = ['m1', 'm2', 'm2', 'm3'], op = ['s1', 's2', 's2', 's1'], st0 = ['07:00', '07:00', '12:30', '13:00'], hr = [6, 3, 2.5, 3];
  for (let d = 30; d >= 0; d--) {
    if (BS.weekday(D(d)) !== 6 || d === 0) items.forEach((it, i) => { if (i === 3 && d < 3) return; if (i > 0 && d % 2 === i % 2 && d) return; const I = byId('items', it), bora = ri(toNum(I.target) * 0.85, toNum(I.target) * 1.15), e = st0[i].split(':'); add('prods', { id: 'dq' + d + i, date: D(d), item: it, machine: mach[i], operator: op[i], start: st0[i], end: String(+e[0] + Math.floor(hr[i])).padStart(2, '0') + ':' + (hr[i] % 1 ? (e[1] === '30' ? '00' : '30') : e[1]), hours: hr[i], down: ri(0, 25), raws: I.bom.map(b => ({ item: b.item, used: r3(b.qty * bora) })), kg: bora * 50, bora, boraKg: 50, waste: ri(5, 40), reject: '', units: ri(60, 160), note: '', dept: 'u_prod' }, d, 3, d ? 'approved' : 'submitted'); });
    live('staff').forEach((s, i) => { if (BS.weekday(D(d)) === 6 && s.payType === 'day') return; add('attend', { id: attId(s.id, D(d)), staff: s.id, date: D(d), status: ri(0, 14) === 0 ? 'A' : 'P', ot: ri(0, 9) === 0 ? 2 : '', dept: s.dept }, d, 2); });
    const ex = (n, cat, desc, amount, o = {}) => add('expenses', Object.assign({ id: 'de' + d + n, date: D(d), cat, desc, amount, mode: 'cash', to: '', dept: 'u_prod', item: '', machine: '', photos: [] }, o), d, 2, d ? 'approved' : 'submitted');
    ex(1, 'x_food', 'दिउँसोको खाजा', ri(450, 800)); if (d % 2 === 0) ex(2, 'x_fuel', 'डिजेल', ri(2500, 4200)); if (d % 3 === 0) ex(3, 'x_pack', 'खाली बोरा र धागो', ri(5500, 8000)); if (d % 7 === 0) ex(4, 'x_load', 'लोड अनलोड', ri(2500, 4500)); if (d === 20) ex(5, 'x_elec', 'मासिक बिजुली', 48500, { mode: 'bank' }); if (d === 9) ex(6, 'x_repair', 'बेल्ट र बेरिङ', 12500, { machine: 'm3' }); if (d === 1) ex(7, 'x_food', 'अतिथि सत्कार', 6500);
    const cs = customers(); if (d % 1 === 0 && BS.weekday(D(d)) !== 6) { const n = d % 3 === 0 ? 2 : 1; for (let k = 0; k < n; k++) { const p = cs[(d * 3 + k * 5) % 7], lines = [{ item: 'fg_dana', qty: ri(22, 42), rate: 2350 }]; if (d % 2) lines.push({ item: 'fg_pitho', qty: ri(5, 12), rate: 2300 }); if (d % 3 === 0) lines.push({ item: 'fg_dhuto', qty: ri(4, 9), rate: 1500 }); if (d % 4 === 0) lines.push({ item: 'fg_pina', qty: ri(3, 7), rate: 2900 }); const c = Object.assign({ id: 'dc' + d + k, dlv: 1, made: T(d) }, nextChalanNo(D(d)), { date: D(d), party: p.id, lines, vehicle: 'बा २ ख १२३४', driver: 's5', recv: 0, disc: d % 5 === 0 ? 200 : 0, note: '', from: 'w_main', dest: p.name }); c.total = r2(linesTotal(lines) - c.disc); add('chalans', c, d, 2, d ? 'approved' : 'submitted'); if (d > 1) add('acks', { id: 'dl_' + c.id, kind: 'dlv', date: D(d) }, d); } if (d % 4 === 0) add('payments', { id: 'dy' + d, date: D(d), party: cs[(d * 2) % 7].id, dir: 'in', amount: ri(8, 22) * 10000, mode: 'bank', note: '' }, d, 1); }
  }
  add('staffpay', { id: 'dsp1', date: D(16), staff: 's1', type: 'advance', amount: 5000, mode: 'cash', note: '' }, 16, 1); add('staffpay', { id: 'dsp2', date: D(8), staff: 's4', type: 'salary', amount: 15000, mode: 'bank', note: '' }, 8, 1); add('staffpay', { id: 'dsp3', date: D(6), staff: 's3', type: 'salary', amount: 12000, mode: 'cash', note: '' }, 6, 1);
  add('msgs', { id: 'dg1', date: D(1), kind: 'target', to: 'r:op', title: 'दाना: दैनिक ७० बोरा', text: 'यो हप्ता माग बढी छ। बिहान ७ बजेदेखि मेसिन चलाउने।', due: BS.addDays(td, 3) }, 1, 0); add('msgs', { id: 'dg2', date: D(2), kind: 'restrict', to: 'all', title: '५,००० भन्दा माथिको खर्च पहिले सोध्ने', text: '', due: '' }, 2, 1);
  add('reports', { id: 'dr1', no: 'R83-004-1', date: D(0), cat: 'maint', text: 'पिना पेल्ने मेसिनको बेरिङ आवाज आउँछ। मर्मत गर्नुपर्ने।', dept: 'u_prod', machine: 'm3', photos: [] }, 0, 3, 'submitted'); add('reports', { id: 'dr2', no: 'R83-003-1', date: D(1), cat: 'prod', text: 'लक्ष्य अनुसार उत्पादन भयो।', dept: 'u_prod', machine: '', photos: [] }, 1, 2, 'approved');
  S.dirty = {}; persist();
}
