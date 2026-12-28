'use strict';
/* ========== Two-way reporting, instructions, approvals, alerts, users, change history ========== */
const RC = { prod: '🏭 दैनिक उत्पादन', raw: '🌽 कच्चा पदार्थ खपत', machine: '⚙️ मेसिन सञ्चालन', attend: '🗓️ हाजिरी', expense: '💸 खर्च', stock: '📦 स्टक', chalan: '🧾 चलान', maint: '🛠️ मर्मत / समस्या', other: '📝 अन्य' };
function reportNo(date) { const fy = BS.fyOf(date), pre = 'R' + String(fy).slice(-2) + '-' + (myId() === 'local' ? '' : myId().slice(-3) + '-'); const n = live('reports').filter(r => (r.no || '').startsWith(pre)).reduce((a, r) => Math.max(a, +r.no.slice(pre.length) || 0), 0); return pre + (n + 1); }
// fill the report from what was already entered that day
function reportText(cat, date) {
  const own = r => lvl() < 4 || isMine(r), ps = DAY(date, own), L = [];
  if (cat === 'prod') { fgItems().forEach(i => { const x = ps.filter(p => p.item === i.id); if (x.length) L.push(i.name + ': ' + num(x.reduce((a, p) => a + p.bora, 0)) + ' बोरा (' + num(x.reduce((a, p) => a + p.kg, 0)) + ' केजी)'); }); const w = ps.reduce((a, p) => a + (+p.waste || 0) + (+p.reject || 0), 0); if (w) L.push('खेर / रिजेक्ट: ' + num(w) + ' केजी'); }
  if (cat === 'raw') { const u = {}; ps.forEach(p => (p.raws || []).forEach(l => { u[l.item] = (u[l.item] || 0) + (+l.used || 0); })); Object.keys(u).forEach(i => { if (u[i]) L.push(itemName(i) + ': ' + num(u[i]) + ' ' + itemUnit(i)); }); }
  if (cat === 'machine') ps.filter(p => p.machine).forEach(p => L.push(machName(p.machine) + ': ' + nd(p.start || '—') + ' – ' + nd(p.end || '—') + ', ' + num(p.hours || 0) + ' घण्टा, ' + itemName(p.item) + ' ' + num(p.bora) + ' बोरा' + (p.down ? ', रोकिएको ' + num(p.down) + ' मिनेट' : '')));
  if (cat === 'attend') Object.keys(ATT).forEach(k => { const x = activeStaff().filter(s => attOf(s.id, date) === k); if (x.length) L.push(ATT[k].name + ' (' + nd(x.length) + '): ' + x.map(s => s.name).join(', ')); });
  if (cat === 'expense') { const x = cnt('expenses').filter(e => e.date === date && own(e)); x.forEach(e => L.push(xcatName(e.cat) + (e.desc ? ' (' + e.desc + ')' : '') + ': ' + money(e.amount))); if (x.length) L.push('जम्मा: ' + money(x.reduce((a, e) => a + e.amount, 0))); }
  if (cat === 'stock' && lvl() <= 3) activeItems().forEach(i => L.push(i.name + ': ' + num(stockOf(i.id, date)) + ' ' + i.unit));
  if (cat === 'chalan' && lvl() <= 3) cnt('chalans').filter(c => c.date === date).forEach(c => L.push('चलान ' + chalanNo(c) + ' — ' + partyName(c.party) + ': ' + (c.lines || []).map(l => itemName(l.item) + ' ' + num(l.qty)).join(', ')));
  return L.join('\n');
}
R.report = (id, q) => {
  const old = id && id !== 'new' ? byId('reports', id) : null;
  if (id && id !== 'new' && !old) return { title: 'रिपोर्ट', html: '<div class="empty">भेटिएन</div>' };
  const r = old || { date: BS.today(), cat: q.cat || 'prod', text: '', dept: myDept(), machine: q.machine || '', photos: [] };
  const edit = !old || (canEdit(old) && (isMine(old) || lvl() <= 2));
  const cats = Object.entries(RC).filter(([k]) => lvl() <= 3 || !['stock', 'chalan'].includes(k));
  const toTxt = { 4: 'सुपरभाइजर → उच्च व्यवस्थापन', 3: 'उच्च व्यवस्थापन', 2: 'मालिक', 1: '—' }[lvl()];
  return {
    title: old ? '📨 रिपोर्ट ' + nd(old.no || '') : '📨 रिपोर्ट पठाउने',
    html: (old && !edit ? '<div class="card"><div class="amtbox"><span>' + RC[old.cat] + '<br><small>' + bsLabel(old.date, true) + '</small></span><b><small>' + esc(userName(old.uid) === old.uid ? old.by : userName(old.uid)) + '</small></b></div><p class="rtext">' + esc(old.text) + '</p>' + (old.machine ? '<p class="help">⚙️ ' + esc(machName(old.machine)) + '</p>' : '') + (old.dept ? '<p class="help">🏢 ' + esc(unitName(old.dept)) + '</p>' : '') + '<div class="phs" data-ro="1" data-ids="' + (old.photos || []).join(',') + '"></div></div>' :
      '<form id="f" class="card" onsubmit="return false"><p class="help">➡️ जान्छ: ' + toTxt + '</p>' + dateField('date', r.date, '📅 मिति') + '<div class="lb">के को रिपोर्ट?</div>' + choice('cat', cats.map(([k, n]) => ({ v: k, label: n })), r.cat, 'two') +
      '<div class="row2">' + selIn('dept', '🏢 विभाग', deptOpts(), r.dept) + selIn('machine', '⚙️ मेसिन', machOpts('—'), r.machine) + '</div><button type="button" class="btn grey" id="auto">✨ आजको प्रविष्टिबाट आफैं भर्ने</button>' + fld('विवरण', '<textarea class="inp" name="text" rows="7">' + esc(r.text) + '</textarea>') + photosField(r.photos) + draftBtns(old).replace('💾 सेभ र स्वीकृतिको लागि पठाउने', '📨 पठाउने') + '</form>') + (old ? stBox('reports', old) : ''),
    after() {
      bindPhotos(); const f = $('#f'); if (!f) return;
      const fill = () => { const v = vals(f), t = reportText(v.cat, v.date); if (t) f.text.value = t; return t; };
      $('#auto').onclick = () => { if (!fill()) toast('यो मितिमा प्रविष्टि भेटिएन — आफैं लेख्नुहोस्'); };
      if (!old && r.cat !== 'maint') fill();
      f.addEventListener('change', e => { if (!old && (e.target.name === 'cat' || e.target.name === 'date')) { f.text.value = ''; fill(); } });
      const save = async draft => { const v = vals(f); if (!v.text.trim()) { toast('विवरण लेख्नुहोस्'); return; } if (!(await saveTx('reports', Object.assign(old ? clone(old) : { id: 'r' + uid(), no: reportNo(v.date), time: new Date().toISOString() }, { date: v.date, cat: v.cat, text: v.text.trim(), dept: v.dept, machine: v.machine, photos: readPhotos() }), { draft }))) return; toast('✔ भयो'); go('#/inbox'); };
      $('#save').onclick = () => save(false); const sd = $('#sdraft'); if (sd) sd.onclick = () => save(true);
      const d = $('#del'); if (d) d.onclick = async () => { if (await delTx('reports', old.id)) history.back(); };
    },
  };
};
// 📨 Messages & Instructions: everything coming down and going up
R.inbox = (a, q) => {
  const tab = q.t || 'in', ms = live('msgs').sort(byDate).reverse(), inn = ms.filter(forMe), out = ms.filter(isMine);
  const rp = live('reports').filter(r => lvl() <= 3 || isMine(r)).sort(byDate).reverse().slice(0, 150), cf = q.cat || '';
  const row = m => { const ak = ackOf(m), w = isMine(m) ? msgTargets(m).length - msgWait(m).length + '/' + msgTargets(m).length : ''; return listRow('#/msg/' + m.id, (MK[m.kind] || '📢').split(' ')[0], '<b>' + esc(m.title) + '</b><small>' + bsLabel(m.date) + ' · ' + (isMine(m) ? esc(toName(m.to)) : esc(m.by)) + (m.due ? ' · ⏳ ' + bsLabel(m.due) : '') + '</small>', isMine(m) ? '<small>पूरा</small>' + nd(w) : ak && ak.st === 'done' ? '✅' : ak ? '👁️' : '<span class="stb st-sub">नयाँ</span>'); };
  return {
    title: '📨 रिपोर्ट र निर्देशन',
    html: '<div class="chips">' + [['in', '📥 आएका'], ['out', '📤 पठाएका']].concat(isBr() ? [] : [['rep', '📨 रिपोर्ट']]).map(t => '<a class="chip ' + (tab === t[0] ? 'on' : '') + '" href="#/inbox?t=' + t[0] + '">' + t[1] + '</a>').join('') + '</div>' +
      (tab === 'rep' ? '<a class="btn big green" href="#/report/new">📨 नयाँ रिपोर्ट</a><div class="card ctl">' + selIn('cf', 'प्रकार', opt0('सबै').concat(Object.entries(RC).map(([k, n]) => ({ v: k, label: n }))), cf) + '</div>' + (rp.filter(r => !cf || r.cat === cf).map(r => listRow('#/report/' + r.id, (RC[r.cat] || '📝').split(' ')[0], '<b>' + (RC[r.cat] || '').replace(/^\S+\s/, '') + '</b><small>' + nd(r.no || '') + ' · ' + bsLabel(r.date) + ' · ' + esc(userName(r.uid) === r.uid ? r.by : userName(r.uid)) + '</small>', stBadge(r))).join('') || '<div class="empty">रिपोर्ट छैन</div>')
        : '<a class="btn big green" href="#/msgnew">' + (lvl() <= 3 && !isBr() ? '📢 निर्देशन / माग पठाउने' : '🙋 माग / अनुरोध पठाउने') + '</a>' + ((tab === 'out' ? out : inn).map(row).join('') || '<div class="empty">केही छैन</div>')),
    after() { const c = $('select[name=cf]'); if (c) c.onchange = () => go('#/inbox?t=rep&cat=' + c.value); },
  };
};
R.msgnew = () => {
  // a request (माग) can go to anyone at any level; instructions go down from supervisors and above
  const l = lvl(), boss = (l <= 3 && !isBr()) || isBod(), kinds = Object.entries(MK).filter(([k]) => boss || k === 'req' || k === 'notice');
  const tos = (l <= 2 ? [{ v: 'all', label: '👥 सबैलाई' }] : []).concat(['admin', 'top', 'sup', 'op', 'br', 'farm', 'drv', 'bod', 'mem', 'cnt'].filter(r => r !== myRole()).map(r => ({ v: 'r:' + r, label: roleName(r) + ' (सबै)' })), l <= 2 ? unitsOf('dept').map(d => ({ v: 'd:' + d.id, label: '🏢 ' + d.name })) : [], (S.users || []).filter(u => u.id !== myId()).map(u => ({ v: 'u:' + u.id, label: '👤 ' + u.name + ' — ' + roleName(u.role) + (u.dept ? ', ' + placeName(u.dept) : '') })));
  return {
    title: boss ? '📢 निर्देशन / माग पठाउने' : '🙋 माग / अनुरोध पठाउने',
    html: '<form id="f" class="card" onsubmit="return false"><div class="lb">प्रकार</div>' + choice('kind', kinds.map(([k, n]) => ({ v: k, label: n })), boss ? 'instr' : 'req', 'two') + selIn('to', 'कसलाई?', tos, tos[0] && tos[0].v) + txtIn('title', 'शीर्षक', '', boss ? 'placeholder="जस्तै: भोलि १०० बोरा दाना बनाउने"' : 'placeholder="जस्तै: २ प्याकेट सर्फ र १ ब्रस चाहियो"') +
      '<div id="tg" hidden><div class="row2">' + selIn('item', '🏭 उत्पादन', fgItems().map(i => ({ v: i.id, label: i.name })), '') + numIn('target', '🎯 दैनिक लक्ष्य (बोरा)', '') + '</div></div>' + fld('विवरण', '<textarea class="inp" name="text" rows="5"></textarea>') + '<label class="check"><input type="checkbox" name="hasDue"> म्याद राख्ने</label><div id="du" hidden>' + dateField('due', BS.addDays(BS.today(), 1), '⏳ कहिलेसम्म') + '</div><button class="btn big green" id="save">📤 पठाउने</button></form>',
    after() {
      const f = $('#f'); f.hasDue.onchange = () => { $('#du').hidden = !f.hasDue.checked; }; f.addEventListener('change', () => { $('#tg').hidden = vals(f).kind !== 'target'; });
      $('#save').onclick = () => { const v = vals(f); let t = v.title.trim(); const n = toNum(v.target); if (v.kind === 'target' && n) t = t || itemName(v.item) + ': दैनिक ' + num(n) + ' बोरा'; if (!t) { toast('शीर्षक लेख्नुहोस्'); return; } saveRec('msgs', { id: 'g' + uid(), date: BS.today(), kind: v.kind, to: v.to, title: t, text: v.text.trim(), due: v.hasDue ? v.due : '' }); if (v.kind === 'target' && n && lvl() <= 2) saveRec('items', Object.assign(clone(byId('items', v.item)), { target: n })); toast('📤 पठाइयो'); go('#/inbox?t=out'); };
    },
  };
};
R.msg = id => {
  const m = byId('msgs', id); if (!m) return { title: 'निर्देशन', html: '<div class="empty">भेटिएन</div>' };
  const mine = isMine(m), ak = ackOf(m), tg = msgTargets(m);
  return {
    title: MK[m.kind] || '📢',
    html: '<div class="card"><h2>' + esc(m.title) + '</h2><p class="rtext">' + esc(m.text || '') + '</p><p class="help">✍️ ' + esc(m.by) + ' · ' + bsLabel(m.date) + ' · ' + esc(toName(m.to)) + '</p>' + (m.due ? '<p class="' + (m.due < BS.today() ? 'bad' : 'help') + '">⏳ ' + bsLabel(m.due) + ' सम्म</p>' : '') + '</div>' +
      (!mine && forMe(m) ? (ak && ak.st === 'done' ? '<div class="amtbox good"><span>✅ पूरा भएको जानकारी दिइसकियो</span></div>' : '<button class="btn big green" id="dn">✅ काम पूरा भयो / बुझें</button>') : '') +
      (mine || lvl() <= 2 ? '<h3>कसले हेर्‍यो / पूरा गर्‍यो</h3>' + (tg.map(u => { const a = ackOf(m, u.id); return '<div class="lrow"><span class="nm"><b>' + esc(u.name) + '</b><small>' + (a && a.note ? esc(a.note) : '') + '</small></span><span class="rt">' + (!a ? '⏳ हेरेको छैन' : a.st === 'done' ? '✅ पूरा' : '👁️ हेर्‍यो') + '</span></div>'; }).join('') || '<div class="empty">प्रयोगकर्ता छैनन्</div>') : '') +
      (mine || lvl() === 1 ? '<button class="btn red" id="del">🗑️ हटाउने</button>' : ''),
    after() {
      if (!mine && forMe(m) && !ak) saveRec('acks', { id: ackId(m), st: 'seen', date: BS.today() });
      const d = $('#dn'); if (d) d.onclick = async () => { const n = await askText('कैफियत (नलेखे पनि हुन्छ)', '', false); if (n === null) return; saveRec('acks', { id: ackId(m), st: 'done', note: n, date: BS.today() }); toast('✔ भयो'); render(); };
      const x = $('#del'); if (x) x.onclick = async () => { if (await ask('यो निर्देशन हटाउने?')) { delRec('msgs', id); history.back(); } };
    },
  };
};

