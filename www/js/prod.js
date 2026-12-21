'use strict';
/* ========== Production, machines, expenses, cost per Bora, sales, lists for settings ========== */
const opt0 = l => [{ v: '', label: l || '— छान्नुहोस् —' }];
const deptOpts = () => opt0('—').concat(unitsOf('dept').map(d => ({ v: d.id, label: d.name })));
const machOpts = l => opt0(l).concat(machines().map(m => ({ v: m.id, label: machName(m.id) })));
const staffOpts = () => opt0().concat(activeStaff().map(s => ({ v: s.id, label: s.name })));
const draftBtns = old => '<button class="btn big green" id="save">' + (lvl() <= 2 ? '💾 सेभ' : '📨 सेभ र स्वीकृतिको लागि पठाउने') + '</button>' + (lvl() > 2 && (!old || stOf(old) === 'draft') ? '<button class="btn grey" id="sdraft">📝 मस्यौदा राख्ने (पछि पठाउने)</button>' : '') + (old && (lvl() <= 2 || (isMine(old) && stOf(old) === 'draft')) ? '<button class="btn red" id="del">🗑️ मेटाउने</button>' : '');
const ro = r => r && !canEdit(r) ? '<div class="alert orange">🔒 स्वीकृत रेकर्ड — हेर्न मात्र मिल्छ</div>' : '';
const prodNo = p => p.no ? nd(p.no) : '';

