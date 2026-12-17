'use strict';
/* ========== Party accounts (खाता), payments, staff ========== */
R.parties = () => {
  const cs = customers(), ss = suppliers();
  const recv = cs.reduce((a, p) => a + partyBalance(p.id), 0);
  const pay = ss.reduce((a, p) => a + partyBalance(p.id), 0);
  const row = p => { const b = partyBalance(p.id); return listRow('#/party/' + p.id, p.type === 'farm' ? '🐄' : p.type === 'supplier' ? '🚚' : p.type === 'other' ? '👤' : '🏪', '<b>' + esc(p.name) + '</b><small>' + PTYPE[p.type] + (p.phone ? ' · ' + nd(p.phone) : '') + '</small>', balText(b), p.active === false ? 'off' : ''); };
  return {
    title: '📒 खाता',
    html: '<div class="amtbox badbg"><span>सेन्टर/ग्राहकबाट लिनुपर्ने जम्मा</span><b>' + money(recv) + '</b></div>' +
      '<h3>🏪 सेन्टर र ग्राहक</h3>' + cs.map(row).join('') +
      '<h3>🚚 सप्लायर (दाना किनेको ठाउँ)</h3>' + (ss.length ? ss.map(row).join('') + '<div class="amtbox"><span>सप्लायरलाई दिनुपर्ने</span><b>' + money(-pay) + '</b></div>' : '<div class="empty">सप्लायर छैन</div>') +
      '<button class="btn blue" id="sh">📤 बाँकी सूची पठाउने</button>' +
      '<div class="row2"><a class="btn green" href="#/pay/new">💰 रकम प्राप्त / भुक्तानी</a><a class="btn grey" href="#/partyedit/new">➕ नयाँ खाता</a></div>',
    after() {
      $('#sh').onclick = () => {
        const rows = cs.concat(ss).map(p => { const b = partyBalance(p.id); return [p.name, PTYPE[p.type].replace(/^\S+\s/, ''), b > 0.004 ? money(b, false) : '', b < -0.004 ? money(-b, false) : '']; });
        showDoc({ title: '📒 खाता बाँकी विवरण', sub: bsLabel(BS.today()) + ' सम्म', table: { cols: [{ h: 'नाम', flex: 1 }, { h: 'प्रकार' }, { h: 'लिनुपर्ने', r: 1 }, { h: 'दिनुपर्ने', r: 1 }], rows, foot: [['जम्मा', '', money(rows.reduce((a, r) => a + toNum(r[2]), 0), false), money(rows.reduce((a, r) => a + toNum(r[3]), 0), false)]] } }, 'Baki-' + BS.today(), 'खाता बाँकी ' + bsLabel(BS.today()));
      };
    },
  };
};
R.party = (id, q) => {
  const p = byId('parties', id); if (!p) return { title: 'खाता', html: '<div class="empty">भेटिएन</div>' };
  const td = BS.today(); const from = q.from && BS.valid(q.from) ? q.from : BS.fyStart(BS.fyOf(td)); const to = q.to && BS.valid(q.to) ? q.to : td;
  let bal = toNum(p.opening); const rows = [];
  partyEntries(id).forEach(e => { if (e.date < from) bal += e.dr - e.cr; else if (e.date <= to) rows.push(e); });
  const open = r2(bal);
  const href = e => e.ref.lines && e.ref.fy ? '#/chview/' + e.ref.id : e.ref.lines ? '#/purchase/' + e.ref.id : e.ref.type ? '#/adjust/' + e.ref.id : '#/pay/' + e.ref.id;
  const tr = []; let run = open;
  rows.forEach(e => { run = r2(run + e.dr - e.cr); tr.push({ e, run }); });
  return {
    title: '📒 ' + esc(p.name),
    html: '<div class="amtbox ' + (partyBalance(id) > 0 ? 'badbg' : 'good') + '"><span>हालको बाँकी</span>' + balText(partyBalance(id)) + '</div>' +
      rangeBar(from, to, 'party/' + id) + (p.type === 'supplier' ? '' : qtyCards(cnt('chalans').filter(c => c.party === id && inRange(c.date, from, to)))) +
      '<table class="tbl"><thead><tr><th>मिति</th><th>विवरण</th><th class="n">डेबिट (+)</th><th class="n">क्रेडिट (−)</th><th class="n">बाँकी</th></tr></thead><tbody>' +
      '<tr class="tot"><td></td><td>अघिल्लो बाँकी</td><td></td><td></td><td class="n">' + money(open, false) + '</td></tr>' +
      tr.map(({ e, run }) => '<tr class="tap" onclick="go(\'' + href(e) + '\')"><td>' + bsShort(e.date) + '</td><td>' + esc(e.text) + '</td><td class="n">' + (e.dr ? money(e.dr, false) : '') + '</td><td class="n">' + (e.cr ? money(e.cr, false) : '') + '</td><td class="n">' + money(run, false) + '</td></tr>').join('') +
      '</tbody></table><p class="help">+ बाँकी = लिनुपर्ने, − बाँकी = दिनुपर्ने</p>' +
      '<div class="row2"><a class="btn green" href="#/pay/new?party=' + id + '">💰 ' + (p.type === 'supplier' ? 'भुक्तानी दिने' : 'रकम प्राप्त') + '</a>' + (p.type === 'supplier' ? '<a class="btn blue" href="#/purchase/new?party=' + id + '">📥 खरिद</a>' : '<a class="btn blue" href="#/chalan/new?party=' + id + '">🧾 चलान</a>') + '</div>' +
      '<button class="btn blue" id="sh">📤 खाता विवरण पठाउने</button><a class="btn grey" href="#/partyedit/' + id + '">✏️ खाताको विवरण</a>',
    after() {
      bindRange('party/' + id);
      $('#sh').onclick = () => showDoc({
        title: '📒 खाता विवरण', sub: p.name + ' · ' + bsLabel(from) + ' देखि ' + bsLabel(to) + ' सम्म',
        table: { cols: [{ h: 'मिति' }, { h: 'विवरण', flex: 1 }, { h: 'डेबिट (+)', r: 1 }, { h: 'क्रेडिट (−)', r: 1 }, { h: 'बाँकी', r: 1 }], rows: [['', 'अघिल्लो बाँकी', '', '', money(open, false)]].concat(tr.map(({ e, run }) => [bsShort(e.date), e.text.replace(/^\S+\s/, ''), e.dr ? money(e.dr, false) : '', e.cr ? money(e.cr, false) : '', money(run, false)])), foot: [['', 'जम्मा', money(rows.reduce((a, e) => a + e.dr, 0), false), money(rows.reduce((a, e) => a + e.cr, 0), false), money(tr.length ? tr[tr.length - 1].run : open, false)]] },
        after: [['हालको बाँकी', balPlain(tr.length ? tr[tr.length - 1].run : open), true, '#c62828']],
      }, 'Khata-' + p.name, p.name + ' — ' + balPlain(partyBalance(id)));
    },
  };
};
R.partyedit = id => {
  const p = id && id !== 'new' ? byId('parties', id) : null;
  const v = p || { name: '', type: 'center', phone: '', opening: 0, order: 50, active: true };
  return {
    title: p ? '✏️ ' + esc(p.name) : '➕ नयाँ खाता',
    html: '<form id="f" class="card" onsubmit="return false">' + txtIn('name', 'नाम', v.name) +
      '<div class="lb">प्रकार</div>' + choice('type', Object.entries(PTYPE).map(([k, n]) => ({ v: k, label: n })), v.type, 'two') +
      txtIn('phone', '📞 फोन', v.phone, 'inputmode="tel"') +
      '<div class="lb">सुरुको बाँकी (पुरानो हिसाब)</div>' + choice('odir', [{ v: 'r', label: 'लिनुपर्ने' }, { v: 'p', label: 'दिनुपर्ने' }], toNum(v.opening) < 0 ? 'p' : 'r', 'two') +
      numIn('opening', 'रकम', v.opening ? nd(Math.abs(v.opening)) : '') + numIn('order', 'क्रम', nd(v.order || '')) +
      '<label class="check"><input type="checkbox" name="active" ' + (v.active !== false ? 'checked' : '') + '> चालु</label>' +
      '<button class="btn big green" id="save">💾 सेभ</button>' + (p ? '<button class="btn red" id="del">🗑️ मेटाउने</button>' : '') + '</form>',
    after() {
      $('#save').onclick = () => {
        const f = vals($('#f')); if (!f.name.trim()) { toast('नाम लेख्नुहोस्'); return; }
        const op = r2(toNum(f.opening)) * (f.odir === 'p' ? -1 : 1);
        saveRec('parties', Object.assign(p ? clone(p) : { id: 'p' + uid() }, { name: f.name.trim(), type: f.type, phone: f.phone.trim(), opening: op, order: toNum(f.order) || 99, active: f.active }));
        toast('✔ सेभ भयो'); history.back();
      };
      const d = $('#del'); if (d) d.onclick = async () => {
        if (partyEntries(p.id).length) { toast('यो खातामा कारोबार छ — मेटाउन मिल्दैन, "चालु" हटाउनुहोस्'); return; }
        if (await ask(p.name + ' मेटाउने?')) { delRec('parties', p.id); history.back(); }
      };
    },
  };
};
R.pay = (id, q) => {
  const old = id && id !== 'new' ? byId('payments', id) : null;
  const pp = q.party ? anyId('parties', q.party) : null;
  const v = old || { date: BS.today(), party: q.party || '', dir: pp && pp.type === 'supplier' ? 'out' : 'in', amount: '', mode: 'cash', note: '' };
  const all = customers().concat(suppliers()).filter(p => p.active !== false || p.id === v.party);
  return {
    title: old ? '✏️ रकम' : '💰 रकम प्राप्त / भुक्तानी',
    html: '<form id="f" class="card" onsubmit="return false">' + dateField('date', v.date, '📅 मिति') +
      choice('dir', [{ v: 'in', icon: '💰', label: 'रकम प्राप्त<small>(सेन्टरबाट आयो)</small>' }, { v: 'out', icon: '💸', label: 'भुक्तानी दिइयो<small>(सप्लायरलाई)</small>' }], v.dir, 'two') +
      selIn('party', 'कोसँग?', [{ v: '', label: '— छान्नुहोस् —' }].concat(all.map(p => ({ v: p.id, label: p.name + ' (' + balPlain(partyBalance(p.id)) + ')' }))), v.party) +
      numIn('amount', '💵 रकम', v.amount ? nd(v.amount) : '') +
      choice('mode', [{ v: 'cash', icon: '💵', label: 'नगद' }, { v: 'bank', icon: '🏦', label: 'बैंक' }], v.mode, 'two') +
      txtIn('note', '📝 कैफियत (रसिद नं. आदि)', v.note) +
      '<button class="btn big green" id="save">💾 सेभ</button>' + (old ? '<button class="btn red" id="del">🗑️ मेटाउने</button>' : '') + '</form>' +
      (old ? stBox('payments', old) : '') + '<a class="btn grey" href="#/payments">📋 रकम कारोबार सूची</a>',
    after() {
      $('#save').onclick = async () => {
        const f = vals($('#f')); const amt = r2(toNum(f.amount));
        if (!f.party) { toast('कोसँग छान्नुहोस्'); return; } if (!(amt > 0)) { toast('रकम लेख्नुहोस्'); return; }
        if (!(await saveTx('payments', Object.assign(old ? clone(old) : { id: 'y' + uid() }, { date: f.date, party: f.party, dir: f.dir, amount: amt, mode: f.mode, note: f.note.trim() })))) return;
        toast('✔ सेभ भयो'); go('#/party/' + f.party);
      };
      const d = $('#del'); if (d) d.onclick = async () => { if (await ask('मेटाउने?')) { if (await delTx('payments', old.id)) history.back(); } };
    },
  };
};
R.payments = (a, q) => {
  const [from, to] = getRange(q);
  const list = live('payments').filter(p => inRange(p.date, from, to)).sort(byDate).reverse();
  const tin = list.filter(p => p.dir !== 'out').reduce((s, p) => s + p.amount, 0), tout = list.filter(p => p.dir === 'out').reduce((s, p) => s + p.amount, 0);
  return {
    title: '📋 रकम कारोबार',
    html: rangeBar(from, to, 'payments') + '<div class="row2"><div class="amtbox good"><span>प्राप्त</span><b>' + money(tin, false) + '</b></div><div class="amtbox badbg"><span>भुक्तानी</span><b>' + money(tout, false) + '</b></div></div>' +
      (list.length ? list.map(p => listRow('#/pay/' + p.id, p.dir === 'out' ? '💸' : '💰', '<b>' + esc(partyName(p.party)) + '</b><small>' + bsLabel(p.date) + (p.mode === 'bank' ? ' · बैंक' : ' · नगद') + (p.note ? ' · ' + esc(p.note) : '') + '</small>', '<span class="' + (p.dir === 'out' ? 'neg' : 'pos') + '">' + money(p.amount, false) + '</span>')).join('') : '<div class="empty">छैन</div>'),
    after() { bindRange('payments'); },
  };
};