/* ---------- approvals ---------- */
R.approvals = () => {
  const l = pendingFor(), g = {}; l.forEach(x => (g[x.col] = g[x.col] || []).push(x.r));
  return {
    title: lvl() <= 2 ? '✅ स्वीकृति गर्न बाँकी' : '🔍 जाँच गर्न बाँकी',
    html: (l.length ? Object.entries(g).map(([col, rs]) => '<h3>' + TXNAME[col] + ' (' + nd(rs.length) + ')</h3>' + rs.map(r => '<div class="card apr"><a href="' + txHref(col, r) + '"><b>' + esc(txText(col, r)) + '</b><br><small>' + bsLabel(r.date) + ' · ✍️ ' + esc(userName(r.uid) === r.uid ? r.by : userName(r.uid)) + '</small> ' + stBadge(r) + (col === 'expenses' && unusual(r) ? ' <span class="stb st-bad">⚠️ असामान्य</span>' : '') + '</a><div class="acts stbox2" data-col="' + col + '" data-id="' + r.id + '">' + stActions(col, r).map(a => '<button class="btn ' + a[2] + '" data-ap="' + a[0] + '">' + a[1] + '</button>').join('') + '</div></div>').join('') +
        (rs.length > 1 ? '<button class="btn grey" data-all="' + col + '">✅ ' + TXNAME[col] + ' सबै ' + (lvl() <= 2 ? 'स्वीकृत' : 'जाँचेर माथि पठाउने') + '</button>' : '')).join('') : '<div class="empty">✔ केही बाँकी छैन</div>'),
    after() {
      $$('[data-ap]').forEach(b => b.onclick = async () => { const { col, id } = b.parentNode.dataset; if (await doSt(col, id, b.dataset.ap)) render(); });
      $$('[data-all]').forEach(b => b.onclick = async () => { const rs = g[b.dataset.all]; if (!(await ask(nd(rs.length) + ' रेकर्ड एकैचोटि स्वीकार गर्ने?', false))) return; rs.forEach(r => setSt(b.dataset.all, r.id, lvl() <= 2 ? 'approved' : 'review')); toast('✔ भयो'); render(); });
    },
  };
};
R.notices = () => {
  const n = notices(), seen = S.settings.seenN || [];
  return {
    title: '🔔 सूचना',
    html: (n.length ? n.map(x => '<a class="ntc ' + x.sev + (seen.includes(x.id) ? '' : ' new') + '" href="' + x.href + '"><span>' + x.ic + '</span><b>' + esc(x.text) + '</b></a>').join('') : '<div class="empty">✔ नयाँ सूचना छैन</div>') +
      ('Notification' in window && !isNative() && Notification.permission === 'default' ? '<button class="btn grey" id="np">🔔 यो ब्राउजरमा सूचना देखाउने</button>' : ''),
    after() { S.settings.seenN = n.map(x => x.id); persist(); const b = $('#np'); if (b) b.onclick = async () => { await Notification.requestPermission(); render(); }; },
  };
};