/* ---------- production entry ---------- */
R.prod = (id, q) => {
  const old = id && id !== 'new' ? byId('prods', id) : null;
  if (id && id !== 'new' && !old) return { title: 'उत्पादन', html: '<div class="empty">भेटिएन</div>' };
  const mine = live('prods').filter(isMine).sort(byDate).pop() || {};
  const p = old || { date: q.date || BS.today(), item: q.item || (fgItems()[0] || {}).id, machine: q.machine || mine.machine || (machines()[0] || {}).id || '', operator: mine.operator || '', start: '', end: '', down: '', raws: [], kg: '', bora: '', waste: '', reject: '', units: '', note: '' };
  const raws = rawItems().concat(fgItems()), fgUsed = (p.raws || []).some(l => isFG(anyId('items', l.item))); (p.raws || []).forEach(l => { if (!raws.find(i => i.id === l.item)) { const it = anyId('items', l.item); if (it) raws.push(it); } });
  const rv = (l, k) => esc(l && l[k] !== '' && l[k] !== undefined ? nd(l[k]) : '');
  return {
    title: old ? '🏭 उत्पादन' : '🏭 आजको उत्पादन भर्ने',
    html: ro(old) + '<form id="f" class="card" onsubmit="return false">' + dateField('date', p.date, '📅 मिति') +
      '<div class="lb">के बनाएको?</div>' + choice('item', fgItems().map(i => ({ v: i.id, label: esc(i.name) })), p.item, 'two') +
      '<div class="row2">' + selIn('machine', '⚙️ मेसिन', machOpts(), p.machine) + selIn('operator', '👷 अपरेटर', staffOpts(), p.operator) +
      fld('▶️ सुरु समय', '<input class="inp" type="time" name="start" value="' + esc(p.start) + '">') + fld('⏹️ बन्द समय', '<input class="inp" type="time" name="end" value="' + esc(p.end) + '">') + '</div>' +
      '<div class="row2">' + numIn('down', '⏸️ मेसिन रोकिएको (मिनेट)', p.down ? nd(p.down) : '') + '<div class="amtbox"><span>चलेको समय</span><b id="hrs">—</b></div></div>' +
      '<div class="lb">📦 कति बन्यो?</div><div class="row2">' + numIn('bora', 'बोरा', p.bora ? nd(p.bora) : '') + numIn('kg', 'केजी', p.kg ? nd(p.kg) : '') + '</div><p class="help" id="bk"></p>' +
      '<div class="row2">' + numIn('waste', '🗑️ खेर गएको (केजी)', p.waste ? nd(p.waste) : '') + numIn('reject', '⛔ रिजेक्ट (केजी)', p.reject ? nd(p.reject) : '') + '</div>' +
      '<div class="lb">🌽 प्रयोग भएको कच्चा पदार्थ</div><button type="button" class="btn grey" id="bom">🧪 फर्मुला अनुसार आफैं भर्ने</button>' +
      '<div class="raws">' + [0, 1].map(g => (g ? '<details class="more"' + (fgUsed ? ' open' : '') + '><summary>➕ आफ्नै अर्को उत्पादन (पिठो, ढुटो…) हालेको भए</summary>' : '') + raws.filter(i => isFG(i) === !!g).map(i => { const l = (p.raws || []).find(x => x.item === i.id) || {}, full = l.open !== undefined && l.open !== '' || l.recv || l.close;
        return '<div class="rawrow' + (l.used ? ' has' : '') + '" data-item="' + i.id + '"><div class="rawtop"><b>' + esc(i.name) + '<small>' + esc(i.unit) + (lvl() <= 3 ? ' · स्टक ' + num(stockOf(i.id)) : '') + '</small></b><button type="button" class="mini">⋯</button><input class="inp num ru" inputmode="decimal" placeholder="प्रयोग" value="' + rv(l, 'used') + '"></div>' +
          '<div class="rawx"' + (full ? '' : ' hidden') + '>' + [['open', 'सुरुमा'], ['recv', 'थपेको'], ['close', 'बाँकी']].map(k => '<label><small>' + k[1] + '</small><input class="inp num" data-k="' + k[0] + '" inputmode="decimal" value="' + rv(l, k[0]) + '"></label>').join('') + '</div></div>'; }).join('') + (g ? '</details>' : '')).join('') + '</div>' +
      '<p class="help">⋯ थिचेर सुरु, थपेको र बाँकी लेखे प्रयोग आफैं निस्कन्छ: सुरु + थपेको − बाँकी</p>' +
      numIn('units', '⚡ बिजुली युनिट (थाहा भए)', p.units ? nd(p.units) : '') + txtIn('note', '📝 कैफियत', p.note) + '<div id="eff"></div>' + draftBtns(old) + '</form>' + (old ? stBox('prods', old) : ''),
    after() {
      const f = $('#f'), it = () => anyId('items', vals(f).item), per = () => kgPer(it()) || 50;
      const keep = old && old.boraKg ? old.boraKg : null;                       // old entries keep the Bora weight of that day
      const bk = () => (keep && vals(f).item === old.item ? keep : per());
      const hrs = () => Math.max(0, r2(hoursBetween(f.start.value, f.end.value) - toNum(f.down.value) / 60));
      const upd = () => { $$('.rawrow').forEach(r => { r.hidden = r.dataset.item === vals(f).item; }); const h = hrs(); $('#hrs').textContent = h ? num(h) + ' घण्टा' : '—'; $('#bk').textContent = '१ बोरा = ' + num(bk()) + ' केजी'; const e = effOf({ machine: f.machine.value, item: vals(f).item, kg: toNum(f.kg.value), hours: h }); $('#eff').innerHTML = e !== null ? '<div class="amtbox"><span>📈 कार्यक्षमता</span><b>' + num(e) + '%</b></div>' : ''; };
      const set = (el, n) => { el.value = n ? nd(r3(n)) : ''; };
      f.bora.oninput = () => { set(f.kg, toNum(f.bora.value) * bk()); upd(); }; f.kg.oninput = () => { set(f.bora, toNum(f.kg.value) / bk()); upd(); };
      f.addEventListener('change', e => { if (e.target.name === 'item' && toNum(f.bora.value)) set(f.kg, toNum(f.bora.value) * bk()); upd(); }); f.down.oninput = upd; upd();
      $$('.rawrow').forEach(r => { const x = $('.rawx', r), u = $('.ru', r); $('.mini', r).onclick = () => { x.hidden = !x.hidden; }; const n = k => toNum($('[data-k=' + k + ']', r).value); $$('[data-k]', r).forEach(i => i.oninput = () => { set(u, Math.max(0, n('open') + n('recv') - n('close'))); r.classList.toggle('has', toNum(u.value) > 0); }); u.oninput = () => r.classList.toggle('has', toNum(u.value) > 0); });
      $('#bom').onclick = () => { const b = (it() || {}).bom || [], n = toNum(f.bora.value); if (!b.length) { toast('यो उत्पादनको फर्मुला राखिएको छैन (सेटिङ → सामान)'); return; } if (!n) { toast('पहिले कति बोरा बन्यो लेख्नुहोस्'); return; } b.forEach(x => { const r = $('.rawrow[data-item="' + x.item + '"]'); if (r) { set($('.ru', r), x.qty * n); r.classList.add('has'); } }); toast('✔ भरियो — जाँच गर्नुहोस्'); };
      if (old && !canEdit(old)) { $$('input,select,button', f).forEach(x => x.disabled = true); return; }
      const save = async draft => {
        const v = vals(f), kg = r3(toNum(v.kg)), bora = r3(toNum(v.bora));
        if (!v.item) { toast('के बनाएको छान्नुहोस्'); return; }
        if (!draft && !(kg > 0)) { toast('⚠️ कति उत्पादन भयो लेख्नुहोस्'); return; }
        if ((v.start && !v.end) || (!v.start && v.end)) { toast('⚠️ सुरु र बन्द दुवै समय लेख्नुहोस्'); return; }
        const lines = $$('.rawrow').filter(r => !r.hidden).map(r => { const o = { item: r.dataset.item, used: r3(toNum($('.ru', r).value)) }; $$('[data-k]', r).forEach(i => { if (i.value.trim() !== '') o[i.dataset.k] = r3(toNum(i.value)); }); return o; }).filter(l => l.used > 0 || l.open !== undefined);
        if (!draft && !lines.some(l => l.used > 0) && !(await ask('कच्चा पदार्थ लेखिएको छैन। लागत गलत आउँछ। फेरि पनि सेभ गर्ने?', false))) return;
        if (lvl() <= 3) { const short = lines.filter(l => stockOf(l.item) + (((old && !NOT_COUNTED.includes(stOf(old)) ? old.raws : []) || []).find(o => o.item === l.item) || { used: 0 }).used - l.used < -0.0001); if (short.length && !(await ask('⚠️ स्टक पुगेन: ' + short.map(l => itemName(l.item)).join(', ') + '। फेरि पनि सेभ गर्ने?', false))) return; }
        const m = anyId('machines', v.machine);
        const rec = Object.assign(old ? clone(old) : { id: 'q' + uid() }, { date: v.date, item: v.item, machine: v.machine, operator: v.operator, start: v.start, end: v.end, down: toNum(v.down) || '', hours: hrs(), raws: lines, kg, bora, boraKg: bk(), waste: toNum(v.waste) || '', reject: toNum(v.reject) || '', units: toNum(v.units) || '', note: v.note.trim(), dept: (m && m.dept) || myDept() || 'u_prod' });
        if (!(await saveTx('prods', rec, { draft }))) return;
        toast(draft ? '📝 मस्यौदा राखियो' : '✔ उत्पादन सेभ भयो'); go('#/prods?from=' + v.date + '&to=' + v.date);
      };
      $('#save').onclick = () => save(false); const sd = $('#sdraft'); if (sd) sd.onclick = () => save(true);
      const d = $('#del'); if (d) d.onclick = async () => { if (await delTx('prods', old.id)) history.back(); };
    },
  };
};
R.prods = (a, q) => {
  const [from, to] = getRange(q), itf = q.item || '';
  const all = live('prods').filter(p => inRange(p.date, from, to) && (lvl() < 4 || isMine(p))), list = all.filter(p => !itf || p.item === itf).sort(byDate).reverse();
  const ok = all.filter(p => !NOT_COUNTED.includes(stOf(p)));
  const sum = (id, k) => ok.filter(p => !id || p.item === id).reduce((s, p) => s + (+p[k] || 0), 0), days = BS.diffDays(from, to) + 1;
  return {
    title: '🏭 उत्पादन',
    html: '<a class="btn big green" href="#/prod/new' + (itf ? '?item=' + itf : '') + '">➕ उत्पादन भर्ने</a>' + rangeBar(from, to, 'prods') +
      '<div class="pcards">' + fgItems().map(i => { const b = sum(i.id, 'bora'), t = toNum(i.target) * days; return '<a class="pcard ' + (itf === i.id ? 'on' : '') + '" href="#/prods?from=' + from + '&to=' + to + (itf === i.id ? '' : '&item=' + i.id) + '"><i style="background:' + fgColor(i.id) + '"></i><span>' + esc(i.name) + '</span><b>' + num(b) + ' <small>बोरा</small></b><small>' + num(sum(i.id, 'kg')) + ' केजी' + (t ? ' · लक्ष्य ' + num(b / t * 100, 0) + '%' : '') + '</small></a>'; }).join('') + '</div>' +
      (itf ? (() => { const r = costing(from, to).by[itf]; return '<div class="card"><div class="lb">' + esc(itemName(itf)) + '</div><div class="kv"><span>चलेको समय</span><b>' + num(sum(itf, 'hours')) + ' घण्टा</b></div><div class="kv"><span>खेर + रिजेक्ट</span><b>' + num(sum(itf, 'waste') + sum(itf, 'reject')) + ' केजी</b></div>' + (lvl() <= 3 ? '<div class="kv"><span>हालको स्टक</span><b>' + num(stockOf(itf)) + ' बोरा</b></div>' : '') + (lvl() <= 2 && r ? '<div class="kv strong"><span>लागत प्रति बोरा</span><b>' + money(r.perBora) + '</b></div>' : '') + '</div>'; })() : '') +
      (lvl() <= 3 ? (() => { const r = stockTable(from, to).filter(x => isFG(x.item) && (!itf || x.item.id === itf) && (x.open || x.made || x.outq || x.bal)); return r.length ? '<h3>🔁 उत्पादन, चलान र मौज्दात (बोरा)</h3><div class="report"><table class="tbl"><thead><tr><th>उत्पादन</th><th class="n">सुरु</th><th class="n">बनेको</th><th class="n">चलान</th><th class="n">अन्य</th><th class="n">बाँकी</th></tr></thead><tbody>' + r.map(x => '<tr class="tap" onclick="go(\'#/rep/lakbook?any=' + x.item.id + '&from=' + from + '&to=' + to + '\')"><td>' + esc(x.item.name) + '</td><td class="n">' + num(x.open) + '</td><td class="n">' + num(x.made + x.inq) + '</td><td class="n">' + num(x.outq) + '</td><td class="n">' + num(x.ret + x.adj - x.used) + '</td><td class="n"><b class="' + (x.bal < 0 ? 'neg' : '') + '">' + num(x.bal) + '</b></td></tr>').join('') + '</tbody></table></div><div class="row2"><a class="btn blue" href="#/rep/lakbook?any=' + (itf || 'fg_dana') + '&from=' + from + '&to=' + to + '">📒 लकबुक</a><a class="btn grey" href="#/check">🔎 गल्ती जाँच</a></div>' : ''; })() : '') +
      (from !== to && ok.length ? '<div class="card">' + prodChart(from, to, itf) + '</div>' : '') +
      (list.length ? list.map(p => { const e = effOf(p); return listRow('#/prod/' + p.id, '<i class="dot" style="background:' + fgColor(p.item) + '"></i>', '<b>' + esc(itemName(p.item)) + '</b><small>' + bsLabel(p.date) + (p.machine ? ' · ' + esc(machName(p.machine)) : '') + (p.operator ? ' · ' + esc(staffName(p.operator)) : '') + (e !== null ? ' · ' + num(e) + '%' : '') + '</small>', num(p.bora) + ' बोरा<small>' + num(p.kg) + ' केजी</small>' + stMini(p)); }).join('') : '<div class="empty">यो मितिमा उत्पादन छैन</div><a class="btn blue" href="#/prods?from=' + BS.fyStart(BS.fyOf(BS.today())) + '&to=' + BS.today() + '">🏭 यो आ.व. को सबै उत्पादन हेर्ने</a>') +
      (lvl() <= 3 ? '<a class="btn grey" href="#/rep/prod_day?from=' + from + '&to=' + to + '">📊 रिपोर्ट, PDF, Excel</a>' : ''),
    after() { bindRange('prods', itf ? '&item=' + itf : ''); bindChart(); },
  };
};