/* ---------- staff ---------- */
R.staff = () => {
  const td = BS.today(), list = live('staff').sort(sortOrder);
  return {
    title: '👷 कर्मचारी',
    html: '<div class="tiles small">' +
      '<a class="tile c7" href="#/attend"><span class="ic">🗓️</span>हाजिरी</a>' +
      '<a class="tile c11" href="#/spay/new"><span class="ic">💵</span>एडभान्स / तलब</a>' +
      '<a class="tile c6" href="#/work"><span class="ic">📝</span>दैनिक काम</a>' +
      '<a class="tile c5" href="#/salary"><span class="ic">📊</span>तलब पाना</a></div>' +
      '<h3>कर्मचारी सूची</h3>' +
      (list.length ? list.map(s => { const a = attOf(s.id, td); return listRow('#/sview/' + s.id, a ? ATT[a].short : '—', '<b>' + esc(s.name) + '</b><small>' + esc(s.post || '') + (s.phone ? ' · ' + nd(s.phone) : '') + '</small>', '<small>दिनुपर्ने</small>' + money(staffDue(s), false), s.active === false ? 'off' : ''); }).join('') : '<div class="empty">कर्मचारी थपिएको छैन</div>') +
      '<a class="btn big green" href="#/sedit/new">➕ नयाँ कर्मचारी</a>',
  };
};
R.sedit = id => {
  const s = id && id !== 'new' ? byId('staff', id) : null;
  const v = s || { name: '', phone: '', post: '', join: BS.today(), payType: 'month', salary: '', opening: '', order: live('staff').length + 1, active: true };
  return {
    title: s ? '✏️ ' + esc(s.name) : '➕ नयाँ कर्मचारी',
    html: '<form id="f" class="card" onsubmit="return false">' + txtIn('name', '👤 नाम', v.name) + txtIn('phone', '📞 फोन', v.phone, 'inputmode="tel"') + txtIn('post', '🏷️ पद / काम (जस्तै: ड्राइभर, गोदामे)', v.post) +
      '<div class="row2">' + txtIn('code', '🆔 कर्मचारी नं.', v.code) + selIn('dept', '🏢 विभाग', [{ v: '', label: '—' }].concat(unitsOf('dept').map(d => ({ v: d.id, label: d.name }))), v.dept) + '</div>' +
      dateField('join', v.join || BS.today(), '📅 काम सुरु मिति') +
      '<label class="check"><input type="checkbox" name="hasLeft" ' + (v.left ? 'checked' : '') + '> काम छोडिसकेको</label><div id="lf" ' + (v.left ? '' : 'hidden') + '>' + dateField('left', v.left || BS.today(), '📅 काम छोडेको मिति') + '</div>' +
      '<div class="lb">तलब कसरी?</div>' + choice('payType', [{ v: 'month', label: 'मासिक तलब' }, { v: 'day', label: 'दैनिक ज्याला' }], v.payType || 'month', 'two') +
      numIn('salary', 'तलब / ज्याला रकम', v.salary ? nd(v.salary) : '') + numIn('otRate', 'ओभरटाइम दर प्रति घण्टा (खाली = आफैं)', v.otRate ? nd(v.otRate) : '') + numIn('opening', 'पुरानो दिन बाँकी तलब (भए)', v.opening ? nd(v.opening) : '') +
      '<label class="check"><input type="checkbox" name="inCost" ' + (v.inCost !== false ? 'checked' : '') + '> यसको तलब दाना उत्पादनको लागतमा जोड्ने</label>' +
      '<button class="btn big green" id="save">💾 सेभ</button>' + (s ? '<button class="btn red" id="del">🗑️ मेटाउने</button>' : '') + '</form>',
    after() {
      $('input[name=hasLeft]').onchange = e => { $('#lf').hidden = !e.target.checked; };
      $('#save').onclick = () => {
        const f = vals($('#f')); if (!f.name.trim()) { toast('नाम लेख्नुहोस्'); return; }
        saveRec('staff', Object.assign(s ? clone(s) : { id: 's' + uid() }, { name: f.name.trim(), phone: f.phone.trim(), post: f.post.trim(), code: f.code.trim(), dept: f.dept, otRate: toNum(f.otRate) || '', inCost: f.inCost, join: f.join, payType: f.payType, salary: r2(toNum(f.salary)), opening: r2(toNum(f.opening)), order: s ? s.order : live('staff').length + 1, left: f.hasLeft ? f.left : '', active: !f.hasLeft }));
        toast('✔ सेभ भयो'); history.back();
      };
      const d = $('#del'); if (d) d.onclick = async () => {
        if (live('attend').some(a => a.staff === s.id) || live('staffpay').some(a => a.staff === s.id)) { toast('रेकर्ड छ — मेटाउन मिल्दैन, "काम गरिरहेको" हटाउनुहोस्'); return; }
        if (await ask(s.name + ' मेटाउने?')) { delRec('staff', s.id); history.back(); }
      };
    },
  };
};
R.sview = (id, q) => {
  const s = byId('staff', id); if (!s) return { title: 'कर्मचारी', html: '<div class="empty">भेटिएन</div>' };
  const td = BS.today(); let { y, m } = BS.parse(td); if (q.y) { y = +q.y; m = +q.m; }
  const sm = salaryMonth(s, y, m);
  const pays = live('staffpay').filter(p => p.staff === id).sort(byDate).reverse().slice(0, 30);
  const works = live('work').filter(w => w.staff === id).sort(byDate).reverse().slice(0, 20);
  const drives = cnt('chalans').filter(c => c.driver === id && c.date.slice(0, 7) === BS.str(y, m, 1).slice(0, 7)).sort(byDate);
  let grid = '<div class="cal-grid">' + WEEK.map((w, i) => '<div class="cal-h ' + (i === 6 ? 'sat' : '') + '">' + w + '</div>').join('');
  for (let i = 0; i < BS.weekday(BS.str(y, m, 1)); i++) grid += '<div></div>';
  for (let d = 1; d <= BS.dim(y, m); d++) { const ds = BS.str(y, m, d), a = attOf(id, ds); grid += '<div class="cal-d att ' + (a ? ATT[a].cls : '') + (ds === td ? ' today' : '') + '"><b>' + nd(d) + '</b><small>' + (a ? ATT[a].short : '') + '</small></div>'; }
  grid += '</div>';
  return {
    title: '👷 ' + esc(s.name),
    html: '<div class="card"><div class="kv"><span>पद</span><b>' + esc(s.post || '—') + '</b></div><div class="kv"><span>' + (s.payType === 'day' ? 'दैनिक ज्याला' : 'मासिक तलब') + '</span><b>' + money(s.salary || 0) + '</b></div><div class="kv strong"><span>हालसम्म दिनुपर्ने</span><b>' + money(staffDue(s)) + '</b></div></div>' +
      monthPicker(y, m) + grid +
      '<div class="card"><div class="kv"><span>उपस्थित / आधा / बिदा / अनुपस्थित</span><b>' + nd(sm.c.P) + ' / ' + nd(sm.c.H) + ' / ' + nd(sm.c.L) + ' / ' + nd(sm.c.A) + '</b></div><div class="kv"><span>यो महिनाको कमाइ</span><b>' + money(sm.earned) + '</b></div>' + (sm.ot ? '<div class="kv"><span>ओभरटाइम (' + num(sm.ot) + ' घण्टा)</span><b>' + money(sm.otAmt) + '</b></div>' : '') + (sm.bonus ? '<div class="kv"><span>बोनस</span><b>' + money(sm.bonus) + '</b></div>' : '') + (sm.ded ? '<div class="kv"><span>कटौती</span><b>' + money(sm.ded) + '</b></div>' : '') + '<div class="kv"><span>एडभान्स</span><b>' + money(sm.adv) + '</b></div><div class="kv"><span>तलब दिएको</span><b>' + money(sm.paid) + '</b></div></div>' +
      (drives.length ? '<h3>🚚 यो महिना लगेका चलान (' + nd(drives.length) + ')</h3>' + drives.map(c => listRow('#/chview/' + c.id, chalanNo(c), esc(partyName(c.party)) + '<small>' + bsLabel(c.date) + '</small>', '')).join('') : '') +
      '<div class="row2"><a class="btn green" href="#/spay/new?staff=' + id + '">💵 एडभान्स/तलब</a><a class="btn blue" href="#/work/' + td + '?staff=' + id + '">📝 काम थप्ने</a></div>' +
      '<h3>💵 पैसा दिएको</h3>' + (pays.length ? pays.map(p => listRow('#/spay/' + p.id, p.type === 'advance' ? 'ए' : p.type === 'deduct' ? 'क' : p.type === 'bonus' ? 'बो' : 'त', (p.type === 'advance' ? 'एडभान्स' : p.type === 'bonus' ? 'बोनस' : p.type === 'deduct' ? 'कटौती' : 'तलब') + '<small>' + bsLabel(p.date) + (p.note ? ' · ' + esc(p.note) : '') + '</small>', money(p.amount, false))).join('') : '<div class="empty">छैन</div>') +
      '<h3>📝 दैनिक काम</h3>' + (works.length ? works.map(w => listRow('#/work/' + w.date, '📝', esc(w.text) + '<small>' + bsLabel(w.date) + '</small>', '')).join('') : '<div class="empty">छैन</div>') +
      '<a class="btn grey" href="#/sedit/' + id + '">✏️ विवरण सच्याउने</a>',
    after() { const f = () => go('#/sview/' + id + '?y=' + $('#mp-y').value + '&m=' + $('#mp-m').value); $('#mp-y').onchange = f; $('#mp-m').onchange = f; },
  };
};
R.attend = (d, q) => {
  const date = d && BS.valid(d) ? d : q.date && BS.valid(q.date) ? q.date : BS.today();
  const list = activeStaff();
  return {
    title: '🗓️ हाजिरी',
    html: '<div class="card ctl">' + dateField('date', date) + '</div>' +
      (list.length ? '<button class="btn green" id="allp">✔ बाँकी सबैलाई उपस्थित</button>' + list.map(s => { const a = attOf(s.id, date);
        return '<div class="attrow" data-s="' + s.id + '"><b>' + esc(s.name) + '<small>' + esc(s.post || '') + '</small></b><div class="attb">' + Object.entries(ATT).map(([k, d]) => '<button class="ab ' + d.cls + (a === k ? ' on' : '') + '" data-k="' + k + '">' + d.short + '<small>' + d.name.split(' ')[0] + '</small></button>').join('') + '</div><input class="inp num ot" inputmode="decimal" placeholder="ओ.टी." title="ओभरटाइम घण्टा" value="' + esc((byId('attend', attId(s.id, date)) || {}).ot ? nd(byId('attend', attId(s.id, date)).ot) : '') + '"></div>';
      }).join('') + '<p class="help">उ = उपस्थित, ½ = आधा दिन, बि = बिदा (तलब कटौती हुँदैन), अ = अनुपस्थित (तलब कटौती)। ओ.टी. = ओभरटाइम घण्टा। फेरि थिचे हटाउँछ।</p>' : '<div class="empty">पहिले कर्मचारी थप्नुहोस्</div><a class="btn green" href="#/sedit/new">➕ नयाँ कर्मचारी</a>') +
      '<button class="btn blue" id="sh">📤 हाजिरी पठाउने</button>',
    after() {
      $('.ctl input[name=date]').addEventListener('change', e => go('#/attend/' + e.target.value));
      const set = (sid, k) => { const id = attId(sid, date); const o = byId('attend', id); if (k) saveRec('attend', { id, staff: sid, date, status: k, ot: (o && o.ot) || '', dept: (byId('staff', sid) || {}).dept || '' }); else if (byId('attend', id)) delRec('attend', id); };
      $$('.attrow .ab').forEach(b => b.onclick = () => { const sid = b.closest('.attrow').dataset.s; const k = b.classList.contains('on') ? '' : b.dataset.k; set(sid, k); $$('.ab', b.parentNode).forEach(x => x.classList.toggle('on', x === b && !!k)); });
      $$('.attrow .ot').forEach(i => i.onchange = () => { const sid = i.closest('.attrow').dataset.s, id = attId(sid, date), o = byId('attend', id); saveRec('attend', Object.assign(o ? clone(o) : { id, staff: sid, date, status: 'P', dept: (byId('staff', sid) || {}).dept || '' }, { ot: toNum(i.value) || '' })); render(); });
      const ap = $('#allp'); if (ap) ap.onclick = () => { list.forEach(s => { if (!attOf(s.id, date)) set(s.id, 'P'); }); render(); toast('✔ भयो'); };
      $('#sh').onclick = () => showDoc({ title: '🗓️ हाजिरी', sub: bsLabel(date, true), table: { cols: [{ h: 'क्र.स.' }, { h: 'नाम', flex: 1 }, { h: 'पद' }, { h: 'हाजिरी' }], rows: list.map((s, i) => [nd(i + 1), s.name, s.post || '', attOf(s.id, date) ? ATT[attOf(s.id, date)].name : '—']) } }, 'Hajiri-' + date, 'हाजिरी ' + bsLabel(date));
    },
  };
};
R.spay = (id, q) => {
  const old = id && id !== 'new' ? byId('staffpay', id) : null;
  const v = old || { date: BS.today(), staff: q.staff || '', type: 'advance', amount: '', mode: 'cash', note: '' };
  return {
    title: old ? '✏️ कर्मचारी भुक्तानी' : '💵 एडभान्स / तलब',
    html: '<form id="f" class="card" onsubmit="return false">' + dateField('date', v.date, '📅 मिति') +
      selIn('staff', '👷 कर्मचारी', [{ v: '', label: '— छान्नुहोस् —' }].concat(live('staff').filter(s => s.active !== false || s.id === v.staff).map(s => ({ v: s.id, label: s.name + ' (दिनुपर्ने ' + money(staffDue(s)) + ')' }))), v.staff) +
      choice('type', [{ v: 'advance', icon: '🤝', label: 'एडभान्स' }, { v: 'salary', icon: '💵', label: 'तलब' }, { v: 'bonus', icon: '🎁', label: 'बोनस' }, { v: 'deduct', icon: '➖', label: 'कटौती' }], v.type, 'four') +
      numIn('amount', 'रकम', v.amount ? nd(v.amount) : '') + choice('mode', [{ v: 'cash', label: '💵 नगद' }, { v: 'bank', label: '🏦 बैंक' }], v.mode, 'two') + txtIn('note', '📝 कैफियत (कुन महिनाको तलब आदि)', v.note) +
      '<button class="btn big green" id="save">💾 सेभ</button>' + (old ? '<button class="btn red" id="del">🗑️ मेटाउने</button>' : '') + '</form>' + (old ? stBox('staffpay', old) : ''),
    after() {
      $('#save').onclick = async () => {
        const f = vals($('#f')); const amt = r2(toNum(f.amount));
        if (!f.staff) { toast('कर्मचारी छान्नुहोस्'); return; } if (!(amt > 0)) { toast('रकम लेख्नुहोस्'); return; }
        if (!(await saveTx('staffpay', Object.assign(old ? clone(old) : { id: 'sp' + uid() }, { date: f.date, staff: f.staff, type: f.type, amount: amt, mode: f.mode, note: f.note.trim() })))) return;
        toast('✔ सेभ भयो'); go('#/sview/' + f.staff);
      };
      const d = $('#del'); if (d) d.onclick = async () => { if (await ask('मेटाउने?')) { if (await delTx('staffpay', old.id)) history.back(); } };
    },
  };
};
const WORKS = ['दाना ढुवानी', 'लोड / अनलोड', 'गोदाम काम', 'सफाइ', 'दूध संकलन', 'बजार / खरिद', 'कार्यालय काम'];
R.work = (d, q) => {
  const date = d && BS.valid(d) ? d : BS.today();
  const list = live('work').filter(w => w.date === date).sort(byDate);
  const drives = cnt('chalans').filter(c => c.date === date && c.driver);
  return {
    title: '📝 दैनिक काम',
    html: '<div class="card ctl">' + dateField('date', date) + '</div>' +
      '<form id="f" class="card" onsubmit="return false">' + selIn('staff', '👷 कर्मचारी', [{ v: '', label: '— छान्नुहोस् —' }].concat(activeStaff().map(s => ({ v: s.id, label: s.name }))), q.staff || '') +
      '<div class="lb">काम</div><div class="chips">' + WORKS.map(w => '<button type="button" class="chip wk">' + w + '</button>').join('') + '</div>' +
      txtIn('text', 'कामको विवरण', '') + '<button class="btn green" id="add">➕ थप्नुहोस्</button></form>' +
      (list.length ? list.map(w => '<div class="lrow"><span class="nm"><b>' + esc(staffName(w.staff)) + '</b><small>' + esc(w.text) + '</small></span><button class="btn grey sm" data-del="' + w.id + '">🗑️</button></div>').join('') : '') +
      (drives.length ? '<h3>🚚 आजका चलान ढुवानी</h3>' + drives.map(c => listRow('#/chview/' + c.id, chalanNo(c), '<b>' + esc(staffName(c.driver)) + '</b><small>' + esc(partyName(c.party)) + '</small>', '')).join('') : '') +
      (!list.length && !drives.length ? '<div class="empty">यो दिनको काम लेखिएको छैन</div>' : '') +
      '<button class="btn blue" id="sh">📤 दैनिक काम पठाउने</button>',
    after() {
      $('.ctl input[name=date]').addEventListener('change', e => go('#/work/' + e.target.value));
      $$('.wk').forEach(b => b.onclick = () => { const t = $('input[name=text]'); t.value = t.value ? t.value + ', ' + b.textContent : b.textContent; });
      $('#add').onclick = () => { const f = vals($('#f')); if (!f.staff) { toast('कर्मचारी छान्नुहोस्'); return; } if (!f.text.trim()) { toast('काम लेख्नुहोस्'); return; } saveRec('work', { id: 'w' + uid(), date, staff: f.staff, text: f.text.trim() }); render(); toast('✔ थपियो'); };
      $$('[data-del]').forEach(b => b.onclick = async () => { if (await ask('मेटाउने?')) { delRec('work', b.dataset.del); render(); } });
      $('#sh').onclick = () => showDoc({ title: '📝 दैनिक काम', sub: bsLabel(date, true), table: { cols: [{ h: 'कर्मचारी' }, { h: 'काम', flex: 1 }], rows: list.map(w => [staffName(w.staff), w.text]).concat(drives.map(c => [staffName(c.driver), 'चलान ' + chalanNo(c) + ' ढुवानी — ' + partyName(c.party)])) } }, 'Kaam-' + date, 'दैनिक काम ' + bsLabel(date));
    },
  };
};
R.salary = (a, q) => {
  const td = BS.today(); let { y, m } = BS.parse(td); if (q.y) { y = +q.y; m = +q.m; }
  const list = live('staff').filter(s => s.active !== false || live('attend').some(x => x.staff === s.id && x.date.slice(0, 7) === BS.str(y, m, 1).slice(0, 7))).sort(sortOrder);
  const rows = list.map(s => ({ s, ...salaryMonth(s, y, m), due: staffDue(s, BS.monthEnd(y, m)) }));
  const T = k => r2(rows.reduce((a, r) => a + r[k], 0));
  return {
    title: '📊 तलब पाना',
    html: monthPicker(y, m) + '<div class="report"><table class="tbl"><thead><tr><th>नाम</th><th class="n">उप.</th><th class="n">½</th><th class="n">बिदा</th><th class="n">अनु.</th><th class="n">तलब</th><th class="n">कमाइ</th><th class="n">एडभान्स</th><th class="n">दिएको</th><th class="n">कुल बाँकी</th></tr></thead><tbody>' +
      rows.map(r => '<tr class="tap" onclick="go(\'#/sview/' + r.s.id + '?y=' + y + '&m=' + m + '\')"><td>' + esc(r.s.name) + '</td><td class="n">' + nd(r.c.P) + '</td><td class="n">' + nd(r.c.H) + '</td><td class="n">' + nd(r.c.L) + '</td><td class="n">' + nd(r.c.A) + '</td><td class="n">' + money(r.s.salary || 0, false) + (r.s.payType === 'day' ? '/दिन' : '') + '</td><td class="n">' + money(r.earned, false) + '</td><td class="n">' + money(r.adv, false) + '</td><td class="n">' + money(r.paid, false) + '</td><td class="n"><b>' + money(r.due, false) + '</b></td></tr>').join('') +
      '</tbody><tfoot><tr><td>जम्मा</td><td></td><td></td><td></td><td></td><td></td><td class="n">' + money(T('earned'), false) + '</td><td class="n">' + money(T('adv'), false) + '</td><td class="n">' + money(T('paid'), false) + '</td><td class="n">' + money(T('due'), false) + '</td></tr></tfoot></table></div>' +
      '<p class="help">मासिक तलबमा: काम सुरु मितिदेखि हरेक दिन गनिन्छ (शनिबार/बिदा पनि), "अनुपस्थित" दिनको तलब कट्छ, "आधा दिन" को आधा कट्छ। चालु महिनामा आजसम्मको मात्र। दैनिक ज्यालामा: उपस्थित/बिदा/आधा दिनको मात्र। कुल बाँकी = सुरुदेखिको कमाइ − सबै एडभान्स/तलब।</p>' +
      '<button class="btn blue" id="sh">📤 तलब पाना पठाउने</button>',
    after() {
      const f = () => go('#/salary?y=' + $('#mp-y').value + '&m=' + $('#mp-m').value); $('#mp-y').onchange = f; $('#mp-m').onchange = f;
      $('#sh').onclick = () => showDoc({ title: '📊 तलब पाना', sub: monthLabel(y, m), table: { cols: [{ h: 'नाम', flex: 1 }, { h: 'उप.', r: 1 }, { h: '½', r: 1 }, { h: 'बिदा', r: 1 }, { h: 'अनु.', r: 1 }, { h: 'कमाइ', r: 1 }, { h: 'एडभान्स', r: 1 }, { h: 'दिएको', r: 1 }, { h: 'बाँकी', r: 1 }], rows: rows.map(r => [r.s.name, nd(r.c.P), nd(r.c.H), nd(r.c.L), nd(r.c.A), money(r.earned, false), money(r.adv, false), money(r.paid, false), money(r.due, false)]), foot: [['जम्मा', '', '', '', '', money(T('earned'), false), money(T('adv'), false), money(T('paid'), false), money(T('due'), false)]] }, sign: ['तयार गर्ने', 'स्वीकृत गर्ने'] }, 'Talab-' + y + '-' + m, 'तलब पाना ' + monthLabel(y, m));
    },
  };
};