/* ---------- change history ---------- */
const FIELD = { date: 'मिति', qty: 'परिमाण', rate: 'दर', amount: 'रकम', total: 'जम्मा', kg: 'केजी', bora: 'बोरा', item: 'सामान', party: 'पार्टी', note: 'कैफियत', lines: 'सामानहरू', recv: 'प्राप्त', paid: 'तिरेको', machine: 'मेसिन', operator: 'अपरेटर', raws: 'कच्चा पदार्थ', cat: 'प्रकार', desc: 'विवरण', name: 'नाम', salary: 'तलब', saleRate: 'बिक्री दर', buyRate: 'खरिद दर', boraKg: 'बोरा तौल', disc: 'छुट', st: 'अवस्था', formula: 'सूत्र', target: 'लक्ष्य', hours: 'घण्टा', start: 'सुरु', end: 'बन्द', waste: 'खेर', text: 'विवरण', mode: 'माध्यम', vehicle: 'सवारी', active: 'चालु', opening: 'सुरुको', staff: 'कर्मचारी', type: 'प्रकार', to: 'कसलाई', minQty: 'न्यूनतम' };
const COLNAME = Object.assign({ items: '📦 सामान', parties: '📒 खाता', staff: '👷 कर्मचारी', machines: '⚙️ मेसिन', units: '🏢 विभाग/गोदाम', xcats: '💸 खर्च प्रकार', conf: '⚙️ संस्था', msgs: '📢 निर्देशन' }, TXNAME);
const showVal = (k, v) => v === undefined || v === '' || v === null ? '—' : k === 'st' ? (ST[v] || { name: v }).name : k === 'item' ? itemName(v) : k === 'party' ? partyName(v) : k === 'machine' ? machName(v) || '—' : k === 'operator' || k === 'staff' ? staffName(v) : k === 'cat' && anyId('xcats', v) ? xcatName(v) : k === 'lines' ? v.map(l => itemName(l.item) + ' ' + num(l.qty) + ' × ' + num(l.rate)).join(', ') : k === 'raws' ? v.map(l => itemName(l.item) + ' ' + num(l.used)).join(', ') : typeof v === 'object' ? JSON.stringify(v) : nd(v);
R.audits = (a, q) => {
  const [from, to] = getRange(q), list = live('audits').filter(x => q.rid ? x.rid === q.rid && x.col === q.col : inRange(x.date, from, to)).sort((x, y) => x.u < y.u ? 1 : -1).slice(0, 300);
  const next = x => { const later = S.audits.filter(y => y.col === x.col && y.rid === x.rid && y.u > x.u).sort((m, n) => m.u < n.u ? -1 : 1)[0]; return later ? later.before : anyId(x.col, x.rid) || {}; };
  const diff = x => { if (x.act === 'del') return '<span class="bad">🗑️ मेटाइएको</span><br>' + esc(TX.includes(x.col) ? txText(x.col, x.before) : x.before.name || ''); const n = next(x), o = []; if (n.del) return ''; Object.keys(Object.assign({}, x.before, n)).forEach(k => { if (['u', 'by', 'why', 'appr', 'uid', 'made', 'dev', 'id', 'photos'].includes(k) || JSON.stringify(x.before[k] ?? '') === JSON.stringify(n[k] ?? '')) return; o.push((FIELD[k] || k) + ': <s>' + esc(showVal(k, x.before[k])) + '</s> → <b>' + esc(showVal(k, n[k])) + '</b>'); }); return o.join('<br>'); };
  return { title: '🕘 परिवर्तन इतिहास', html: (q.rid ? '' : rangeBar(from, to, 'audits')) + (list.map(x => '<div class="card"><div class="kv"><span>' + (COLNAME[x.col] || x.col) + '</span><small>' + when(x.u) + ' · ' + esc(x.by) + '</small></div><div class="hist">' + diff(x) + (x.why ? '<br>📝 कारण: ' + esc(x.why) : '') + '</div></div>').join('') || '<div class="empty">परिवर्तन छैन</div>'), after() { if (!q.rid) bindRange('audits'); } };
};