/* ---------- machines ---------- */
R.machines = () => ({
  title: '⚙️ मेसिनहरू',
  html: (machines().length ? machines().map(m => { const t = DAY(BS.today(), p => p.machine === m.id), s = serviceDue(m); return listRow('#/machine/' + m.id, (MST[m.status] || MST.run).ic, '<b>' + esc(machName(m.id)) + '</b><small>' + (MST[m.status] || MST.run).name + (m.dept ? ' · ' + esc(unitName(m.dept)) : '') + (s && s.left <= 7 ? ' · 🔧 ' + (s.left < 0 ? 'सर्भिस ढिलो' : nd(s.left) + ' दिनमा सर्भिस') : '') + '</small>', num(t.reduce((a, p) => a + (+p.bora || 0), 0)) + ' बोरा<small>आज</small>'); }).join('') : '<div class="empty">मेसिन थपिएको छैन</div>') +
    (lvl() <= 2 ? '<a class="btn big green" href="#/machedit/new">➕ नयाँ मेसिन</a>' : '') + (lvl() <= 3 ? '<a class="btn grey" href="#/rep/prod_mach">📊 मेसिन अनुसार रिपोर्ट</a>' : ''),
});
R.machine = (id, q) => {
  const m = byId('machines', id); if (!m) return { title: 'मेसिन', html: '<div class="empty">भेटिएन</div>' };
  const [from, to] = getRange(q), ps = cnt('prods').filter(p => p.machine === id && inRange(p.date, from, to)).sort(byDate).reverse(), S1 = k => ps.reduce((a, p) => a + (+p[k] || 0), 0), sd = serviceDue(m);
  const ex = cnt('expenses').filter(e => e.machine === id && inRange(e.date, from, to)), cap = ps.filter(p => effOf(p) !== null);
  return {
    title: '⚙️ ' + esc(machName(id)),
    html: '<div class="card"><div class="lb">अहिलेको अवस्था</div>' + choice('status', Object.entries(MST).map(([k, x]) => ({ v: k, icon: x.ic, label: x.name })), m.status || 'run', 'three' + (lvl() > 3 ? ' lockd' : '')) +
      '<div class="kv"><span>क्षमता</span><b>' + (m.cap ? num(m.cap) + ' केजी / घण्टा' : '—') + '</b></div><div class="kv"><span>अन्तिम सर्भिस</span><b>' + bsLabel(m.lastService) + '</b></div>' + (sd ? '<div class="kv ' + (sd.left < 0 ? 'strong' : '') + '"><span>अर्को सर्भिस</span><b>' + bsLabel(sd.date) + '</b></div>' : '') + (lvl() <= 3 ? '<button class="btn blue" id="svc">🔧 आज सर्भिस भयो</button>' : '') + '</div>' +
      rangeBar(from, to, 'machine/' + id) + '<div class="stats"><div><span>उत्पादन (बोरा)</span><b>' + num(S1('bora')) + '</b></div><div><span>चलेको घण्टा</span><b>' + num(S1('hours')) + '</b></div><div><span>रोकिएको (मिनेट)</span><b>' + num(S1('down')) + '</b></div><div><span>खेर (केजी)</span><b>' + num(S1('waste') + S1('reject')) + '</b></div><div><span>बिजुली युनिट</span><b>' + num(S1('units')) + '</b></div><div><span>कार्यक्षमता</span><b>' + (cap.length ? num(cap.reduce((a, p) => a + effOf(p), 0) / cap.length) + '%' : '—') + '</b></div></div>' +
      '<a class="btn green" href="#/prod/new?machine=' + id + '">🏭 यो मेसिनको उत्पादन भर्ने</a><a class="btn grey" href="#/report/new?cat=maint&machine=' + id + '">🛠️ मेसिनको समस्या पठाउने</a>' +
      ps.slice(0, 20).map(p => listRow('#/prod/' + p.id, '', '<b>' + esc(itemName(p.item)) + '</b><small>' + bsLabel(p.date) + ' · ' + num(p.hours || 0) + ' घण्टा</small>', num(p.bora) + ' बोरा')).join('') +
      (ex.length && lvl() <= 3 ? '<h3>💸 यो मेसिनको खर्च — ' + money(ex.reduce((a, e) => a + e.amount, 0)) + '</h3>' + ex.map(e => listRow('#/expense/' + e.id, '', esc(xcatName(e.cat)) + '<small>' + bsLabel(e.date) + ' · ' + esc(e.desc || '') + '</small>', money(e.amount, false))).join('') : '') +
      (lvl() <= 2 ? '<a class="btn grey" href="#/machedit/' + id + '">✏️ मेसिनको विवरण</a>' : ''),
    after() {
      bindRange('machine/' + id); const si = $('input[name=status]'); if (si) si.onchange = () => { if (lvl() > 3) return; saveRec('machines', Object.assign(clone(byId('machines', id)), { status: si.value })); toast('✔ सेभ भयो'); };
      const b = $('#svc'); if (b) b.onclick = async () => { if (await ask('आज सर्भिस भयो भनेर राख्ने?', false)) { saveRec('machines', Object.assign(clone(byId('machines', id)), { lastService: BS.today() })); if (await ask('सर्भिसको खर्च पनि लेख्ने?', false)) go('#/expense/new?cat=x_maint&machine=' + id); else render(); } };
    },
  };
};
R.machedit = id => {
  const m = id !== 'new' ? byId('machines', id) : null, v = m || { name: '', no: '', status: 'run', active: true, lastService: BS.today() };
  return {
    title: m ? '✏️ ' + esc(m.name) : '➕ नयाँ मेसिन',
    html: '<form id="f" class="card" onsubmit="return false">' + txtIn('name', 'मेसिनको नाम', v.name) + txtIn('no', 'मेसिन नम्बर', v.no) + selIn('dept', '🏢 विभाग', deptOpts(), v.dept || 'u_prod') + numIn('cap', 'क्षमता (केजी प्रति घण्टा)', v.cap ? nd(v.cap) : '') + numIn('serviceDays', '🔧 कति दिनमा सर्भिस गर्ने', v.serviceDays ? nd(v.serviceDays) : '') + dateField('lastService', v.lastService && BS.valid(v.lastService) ? v.lastService : BS.today(), 'अन्तिम सर्भिस मिति') + txtIn('note', '📝 कैफियत', v.note) +
      '<label class="check"><input type="checkbox" name="active" ' + (v.active !== false ? 'checked' : '') + '> चालु (सूचीमा देखाउने)</label><button class="btn big green" id="save">💾 सेभ</button></form>',
    after() { $('#save').onclick = () => { const f = vals($('#f')); if (!f.name.trim()) { toast('नाम लेख्नुहोस्'); return; } saveRec('machines', Object.assign(m ? clone(m) : { id: 'm' + uid(), status: 'run', order: live('machines').length + 1 }, { name: f.name.trim(), no: f.no.trim(), dept: f.dept, cap: toNum(f.cap) || '', serviceDays: toNum(f.serviceDays) || '', lastService: f.lastService, note: f.note.trim(), active: f.active })); toast('✔ सेभ भयो'); history.back(); }; },
  };
};

