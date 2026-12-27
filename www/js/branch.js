'use strict';
/* ========== Branch things: furniture, tools, cleaning supplies — what each branch has ========== */
const BCAT = { furn: '🪑 फर्निचर', tool: '🔧 उपकरण / मेसिन', clean: '🧽 सरसफाइ सामग्री', feed: '🌾 दाना / घाँस (फार्म)', med: '💊 औषधि (फार्म)', other: '📦 अन्य' };
// kind: sign of the change in the branch's count ('count' sets the number found when counting)
const BMK = { in: { name: 'आएको / खरिद', ic: '📥', s: 1 }, out: { name: 'प्रयोग / खपत', ic: '📤', s: -1 }, bad: { name: 'बिग्रेको / हराएको', ic: '⚠️', s: -1 }, transfer: { name: 'अर्को शाखामा पठाएको', ic: '🔁', s: -1 }, count: { name: 'गन्ती गर्दा भेटिएको', ic: '🔢', s: 0 } };
const MAIN = { id: 'main', name: 'मुख्य कार्यालय / कारखाना' };
const branches = () => [MAIN].concat(live('parties').filter(p => (p.type === 'center' || p.type === 'farm') && p.active !== false).sort((a, b) => (a.type === 'farm') - (b.type === 'farm') || sortOrder(a, b)));
const brName = id => id === 'main' ? MAIN.name : partyName(id);
const placeName = id => id === 'main' || anyId('parties', id) ? brName(id) : unitName(id) || id;
const bitems = () => live('bitems').filter(i => i.active !== false).sort((a, b) => Object.keys(BCAT).indexOf(a.cat) - Object.keys(BCAT).indexOf(b.cat) || sortOrder(a, b));
const bitemName = id => { const i = anyId('bitems', id); return i ? i.name + (i.variant ? ' (' + i.variant + ')' : '') : '?'; };
const bUnit = id => (anyId('bitems', id) || {}).unit || '';
// how many of every thing a branch has, up to a date: {item: qty}
function bstock(branch, upto = '9999') {
  const q = {}, mv = live('bmoves').filter(m => m.date <= upto && (m.branch === branch || (m.kind === 'transfer' && m.to === branch))).sort((a, b) => byDate(a, b) || (a.u < b.u ? -1 : 1));
  mv.forEach(m => { const k = m.item, n = +m.qty || 0; if (m.kind === 'transfer' && m.to === branch && m.branch !== branch) q[k] = (q[k] || 0) + n; else if (m.kind === 'count') q[k] = n; else q[k] = (q[k] || 0) + (BMK[m.kind] || BMK.in).s * n; });
  Object.keys(q).forEach(k => { q[k] = r3(q[k]); }); return q;
}
const brOpts = () => branches().map(b => ({ v: b.id, label: b.name }));
ACC.binv = 3; ACC.bmove = 3; ACC.bitems = 2;