/* ---------- users (owner only) ---------- */
R.users = () => {
  const c = cloud(), on = loggedIn() && c.srv >= 2;
  return {
    title: '👥 प्रयोगकर्ता र तह',
    html: '<div class="card"><p class="help"><b>' + LVNAME[1] + '</b>: सबै अधिकार<br><b>' + LVNAME[2] + '</b>: सबै रिपोर्ट हेर्ने, सच्याउने, स्वीकृत गर्ने<br><b>' + LVNAME[3] + '</b>: आफ्नो विभागको काम भर्ने, जाँच गर्ने, चलान बनाउने<br><b>' + LVNAME[4] + '</b>: उत्पादन, हाजिरी, खर्च, रिपोर्ट भर्ने मात्र<br><b>🏪 शाखा प्रमुख</b>: आफ्नो शाखाको सामान, आफ्नो शाखाका चलान र माग मात्र (विभागमा शाखा छान्नुहोस्)</p></div><div id="ul">' + (on ? '<div class="empty">⏳</div>' : isDemo() ? (S.users || []).map(u => '<div class="lrow"><span class="nm"><b>' + esc(u.name) + '</b><small>' + roleName(u.role) + '</small></span></div>').join('') : '<div class="alert orange">☁️ ' + (loggedIn() ? 'पहिले Google Sheet को सर्भर कोड अपडेट गर्नुहोस्।' : 'पहिले अनलाइन लगइन गर्नुहोस्।') + '</div>') + '</div>' + (on ? '<button class="btn big green" id="nu">➕ नयाँ प्रयोगकर्ता</button>' : ''),
    async after() {
      if (!on) return; const call = b => cloudCall(Object.assign({ phone: c.phone, token: c.token }, b)); let us = [];
      const edit = u => {
        const m = modal('<form id="uf" onsubmit="return false"><h3>' + (u ? '👤 ' + esc(u.name) : '➕ नयाँ प्रयोगकर्ता') + '</h3>' + (u ? '' : txtIn('name', '👤 नाम', '') + txtIn('target', '📞 मोबाइल नम्बर', '', 'inputmode="tel"')) + '<div class="lb">तह</div>' + choice('role', ROLES, u ? (u.role === 'staff' ? 'sup' : u.role) : 'op', 'two') + selIn('dept', '🏢 विभाग / 🏪 शाखा', opt0('सबै विभाग').concat(unitsOf('dept').map(d => ({ v: d.id, label: '🏢 ' + d.name })), branches().map(b => ({ v: b.id, label: '🏪 ' + b.name }))), u ? u.dept : '') + (u ? '<p class="help">🔢 PIN: अर्काको PIN एडमिनले फेर्न मिल्दैन। प्रयोगकर्ताले आफैं ☁️ अनलाइन → PIN फेर्ने गर्छ। बिर्सेमा Firebase को Authentication बाट उसको खाता मेटेर यहाँबाट फेरि बनाउनुहोस्।</p>' : fld('🔢 PIN (खाली छोडे फोन नम्बरको अन्तिम ६ अंक)', '<input class="inp num pin" name="pin" inputmode="numeric" maxlength="6" autocomplete="off">')) + (u ? '<label class="check"><input type="checkbox" name="active" ' + (u.active ? 'checked' : '') + '> ✔ चलाउन दिने (स्वीकृत)</label>' : '') + '<button class="btn big green" id="uok">💾 सेभ</button></form>');
        $('#uok').onclick = async () => { const v = vals($('#uf', m)); if ((v.role === 'br' || v.role === 'farm') && !branches().some(b => b.id === v.dept)) { toast(v.role === 'farm' ? 'फार्म प्रमुखको लागि गाई फार्म छान्नुहोस्' : 'शाखा प्रमुखको लागि शाखा छान्नुहोस्'); return; } try { const r = await call({ action: 'setuser', target: u ? u.id : cleanDigits(v.target), name: v.name, role: v.role, dept: v.dept, active: u ? v.active : true, pin: cleanDigits(v.pin) || (u ? '' : cleanDigits(v.target).slice(-6)) }); if (!r.ok) { toast('⚠️ ' + (ERR[r.error] || r.error)); return; } toast('✔ सेभ भयो'); closeModal(); load(); cloudSync(); } catch (e) { toast('⚠️ ' + (ERR[e.message] || 'जडान हुन सकेन')); } };
      };
      const load = async () => { try { const r = await call({ action: 'users' }), el = $('#ul'); if (!el) return; if (!r.ok) { el.innerHTML = '<div class="alert red">' + (ERR[r.error] || r.error) + '</div>'; return; } us = r.users.sort((a, b) => a.active - b.active); el.innerHTML = us.map((u, i) => '<button class="lrow" data-i="' + i + '"><span class="nm"><b>' + esc(u.name) + '</b><small>' + roleName(u.role) + (u.dept ? ' · ' + esc(placeName(u.dept)) : '') + ' · ' + nd(u.id) + '</small></span><span class="rt">' + (u.active ? '<span class="ok">✔ चालु</span>' : '<span class="bad">⏳ स्वीकृत गर्नुहोस्</span>') + '</span></button>').join(''); $$('[data-i]', el).forEach(b => b.onclick = () => edit(us[+b.dataset.i])); } catch (e) { const el = $('#ul'); if (el) el.innerHTML = '<div class="alert red">' + (ERR[e.message] || 'जडान हुन सकेन') + '</div>'; } };
      $('#nu').onclick = () => edit(null); load();
    },
  };
};