/* ---------- expenses ---------- */
R.expense = (id, q) => {
  const old = id && id !== 'new' ? byId('expenses', id) : null;
  if (id && id !== 'new' && !old) return { title: 'खर्च', html: '<div class="empty">भेटिएन</div>' };
  const e = old || { date: q.date || BS.today(), cat: q.cat || '', desc: '', amount: '', mode: 'cash', to: '', dept: myDept(), item: '', machine: q.machine || '', bora: '', photos: [] };
  const cs = xcats(); if (e.cat && !cs.find(c => c.id === e.cat)) { const c = anyId('xcats', e.cat); if (c) cs.push(c); }
  const rs = live('msgs').filter(m => m.kind === 'restrict' && forMe(m) && (!m.due || m.due >= BS.today()));
  return {
    title: old ? '💸 खर्च' : '💸 खर्च लेख्ने',
    html: ro(old) + rs.map(m => '<a class="alert orange" href="#/msg/' + m.id + '">🚫 ' + esc(m.title) + '</a>').join('') + '<form id="f" class="card" onsubmit="return false">' + dateField('date', e.date, '📅 मिति') + '<div class="lb">के को खर्च?</div>' + choice('cat', cs.map(c => ({ v: c.id, label: esc(c.name) })), e.cat, 'two') +
      numIn('amount', '💵 रकम (रु.)', e.amount ? nd(e.amount) : '') + txtIn('desc', '📝 विवरण', e.desc) + txtIn('to', '👤 कसलाई दिएको', e.to) +
      choice('mode', [{ v: 'cash', label: '💵 नगद' }, { v: 'bank', label: '🏦 बैंक' }, { v: 'credit', label: '📒 उधारो' }], e.mode, 'three') +
      '<details class="more"' + (e.item || e.machine || e.bora ? ' open' : '') + '><summary>➕ विभाग, उत्पादन, मेसिन, बोरा</summary>' + selIn('dept', '🏢 विभाग', deptOpts(), e.dept) + selIn('item', '🏭 कुन उत्पादनको लागि?', opt0('सबैको साझा').concat(fgItems().map(i => ({ v: i.id, label: i.name }))), e.item) + selIn('machine', '⚙️ कुन मेसिन?', machOpts('—'), e.machine) + numIn('bora', 'बोरा संख्या (लागू भए)', e.bora ? nd(e.bora) : '') + '</details>' +
      photosField(e.photos) + draftBtns(old) + '</form>' + (old ? '<p class="help">✍️ ' + esc(e.by || '') + '</p>' + stBox('expenses', old) : ''),
    after() {
      bindPhotos(); const f = $('#f'); if (old && !canEdit(old)) { $$('input,select,button', f).forEach(x => x.disabled = true); return; }
      const save = async draft => {
        const v = vals(f), amt = r2(toNum(v.amount)); if (!v.cat) { toast('के को खर्च छान्नुहोस्'); return; } if (!(amt > 0)) { toast('रकम लेख्नुहोस्'); return; }
        const rec = Object.assign(old ? clone(old) : { id: 'e' + uid() }, { date: v.date, cat: v.cat, amount: amt, desc: v.desc.trim(), to: v.to.trim(), mode: v.mode, dept: v.dept, item: v.item, machine: v.machine, bora: toNum(v.bora) || '', photos: readPhotos() });
        if (!(await saveTx('expenses', rec, { draft }))) return; toast('✔ खर्च सेभ भयो'); go('#/expenses');
      };
      $('#save').onclick = () => save(false); const sd = $('#sdraft'); if (sd) sd.onclick = () => save(true);
      const d = $('#del'); if (d) d.onclick = async () => { if (await delTx('expenses', old.id)) history.back(); };
    },
  };
};
R.expenses = (a, q) => {
  const [from, to] = getRange(q), cf = q.cat || '';
  const mineOnly = r => lvl() < 4 || isMine(r), list = live('expenses').filter(e => inRange(e.date, from, to) && mineOnly(e) && (!cf || e.cat === cf)).sort(byDate).reverse(), ok = list.filter(e => !NOT_COUNTED.includes(stOf(e)));
  const td = BS.today(), { y, m } = BS.parse(td), T = (a, b) => cnt('expenses').filter(e => inRange(e.date, a, b) && mineOnly(e)).reduce((s, e) => s + e.amount, 0);
  const cat = {}; ok.forEach(e => { cat[e.cat] = (cat[e.cat] || 0) + e.amount; });
  return {
    title: '💸 खर्च',
    html: '<a class="btn big green" href="#/expense/new">➕ खर्च लेख्ने</a><div class="stats four"><div><span>आज</span><b>' + money(T(td, td), false) + '</b></div><div><span>७ दिन</span><b>' + money(T(BS.addDays(td, -6), td), false) + '</b></div><div><span>यो महिना</span><b>' + money(T(BS.monthStart(y, m), td), false) + '</b></div><div><span>यो आ.व.</span><b>' + money(T(BS.fyStart(BS.fyOf(td)), td), false) + '</b></div></div>' +
      rangeBar(from, to, 'expenses') + '<div class="card ctl">' + selIn('cf', 'खर्चको प्रकार', opt0('सबै').concat(xcats().map(c => ({ v: c.id, label: c.name }))), cf) + '</div>' +
      '<div class="amtbox"><span>' + nd(list.length) + ' खर्च</span><b>' + money(ok.reduce((s, e) => s + e.amount, 0)) + '</b></div>' + (Object.keys(cat).length > 1 ? '<div class="card">' + hbars(Object.entries(cat).sort((a, b) => b[1] - a[1]).map(([k, v]) => [xcatName(k), v]), v => money(v, false)) + '</div>' : '') +
      (list.length ? list.map(e => listRow('#/expense/' + e.id, (e.photos || []).length ? '📎' : '💸', '<b>' + esc(xcatName(e.cat)) + '</b><small>' + bsLabel(e.date) + ' · ' + esc([e.desc, e.to, e.machine ? machName(e.machine) : ''].filter(Boolean).join(' · ')) + '</small>', money(e.amount, false) + stMini(e))).join('') : '<div class="empty">खर्च छैन</div>') + (lvl() <= 3 ? '<a class="btn grey" href="#/rep/expense?from=' + from + '&to=' + to + '">📊 रिपोर्ट, PDF, Excel</a>' : ''),
    after() { bindRange('expenses', cf ? '&cat=' + cf : ''); $('select[name=cf]').onchange = e => go('#/expenses?from=' + from + '&to=' + to + (e.target.value ? '&cat=' + e.target.value : '')); },
  };
};