R.binv = (a, q) => {
  const own = myBranch(), mine = isFarm() ? '' : own, br = mine || q.b || 'main', st = bstock(br), cat = q.c || '', canEd = isSuper() || (!!own && br === own);
  const its = bitems().filter(i => !cat || i.cat === cat);
  const mv = live('bmoves').filter(m => m.branch === br || m.to === br).sort(byDate).reverse().slice(0, 40);
  const sign = m => m.kind === 'count' ? '= ' : m.kind === 'transfer' && m.to === br ? '+' : (BMK[m.kind] || BMK.in).s > 0 ? '+' : '−';
  return {
    title: '🪑 ' + esc(brName(br)) + ' को सामान',
    html: (mine ? '' : '<div class="card ctl">' + selIn('b', '🏪 शाखा', brOpts(), br) + '</div>') +
      '<div class="chips">' + [['', 'सबै']].concat(Object.entries(BCAT)).map(([k, n]) => '<a class="chip ' + (cat === k ? 'on' : '') + '" href="#/binv?b=' + br + (k ? '&c=' + k : '') + '">' + n + '</a>').join('') + '</div>' +
      (canEd ? '<div class="row2"><a class="btn big green" href="#/bmove/new?b=' + br + '">➕ आएको / प्रयोग / बिग्रेको</a><a class="btn big blue" href="#/bmove/new?b=' + br + '&k=count">🔢 गन्ती मिलाउने</a></div>' : '<div class="alert orange">👁️ यो शाखाको सामान हेर्न मात्र मिल्छ (सुधार्न सुपर एडमिन वा त्यही शाखाको प्रमुखले मात्र सक्छ)।</div>') +
      '<div class="report"><table class="tbl"><thead><tr><th>सामान</th><th>किसिम</th><th class="n">अहिले छ</th></tr></thead><tbody>' +
      its.map(i => '<tr class="' + (canEd ? 'tap' : '') + '"' + (canEd ? ' onclick="go(\'#/bmove/new?b=' + br + '&i=' + i.id + '\')"' : '') + '><td>' + esc(bitemName(i.id)) + '</td><td><small>' + (BCAT[i.cat] || '') + '</small></td><td class="n"><b class="' + ((st[i.id] || 0) < 0 ? 'neg' : '') + '">' + num(st[i.id] || 0) + '</b> ' + esc(i.unit) + '</td></tr>').join('') + '</tbody></table></div>' +
      '<h3>🕘 पछिल्लो आम्दानी / खर्च</h3>' + (mv.map(m => listRow('#/bmove/' + m.id, (BMK[m.kind] || BMK.in).ic, '<b>' + esc(bitemName(m.item)) + '</b><small>' + bsLabel(m.date) + ' · ' + (BMK[m.kind] || BMK.in).name + (m.kind === 'transfer' ? ' (' + esc(brName(m.branch)) + ' → ' + esc(brName(m.to)) + ')' : '') + (m.note ? ' · ' + esc(m.note) : '') + ' · ✍️ ' + esc(m.by || '') + '</small>', sign(m) + num(m.qty) + ' <small>' + esc(bUnit(m.item)) + '</small>')).join('') || '<div class="empty">अभिलेख छैन</div>') +
      '<a class="btn grey" href="#/msgnew">🙋 सामान माग्ने / अनुरोध पठाउने</a>' + (lvl() <= 3 && !mine ? '<div class="row2"><a class="btn grey" href="#/rep/binv">📊 सबै शाखाको तालिका</a>' + (lvl() <= 2 ? '<a class="btn grey" href="#/bitems">⚙️ सामानको सूची मिलाउने</a>' : '') + '</div>' : ''),
    after() { const s = $('select[name=b]'); if (s) s.onchange = () => go('#/binv?b=' + s.value + (cat ? '&c=' + cat : '')); },
  };
};
R.bmove = (id, q) => {
  const old = id && id !== 'new' ? byId('bmoves', id) : null, mine = myBranch();
  if (id && id !== 'new' && !old) return { title: 'सामान', html: '<div class="empty">भेटिएन</div>' };
  if (old && mine && old.branch !== mine && old.to !== mine) return { title: 'सामान', html: '<div class="empty">अर्को शाखाको अभिलेख</div>' };
  const m = old || { date: BS.today(), branch: mine || q.b || 'main', item: q.i || '', kind: q.k || 'in', qty: '', to: '', note: '' };
  const can = isSuper() || (!!mine && (!old || isMine(old)));
  return {
    title: old ? '🪑 सामानको अभिलेख' : '🪑 सामान आम्दानी / खर्च',
    html: '<form id="f" class="card" onsubmit="return false">' + dateField('date', m.date, '📅 मिति') + (mine ? '<div class="kv"><span>🏪 शाखा</span><b>' + esc(brName(mine)) + '</b></div>' : selIn('branch', '🏪 शाखा', brOpts(), m.branch)) +
      selIn('item', '📦 सामान', opt0().concat(bitems().map(i => ({ v: i.id, label: bitemName(i.id) + ' — ' + i.unit }))), m.item) + (lvl() <= 2 ? '<a class="help" href="#/bitems">➕ सूचीमा नभएको सामान थप्ने</a>' : '<p class="help">सूचीमा नभएको सामान चाहिए व्यवस्थापनलाई माग पठाउनुहोस्।</p>') +
      '<div class="lb">के भयो?</div>' + choice('kind', Object.entries(BMK).map(([k, x]) => ({ v: k, icon: x.ic, label: x.name })), m.kind, 'two') +
      '<div id="tob"' + (m.kind === 'transfer' ? '' : ' hidden') + '>' + selIn('to', '➡️ कुन शाखामा पठाएको?', opt0().concat(brOpts()), m.to) + '</div>' +
      numIn('qty', '🔢 परिमाण', m.qty !== '' ? nd(m.qty) : '') + '<p class="help" id="now"></p>' + txtIn('note', '📝 कैफियत (किन, कसले दियो, बिल नं.)', m.note) +
      (can ? '<button class="btn big green" id="save">💾 सेभ</button>' + (old ? '<button class="btn red" id="del">🗑️ मेटाउने</button>' : '') : '') + '</form>' + (old ? '<p class="help">✍️ ' + esc(old.by || '') + ' · ' + when(old.u) + '</p>' : ''),
    after() {
      const f = $('#f'), b = () => mine || vals(f).branch;
      const upd = () => { const v = vals(f); $('#tob').hidden = v.kind !== 'transfer'; $('#now').textContent = v.item ? 'अहिले ' + brName(b()) + ' मा: ' + num(bstock(b())[v.item] || 0) + ' ' + bUnit(v.item) : ''; };
      f.addEventListener('change', upd); upd();
      if (!can) { $$('input,select,button', f).forEach(x => x.disabled = true); return; }
      $('#save').onclick = () => {
        const v = vals(f), n = r3(toNum(v.qty));
        if (!v.item) { toast('सामान छान्नुहोस्'); return; }
        if (!(n > 0) && !(v.kind === 'count' && v.qty.trim() !== '')) { toast('परिमाण लेख्नुहोस्'); return; }
        if (v.kind === 'transfer' && (!v.to || v.to === b())) { toast('पठाउने शाखा छान्नुहोस्'); return; }
        saveRec('bmoves', Object.assign(old ? clone(old) : { id: 'bm' + uid() }, { date: v.date, branch: b(), item: v.item, kind: v.kind, qty: n, to: v.kind === 'transfer' ? v.to : '', note: v.note.trim() }));
        toast('✔ सेभ भयो'); go('#/binv?b=' + b());
      };
      const d = $('#del'); if (d) d.onclick = async () => { if (await ask('यो अभिलेख मेटाउने?')) { delRec('bmoves', old.id); history.back(); } };
    },
  };
};
R.bitems = () => ({
  title: '⚙️ शाखाका सामानको सूची',
  html: Object.entries(BCAT).map(([c, n]) => '<h3>' + n + '</h3>' + live('bitems').filter(i => i.cat === c).sort(sortOrder).map(i => '<button class="lrow ed ' + (i.active === false ? 'off' : '') + '" data-id="' + i.id + '"><span class="nm"><b>' + esc(bitemName(i.id)) + '</b><small>' + esc(i.unit) + '</small></span><span class="rt">✏️</span></button>').join('') + '<button class="btn grey ed" data-c="' + c + '">➕ थप्ने</button>').join(''),
  after() {
    $$('.ed').forEach(b => b.onclick = () => {
      const r = b.dataset.id ? byId('bitems', b.dataset.id) : null;
      const m = modal('<form id="mf" onsubmit="return false"><h3>' + (r ? '✏️ ' + esc(r.name) : '➕ नयाँ सामान') + '</h3>' + txtIn('name', 'नाम (जस्तै: कुर्सी, सर्फ)', r ? r.name : '') + txtIn('variant', 'किसिम / साइज / ब्रान्ड (जस्तै: प्लास्टिक, १ केजी)', r ? r.variant : '') + selIn('cat', 'वर्ग', Object.entries(BCAT).map(([k, n]) => ({ v: k, label: n })), r ? r.cat : b.dataset.c) + selIn('unit', 'एकाइ', ['थान', 'सेट', 'प्याकेट', 'केजी', 'लिटर', 'मिटर', 'बोतल', 'जोर'].map(u => ({ v: u, label: u })), r ? r.unit : 'थान') + '<label class="check"><input type="checkbox" name="active" ' + (!r || r.active !== false ? 'checked' : '') + '> चालु</label><button class="btn green" id="mok">💾 सेभ</button></form>');
      $('#mok').onclick = () => { const v = vals($('#mf', m)); if (!v.name.trim()) { toast('नाम लेख्नुहोस्'); return; } saveRec('bitems', Object.assign(r ? clone(r) : { id: 'bi' + uid(), order: live('bitems').length + 1 }, { name: v.name.trim(), variant: v.variant.trim(), cat: v.cat, unit: v.unit, active: v.active })); closeModal(); render(); };
    });
  },
});
// every branch side by side
function binvReport(t, cat) {
  const bs = branches().filter(b => !myBranch() || b.id === myBranch()), st = {}; bs.forEach(b => { st[b.id] = bstock(b.id, t); });
  const its = bitems().filter(i => (!cat || i.cat === cat) && bs.some(b => st[b.id][i.id]));
  return { asOf: 1, cols: [{ h: 'सामान', flex: 1 }, { h: 'एकाइ' }].concat(bs.map(b => ({ h: b.name, r: 1 })), [{ h: 'जम्मा', r: 1 }]), rows: its.map(i => [bitemName(i.id), i.unit].concat(bs.map(b => st[b.id][i.id] ? num(st[b.id][i.id]) : ''), [num(bs.reduce((a, b) => a + (st[b.id][i.id] || 0), 0))])), sign: ['तयार गर्ने', 'जाँच गर्ने'] };
}
// a branch manager's home
function brHome(head, alerts) {
  const b = myBranch(), st = bstock(b), td = BS.today(), ch = cnt('chalans').filter(c => c.party === b).sort(byDate).reverse(), mo = ch.filter(c => c.date >= BS.monthStart(BS.parse(td).y, BS.parse(td).m));
  return {
    title: '🏪 ' + esc(brName(b)),
    html: head + alerts + (!b ? '<div class="alert orange">व्यवस्थापनले तपाईंको शाखा तोकेको छैन।</div>' : '') +
      '<div class="tiles"><a class="tile c1" href="#/binv"><span class="ic">🪑</span>शाखाको सामान</a><a class="tile c7" href="#/bmove/new"><span class="ic">➕</span>आएको / प्रयोग</a><a class="tile c2" href="#/msgnew"><span class="ic">🙋</span>माग / अनुरोध</a><a class="tile c5" href="#/inbox"><span class="ic">📢</span>निर्देशन</a></div>' +
      '<h3>🧾 यो महिना आएको दाना</h3>' + qtyCards(mo) + (ch.slice(0, 8).map(c => listRow('#/chview/' + c.id, chalanNo(c), '<b>' + bsLabel(c.date) + '</b><small>' + esc(linesText(c.lines)) + '</small>', unitTotals(c.lines))).join('') || '<div class="empty">चलान छैन</div>') +
      '<h3>🪑 सामान</h3><div class="kpis">' + bitems().filter(i => st[i.id]).slice(0, 8).map(i => kpi(esc(bitemName(i.id)), num(st[i.id]) + ' <small>' + esc(i.unit) + '</small>', '', '#/bmove/new?i=' + i.id)).join('') + '</div>',
  };
}
