'use strict';
/* ========== Router, home, chalan, purchase, stock ========== */
const R = {};
function parseHash() {
  const h = location.hash.replace(/^#\/?/, '') || 'home';
  const [path, qs] = h.split('?'); const [route, arg] = path.split('/');
  const q = {}; (qs || '').split('&').filter(Boolean).forEach(p => { const [k, v] = p.split('='); q[k] = decodeURIComponent(v || ''); });
  return [route || 'home', arg ? decodeURIComponent(arg) : '', q];
}
function render() {
  let [route, arg, q] = parseHash();
  closeModal();
  if (cloud().locked && !isDemo()) route = 'cloud';                       // signed out: nothing is shown until login
  if (!R[route] || (isCnt() ? !CNT_OK.includes(route) : isMem() ? !MEM_OK.includes(route) : isBod() ? !BOD_OK.includes(route) : isDrv() ? !DRV_OK.includes(route) : isBr() ? !(BR_OK.includes(route) || (isFarm() && FARM_OK.includes(route))) : lvl() > (ACC[route] || 4))) route = 'home';
  const fn = R[route];
  let v; try { v = fn(arg, q); } catch (e) { console.error(e); v = { title: 'त्रुटि', html: '<div class="alert red">' + esc(e.message) + '</div>' }; }
  document.body.classList.toggle('big', !!S.settings.big);
  const nb = newNotices().length, side = route !== 'cloud' || !cloud().locked;
  $('#app').innerHTML = demoBar() + '<header class="top">' + (route === 'home' ? '<img class="hlogo" src="icons/logo.png" alt="">' : '<button class="hb" onclick="history.back()">◀</button>') +
    '<h1>' + v.title + '</h1>' + (route === 'home' ? '' : '<a class="hb home" href="#/home">🏠</a>') + '<a class="hb bell" href="#/notices">🔔' + badge(nb) + '</a></header>' + (side ? sideNav(route) : '') + '<main>' + v.html + '</main>' + (side ? bottomNav(route) : '');
  window.scrollTo(0, 0);
  if (v.after) v.after();
}
function listRow(href, left, mid, right, cls = '') {
  return '<a class="lrow ' + cls + '" href="' + href + '">' + (left ? '<span class="no">' + left + '</span>' : '') + '<span class="nm">' + mid + '</span><span class="rt">' + (right || '') + '</span></a>';
}
function rangeBar(from, to, base) {
  const td = BS.today(), { y, m } = BS.parse(td);
  const pre = [['आज', td, td], ['यो महिना', BS.monthStart(y, m), td], ['अघिल्लो महिना', BS.monthStart(m === 1 ? y - 1 : y, m === 1 ? 12 : m - 1), BS.monthEnd(m === 1 ? y - 1 : y, m === 1 ? 12 : m - 1)], ['यो आ.व.', BS.fyStart(BS.fyOf(td)), td]];
  return '<div class="card ctl"><div class="chips">' + pre.map(p => '<a class="chip ' + (p[1] === from && p[2] === to ? 'on' : '') + '" href="#/' + base + '?from=' + p[1] + '&to=' + p[2] + '">' + p[0] + '</a>').join('') + '</div>' +
    '<div class="row2"><div>' + dateField('from', from, 'देखि') + '</div><div>' + dateField('to', to, 'सम्म') + '</div></div></div>';
}
function bindRange(base, extra = '') {
  $$('.ctl input[name=from], .ctl input[name=to]').forEach(i => i.addEventListener('change', () => {
    let f = $('.ctl input[name=from]').value, t = $('.ctl input[name=to]').value; if (f > t) [f, t] = [t, f];
    go('#/' + base + '?from=' + f + '&to=' + t + extra);
  }));
}
function getRange(q, def = 'month') {
  const td = BS.today(), { y, m } = BS.parse(td);
  let from = q.from && BS.valid(q.from) ? q.from : def === 'today' ? td : BS.monthStart(y, m);
  let to = q.to && BS.valid(q.to) ? q.to : td;
  return [from, to];
}

/* ---------- line entry (used by chalan & purchase) ---------- */
function linesBox(lines, rateKey, showStock) {
  const map = {}; (lines || []).forEach(l => { map[l.item] = l; });
  const SALE_OK = ['fg_dana', 'fg_pitho', 'fg_dhuto', 'i_2', 'i_2b'];   // chalan: only what the factory sells
  const its = rateKey === 'saleRate' ? activeItems().filter(i => SALE_OK.includes(i.id)) : activeItems(); (lines || []).forEach(l => { if (!its.find(i => i.id === l.item)) { const it = anyId('items', l.item); if (it) its.push(it); } });
  if (!its.length) return '<div class="alert orange">पहिले <a href="#/items"><u>सामान</u></a> थप्नुहोस्।</div>';
  if (rateKey === 'buyRate') its.sort((a, b) => (isFG(a) ? 1 : 0) - (isFG(b) ? 1 : 0));
  let grp = ''; const grouped = its.some(isFG) && its.some(i => !isFG(i));
  return '<div class="lines">' + its.map(it => {
    const g = isFG(it) ? '🏭 हाम्रो उत्पादन' : '📦 कच्चा पदार्थ / अरू सामान', head = grouped && g !== grp ? '<div class="lb">' + (grp = g) + '</div>' : '';
    const l = map[it.id] || {}; const rate = l.rate !== undefined ? l.rate : it[rateKey];
    return head + '<div class="lrow2" data-item="' + it.id + '" data-fg="' + (isFG(it) ? 1 : '') + '"><div class="ln"><b>' + esc(it.name) + '</b><small>' + esc(it.unit || '') + (showStock ? ' · स्टक: <span class="stk">' + num(stockOf(it.id)) + '</span>' : '') + '</small></div>' +
      '<label><small>परिमाण</small><input class="inp num q" inputmode="decimal" value="' + esc(l.qty ? nd(l.qty) : '') + '" placeholder="०"></label>' +
      '<label><small>दर</small><input class="inp num r" inputmode="decimal" value="' + esc(rate === '' || rate == null ? '' : nd(rate)) + '"></label>' +
      '<div class="la">' + (l.qty ? money(l.qty * (+rate || 0), false) : '') + '</div>' + (rateKey === 'buyRate' ? '<label class="rq"><small>पाएको परिमाण (फरक भए मात्र)</small><input class="inp num rqi" inputmode="decimal" value="' + esc(l.rqty !== undefined && l.rqty !== '' ? nd(l.rqty) : '') + '"></label>' : '') + '</div>';
  }).join('') + '</div>';
}
function readLines() {
  return $$('.lrow2').map(r => ({ item: r.dataset.item, qty: r3(toNum($('.q', r).value)), rate: r2(toNum($('.r', r).value)), ...($('.rqi', r) && $('.rqi', r).value.trim() !== '' ? { rqty: r3(toNum($('.rqi', r).value)) } : {}) })).filter(l => l.qty > 0);
}
function bindLines(onChange) {
  const upd = () => {
    $$('.lrow2').forEach(r => { const q = toNum($('.q', r).value), rt = toNum($('.r', r).value); $('.la', r).textContent = q ? money(q * rt, false) : ''; r.classList.toggle('has', q > 0); });
    onChange && onChange(linesTotal(readLines()));
  };
  $$('.lrow2 input').forEach(i => i.addEventListener('input', upd)); upd();
}

/* ---------- chalan ---------- */
R.chalan = (id, q) => {
  const old = id && id !== 'new' ? byId('chalans', id) : null;
  const c = old ? JSON.parse(JSON.stringify(old)) : { date: q.date || BS.today(), party: q.party || '', lines: [], vehicle: S.settings.vehicle === undefined ? VEH0 : S.settings.vehicle, driver: '', recv: '', note: '' };
  if (window._draft) { Object.assign(c, window._draft); window._draft = null; }
  if (q.party) c.party = q.party;
  const parties = customers().filter(p => p.active !== false || p.id === c.party);
  const staffOpts = [{ v: '', label: '— छान्नुहोस् —' }].concat(activeStaff().map(s => ({ v: s.id, label: s.name })));
  return {
    title: old ? '✏️ चलान नं. ' + chalanNo(old) : '🧾 नयाँ चलान',
    html: '<form id="f" class="card" onsubmit="return false">' + dateField('date', c.date, '📅 मिति') +
      '<div class="lb">🏪 कहाँ पठाउने?</div>' + choice('party', parties.map(p => ({ v: p.id, label: esc(p.name), icon: p.type === 'farm' ? '🐄' : p.type === 'other' ? '👤' : '📍' })), c.party, 'wrap') +
      '<button type="button" class="btn grey" id="newp">➕ अन्य ग्राहक (नयाँ नाम)</button>' +
      '<div class="lb">📦 सामान र परिमाण</div>' + linesBox(c.lines, 'saleRate', true) +
      numIn('disc', '🏷️ छुट रकम (भए)', c.disc ? nd(c.disc) : '') +
      '<div class="amtbox"><span>जम्मा रकम <small id="kgt"></small></span><b id="tot">' + money(0) + '</b></div>' +
      '<div class="row2">' + txtIn('vehicle', '🚚 सवारी नं.', c.vehicle, 'list="vlist" autocomplete="off"') + '<datalist id="vlist">' + [...new Set([S.settings.vehicle || VEH0].concat(live('chalans').map(x => (x.vehicle || '').trim()).filter(Boolean)))].slice(0, 20).map(v => '<option value="' + esc(v) + '">').join('') + '</datalist>' + selIn('driver', '👷 लैजाने कर्मचारी', staffOpts, c.driver) + '</div>' +
      numIn('recv', '💵 अहिले नगद प्राप्त (भए)', c.recv ? nd(c.recv) : '') + txtIn('note', '📝 कैफियत', c.note) +
      '<details class="more"' + (c.addr || c.contact || c.from || c.dest ? ' open' : '') + '><summary>➕ ठेगाना, फोन, कहाँबाट / कहाँसम्म</summary><div class="row2">' + txtIn('addr', '📍 पाउनेको ठेगाना', c.addr) + txtIn('contact', '📞 फोन', c.contact, 'inputmode="tel"') + selIn('from', '🏬 कहाँबाट पठाएको', [{ v: '', label: '—' }].concat(unitsOf('wh').map(w => ({ v: w.id, label: w.name }))), c.from) + txtIn('dest', '🏁 कहाँ पुग्ने', c.dest) + '</div></details>' +
      '<button class="btn big green" id="save">💾 सेभ र 📤 पठाउने</button>' +
      '<button class="btn grey" id="save2">💾 सेभ मात्र</button>' +
      (old ? '<button class="btn red" id="del">🗑️ यो चलान मेटाउनुहोस्</button>' : '') + '</form>',
    after() {
      const tt = t => { $('#tot').textContent = money(r2(t - toNum($('input[name=disc]').value))); const kg = readLines().reduce((a, l) => a + l.qty * kgPer(anyId('items', l.item)), 0); $('#kgt').textContent = kg ? num(kg) + ' केजी' : ''; };
      bindLines(tt); $('input[name=disc]').addEventListener('input', () => tt(linesTotal(readLines())));
      $('#newp').onclick = () => quickParty('other', p => { const f = vals($('#f')); window._draft = { lines: readLines(), date: f.date, vehicle: f.vehicle, driver: f.driver, recv: toNum(f.recv), note: f.note }; go('#/chalan/' + (old ? old.id : 'new') + '?party=' + p.id + '&date=' + f.date); });
      const save = async share => {
        const v = vals($('#f')); const lines = readLines();
        if (!v.party) { toast('⚠️ कहाँ पठाउने छान्नुहोस्'); return; }
        if (!lines.length) { toast('⚠️ कम्तीमा एउटा सामानको परिमाण लेख्नुहोस्'); return; }
        if (toNum(v.disc) > linesTotal(lines)) { toast('⚠️ छुट रकम जम्माभन्दा बढी भयो'); return; }
        const short = lines.filter(l => stockOf(l.item) + (old ? ((old.lines.find(o => o.item === l.item) || {}).qty || 0) : 0) - l.qty < -0.0001);
        if (short.length && !(await ask('⚠️ स्टक पुगेन: ' + short.map(l => itemName(l.item)).join(', ') + '। फेरि पनि सेभ गर्ने?', false))) return;
        let rec;
        if (old) { rec = Object.assign(clone(old), { date: v.date, party: v.party, lines, vehicle: v.vehicle.trim(), driver: v.driver, recv: r2(toNum(v.recv)), note: v.note.trim(), addr: v.addr.trim(), contact: v.contact.trim(), from: v.from, dest: v.dest.trim(), disc: r2(toNum(v.disc)), total: r2(linesTotal(lines) - toNum(v.disc)) }); if (BS.fyOf(v.date) !== old.fy) Object.assign(rec, nextChalanNo(v.date)); }
        else rec = Object.assign({ id: 'c' + uid(), dlv: 1, dev: devId(), made: new Date().toISOString() }, nextChalanNo(v.date), { date: v.date, party: v.party, lines, vehicle: v.vehicle.trim(), driver: v.driver, recv: r2(toNum(v.recv)), note: v.note.trim(), addr: v.addr.trim(), contact: v.contact.trim(), from: v.from, dest: v.dest.trim(), disc: r2(toNum(v.disc)), total: r2(linesTotal(lines) - toNum(v.disc)) });
        if (!(await saveTx('chalans', rec))) return;
        toast('✔ चलान नं. ' + chalanNo(rec) + ' सेभ भयो');
        const pp = byId('parties', rec.party); if (pp && lvl() <= 3 && ((rec.contact && !pp.phone) || (rec.addr && !pp.addr))) saveRec('parties', Object.assign(clone(pp), { phone: pp.phone || rec.contact, addr: pp.addr || rec.addr }));
        history.replaceState(null, '', '#/chview/' + rec.id); render();
        if (share) showDoc(chalanSpec(rec), 'Chalan-' + rec.fy + '-' + rec.no, chalanShareText(rec));
      };
      $('#save').onclick = () => save(true); $('#save2').onclick = () => save(false);
      const d = $('#del'); if (d) d.onclick = async () => { if (await ask('चलान नं. ' + chalanNo(old) + ' मेटाउने?')) { if (await delTx('chalans', old.id)) history.back(); } };
    },
  };
};
function quickParty(type, done) {
  const m = modal('<form id="qp" onsubmit="return false"><h3>' + PTYPE[type] + ' — नयाँ नाम</h3>' + txtIn('name', 'नाम', '') + txtIn('phone', 'फोन (भए)', '', 'inputmode="tel"') +
    '<div class="row2"><button class="btn green" id="qok">✔ थप्नुहोस्</button><button type="button" class="btn grey" onclick="closeModal()">रद्द</button></div></form>');
  $('input[name=name]', m).focus();
  $('#qok').onclick = () => {
    const v = vals($('#qp')); if (!v.name.trim()) { toast('नाम लेख्नुहोस्'); return; }
    const p = saveRec('parties', { id: 'p' + uid(), name: v.name.trim(), type, phone: v.phone.trim(), opening: 0, order: 100, active: true });
    closeModal(); done(p);
  };
}
R.chview = id => {
  const c = byId('chalans', id); if (!c) return { title: 'चलान', html: '<div class="empty">चलान भेटिएन (मेटाइएको हुन सक्छ)</div>' };
  const sp = chalanSpec(c), ps = payStatus(c.party)[c.id], dl = delivered(c), ed = canEdit(c);
  return {
    title: '🧾 चलान नं. ' + chalanNo(c),
    html: '<div class="card"><div class="amtbox"><span>' + esc(partyName(c.party)) + '<br><small>' + bsLabel(c.date, true) + '</small></span><b>' + money(c.total) + '</b></div>' +
      '<table class="tbl"><thead><tr><th>सामान</th><th class="n">परिमाण</th><th class="n">दर</th><th class="n">रकम</th></tr></thead><tbody>' +
      sp.table.rows.map(r => '<tr><td>' + esc(r[1]) + '</td><td class="n">' + r[2] + ' ' + esc(r[3]) + '</td><td class="n">' + r[4] + '</td><td class="n">' + r[5] + '</td></tr>').join('') + '</tbody></table>' +
      sp.after.map(a => '<div class="kv ' + (a[2] ? 'strong' : '') + '"><span>' + a[0] + '</span><b>' + a[1] + '</b></div>').join('') +
      (c.vehicle || c.driver ? '<p class="help">🚚 ' + esc([c.vehicle, c.driver ? staffName(c.driver) : ''].filter(Boolean).join(' / ')) + '</p>' : '') +
      (c.addr || c.contact ? '<p class="help">📍 ' + esc([c.addr, c.contact].filter(Boolean).join(' · ')) + '</p>' : '') + (c.from || c.dest ? '<p class="help">🏬 ' + esc(unitName(c.from) || '—') + ' → ' + esc(c.dest || partyName(c.party)) + '</p>' : '') + (c.note ? '<p class="help">📝 ' + esc(c.note) + '</p>' : '') +
      (isBr() ? '' : '<div class="kv"><span>भुक्तानी अवस्था</span><b>' + (ps ? PAYST[ps.st] + (ps.due > 0 ? ' ' + money(ps.due) : '') : '—') + '</b></div>') +
      '<div class="kv"><span>🚚 माल</span><b>' + (dl ? '✔ पुग्यो · ' + bsLabel(dl.date) : 'बाटोमा / पठाइएको') + '</b></div></div>' +
      (!dl && !NOT_COUNTED.includes(stOf(c)) ? '<button class="btn blue" id="dlv">✔ माल पुग्यो (डेलिभरी भयो)</button>' : '') +
      '<button class="btn big green" id="sh">📤 WhatsApp / Messenger मा पठाउनुहोस्</button><a class="btn grey" href="#/chprint?from=' + c.date + '&to=' + c.date + '">🖨️ यो दिनका चलान एउटै A4 पानामा छाप्ने</a>' +
      '<div class="row2">' + (ed ? '<a class="btn blue" href="#/chalan/' + c.id + '">✏️ सच्याउने</a>' : '<span class="btn grey">🔒 स्वीकृत</span>') + '<a class="btn grey" href="#/chalan/new?date=' + c.date + '">➕ अर्को चलान</a></div>' +
      (isBr() ? '' : '<a class="btn grey" href="#/party/' + c.party + '">📒 ' + esc(partyName(c.party)) + ' को खाता</a>' + stBox('chalans', c)),
    after() { const db = $('#dlv'); if (db) db.onclick = () => { saveRec('acks', { id: 'dl_' + c.id, kind: 'dlv', date: BS.today(), uid: myId() }); toast('✔ भयो'); render(); }; $('#sh').onclick = () => showDoc(chalanSpec(c), 'Chalan-' + c.fy + '-' + c.no, chalanShareText(c)); },
  };
};
R.chalans = (a, q) => {
  const [from, to] = getRange(q); const pf = q.party || '';
  const sq = (q.s || '').trim().toLowerCase();
  const list = live('chalans').filter(c => (sq || q.dl || inRange(c.date, from, to)) && (!pf || c.party === pf) && (!q.dl || (c.dlv && !delivered(c) && cnt('chalans').includes(c))) && (!sq || (c.no + ' ' + chalanNo(c) + ' ' + c.date + ' ' + partyName(c.party) + ' ' + (c.vehicle || '')).toLowerCase().includes(sq.replace(/[०-९]/g, d => DEV.indexOf(d))) || chalanNo(c).includes(sq))).sort(byDate).reverse();
  const tot = list.filter(c => !NOT_COUNTED.includes(stOf(c))).reduce((s, c) => s + c.total, 0);
  return {
    title: '📋 चलान सूची',
    html: rangeBar(from, to, 'chalans') + (q.dl ? '<div class="alert orange">🚚 पुगेको पुष्टि नभएका चलान</div>' : '') +
      '<div class="card ctl">' + fld('🔍 चलान नं., नाम, मिति वा गाडी नं. खोज्ने', '<input class="inp" id="srch" type="search" value="' + esc(q.s || '') + '">') + '</div>' +
      '<div class="card ctl">' + selIn('pf', 'शाखा', [{ v: '', label: 'सबै' }].concat(customers().map(p => ({ v: p.id, label: p.name }))), pf) + '</div>' +
      '<div class="amtbox"><span>' + nd(list.length) + ' चलान</span><b>' + money(tot) + '</b></div>' + (list.length ? '<h3>📦 गएको परिमाण</h3>' : '') + qtyCards(list.filter(c => !NOT_COUNTED.includes(stOf(c)))) +
      (list.length ? list.map(c => listRow('#/chview/' + c.id, chalanNo(c), '<b>' + esc(partyName(c.party)) + '</b><small>' + (delivered(c) ? '✔ ' : '') + bsLabel(c.date) + ' · ' + esc(linesText(c.lines)) + '</small>', unitTotals(c.lines) + '<small>रु. ' + money(c.total, false) + '</small>' + stMini(c))).join('') : '<div class="empty">यो मितिमा चलान छैन</div><a class="btn blue" href="#/chalans?from=' + BS.fyStart(BS.fyOf(BS.today())) + '&to=' + BS.today() + '">📋 यो आ.व. का सबै चलान हेर्ने</a>') +
      (list.length ? '<button class="btn blue" id="sh">📤 सूची फोटो बनाएर पठाउने</button><a class="btn blue" href="#/chprint?from=' + from + '&to=' + to + (pf ? '&party=' + pf : '') + (q.s ? '&s=' + encodeURIComponent(q.s) : '') + '">🖨️ धेरै चलान एउटै A4 पानामा छाप्ने</a>' : '') +
      '<a class="btn grey" href="#/rsales?from=' + from + '&to=' + to + '">🏪 शाखा × सामान तालिका</a><a class="btn grey" href="#/rep/lakbook?from=' + from + '&to=' + to + '">📒 उत्पादन–चलान लकबुक</a><a class="btn big green" href="#/chalan/new">➕ नयाँ चलान</a>',
    after() {
      $('#srch').onchange = e => go('#/chalans?from=' + from + '&to=' + to + '&s=' + encodeURIComponent(e.target.value.trim()));
      bindRange('chalans', pf ? '&party=' + pf : '');
      $('select[name=pf]').onchange = e => go('#/chalans?from=' + from + '&to=' + to + (e.target.value ? '&party=' + e.target.value : ''));
      const sh = $('#sh'); if (sh) sh.onclick = () => showDoc({
        title: '📋 चलान सूची', sub: bsLabel(from) + (from !== to ? ' देखि ' + bsLabel(to) + ' सम्म' : '') + (pf ? ' · ' + partyName(pf) : ''),
        table: { cols: [{ h: 'चलान नं.' }, { h: 'मिति' }, { h: 'पाउने' }, { h: 'सामान', flex: 1 }, { h: 'रकम', r: 1 }], rows: list.slice().reverse().map(c => [chalanNo(c), bsShort(c.date), partyName(c.party), (c.lines || []).map(l => itemName(l.item) + ' ' + num(l.qty)).join(', '), money(c.total, false)]), foot: [['', '', '', 'जम्मा ' + nd(list.length) + ' चलान', money(tot, false)]] },
      }, 'Chalan-list-' + from, 'चलान सूची ' + bsLabel(from) + (from !== to ? ' - ' + bsLabel(to) : ''));
    },
  };
};

/* ---------- purchase (stock in) ---------- */
R.purchase = (id, q) => {
  const old = id && id !== 'new' ? byId('purchases', id) : null;
  const p = old ? JSON.parse(JSON.stringify(old)) : { date: q.date || BS.today(), party: q.party || '', bill: '', lines: [], paid: '', note: '' };
  const sup = suppliers().filter(s => s.active !== false || s.id === p.party);
  return {
    title: old ? '✏️ खरिद सच्याउने' : '📥 स्टक आम्दानी (खरिद)',
    html: '<form id="f" class="card" onsubmit="return false">' + dateField('date', p.date, '📅 मिति') +
      '<div class="lb">🚚 कहाँबाट आयो (सप्लायर)</div>' + (sup.length ? choice('party', [{ v: '', label: '— नलेख्ने —' }].concat(sup.map(s => ({ v: s.id, label: esc(s.name) }))), p.party, 'wrap') : '<input type="hidden" name="party" value="">') +
      '<button type="button" class="btn grey" id="newp">➕ नयाँ सप्लायर</button>' +
      txtIn('bill', '🧾 बिल नं.', p.bill) +
      '<div class="lb">📦 आएको सामान, परिमाण र खरिद दर</div>' + linesBox(p.lines, 'buyRate', true) +
      '<div class="amtbox"><span>जम्मा रकम</span><b id="tot">' + money(0) + '</b></div>' +
      '<details class="card more" ' + (landedExtras(p) || (p.cur && p.cur !== 'NPR') || p.country ? 'open' : '') + '><summary>🌍 आयात / भन्सार / ढुवानी खर्च</summary>' +
      '<div class="row2">' + txtIn('country', 'कुन देशबाट', p.country) + txtIn('chno', 'सप्लायरको चलान नं.', p.chno) + selIn('cur', 'मुद्रा', [{ v: 'NPR', label: 'NPR (रु.)' }, { v: 'INR', label: 'INR (भारु)' }, { v: 'USD', label: 'USD' }, { v: 'CNY', label: 'CNY' }], p.cur || 'NPR') + numIn('fx', 'विनिमय दर (१ = रु. ?)', p.fx ? nd(p.fx) : '') +
      numIn('customs', 'भन्सार महसुल (रु.)', p.customs ? nd(p.customs) : '') + numIn('trans', 'ढुवानी खर्च (रु.)', p.trans ? nd(p.trans) : '') + numIn('load', 'लोड / अनलोड (रु.)', p.load ? nd(p.load) : '') + numIn('otherx', 'अन्य आयात खर्च (रु.)', p.otherx ? nd(p.otherx) : '') + '</div></details>' +
      '<div class="card" id="lnd"></div>' + selIn('wh', '🏬 कुन गोदाममा राख्ने', unitsOf('wh').map(w => ({ v: w.id, label: w.name })), p.wh) +
      numIn('paid', '💸 सप्लायरलाई अहिले तिरेको रकम (रु.)', p.paid ? nd(p.paid) : '') + choice('pmode', [{ v: 'cash', label: '💵 नगद' }, { v: 'bank', label: '🏦 बैंक' }], p.pmode || 'cash', 'two') + photosField(p.photos) + txtIn('note', '📝 कैफियत', p.note) +
      '<button class="btn big green" id="save">💾 सेभ गर्नुहोस्</button>' + (old ? '<button class="btn red" id="del">🗑️ मेटाउनुहोस्</button>' : '') + '</form>' +
      (old ? stBox('purchases', old) : '') + '<a class="btn grey" href="#/purchases">📋 खरिद सूची</a>',
    after() {
      const read = () => { const v = vals($('#f')), n = k => r2(toNum(v[k])); return { date: v.date, party: v.party, bill: v.bill.trim(), lines: readLines(), country: v.country.trim(), chno: v.chno.trim(), cur: v.cur, fx: v.cur === 'NPR' ? '' : toNum(v.fx) || '', customs: n('customs'), trans: n('trans'), load: n('load'), otherx: n('otherx'), wh: v.wh || '', pmode: v.pmode, paid: n('paid'), photos: readPhotos(), note: v.note.trim() }; };
      const upd = () => { const r = read(), l = landed(r); $('#tot').textContent = money(l.purchase); $('#lnd').innerHTML = l.lines.length ? '<div class="lb">📐 गोदाम पुग्दाको लागत</div><div class="kv"><span>खरिद मूल्य</span><b>' + money(l.purchase) + '</b></div><div class="kv"><span>भन्सार + ढुवानी + लोड + अन्य</span><b>' + money(l.extras) + '</b></div><div class="kv strong"><span>जम्मा लागत</span><b>' + money(l.total) + '</b></div>' + l.lines.map(x => '<div class="kv"><span>' + esc(itemName(x.item)) + '</span><b>' + money(x.rate) + ' / ' + esc(itemUnit(x.item)) + (x.perKg ? ' · ' + money(x.perKg) + ' / केजी' : '') + '</b></div>').join('') : ''; };
      bindLines(upd); $('#f').addEventListener('input', upd); $('#f').addEventListener('change', upd); bindPhotos(); upd();
      $('#newp').onclick = () => quickParty('supplier', s => go('#/purchase/' + (old ? old.id : 'new') + '?party=' + s.id + '&date=' + vals($('#f')).date));
      $('#save').onclick = async () => {
        const v = read(), lines = v.lines;
        if (!lines.length) { toast('⚠️ कम्तीमा एउटा सामानको परिमाण लेख्नुहोस्'); return; }
        if (v.cur !== 'NPR' && !v.fx) { toast('⚠️ विनिमय दर लेख्नुहोस्'); return; }
        const rec = Object.assign(old ? clone(old) : { id: 'b' + uid() }, v, { total: landed(v).purchase });
        if (!(await saveTx('purchases', rec))) return;
        if (lvl() <= 2) lines.forEach(l => { const it0 = byId('items', l.item), it = it0 && clone(it0); const nr = r2(l.rate * fxOf(v)); if (it && l.rate && +it.buyRate !== nr) { it.buyRate = nr; saveRec('items', it); } });
        toast('✔ स्टक थपियो'); go('#/stock');
      };
      const d = $('#del'); if (d) d.onclick = async () => { if (await ask('यो खरिद मेटाउने?')) { if (await delTx('purchases', old.id)) history.back(); } };
    },
  };
};
R.purchases = (a, q) => {
  const [from, to] = getRange(q);
  const list = live('purchases').filter(p => inRange(p.date, from, to)).sort(byDate).reverse();
  return {
    title: '📋 खरिद सूची',
    html: rangeBar(from, to, 'purchases') + '<div class="amtbox"><span>' + nd(list.length) + ' पटक</span><b>' + money(list.reduce((s, p) => s + p.total, 0)) + '</b></div>' +
      (list.length ? list.map(p => listRow('#/purchase/' + p.id, '📥', '<b>' + esc(p.party ? partyName(p.party) : 'सप्लायर नलेखिएको') + (p.bill ? ' · बिल ' + nd(p.bill) : '') + '</b><small>' + bsLabel(p.date) + ' · ' + p.lines.map(l => esc(itemName(l.item)) + ' ' + num(l.qty)).join(', ') + '</small>', money(p.total, false) + (landedExtras(p) ? '<small>लागत ' + money(landed(p).total, false) + '</small>' : '') + stMini(p))).join('') : '<div class="empty">खरिद छैन</div>') +
      '<a class="btn big green" href="#/purchase/new">➕ नयाँ खरिद</a>',
    after() { bindRange('purchases'); },
  };
};

/* ---------- stock ---------- */
R.stock = () => {
  const td = BS.today();
  const rows = allItems().filter(i => i.active !== false), fy = {}; stockTable(BS.fyStart(BS.fyOf(td)), td).forEach(r => { fy[r.item.id] = r; });
  return {
    title: '📦 स्टक',
    html: '<div class="row2"><a class="btn green" href="#/purchase/new">📥 आम्दानी</a><a class="btn blue" href="#/adjust/new">🔄 फिर्ता/मिलान</a></div>' +
      rows.map(it => { const s = stockOf(it.id); const low = it.minQty !== '' && toNum(it.minQty) > 0 && s <= toNum(it.minQty);
        return listRow('#/item/' + it.id, isFG(it) ? '🏭' : '📦', '<b>' + esc(it.name) + '</b><small>बिक्री दर: ' + (it.saleRate ? money(it.saleRate) : '—') + ' / ' + esc(it.unit || '') + '<br>यो आ.व.: ' + (isFG(it) ? 'बनेको ' + num(fy[it.id].made) : 'खरिद ' + num(fy[it.id].inq)) + ' · चलान ' + num(fy[it.id].outq) + (fy[it.id].used ? ' · प्रयोग ' + num(fy[it.id].used) : '') + '</small>', '<span class="' + (s < 0 || low ? 'neg' : 'pos') + '">' + num(s) + '</span><small>' + esc(it.unit || '') + (low ? ' ⚠️' : '') + '</small>');
      }).join('') +
      '<button class="btn blue" id="sh">📤 स्टक रिपोर्ट पठाउने</button>' +
      '<div class="row2"><a class="btn grey" href="#/items">⚙️ सामानहरू मिलाउने</a><a class="btn grey" href="#/rstock">📊 स्टक रिपोर्ट</a></div>',
    after() { $('#sh').onclick = () => shareStock(BS.monthStart(BS.parse(td).y, BS.parse(td).m), td); },
  };
};
R.item = (id, q) => {
  const it = byId('items', id); if (!it) return { title: 'सामान', html: '<div class="empty">भेटिएन</div>' };
  const [from, to] = getRange(q);
  let bal = toNum(it.opening); const rows = [];
  movements(id).forEach(m => { if (m.date < from) bal += m.qty; else if (m.date <= to) rows.push(m); });
  const open = r3(bal);
  const href = m => m.kind === 'in' ? '#/purchase/' + m.ref.id : m.kind === 'made' || m.kind === 'used' ? '#/prod/' + m.ref.id : m.kind === 'out' ? '#/chview/' + m.ref.id : '#/adjust/' + m.ref.id;
  return {
    title: '📦 ' + esc(it.name),
    html: '<div class="amtbox"><span>हालको स्टक</span><b>' + num(stockOf(id)) + ' ' + esc(it.unit || '') + (kgPer(it) && it.unit !== 'केजी' ? ' <small>(' + num(stockOf(id) * kgPer(it)) + ' केजी)</small>' : '') + '</b></div>' + '<div class="amtbox"><span>लागत प्रति ' + esc(it.unit || '') + '</span><b>' + money(itemCost(id)) + '</b></div>' + rangeBar(from, to, 'item/' + id) +
      '<table class="tbl"><thead><tr><th>मिति</th><th>विवरण</th><th class="n">आम्दानी</th><th class="n">खर्च</th><th class="n">बाँकी</th></tr></thead><tbody>' +
      '<tr class="tot"><td></td><td>सुरुको मौज्दात</td><td></td><td></td><td class="n">' + num(open) + '</td></tr>' +
      rows.map(m => { bal += m.qty; return '<tr class="tap" onclick="go(\'' + href(m) + '\')"><td>' + bsShort(m.date) + '</td><td>' + esc(m.text) + '</td><td class="n">' + (m.qty > 0 ? num(m.qty) : '') + '</td><td class="n">' + (m.qty < 0 ? num(-m.qty) : '') + '</td><td class="n">' + num(bal) + '</td></tr>'; }).join('') +
      '</tbody></table>' + '<a class="btn grey" href="#/itemedit/' + id + '">✏️ सामानको विवरण / दर</a>',
    after() { bindRange('item/' + id); },
  };
};
R.items = () => ({
  title: '⚙️ सामानहरू',
  html: '<p class="help">यहाँ सामानको नाम, एकाइ (बोरा/केजी/प्याकेट), दर र सुरुको स्टक मिलाउनुहोस्।</p>' +
    allItems().map(it => listRow('#/itemedit/' + it.id, nd(it.order || ''), '<b>' + esc(it.name) + '</b><small>एकाइ: ' + esc(it.unit || '—') + ' · खरिद ' + (it.buyRate ? money(it.buyRate) : '—') + ' · बिक्री ' + (it.saleRate ? money(it.saleRate) : '—') + '</small>', '', it.active === false ? 'off' : '')).join('') +
    '<a class="btn big green" href="#/itemedit/new">➕ नयाँ सामान</a><a class="btn blue" href="#/itemedit/new?kind=fg">🏭 नयाँ उत्पादन (दाना/पिठो जस्तै)</a>',
});
R.itemedit = (id, q) => {
  const it = id && id !== 'new' ? byId('items', id) : null;
  const v = it || { kind: q && q.kind === 'fg' ? 'fg' : '', name: '', unit: 'बोरा', boraKg: S.settings.boraKg || 50, buyRate: '', saleRate: '', opening: '', minQty: '', order: live('items').length + 1, active: true };
  const units = ['बोरा', 'केजी', 'प्याकेट', 'क्विन्टल', 'थान', 'लिटर'];
  return {
    title: it ? '✏️ ' + esc(it.name) : '➕ नयाँ सामान',
    html: '<form id="f" class="card" onsubmit="return false">' + txtIn('name', 'सामानको नाम', v.name) + '<div class="row2">' + txtIn('code', 'कोड', v.code) + txtIn('cat', 'वर्ग (जस्तै: अन्न, खनिज)', v.cat) + '</div>' +
      '<div class="lb">एकाइ</div>' + choice('unitc', units.map(u => ({ v: u, label: u })).concat([{ v: '__', label: 'अरू…' }]), units.includes(v.unit) ? v.unit : '__', 'wrap') +
      '<div id="uo" ' + (units.includes(v.unit) ? 'hidden' : '') + '>' + txtIn('unito', 'अरू एकाइ', units.includes(v.unit) ? '' : v.unit) + '</div>' +
      '<div class="row2">' + numIn('buyRate', 'खरिद दर (प्रति एकाइ)', v.buyRate ? nd(v.buyRate) : '') + numIn('saleRate', 'बिक्री दर (प्रति एकाइ)', v.saleRate ? nd(v.saleRate) : '') + '</div>' +
      '<div class="row2">' + numIn('opening', 'सुरुको स्टक', v.opening ? nd(v.opening) : '') + numIn('minQty', 'कम भए चेतावनी', v.minQty ? nd(v.minQty) : '') + '</div>' +
      (isFG(v) ? '<div class="lb">🏭 उत्पादनको विवरण</div><div class="row2">' + numIn('boraKg', '१ बोरामा कति केजी', nd(v.boraKg || 50)) + numIn('target', '🎯 दैनिक लक्ष्य (बोरा)', v.target ? nd(v.target) : '') + numIn('prodRate', 'उत्पादन क्षमता (केजी प्रति घण्टा)', v.prodRate ? nd(v.prodRate) : '') + '</div>' +
        '<div class="lb">🧪 १ बोरा बनाउन लाग्ने कच्चा पदार्थ</div><div class="bom">' + live('items').filter(i => i.id !== v.id && i.active !== false).sort((a, b) => (isFG(a) ? 1 : 0) - (isFG(b) ? 1 : 0) || sortOrder(a, b)).map(i => '<label class="prow"><span class="pn">' + esc(i.name) + ' <small>' + esc(i.unit) + '</small></span><input class="inp num" inputmode="decimal" data-bom="' + i.id + '" value="' + esc(((v.bom || []).find(b => b.item === i.id) || {}).qty ? nd(v.bom.find(b => b.item === i.id).qty) : '') + '"></label>').join('') + '</div>'
        : numIn('kgPer', '१ एकाइमा कति केजी (केजी बाहेक)', v.kgPer ? nd(v.kgPer) : '')) +
      numIn('order', 'क्रम (सूचीमा कति नम्बरमा)', nd(v.order || '')) +
      '<label class="check"><input type="checkbox" name="active" ' + (v.active !== false ? 'checked' : '') + '> चालु (सूचीमा देखाउने)</label>' +
      '<button class="btn big green" id="save">💾 सेभ</button>' + (it ? '<button class="btn red" id="del">🗑️ मेटाउने</button>' : '') + '</form>',
    after() {
      $('#f').addEventListener('change', e => { if (e.target.name === 'unitc') $('#uo').hidden = e.target.value !== '__'; });
      $('#save').onclick = () => {
        const f = vals($('#f')); if (!f.name.trim()) { toast('नाम लेख्नुहोस्'); return; }
        const unit = f.unitc === '__' ? f.unito.trim() : f.unitc;
        saveRec('items', Object.assign(it ? clone(it) : { id: 'i' + uid() }, { name: f.name.trim(), unit, buyRate: toNum(f.buyRate) || '', saleRate: toNum(f.saleRate) || '', opening: toNum(f.opening), minQty: toNum(f.minQty) || '', order: toNum(f.order) || 99, active: f.active, code: f.code.trim(), cat: f.cat.trim() },
          isFG(v) ? { kind: 'fg', boraKg: toNum(f.boraKg) || 50, target: toNum(f.target) || '', prodRate: toNum(f.prodRate) || '', bom: $$('[data-bom]').map(i => ({ item: i.dataset.bom, qty: toNum(i.value) })).filter(b => b.qty > 0) } : { kgPer: toNum(f.kgPer) || '' }));
        toast('✔ सेभ भयो'); history.back();
      };
      const d = $('#del'); if (d) d.onclick = async () => {
        if (movements(it.id).length) { toast('यो सामानको कारोबार छ — मेटाउन मिल्दैन, "चालु" हटाउनुहोस्'); return; }
        if (await ask(it.name + ' मेटाउने?')) { delRec('items', it.id); history.back(); }
      };
    },
  };
};

/* ---------- returns / adjustments ---------- */
R.adjust = (id, q) => {
  const old = id && id !== 'new' ? byId('adjusts', id) : null;
  const a = old || { date: BS.today(), type: q.type || 'ret', item: q.item || (activeItems()[0] || {}).id, qty: '', party: q.party || '', amount: '', note: '' };
  return {
    title: old ? '✏️ समायोजन' : '🔄 फिर्ता / समायोजन',
    html: '<form id="f" class="card" onsubmit="return false">' + dateField('date', a.date, '📅 मिति') +
      '<div class="lb">के भयो?</div>' + choice('type', Object.entries(ADJ).map(([k, d]) => ({ v: k, label: d.name })), a.type, 'two') +
      selIn('item', '📦 सामान', allItems().map(i => ({ v: i.id, label: i.name + ' (' + (i.unit || '') + ') — स्टक ' + num(stockOf(i.id)) })), a.item) +
      numIn('qty', 'परिमाण', a.qty ? nd(a.qty) : '') +
      '<div id="rp">' + selIn('party', '🏪 कुन शाखाबाट फिर्ता?', [{ v: '', label: '— छान्नुहोस् —' }].concat(customers().map(p => ({ v: p.id, label: p.name }))), a.party) +
      numIn('amount', '💰 खातामा घटाउने रकम (फिर्ता मूल्य)', a.amount ? nd(a.amount) : '') + '</div>' +
      txtIn('note', '📝 कारण / कैफियत', a.note) +
      '<button class="btn big green" id="save">💾 सेभ</button>' + (old ? '<button class="btn red" id="del">🗑️ मेटाउने</button>' : '') + '</form>' + (old ? stBox('adjusts', old) : lvl() > 2 ? '<p class="help">फिर्ता / समायोजन व्यवस्थापनले स्वीकृत गरेपछि मात्र स्टकमा मिल्छ।</p>' : ''),
    after() {
      const f = $('#f');
      const upd = e => {
        const v = vals(f); $('#rp').hidden = v.type !== 'ret';
        if (v.type === 'ret' && e && (e.target.name === 'qty' || e.target.name === 'item')) { const it = anyId('items', v.item); if (it && it.saleRate) f.amount.value = nd(r2(toNum(v.qty) * it.saleRate)); }
      };
      f.addEventListener('change', upd); f.addEventListener('input', upd); upd();
      $('#save').onclick = async () => {
        const v = vals(f); const qty = r3(toNum(v.qty));
        if (!(qty > 0)) { toast('परिमाण लेख्नुहोस्'); return; }
        if (v.type === 'ret' && !v.party) { toast('कुन शाखाबाट फिर्ता छान्नुहोस्'); return; }
        if (!(await saveTx('adjusts', Object.assign(old ? clone(old) : { id: 'a' + uid() }, { date: v.date, type: v.type, item: v.item, qty, party: v.type === 'ret' ? v.party : '', amount: v.type === 'ret' ? r2(toNum(v.amount)) : 0, note: v.note.trim() })))) return;
        toast('✔ सेभ भयो'); go('#/stock');
      };
      const d = $('#del'); if (d) d.onclick = async () => { if (await ask('मेटाउने?')) { if (await delTx('adjusts', old.id)) history.back(); } };
    },
  };
};

/* ---------- print several chalans on one A4 sheet ---------- */
ACC.chprint = 3;
R.chprint = (a, q) => {
  const [from, to] = getRange(q), pf = q.party || '', sq = (q.s || '').trim().toLowerCase();
  const list = cnt('chalans').filter(c => inRange(c.date, from, to) && (!pf || c.party === pf) && (!sq || (chalanNo(c) + ' ' + partyName(c.party) + ' ' + (c.vehicle || '')).toLowerCase().includes(sq))).sort((x, y) => byDate(x, y) || x.no - y.no);
  const per = +(S.settings.perSheet || 4);
  return {
    title: '🖨️ एउटै पानामा धेरै चलान',
    html: rangeBar(from, to, 'chprint') + '<div class="card ctl">' + selIn('pf', 'शाखा', [{ v: '', label: 'सबै' }].concat(customers().map(p => ({ v: p.id, label: p.name }))), pf) + '</div>' +
      '<div class="card" id="perc"><div class="lb">एउटा A4 पानामा कति चलान?</div>' + choice('per', [2, 3, 4, 6].map(n => ({ v: String(n), label: nd(n) + ' वटा' })), String(per), 'four') +
      '<p class="help" id="pinfo"></p></div>' +
      (list.length ? '<div class="row2"><button type="button" class="btn grey" id="all">☑️ सबै छान्ने</button><button type="button" class="btn grey" id="none">⬜ कुनै नछान्ने</button></div>' +
        '<div class="chk">' + list.map(c => '<label class="lrow"><input type="checkbox" value="' + c.id + '" checked><span class="no">' + chalanNo(c) + '</span><span class="nm"><b>' + esc(partyName(c.party)) + '</b><small>' + bsLabel(c.date) + ' · ' + esc(linesText(c.lines)) + '</small></span></label>').join('') + '</div>' +
        '<div class="acts"><button class="btn green" id="pv">👁️ हेर्ने</button><button class="btn blue" id="pdf">📄 PDF</button>' + (!isNative() ? '<button class="btn blue" id="pr">🖨️ प्रिन्ट</button>' : '') + '</div>' +
        (isNative() ? '<p class="help">📱 मोबाइलमा: 📄 PDF बनाएर खोल्नुहोस् → ⋮ → Print। कम्प्युटरबाट web मा खोले सिधै 🖨️ प्रिन्ट गर्न मिल्छ।</p>' : '<p class="help">प्रिन्ट गर्दा "Scale: Default / 100%" र "Margins: Default" राख्नुहोस्। काट्ने ठाउँमा धर्का छ।</p>') + '<div id="prev"></div>'
        : '<div class="empty">यो मितिमा चलान छैन</div>'),
    after() {
      bindRange('chprint', pf ? '&party=' + pf : ''); $('select[name=pf]').onchange = e => go('#/chprint?from=' + from + '&to=' + to + (e.target.value ? '&party=' + e.target.value : ''));
      if (!list.length) return;
      const picked = () => $$('.chk input:checked').map(i => byId('chalans', i.value)).filter(Boolean), n = () => +vals($('#perc')).per || 4;
      const info = () => { const k = picked().length; $('#pinfo').textContent = nd(k) + ' चलान → ' + nd(Math.ceil(k / n())) + ' पाना'; };
      $$('input[name=per]').forEach(i => i.addEventListener('change', () => { S.settings.perSheet = n(); persist(); info(); }));
      $('.chk').onchange = info; $('#all').onclick = () => { $$('.chk input').forEach(i => i.checked = true); info(); }; $('#none').onclick = () => { $$('.chk input').forEach(i => i.checked = false); info(); }; info();
      let busy = false;
      const make = async () => {
        const cs = picked(); if (!cs.length) { toast('कम्तीमा एउटा चलान छान्नुहोस्'); return null; } if (busy) return null; busy = true;
        toast('⏳ ' + nd(cs.length) + ' चलान मिलाउँदै…'); try { const cv = []; for (const c of cs) cv.push(await renderDoc(chalanSpec(c), 1.3)); return await billSheets(cv, n()); } finally { busy = false; }
      };
      const fn = () => 'Chalan-' + from + (from !== to ? '-' + to : '') + '-' + n() + 'perA4';
      $('#pv').onclick = async () => { const s = await make(); if (s) $('#prev').innerHTML = s.list.map((c, i) => '<div class="lb">पाना ' + nd(i + 1) + ' / ' + nd(s.list.length) + '</div><img class="sheetimg" src="' + c.toDataURL('image/jpeg', 0.8) + '">').join(''); };
      $('#pdf').onclick = async () => { const s = await make(); if (s) await saveBin(fn() + '.pdf', b64(pdfFromCanvases(s.list, s.PW, s.PH, 0)), 'application/pdf'); };
      const pr = $('#pr'); if (pr) pr.onclick = async () => { const s = await make(); if (s) printCanvases(s.list, s.land, '0'); };
    },
  };
};