/* ---------- cost per Bora ---------- */
R.costing = (a, q) => {
  const [from, to] = getRange(q), c = costing(from, to), P = profitOf(from, to), rows = c.list;
  const line = (b, n) => '<tr><td>' + n + '</td>' + rows.map(r => '<td class="n">' + num(r.bora ? r[b] / r.bora : 0) + '</td>').join('') + '</tr>';
  return {
    title: '🧮 प्रति बोरा लागत',
    html: rangeBar(from, to, 'costing') + (rows.length ? '<div class="report"><table class="tbl"><thead><tr><th>रु. प्रति बोरा</th>' + rows.map(r => '<th class="n">' + esc(r.it.name) + '</th>').join('') + '</tr></thead><tbody>' + Object.entries(BUCKETS).map(([b, n]) => line(b, n)).join('') +
        '<tr class="tot"><td>लागत प्रति बोरा</td>' + rows.map(r => '<td class="n">' + money(r.perBora, false) + '</td>').join('') + '</tr><tr><td>लागत प्रति केजी</td>' + rows.map(r => '<td class="n">' + num(r.perKg) + '</td>').join('') + '</tr><tr><td>बिक्री दर प्रति बोरा</td>' + rows.map(r => '<td class="n">' + (r.sale ? money(r.sale, false) : '—') + '</td>').join('') + '</tr>' +
        '<tr class="tot"><td>नाफा प्रति बोरा</td>' + rows.map(r => '<td class="n ' + (r.profit < 0 ? 'neg' : 'pos') + '">' + (r.sale ? money(r.profit, false) : '—') + '</td>').join('') + '</tr><tr><td>बनेको बोरा</td>' + rows.map(r => '<td class="n">' + num(r.bora) + '</td>').join('') + '</tr></tbody></table></div>' : '<div class="empty">यो मितिमा उत्पादन छैन</div>') +
      rows.filter(r => r.noRate.length).map(r => '<div class="alert orange">⚠️ ' + esc(r.it.name) + ': ' + r.noRate.map(i => esc(itemName(i))).join(', ') + ' को दर छैन — लागत कम देखिन्छ। खरिद वा खरिद दर राख्नुहोस्।</div>').join('') +
      '<div class="card"><div class="lb">जम्मा</div>' + Object.entries(BUCKETS).map(([b, n]) => '<div class="kv"><span>' + n + '</span><b>' + money(c.tot[b]) + '</b></div>').join('') + '<div class="kv strong"><span>जम्मा उत्पादन खर्च</span><b>' + money(c.tot.total) + '</b></div><div class="kv"><span>बिक्री</span><b>' + money(P.s.net) + '</b></div>' + (P.s.otherCost ? '<div class="kv"><span>सिधै बेचेको कच्चा पदार्थको लागत</span><b>' + money(P.s.otherCost) + '</b></div>' : '') + '<div class="kv strong"><span>अनुमानित नाफा</span><b class="' + (P.profit < 0 ? 'neg' : 'pos') + '">' + money(P.profit) + '</b></div><p class="help">अनुमानित नाफा = बिक्री − जम्मा उत्पादन खर्च। नबिकेको स्टकको खर्च पनि यसमा पर्छ। बिकेको बोराको मात्र नाफा: <b>' + money(P.margin) + '</b></p></div>' +
      '<h3>⚙️ लागतको सूत्र (उत्पादन अनुसार फरक)</h3>' + fgItems().map(i => listRow('#/formula/' + i.id, '🧮', '<b>' + esc(i.name) + '</b><small>१ बोरा = ' + num(i.boraKg) + ' केजी' + Object.entries(i.formula || {}).filter(([, f]) => f.m && f.m !== 'actual').map(([b, f]) => ' · ' + BUCKETS[b] + ': ' + (f.m === 'off' ? 'नजोड्ने' : money(f.r) + (f.m === 'kg' ? '/केजी' : '/बोरा'))).join('') + '</small>', '')).join('') +
      '<form class="card" id="lm" onsubmit="return false"><div class="lb">👷 ज्याला लागतमा कसरी जोड्ने?</div>' + choice('labourMode', [{ v: 'paid', label: 'दिएको रकम<small>(तलब, एडभान्स दिएको दिन)</small>' }, { v: 'earned', label: 'काम गरेको कमाइ<small>(हाजिरी अनुसार हरेक दिन)</small>' }], S.settings.labourMode, 'two') + '</form><a class="btn blue" href="#/rep/costing?from=' + from + '&to=' + to + '">📊 PDF / Excel रिपोर्ट</a>',
    after() { bindRange('costing'); $('#lm input').onchange = e => { S.settings.labourMode = e.target.value; pushSettings(); persist(); render(); }; },
  };
};
R.formula = id => {
  const it = byId('items', id); if (!it) return { title: '', html: '' }; const f0 = it.formula || {};
  return {
    title: '🧮 ' + esc(it.name) + ' को सूत्र',
    html: '<form id="f" class="card" onsubmit="return false"><div class="row2">' + numIn('boraKg', '१ बोरामा कति केजी', nd(it.boraKg || 50)) + numIn('saleRate', 'बिक्री दर प्रति बोरा', it.saleRate ? nd(it.saleRate) : '') + '</div>' +
      Object.entries(BUCKETS).map(([b, n]) => '<div class="frow"><div class="lb">' + n + '</div><div class="row2">' + '<select class="inp" name="m_' + b + '">' + Object.entries(METHODS).map(([k, x]) => '<option value="' + k + '"' + (((f0[b] || {}).m || 'actual') === k ? ' selected' : '') + '>' + x + '</option>').join('') + '</select><input class="inp num" name="r_' + b + '" inputmode="decimal" placeholder="दर" value="' + esc((f0[b] || {}).r ? nd(f0[b].r) : '') + '"></div></div>').join('') +
      '<p class="help">वास्तविक खर्च = लेखिएका खर्च र खरिदबाट आफैं निस्कन्छ। तोकिएको दर राखे त्यही दर बोरा/केजीले गुणन हुन्छ। बोराको तौल फेर्दा पुराना उत्पादनको बोरा बदलिँदैन।</p><button class="btn big green" id="save">💾 सेभ</button></form>',
    after() { const f = $('#f'), sh = () => Object.keys(BUCKETS).forEach(b => { f['r_' + b].style.visibility = ['bora', 'kg'].includes(f['m_' + b].value) ? '' : 'hidden'; }); f.onchange = sh; sh(); $('#save').onclick = () => { const v = vals(f), fm = {}; Object.keys(BUCKETS).forEach(b => { fm[b] = { m: v['m_' + b], r: toNum(v['r_' + b]) }; }); if (!(toNum(v.boraKg) > 0)) { toast('बोराको तौल लेख्नुहोस्'); return; } saveRec('items', Object.assign(clone(it), { boraKg: toNum(v.boraKg), saleRate: toNum(v.saleRate) || '', formula: fm })); toast('✔ सेभ भयो'); history.back(); }; },
  };
};

/* ---------- sales ---------- */
R.sales = (a, q) => {
  const [from, to] = getRange(q), s = salesOf(from, to), due = customers().map(p => ({ p, b: partyBalance(p.id) })).filter(x => x.b > 0.5).sort((a, b) => b.b - a.b), st = {};
  const ch = cnt('chalans').filter(c => inRange(c.date, from, to)).sort(byDate).reverse(), g = c => (st[c.party] = st[c.party] || payStatus(c.party))[c.id] || {};
  return {
    title: '💰 बिक्री',
    html: rangeBar(from, to, 'sales') + '<div class="stats"><div><span>बिक्री</span><b>' + money(s.net, false) + '</b></div><div><span>छुट</span><b>' + money(s.disc, false) + '</b></div><div><span>उठ्न बाँकी (सबै)</span><b>' + money(due.reduce((a, x) => a + x.b, 0), false) + '</b></div></div>' +
      qtyCards(ch) + (Object.keys(s.amt).length ? '<div class="card">' + hbars(Object.keys(s.amt).map(i => [itemName(i) + ' · ' + num(s.qty[i]) + ' ' + itemUnit(i), s.amt[i]]).sort((a, b) => b[1] - a[1]), v => money(v, false)) + '</div>' : '') +
      '<div class="row2"><a class="btn green" href="#/chalan/new">🧾 बिक्री / चलान</a><a class="btn blue" href="#/pay/new">💰 रकम प्राप्त</a><a class="btn grey" href="#/rsales?from=' + from + '&to=' + to + '">🏪 ग्राहक अनुसार</a><a class="btn grey" href="#/parties">📒 खाता</a></div>' +
      '<h3>🧾 चलान र भुक्तानी अवस्था</h3>' + (ch.length ? ch.map(c => listRow('#/chview/' + c.id, chalanNo(c), '<b>' + esc(partyName(c.party)) + '</b><small>' + bsLabel(c.date) + ' · ' + esc(linesText(c.lines)) + '</small>', unitTotals(c.lines) + '<small>रु. ' + money(c.total, false) + '</small>' + (PAYST[g(c).st] || ''))).join('') : '<div class="empty">बिक्री छैन</div>') +
      (due.length ? '<h3>📒 उठ्न बाँकी</h3>' + due.map(x => listRow('#/party/' + x.p.id, '', esc(x.p.name), '<span class="neg">' + money(x.b, false) + '</span>')).join('') : ''),
    after() { bindRange('sales'); },
  };
};

/* ---------- raw material hub ---------- */
R.raw = () => {
  const rows = rawItems(), low = lowStock().filter(i => !isFG(i));
  return {
    title: '🌽 कच्चा पदार्थ',
    html: '<a class="btn big green" href="#/purchase/new">📥 खरिद / आयात लेख्ने</a>' + (low.length ? '<div class="alert orange">🛒 मगाउनुपर्ने: ' + low.map(i => esc(i.name)).join(', ') + '</div>' : '') +
      '<div class="report"><table class="tbl"><thead><tr><th>सामान</th><th class="n">स्टक</th><th class="n">लागत / एकाइ</th><th class="n">मूल्य</th></tr></thead><tbody>' + rows.map(i => { const s = stockOf(i.id), c = itemCost(i.id); return '<tr class="tap" onclick="go(\'#/item/' + i.id + '\')"><td>' + esc(i.name) + '</td><td class="n">' + num(s) + ' ' + esc(i.unit) + '</td><td class="n">' + money(c, false) + '</td><td class="n">' + money(s * c, false) + '</td></tr>'; }).join('') + '</tbody></table></div>' +
      '<div class="row2"><a class="btn grey" href="#/purchases">📋 खरिद सूची</a><a class="btn grey" href="#/rep/import">🌍 आयात खर्च</a><a class="btn grey" href="#/rep/supplier">🚚 सप्लायर बाँकी</a><a class="btn grey" href="#/items">⚙️ सामानहरू</a></div>',
  };
};
ACC.raw = 3;

/* ---------- departments, warehouses, branches, expense kinds ---------- */
const UT = { dept: '🏢 विभाग', wh: '🏬 गोदाम', branch: '🏭 कारखाना शाखा' };
R.masters = () => {
  const list = (col, rows, extra) => rows.map(r => '<button class="lrow ed ' + (r.active === false ? 'off' : '') + '" data-c="' + col + '" data-id="' + r.id + '"><span class="nm"><b>' + esc(r.name) + '</b>' + (extra ? '<small>' + extra(r) + '</small>' : '') + '</span><span class="rt">✏️</span></button>').join('');
  return {
    title: '🗂️ विभाग, गोदाम, खर्चका प्रकार',
    html: Object.entries(UT).map(([t, n]) => '<h3>' + n + '</h3>' + list('units', live('units').filter(u => u.type === t).sort(sortOrder)) + '<button class="btn grey ed" data-c="units" data-t="' + t + '">➕ थप्ने</button>').join('') + '<h3>💸 खर्चका प्रकार</h3>' + list('xcats', live('xcats').sort(sortOrder), x => 'लागतमा: ' + BUCKETS[x.bucket]) + '<button class="btn grey ed" data-c="xcats">➕ थप्ने</button>',
    after() {
      $$('.ed').forEach(b => b.onclick = () => {
        const col = b.dataset.c, r = b.dataset.id ? byId(col, b.dataset.id) : null;
        const m = modal('<form id="mf" onsubmit="return false"><h3>' + (r ? '✏️' : '➕') + ' ' + (col === 'xcats' ? 'खर्चको प्रकार' : UT[r ? r.type : b.dataset.t]) + '</h3>' + txtIn('name', 'नाम', r ? r.name : '') + (col === 'xcats' ? selIn('bucket', 'प्रति बोरा लागतमा कहाँ जोड्ने?', Object.entries(BUCKETS).filter(([k]) => k !== 'raw').map(([k, n]) => ({ v: k, label: n })), r ? r.bucket : 'other') : '') + '<label class="check"><input type="checkbox" name="active" ' + (!r || r.active !== false ? 'checked' : '') + '> चालु</label><button class="btn green" id="mok">💾 सेभ</button></form>');
        $('#mok').onclick = () => { const v = vals($('#mf', m)); if (!v.name.trim()) { toast('नाम लेख्नुहोस्'); return; } saveRec(col, Object.assign(r ? clone(r) : { id: (col === 'xcats' ? 'x' : 'u') + uid(), order: live(col).length + 1 }, { name: v.name.trim(), active: v.active }, col === 'xcats' ? { bucket: v.bucket } : r ? {} : { type: b.dataset.t })); closeModal(); render(); };
      });
    },
  };
};
