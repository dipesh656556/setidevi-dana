'use strict';
/* ========== SMPC for all — farmer login, branch katti edits, BOD report, built-in assistant ==========
 * farmer login id = '88' + centre digit + 5-digit milk no (so the normal phone/PIN login works; the PIN is given by the office)
 * fv   : one slim record per farmer (own milk / payment / loan / saving) — readable only by that farmer and top level
 * pup  : branch manager's edits on a period sheet (loan katti, monthly saving, optional saving) — overlay on the office sheet
 * bodr : summary for the Board (BOD) — read only; BOD may only send instructions
 */
LV.mem = 4; LV.bod = 4;
const isMem = () => cloud().role === 'mem', isBod = () => cloud().role === 'bod';
const MEM_OK = ['home', 'myacct', 'inbox', 'msg', 'msgnew', 'notices', 'settings', 'cloud', 'menu', 'help'];
const BOD_OK = ['home', 'bodrep', 'inbox', 'msg', 'msgnew', 'notices', 'settings', 'cloud', 'menu', 'help'];
const memPhone = (br, no) => { const k = Object.keys(MEMBR).find(x => MEMBR[x] === br); return k ? '88' + k + String(+no || 0).padStart(5, '0') : ''; };
const memOfPhone = ph => { ph = String(ph || ''); return /^88\d{6}$/.test(ph) ? { br: MEMBR[+ph[2]] || '', no: +ph.slice(3) } : null; };
ACC.fadm = 1; ACC.pered = 3; ACC.bodrep = 4; ACC.myacct = 4; ACC.help = 4;
const fvMine = () => live('fv').find(r => r.ph === cloud().phone);
const nowIso = () => new Date().toISOString();
const putRec = (col, rec) => { rec.u = nowIso(); rec.by = me(); rec.uid = rec.uid || myId(); const i = S[col].findIndex(r => r.id === rec.id); if (i >= 0) S[col][i] = rec; else S[col].push(rec); S.dirty[col + ':' + rec.id] = 1; };

/* ---------- admin: build farmer records + logins ---------- */
function fvBuild() {
  const loanP = perPeriods('loan', ''), msP = perPeriods('msave', ''), mpP = perPeriods('milkpay', ''); let n = 0;
  memAll().forEach(m => {
    const ph = memPhone(m.br, m.fno); if (!ph) return;
    const mon = [...new Set((m.d || []).map(r => +String(r[0]).slice(0, 2)))].map(mo => [mo, monTot(m, mo)]);
    const loan = loanP.map(p => { const rr = ((perRec('loan', p, m.br) || {}).rows || []).filter(r => +r[1] === +m.fno); return rr.length ? [p, sumc(rr, 2), sumc(rr, 3), sumc(rr, 4), sumc(rr, 5)] : null; }).filter(Boolean);
    const ms = msP.map(p => { const rr = ((perRec('msave', p, m.br) || {}).rows || []).filter(r => +r[0] === +m.fno); return rr.length ? [p, sumc(rr, 3)] : null; }).filter(Boolean);
    const mp = mpP.map(p => { const rr = ((perRec('milkpay', p, m.br) || {}).rows || []).filter(r => +r[0] === +m.fno); return rr.length ? [p, sumc(rr, 2), (rr[0] || [])[4], sumc(rr, 6), sumc(rr, 7), sumc(rr, 8), sumc(rr, 9), sumc(rr, 10), sumc(rr, 11)] : null; }).filter(Boolean);
    const rec = { id: 'fv_' + ph, ph, br: m.br, no: m.fno, name: m.name, mon, d: (m.d || []).slice(-45), loan, ms, mp, ds: dsAll(m.br).filter(x => +x.no === +m.fno).map(x => [x.date, x.item, x.qty, x.amt, x.per || '']) }, old = anyId('fv', rec.id);
    if (old && JSON.stringify(Object.assign({}, old, { u: 0, by: 0, uid: 0, upd: 0 })) === JSON.stringify(Object.assign({}, rec, { u: 0, by: 0, uid: 0, upd: 0 }))) return;
    rec.upd = nowIso(); if (old) rec.uid = old.uid; putRec('fv', rec); n++;
  });
  persist(); return n;
}
R.fadm = (a, q) => {
  const brs = branches().filter(b => b.id !== 'main' && b.type === 'center'), br = q.b || (brs[0] || {}).id || '', l = memAll().filter(m => m.br === br).sort((x, y) => (+x.fno || 0) - (+y.fno || 0));
  return {
    title: '🧑‍🌾 कृषक लगइन',
    html: '<div class="card"><p class="help">कृषकको लगइन = <b>शाखा + दूध नम्बर + PIN</b>। PIN कार्यालयले दिन्छ। पहिले "कृषक खाता अपडेट" थिचेर हरेक कृषकको आफ्नै हिसाब तयार गर्नुहोस् (सदस्य, दूध, ऋण, बचत)।</p>' +
      '<button class="btn big green" id="fvb">🔄 कृषक खाता अपडेट (' + nd(memAll().length) + ' कृषक)</button></div>' +
      '<div class="card ctl"><form onsubmit="return false">' + selIn('b', '🏪 शाखा', brs.map(b => ({ v: b.id, label: b.name })), br) + '</form></div>' +
      '<div class="acts"><button class="btn blue" id="bulk">🔑 यो शाखाका सबैको लगइन बनाउने (अनियमित PIN) + Excel</button></div>' +
      '<div class="report">' + l.slice(0, 200).map(m => listRow('#/memv/' + m.id, esc(m.fno), '<b>' + esc(m.name) + '</b><small>लगइन आइडी ' + nd(memPhone(m.br, m.fno)) + '</small>', '<button class="btn grey mk" data-n="' + m.fno + '">PIN</button>')).join('') + '</div>',
    after() {
      const f = document.querySelector('.ctl form'); f.elements.b.onchange = () => go('#/fadm?b=' + f.elements.b.value);
      $('#fvb').onclick = () => { const n = fvBuild(); toast('✔ ' + nd(n) + ' कृषकको खाता तयार / अपडेट'); cloudSync(true); };
      const mkUser = async (m, pin) => { const r = await cloudCall({ action: 'setuser', target: memPhone(m.br, m.fno), name: m.name, role: 'mem', dept: '', pin, active: true }); return r; };
      document.querySelectorAll('.mk').forEach(b => b.onclick = e => {
        e.preventDefault(); e.stopPropagation(); const m = l.find(x => String(x.fno) === b.dataset.n); if (!m) return;
        const md = modal('<form onsubmit="return false"><h3>🔑 ' + esc(m.name) + '</h3><p class="help">लगइन आइडी ' + nd(memPhone(m.br, m.fno)) + '</p>' + fld('🔢 PIN (४–६ अंक)', '<input class="inp num pin" name="pin" inputmode="numeric" maxlength="6" value="' + String(1000 + Math.floor(Math.random() * 9000)) + '">') + '<button class="btn big green" id="pok">✔ बनाउने</button></form>');
        $('#pok').onclick = async () => { try { const r = await mkUser(m, cleanDigits(vals(md).pin)); toast(r.ok ? '✔ तयार' : '⚠️ ' + (ERR[r.error] || r.error)); if (r.ok) closeModal(); } catch (e) { toast('⚠️ जडान हुन सकेन'); } };
      });
      $('#bulk').onclick = async () => {
        if (!confirm('यो शाखाका ' + l.length + ' कृषकको लगइन बनाउने? (जडान नभएका मात्र नयाँ बन्छन्, भएकाको PIN फेरिँदैन)')) return;
        const out = []; let ok = 0, ex = 0;
        for (const m of l) { const pin = String(1000 + Math.floor(Math.random() * 9000)); try { const r = await mkUser(m, pin); if (r.ok) { ok++; out.push([nd(m.fno), m.name, memPhone(m.br, m.fno), pin]); } else ex++; } catch (e) { ex++; } $('#bulk').textContent = '⏳ ' + (ok + ex) + '/' + l.length; }
        toast('✔ ' + nd(ok) + ' बने · ' + nd(ex) + ' बनेनन्');
        if (out.length) exportXlsx({ title: 'कृषक लगइन — ' + brName(br), sub: 'शाखा + दूध नम्बर + PIN', table: { cols: [{ h: 'दूध नं' }, { h: 'कृषक' }, { h: 'लगइन आइडी' }, { h: 'PIN' }], rows: out, foot: [] } }, 'krishak_login_' + br);
      };
    },
  };
};

/* ---------- farmer screens ---------- */
const mlast = a => a[a.length - 1];
function memHome(head, alerts) {
  const f = fvMine(), mo = f && f.mon.length ? mlast(f.mon) : null, mp = f && f.mp.length ? mlast(f.mp) : null, ln = f && f.loan.length ? mlast(f.loan) : null;
  return { title: 'SMPC for all', html: head + alerts + (f ? '<div class="card"><b>🧑‍🌾 ' + esc(f.name) + '</b><br><small>दूध नं. ' + nd(f.no) + ' · ' + esc(brName(f.br)) + '</small></div>' +
    '<div class="kpis">' + kpi(mo ? monName(mo[0]) + ' को दूध (लि.)' : 'दूध', mo ? num(mo[1]) : '—', '', '#/myacct?t=milk', 'hero') + kpi('पछिल्लो खुद भुक्तानी', mp ? f0(mp[8]) : '—', mp ? perLabel(mp[0]) : '', '#/myacct?t=pay') + kpi('बाँकी ऋण', ln ? f0(Math.max(0, ln[1] - Math.max(0, ln[4] - ln[2] - ln[3]))) : '०', ln ? perLabel(ln[0]) : '', '#/myacct?t=loan') + kpi('मासिक बचत कट्टी', f.ms.length ? f0(mlast(f.ms)[1]) : '—', f.ms.length ? perLabel(mlast(f.ms)[0]) : '', '#/myacct?t=save') + '</div>' +
    '<div class="row2"><a class="btn big green" href="#/myacct">📒 मेरो खाता</a><a class="btn big blue" href="#/msgnew">🙋 कार्यालयलाई सन्देश</a></div>'
    : '<div class="card">तपाईंको खाता अहिले तयार भएको छैन। इन्टरनेट भएको बेला ☁️ सिंक गर्नुहोस् वा कार्यालयमा सोध्नुहोस्।</div>') + '<a class="btn grey" href="#/help">🤖 सहायक — प्रश्न सोध्नुहोस्</a>' };
}
R.myacct = (a, q) => {
  const f = fvMine(); if (!f) return { title: '📒 मेरो खाता', html: '<div class="card">खाता तयार भएको छैन।</div>' };
  const t = ['milk', 'pay', 'loan', 'save', 'dana'].includes(q.t) ? q.t : 'milk', tab = (k, n) => '<a class="chip' + (k === t ? ' on' : '') + '" href="#/myacct?t=' + k + '">' + n + '</a>', th = h => '<tr>' + h.map((x, i) => '<th' + (i ? ' class="n"' : '') + '>' + x + '</th>').join('') + '</tr>', tr = r => '<tr>' + r.map((x, i) => '<td' + (i ? ' class="n"' : '') + '>' + x + '</td>').join('') + '</tr>';
  let body = '';
  if (t === 'milk') body = '<h3>📅 महिना अनुसार दूध</h3><div class="report"><table class="tbl"><thead>' + th(['महिना', 'लिटर']) + '</thead><tbody>' + f.mon.map(m => tr([monName(m[0]), num(m[1])])).join('') + '</tbody></table></div>' +
    '<h3>🥛 पछिल्लो दैनिक दूध</h3><div class="report"><table class="tbl"><thead>' + th(['मिति', 'बिहान', 'साँझ', 'फ्याट', 'SNF']) + '</thead><tbody>' + f.d.slice().reverse().map(r => tr([nd(String(r[0]).replace('-', '/')), num(r[1]), num(r[2]), r[3] == null ? '—' : num(r[3]), r[4] == null ? '—' : num(r[4])])).join('') + '</tbody></table></div>';
  if (t === 'pay') body = '<h3>💰 १५ दिने भुक्तानी</h3><div class="report"><table class="tbl"><thead>' + th(['अवधि', 'लि.', 'दूध रकम', 'चाडपर्व', 'बचत', 'ऋण कट्टी', 'अन्य', 'खुद']) + '</thead><tbody>' + f.mp.map(r => tr([perLabel(r[0]), num(r[1]), f0(r[3]), f0(r[4]), f0(r[5]), f0(r[6]), f0(r[7]), '<b>' + f0(r[8]) + '</b>'])).join('') + '</tbody></table></div>';
  if (t === 'loan') body = '<h3>🏦 ऋण विवरण</h3><div class="report"><table class="tbl"><thead>' + th(['अवधि', 'सुरु बाँकी', 'ब्याज', 'असुली', 'बाँकी']) + '</thead><tbody>' + f.loan.map(r => tr([perLabel(r[0]), f0(r[1]), f0(r[2] + r[3]), f0(r[4]), '<b>' + f0(Math.max(0, r[1] - Math.max(0, r[4] - r[2] - r[3]))) + '</b>'])).join('') + '</tbody></table></div>' + (f.loan.length ? '' : '<div class="card">तपाईंको ऋण छैन।</div>');
  if (t === 'save') body = '<h3>💰 मासिक बचत कट्टी</h3><div class="report"><table class="tbl"><thead>' + th(['अवधि', 'रकम']) + '</thead><tbody>' + f.ms.map(r => tr([perLabel(r[0]), f0(r[1])])).join('') + '</tbody></table></div><p class="muted">बचत जम्मा रकम (कुल मौज्दात) कार्यालयको FINMAN अनुसार हुन्छ।</p>';
  if (t === 'dana') body = '<h3>🌾 दाना / पिठो / धुतो / पिना</h3><div class="report"><table class="tbl"><thead>' + th(['मिति', 'सामान', 'रकम', 'स्थिति']) + '</thead><tbody>' + (f.ds || []).map(r => tr([nd(String(r[0]).replace(/-/g, '/')), (DSITEM[r[1]] || r[1]) + ' ' + (r[2] ? num(r[2]) : ''), f0(r[3]), r[4] ? '✔ कट्टी भयो' : '⏳ बाँकी'])).join('') + '</tbody></table></div>';
  return { title: '📒 मेरो खाता', html: '<div class="card"><b>' + esc(f.name) + '</b> <small>दूध नं. ' + nd(f.no) + '</small></div><div class="chips">' + tab('milk', '🥛 दूध') + tab('pay', '💰 भुक्तानी') + tab('loan', '🏦 ऋण') + tab('save', '🏧 बचत') + tab('dana', '🌾 दाना') + '</div>' + body + '<p class="muted">अन्तिम अपडेट: ' + esc(String(f.upd || '').slice(0, 10)) + '</p>' };
};

/* ---------- branch manager: katti edit (overlay) ---------- */
const puOf = (kind, per, br) => (S.pup || []).find(x => x.id === 'pu_' + kind + '_' + per + '_' + br && !x.del);
const EDIDX = { loan: 5, msave: 3, bsave: 3 };
R.pered = (a, q) => {
  const mine = myBranch(), brs = branches().filter(b => b.id !== 'main' && b.type === 'center'), br = mine || q.b || (brs[0] || {}).id || '', kind = ['loan', 'msave', 'osave'].includes(q.k) ? q.k : 'loan';
  const pers = perPeriods(kind === 'osave' ? 'msave' : kind, br), per = pers.includes(q.p) ? q.p : pers[0];
  const head = '<div class="card ctl"><form onsubmit="return false">' + (mine ? '' : selIn('b', '🏪 शाखा', brs.map(b => ({ v: b.id, label: b.name })), br)) + selIn('p', '📅 अवधि', pers.map(p => ({ v: p, label: perLabel(p) })), per) + '</form></div>' +
    '<div class="chips">' + [['loan', '🏦 ऋण कट्टी'], ['msave', '💰 मासिक बचत'], ['osave', '🎉 ऐच्छिक / अन्य बचत']].map(k => '<a class="chip' + (k[0] === kind ? ' on' : '') + '" href="#/pered?k=' + k[0] + '&b=' + br + '&p=' + (per || '') + '">' + k[1] + '</a>').join('') + '</div>';
  const wire = () => { const f = document.querySelector('.ctl form'); f.elements.p.onchange = () => go('#/pered?k=' + kind + '&b=' + (f.elements.b ? f.elements.b.value : br) + '&p=' + f.elements.p.value); if (f.elements.b) f.elements.b.onchange = () => go('#/pered?k=' + kind + '&b=' + f.elements.b.value); };
  if (!per) return { title: '✏️ कट्टी सुधार', html: head + '<div class="card">अवधि भेटिएन।</div>', after: wire };
  const pu = puOf(kind, per, br) || { id: 'pu_' + kind + '_' + per + '_' + br, kind, per, br, branch: br, ed: {}, add: [] };
  const info = kind === 'osave' ? '' : '<p class="help">कार्यालयले दिएको ' + (kind === 'loan' ? 'ऋण कट्टी' : 'मासिक बचत') + ' यहाँ सुधार्न सकिन्छ। सुधारेपछि जम्मा र बाँकी ऋण आफैं हिसाब हुन्छ, र कार्यालयको रिपोर्टमा पनि सरिन्छ।</p>';
  let rec0 = null; if (kind !== 'osave') { rec0 = perAll().find(r => r.kind === kind && r.per === per && r.br === br); if (!rec0) return { title: '✏️ कट्टी सुधार', html: head + '<div class="card">यो अवधिको हिसाब आएको छैन।</div>', after: wire }; }
  const bk = '<button class="btn big green" id="sv">💾 सुरक्षित गर्ने</button> <a class="btn blue" href="#/per?b=' + br + '&k=' + kind + '&p=' + per + '">🖨️ हेर्ने / प्रिन्ट / Excel</a>';
  if (kind === 'osave') {
    const rows = pu.add || [];
    return { title: '✏️ ऐच्छिक / अन्य बचत', html: head + '<p class="help">ऐच्छिक बचत गर्ने सदस्य र रकम थप्नुहोस् (दूध नं., रकम)।</p><div class="card"><form id="af" onsubmit="return false"><div class="row2">' + numIn('no', 'दूध नं.', '') + numIn('amt', 'रकम (रु.)', '') + '</div><button class="btn green" id="ad">➕ थप्ने</button></form></div>' +
      '<div class="report"><table class="tbl"><thead><tr><th>दूध नं</th><th>सदस्य</th><th class="n">रकम</th><th></th></tr></thead><tbody>' + rows.map((r, i) => '<tr><td>' + nd(r[0]) + '</td><td>' + esc(perName(br, r[0])) + '</td><td class="n">' + f0(r[2]) + '</td><td><button class="btn grey rm" data-i="' + i + '">✖</button></td></tr>').join('') + '<tr><td colspan="2"><b>जम्मा</b></td><td class="n"><b>' + f0(sumc(rows, 2)) + '</b></td><td></td></tr></tbody></table></div>' + bk,
      after() { wire(); const save = () => { pu.u = 0; putRec('pup', pu); persist(); render(); };
        $('#ad').onclick = () => { const v = vals($('#af')), no = toNum(v.no), amt = toNum(v.amt); if (!no || !amt) { toast('दूध नं. र रकम लेख्नुहोस्'); return; } pu.add = (pu.add || []).concat([[no, perName(br, no), amt]]); save(); };
        document.querySelectorAll('.rm').forEach(b => b.onclick = () => { pu.add.splice(+b.dataset.i, 1); save(); });
        $('#sv').onclick = () => { toast('✔ सुरक्षित भयो'); }; } };
  }
  const idx = EDIDX[kind], rows = rec0.rows, val = (r, i) => pu.ed && pu.ed[i] !== undefined ? pu.ed[i] : r[idx];
  const calc = () => { let t = 0, rem = 0; rows.forEach((r, i) => { const el = document.querySelector('[data-r="' + i + '"]'), v = +toNum(el ? el.value : val(r, i)) || 0; t += v; if (kind === 'loan') { const b = Math.max(0, (+r[2] || 0) - Math.max(0, v - (+r[3] || 0) - (+r[4] || 0))); rem += b; const c = document.querySelector('[data-b="' + i + '"]'); if (c) c.textContent = f0(b); } }); const T = $('#tt'), R2 = $('#tr'); if (T) T.textContent = f0(t); if (R2) R2.textContent = f0(rem); };
  return {
    title: '✏️ ' + (kind === 'loan' ? 'ऋण कट्टी' : 'मासिक बचत') + ' सुधार', html: head + info +
      '<div class="report"><table class="tbl"><thead><tr><th>दूध नं</th><th>सदस्य</th>' + (kind === 'loan' ? '<th class="n">सुरु बाँकी</th><th class="n">ब्याज</th>' : '') + '<th class="n">' + (kind === 'loan' ? 'ऋण कट्टी' : 'रकम') + '</th>' + (kind === 'loan' ? '<th class="n">पछि बाँकी</th>' : '') + '</tr></thead><tbody>' +
      rows.map((r, i) => { const no = kind === 'loan' ? r[1] : r[0]; return '<tr><td>' + nd(no) + '</td><td>' + esc(perName(br, no)) + '</td>' + (kind === 'loan' ? '<td class="n">' + f0(r[2]) + '</td><td class="n">' + f0((+r[3] || 0) + (+r[4] || 0)) + '</td>' : '') + '<td class="n"><input class="inp num" style="width:90px" inputmode="decimal" data-r="' + i + '" value="' + esc(val(r, i)) + '"></td>' + (kind === 'loan' ? '<td class="n" data-b="' + i + '"></td>' : '') + '</tr>'; }).join('') +
      '<tr><td colspan="2"><b>जम्मा</b></td>' + (kind === 'loan' ? '<td></td><td></td>' : '') + '<td class="n"><b id="tt"></b></td>' + (kind === 'loan' ? '<td class="n"><b id="tr"></b></td>' : '') + '</tr></tbody></table></div>' + bk,
    after() { wire(); calc(); document.querySelectorAll('[data-r]').forEach(el => el.oninput = calc);
      $('#sv').onclick = () => { pu.ed = {}; document.querySelectorAll('[data-r]').forEach(el => { const i = +el.dataset.r, v = +toNum(el.value) || 0; if (v !== (+rows[i][idx] || 0)) pu.ed[i] = v; }); putRec('pup', pu); persist(); toast('✔ सुरक्षित भयो — कार्यालयमा सिंक हुन्छ'); cloudSync(); }; },
  };
};

/* ---------- BOD ---------- */
function bodPublish() {
  const per = perPeriods('milkpay', '')[0]; if (!per) return 0;
  const brs = branches().filter(b => b.id !== 'main' && b.type === 'center'), lp = perPeriods('loan', '')[0] || '';
  const g = (k, p, b) => { const r = perRec(k, p, b); return r ? r.rows : []; }, rem = r => Math.max(0, (+r[2] || 0) - Math.max(0, (+r[5] || 0) - (+r[3] || 0) - (+r[4] || 0)));
  const rows = brs.map(b => { const m = g('milkpay', per, b.id), l = g('loan', lp, b.id), s = g('msave', per, b.id); return [b.name, m.length, sumc(m, 2), sumc(m, 6), sumc(m, 9), sumc(m, 8) + sumc(s, 3), sumc(m, 11), l.reduce((t, r) => t + rem(r), 0)]; });
  const tot = rows.reduce((t, r) => r.map((v, i) => i ? (+t[i] || 0) + v : 'जम्मा'), []);
  putRec('bodr', { id: 'bodr_' + per, per, lp, rows, tot }); persist(); return 1;
}
R.bodrep = () => {
  const l = live('bodr').sort((a, b) => String(b.per).localeCompare(String(a.per))), r = l[0];
  return { title: '📊 BOD रिपोर्ट', html: r ? '<div class="card"><b>दूध भुक्तानी अवधि: ' + esc(perLabel(r.per)) + '</b><br><small>ऋण: ' + esc(r.lp ? perLabel(r.lp) : '—') + '</small></div><div class="report"><table class="tbl"><thead><tr><th>शाखा</th><th class="n">कृषक</th><th class="n">दूध लि.</th><th class="n">दूध रकम</th><th class="n">ऋण कट्टी</th><th class="n">बचत कट्टी</th><th class="n">खुद भुक्तानी</th><th class="n">बाँकी ऋण</th></tr></thead><tbody>' +
    r.rows.concat([r.tot]).map(x => '<tr>' + x.map((v, i) => '<td' + (i ? ' class="n"' : '') + '>' + (i ? (i === 1 ? nd(v) : f0(v)) : esc(v)) + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>' : '<div class="card">अहिले रिपोर्ट आएको छैन।</div>' };
};
function bodHome(head, alerts) {
  return { title: 'SMPC for all — BOD', html: head + alerts + '<div class="card"><b>👥 सञ्चालक समिति (BOD)</b><p class="help">तपाईं रिपोर्ट हेर्न र कार्यालयलाई निर्देशन पठाउन मात्र सक्नुहुन्छ। डाटा सुधार्न मिल्दैन।</p></div><div class="row2"><a class="btn big green" href="#/bodrep">📊 रिपोर्ट हेर्ने</a><a class="btn big blue" href="#/msgnew">📢 निर्देशन पठाउने</a></div><a class="btn grey" href="#/inbox">📨 आएका / पठाएका</a> <a class="btn grey" href="#/help">🤖 सहायक</a>' };
}

/* ---------- built-in assistant (ready Q&A, free, works offline) ---------- */
const HELPQ = [
  ['*', 'एप कसरी चलाउने? / मैले के के गर्न सक्छु?', 'तल मेनु (☰ सबै विभाग) बाट आफ्नो विभाग खोल्नुहोस्। तपाईंको भूमिकाले नदेखाएको विभाग तपाईंका लागि बन्द हो — त्यसका लागि कार्यालयलाई 🙋 माग / अनुरोध पठाउनुहोस्।', 'के गर्न मेनु विभाग सक्छु भूमिका'],
  ['*', 'इन्टरनेट नभए के हुन्छ?', 'एपले फोनमै काम गर्छ र इन्टरनेट आएपछि आफैं सिंक हुन्छ। ☁️ सिंक पट्टीमा "पठाउन बाँकी" देखिए इन्टरनेट खोलेर अहिले सिंक थिच्नुहोस्।', 'इन्टरनेट सिंक offline नेट'],
  ['*', 'PIN कसरी फेर्ने?', '⚙️ सेटिङ → ☁️ अनलाइन → 🔢 PIN फेर्ने। पुरानो र नयाँ PIN (४–६ अंक) लेख्नुहोस्। PIN बिर्सेमा कार्यालयलाई भन्नुहोस्।', 'पिन pin password बिर्से'],
  ['mem', 'मेरो दूधको हिसाब कहाँ हेर्ने?', '🏠 होम वा 📒 मेरो खाता → 🥛 दूध मा महिना अनुसार र दैनिक (फ्याट, SNF सहित) देखिन्छ।', 'दूध हिसाब लिटर फ्याट'],
  ['mem', 'मेरो ऋण कति बाँकी छ?', '📒 मेरो खाता → 🏦 ऋण। हरेक १५ दिनको सुरु बाँकी, ब्याज, असुली र बाँकी देखिन्छ। अन्तिम हिसाब कार्यालयको FINMAN अनुसार हुन्छ।', 'ऋण बाँकी लोन ब्याज'],
  ['mem', 'बचत कति कट्टी भयो?', '📒 मेरो खाता → 🏧 बचत र 💰 भुक्तानी मा हेर्नुहोस्।', 'बचत कट्टी saving'],
  ['mem', 'कार्यालयलाई सन्देश कसरी पठाउने?', 'होममा 🙋 कार्यालयलाई सन्देश थिच्नुहोस्, शीर्षक लेखेर पठाउनुहोस्। जवाफ 📨 मा आउँछ।', 'सन्देश माग उजुरी'],
  ['mem', 'मैले गर्न नमिल्ने कुरा?', 'कृषकले आफ्नो हिसाब हेर्न र सन्देश पठाउन मात्र सक्छ। हिसाब सुधार्न, अरूको डाटा हेर्न वा दाना/स्टक विभाग खोल्न मिल्दैन।', 'नमिल्ने अनुमति'],
  ['br', 'भुक्तानी र कट्टी कहाँ हेर्ने?', '📑 शाखा हिसाब मा आफ्नो शाखाको दूध भुक्तानी, ऋण कट्टी, बचत कट्टी (मासिक/बाल/ऐच्छिक) र दाना धुतो कट्टी देखिन्छ। Excel / PDF बटनले प्रिन्ट गर्न मिल्छ।', 'भुक्तानी कट्टी शाखा हिसाब प्रिन्ट'],
  ['br', 'ऋण कट्टी वा मासिक बचत कसरी सुधार्ने?', '📑 शाखा हिसाब → ✏️ सुधार्ने (वा मेनुबाट कट्टी सुधार)। रकम बदल्दा जम्मा र पछि बाँकी ऋण आफैं हिसाब हुन्छ। 💾 सुरक्षित गरेपछि कार्यालयमा सिंक हुन्छ।', 'सुधार ऋण कट्टी बचत edit अपडेट'],
  ['br', 'दाना धुतो उधारो कसरी भर्ने?', '🌾 दाना धुतो उधारो मा कृषकले सामान लिँदाकै बेला दूध नं., सामान र रकम भर्नुहोस्। दूध भुक्तानी गर्ने बेला "भुक्तानीमा कट्टी गर्ने" थिच्नुहोस् — रकम कृषकको खाताबाट कट्टी हुन्छ र शाखाको जम्मामा देखिन्छ।', 'दाना धुतो पिना पिठो उधारो कट्टी'],
  ['br', 'ऐच्छिक बचत कसरी थप्ने?', '✏️ कट्टी सुधार → 🎉 ऐच्छिक / अन्य बचत मा दूध नं. र रकम लेखेर ➕ थप्नुहोस्।', 'ऐच्छिक बचत optional'],
  ['br', 'मैले गर्न नमिल्ने कुरा?', 'शाखा प्रमुखले आफ्नै शाखाको हिसाब हेर्न/कट्टी सुधार्न मिल्छ। अर्को शाखा, दूध बिक्री, दूध भुक्तानीको रकम बदल्न, र प्रयोगकर्ता बनाउन मिल्दैन।', 'नमिल्ने अनुमति'],
  ['bod', 'BOD ले के गर्न सक्छ?', '📊 रिपोर्ट हेर्न र 📢 निर्देशन पठाउन मात्र। डाटा थप्न/सुधार्न मिल्दैन।', 'बोर्ड bod निर्देशन रिपोर्ट'],
  ['admin', 'कृषक लगइन कसरी बनाउने?', '🧑‍🌾 कृषक लगइन (मेनु) → पहिले "कृषक खाता अपडेट", त्यसपछि शाखा छानेर PIN वा "सबैको लगइन बनाउने"। लगइन आइडी = ८८ + केन्द्र अंक + ५ अंकको दूध नं. (एपले देखाउँछ)। कृषक लगइनमा शाखा + दूध नं. + PIN राख्छन्।', 'कृषक लगइन farmer पिन'],
  ['admin', 'नयाँ अवधिको डाटा कसरी हाल्ने?', '☁️ अनलाइन पेजको import बटनबाट कार्यालयले तयार पारेको फाइल हाल्नुहोस् (ऋण, बचत, दूध भुक्तानी)। त्यसपछि "कृषक खाता अपडेट" र BOD रिपोर्टमा 📤 पठाउने थिच्नुहोस्।', 'import डाटा अवधि फाइल'],
  ['admin', 'BOD ले कसरी रिपोर्ट देख्छ?', '📊 सबै शाखाको सारांश मा "📤 BOD लाई पठाउने" थिच्नुहोस्। BOD प्रयोगकर्ता 👥 प्रयोगकर्तामा भूमिका "BOD" राखेर बनाउनुहोस्।', 'bod बोर्ड रिपोर्ट पठाउने'],
];
const HELPNO = { mem: 'कृषकले आफ्नो हिसाब हेर्न र सन्देश पठाउन मात्र मिल्छ।', br: 'शाखा प्रमुखले आफ्नै शाखाको हिसाब मात्र हेर्न/कट्टी सुधार्न मिल्छ।', bod: 'BOD ले रिपोर्ट हेर्न र निर्देशन पठाउन मात्र मिल्छ।', drv: 'चालकले ट्र्याक्टरको यात्रा, इन्धन, मर्मत मात्र भर्न मिल्छ।', farm: 'फार्म प्रमुखले फार्मका रेकर्ड भर्न मिल्छ, अरू विभाग मिल्दैन।' };
R.help = (a, q) => {
  const role = isMem() ? 'mem' : isBod() ? 'bod' : isBr() ? 'br' : lvl() === 1 ? 'admin' : 'other', s = (q.s || '').trim().toLowerCase();
  let l = HELPQ.filter(x => x[0] === '*' || x[0] === role || (role === 'admin' && x[0] === 'br'));
  if (s) l = HELPQ.filter(x => (x[1] + ' ' + x[2] + ' ' + x[3]).toLowerCase().includes(s) && (x[0] === '*' || x[0] === role || role === 'admin'));
  return { title: '🤖 सहायक', html: '<div class="card"><b>नमस्ते! म SMPC सहायक हुँ।</b><p class="help">आफ्नो प्रश्न लेख्नुहोस् वा तलको सूचीबाट छान्नुहोस्। यो इन्टरनेट बिना पनि चल्छ।</p>' + (HELPNO[role] ? '<div class="alert orange">ℹ️ ' + esc(HELPNO[role]) + '</div>' : '') + '<form id="hf" onsubmit="return false">' + txtIn('s', '🔎 प्रश्न / शब्द', q.s || '') + '</form></div>' +
    (l.length ? l.map(x => '<details class="card"><summary><b>' + esc(x[1]) + '</b></summary><p>' + esc(x[2]) + '</p></details>').join('') : '<div class="card">यो प्रश्नको उत्तर भेटिएन। 🙋 माग / अनुरोध बाट कार्यालयलाई सोध्नुहोस्।</div><a class="btn green" href="#/msgnew">🙋 कार्यालयलाई सोध्ने</a>'),
    after() { const f = $('#hf'); f.elements.s.onchange = () => go('#/help?s=' + encodeURIComponent(f.elements.s.value)); } };
};

/* ---------- दाना / पिठो / धुतो / पिना उधारो (branch manager types what each farmer took; deducted from the milk payment) ---------- */
const DSITEM = { dana: 'दाना', pitho: 'पिठो', dhuto: 'धुतो', pina: 'पिना' };
const dsAll = br => (S.dsale || []).filter(x => !x.del && (!br || x.br === br));
// the amounts settled against this period are added to "अन्य कट्टी" and taken off the net payment (first row of that farmer)
function dsaleOverlay(r, per, br) {
  if (!r) return r; const by = {}; dsAll(br).filter(x => x.per === per).forEach(x => { by[+x.no] = (by[+x.no] || 0) + (+x.amt || 0); });
  if (!Object.keys(by).length) return r; const seen = {};
  return Object.assign({}, r, { rows: r.rows.map(x => { const no = +x[0]; if (!by[no] || seen[no]) return x; seen[no] = 1; const y = x.slice(); y[10] = (+y[10] || 0) + by[no]; y[11] = (+y[11] || 0) - by[no]; return y; }) });
}
R.dsale = (a, q) => {
  const mine = myBranch(), brs = branches().filter(b => b.id !== 'main' && b.type === 'center'), br = mine || q.b || (brs[0] || {}).id || '';
  const l = dsAll(br).sort((x, y) => String(y.date).localeCompare(String(x.date)) || String(y.u).localeCompare(String(x.u))), open = l.filter(x => !x.per), pers = perPeriods('milkpay', br);
  const byNo = {}; open.forEach(x => { byNo[x.no] = (byNo[x.no] || 0) + (+x.amt || 0); });
  const sel = pers.includes(q.p) ? q.p : pers[0], inPer = l.filter(x => x.per === sel);
  const itemTot = {}; inPer.forEach(x => { itemTot[x.item] = (itemTot[x.item] || 0) + (+x.amt || 0); });
  const spec = { title: 'दाना धुतो कट्टी — ' + brName(br), sub: sel ? perLabel(sel) : 'बाँकी', table: { cols: [{ h: 'दूध नं' }, { h: 'कृषक' }, { h: 'सामान' }, { h: 'मात्रा', r: 1 }, { h: 'रकम', r: 1 }, { h: 'मिति' }], rows: (sel ? inPer : open).map(x => [nd(x.no), perName(br, x.no), DSITEM[x.item] || x.item, num(x.qty), f0(x.amt), nd(String(x.date).replace(/-/g, '/'))]), foot: [['जम्मा', '', '', '', f0((sel ? inPer : open).reduce((t, x) => t + (+x.amt || 0), 0)), '']] } };
  return {
    title: '🌾 दाना धुतो उधारो',
    html: '<div class="card ctl"><form onsubmit="return false">' + (mine ? '' : selIn('b', '🏪 शाखा', brs.map(b => ({ v: b.id, label: b.name })), br)) + '</form></div>' +
      '<div class="card"><b>➕ कृषकलाई दिएको सामान</b><p class="help">दाना/पिठो/धुतो/पिना कृषकले लिँदाकै बेला भर्नुहोस्। दूध भुक्तानी गर्दा यो रकम कृषकको खाताबाट कट्टी हुन्छ र शाखाको जम्मामा देखिन्छ।</p><form id="df" onsubmit="return false">' +
      '<div class="row2">' + numIn('no', '🥛 दूध नं.', '') + selIn('item', 'सामान', Object.entries(DSITEM).map(([v, label]) => ({ v, label })), 'dana') + '</div><div class="row2">' + numIn('qty', 'मात्रा (बोरा)', '') + numIn('amt', 'रकम (रु.)', '') + '</div><p class="help" id="dn"></p><button class="btn big green" id="add">➕ थप्ने</button></form></div>' +
      '<div class="kpis">' + kpi('कट्टी बाँकी (रु.)', f0(open.reduce((t, x) => t + (+x.amt || 0), 0)), nd(Object.keys(byNo).length) + ' कृषक', '#/dsale?b=' + br) + kpi('यो अवधिमा कट्टी', f0(inPer.reduce((t, x) => t + (+x.amt || 0), 0)), sel ? perLabel(sel) : '—', '#/dsale?b=' + br) + '</div>' +
      (open.length && pers.length ? '<div class="card"><b>✔ भुक्तानीमा कट्टी गर्ने</b><form id="sf" onsubmit="return false">' + selIn('p', '📅 दूध भुक्तानी अवधि', pers.map(p => ({ v: p, label: perLabel(p) })), sel) + '<button class="btn big blue" id="settle">यी ' + nd(open.length) + ' उधारो यो भुक्तानीमा कट्टी गर्ने</button></form></div>' : '') +
      '<div class="acts"><button class="btn blue" id="pxl">📊 Excel</button><button class="btn blue" id="ppdf">📄 PDF</button></div>' +
      (Object.keys(itemTot).length ? '<div class="card">' + Object.entries(itemTot).map(([k, v]) => '<div class="kv"><span>' + (DSITEM[k] || k) + '</span><b>' + f0(v) + '</b></div>').join('') + '</div>' : '') +
      '<div class="report"><table class="tbl"><thead><tr><th>मिति</th><th>दूध नं</th><th>कृषक</th><th>सामान</th><th class="n">रकम</th><th>स्थिति</th><th></th></tr></thead><tbody>' +
      l.slice(0, 300).map(x => '<tr><td>' + nd(String(x.date).replace(/-/g, '/')) + '</td><td>' + nd(x.no) + '</td><td>' + esc(perName(br, x.no)) + '</td><td>' + (DSITEM[x.item] || '') + ' ' + (x.qty ? num(x.qty) : '') + '</td><td class="n">' + f0(x.amt) + '</td><td>' + (x.per ? '✔ ' + esc(perLabel(x.per)) : '⏳ बाँकी') + '</td><td>' + (x.per ? '' : '<button class="btn grey dl" data-id="' + x.id + '">✖</button>') + '</td></tr>').join('') + '</tbody></table></div>',
    after() {
      const f0f = document.querySelector('.ctl form'); if (f0f.elements.b) f0f.elements.b.onchange = () => go('#/dsale?b=' + f0f.elements.b.value);
      const nf = $('#df'); nf.elements.no.oninput = () => { $('#dn').textContent = perName(br, toNum(nf.elements.no.value)) || ''; };
      $('#add').onclick = () => { const v = vals(nf), no = toNum(v.no), amt = toNum(v.amt); if (!no || !amt) { toast('दूध नं. र रकम लेख्नुहोस्'); return; } if (!perName(br, no)) { if (!confirm('यो शाखामा दूध नं. ' + no + ' को सदस्य भेटिएन। तैपनि थप्ने?')) return; }
        putRec('dsale', { id: 'ds_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), br, branch: br, no, item: v.item, qty: toNum(v.qty) || 0, amt, date: BS.today(), per: '' }); persist(); cloudSync(); render(); };
      document.querySelectorAll('.dl').forEach(b => b.onclick = () => { if (!confirm('यो उधारो हटाउने?')) return; const x = anyId('dsale', b.dataset.id); x.del = true; putRec('dsale', x); persist(); cloudSync(); render(); });
      const st = $('#settle'); if (st) st.onclick = () => { const p = vals($('#sf')).p; if (!confirm(perLabel(p) + ' को भुक्तानीमा ' + open.length + ' उधारो (रु. ' + f0(open.reduce((t, x) => t + (+x.amt || 0), 0)) + ') कट्टी गर्ने?')) return; open.forEach(x => { x.per = p; putRec('dsale', x); }); persist(); cloudSync(); toast('✔ कट्टी भयो — शाखा हिसाबमा "अन्य कट्टी" मा देखिन्छ'); go('#/dsale?b=' + br + '&p=' + p); };
      $('#pxl').onclick = () => exportXlsx(spec, 'dana_dhuto_katti_' + br); $('#ppdf').onclick = () => exportPdf(spec, 'dana_dhuto_katti_' + br);
    },
  };
};

/* ---------- पाक्षिक हिसाब पेश: one form per payment period — each farmer's payable is shown, monthly saving = Rs 100 x persons (editable),
   loan katti = ~33% of payable rounded so the net ends in 00 (editable), bal saving list; submitted once ---------- */
const psOf = (per, br) => (S.psub || []).find(x => x.id === 'ps_' + per + '_' + br && !x.del);
// suggested loan katti: 33% of payable, then nudged so that the net lands on the nearest 100, never above the loan + interest
function loanSugg(pay, sv, other, cap) {
  if (cap <= 0 || pay <= 0) return 0;
  const room = Math.max(0, pay - sv - other), k = Math.round(0.33 * pay), net = Math.round((pay - sv - other - k) / 100) * 100;
  return Math.max(0, Math.min(pay - sv - other - net, cap, room));
}
// what a submitted form changes on the sheets (family totals are spread over the person rows)
function psubOverlay(kind, r, per, br) {
  if (!r) return r; const x = (S.psub || []).find(y => y.br === br && !y.del && (kind === 'loan' ? y.lper === per : y.per === per)); if (!x) return r;
  if (kind === 'msave' && x.ms) { const ix = {}; r.rows.forEach((y, i) => { (ix[+y[0]] = ix[+y[0]] || []).push(i); });
    const rows = r.rows.map(y => y.slice()); Object.keys(x.ms).forEach(no => { const ids = ix[+no]; if (!ids) return; const t = +x.ms[no] || 0, base = 100 * (ids.length - 1), first = t >= base ? t - base : t; ids.forEach((i, j) => { rows[i][3] = j === 0 ? first : (t >= base ? 100 : 0); }); });
    return Object.assign({}, r, { rows }); }
  if (kind === 'loan' && x.ln) { const rows = r.rows.map(y => y.slice()), left = Object.assign({}, x.ln);
    rows.forEach(y => { const no = +y[1]; if (left[no] === undefined) return; const cap = (+y[2] || 0) + (+y[3] || 0) + (+y[4] || 0), t = Math.min(left[no], cap); y[5] = t; left[no] -= t; });
    rows.forEach(y => { const no = +y[1]; if (left[no] > 0) { y[5] += left[no]; left[no] = 0; } });   // anything above the loan stays on the first row visibly
    return Object.assign({}, r, { rows }); }
  if (kind === 'milkpay') { const seen = {}; return Object.assign({}, r, { rows: r.rows.map(y => { const no = +y[0]; if (seen[no]) return y; seen[no] = 1; const z = y.slice(); if (x.ms && x.ms[no] !== undefined) z[8] = +x.ms[no]; if (x.ln && x.ln[no] !== undefined) z[9] = +x.ln[no]; z[11] = (+z[6] || 0) - (+z[7] || 0) - (+z[8] || 0) - (+z[9] || 0) - (+z[10] || 0); return z; }) }); }
  return r;
}
R.psub = (a, q) => {
  const mine = myBranch(), brs = branches().filter(b => b.id !== 'main' && b.type === 'center'), br = mine || q.b || (brs[0] || {}).id || '';
  const pers = perPeriods('milkpay', br), per = pers.includes(q.p) ? q.p : pers[0];
  if (!per) return { title: '📝 पाक्षिक हिसाब पेश', html: '<div class="card">यो शाखाको दूध भुक्तानी अवधि आएको छैन।</div>' };
  const lps = perPeriods('loan', br), lp = lps.includes(q.l) ? q.l : lps[0], bps = perPeriods('bsave', br).filter(p => p !== 'all'), bp = bps.includes(q.s) ? q.s : bps[0];
  const done = psOf(per, br), mp = perRec0('milkpay', per, br), lr = lp ? perRec0('loan', lp, br) : null, mr = perRec0('msave', per, br);
  const openDs = dsAll(br).filter(x => !x.per || x.per === per), dsBy = {}, setBy = {}; openDs.forEach(x => { dsBy[+x.no] = (dsBy[+x.no] || 0) + (+x.amt || 0); if (x.per === per) setBy[+x.no] = (setBy[+x.no] || 0) + (+x.amt || 0); });
  const fam = {}; (mp ? mp.rows : []).forEach(r => { const no = +r[0]; if (!fam[no]) fam[no] = { no, name: r[1], pay: 0, other: 0 }; fam[no].pay += (+r[6] || 0) - (+r[7] || 0); fam[no].other += (+r[10] || 0); });
  const loanBy = {}; (lr ? lr.rows : []).forEach(r => { const no = +r[1]; (loanBy[no] = loanBy[no] || { bal: 0, cap: 0 }); loanBy[no].bal += (+r[2] || 0); loanBy[no].cap += (+r[2] || 0) + (+r[3] || 0) + (+r[4] || 0); });
  const msBy = {}; (mr ? mr.rows : []).forEach(r => { msBy[+r[0]] = (msBy[+r[0]] || 0) + (+r[3] || 0); });
  const list = Object.values(fam).sort((x, y) => x.no - y.no).map(f => { const n = memAll().filter(m => m.br === br && +m.fno === f.no).length || (mr ? mr.rows.filter(r => +r[0] === f.no).length : 0) || 1, ln = loanBy[f.no] || { bal: 0, cap: 0 }, ds = dsBy[f.no] || 0, dc = done ? (setBy[f.no] || 0) : 0;
    const sv = done && done.ms && done.ms[f.no] !== undefined ? done.ms[f.no] : msBy[f.no] !== undefined ? msBy[f.no] : 100 * n, kt = done && done.ln && done.ln[f.no] !== undefined ? done.ln[f.no] : loanSugg(f.pay, sv, f.other, ln.cap);
    return Object.assign(f, { n, ds, dc, bal: ln.bal, cap: ln.cap, sv, kt }); });
  const bs = bp ? perAll().find(r => r.kind === 'bsave' && r.per === bp && r.br === br) : null, bpu = bp ? (puOf('bsave', bp, br) || { id: 'pu_bsave_' + bp + '_' + br, kind: 'bsave', per: bp, br, branch: br, ed: {}, add: [] }) : null;
  const osv = puOf('osave', per, br) || { id: 'pu_osave_' + per + '_' + br, kind: 'osave', per, br, branch: br, ed: {}, add: [] };
  const hd = '<div class="card ctl"><form onsubmit="return false">' + (mine ? '' : selIn('b', '🏪 शाखा', brs.map(b => ({ v: b.id, label: b.name })), br)) + selIn('p', '📅 दूध भुक्तानी अवधि', pers.map(p => ({ v: p, label: perLabel(p) })), per) + (lps.length ? selIn('l', '🏦 ऋणको अवधि', lps.map(p => ({ v: p, label: perLabel(p) })), lp) : '') + (bps.length ? selIn('s', '🧒 बाल बचतको अवधि', bps.map(p => ({ v: p, label: perLabel(p) })), bp) : '') + '</form></div>' +
    (done ? '<div class="alert green">✔ पेश गरिएको: ' + esc(String(done.at || '').slice(0, 16).replace('T', ' ')) + ' · ' + esc(done.by || '') + ' — चाहेमा सुधारेर फेरि पेश गर्न मिल्छ।</div>' : '<div class="alert orange">⏳ यो अवधिको हिसाब अझै पेश भएको छैन।</div>');
  return {
    title: '📝 पाक्षिक हिसाब पेश',
    html: hd + '<p class="help">हरेक कृषकको <b>भुक्तानी योग्य रकम</b> (दूध रकम − चाडपर्व) देखिन्छ। मासिक बचत = ' + nd(100) + ' × परिवारका जना (सच्याउन मिल्छ)। ऋण कट्टी = भुक्तानीको ३३% नजिक, खुद रकम ००मा टुङ्गिने गरी (सच्याउन मिल्छ)। दाना उधारो भए त्यो पनि कट्टी हुन्छ।</p>' +
      '<div class="acts"><button class="btn grey" id="rs">🔄 ऋण कट्टी फेरि सुझाव अनुसार</button> <button class="btn grey" id="alld">🌾 सबै उधारो काट्ने</button></div>' +
      '<div class="report"><table class="tbl"><thead><tr><th>दूध नं</th><th>कृषक</th><th class="n">भुक्तानी</th><th class="n">जना</th><th class="n">मासिक बचत</th><th class="n">बाँकी ऋण</th><th class="n">ऋण कट्टी</th><th class="n">दाना उधारो</th><th class="n">दाना कट्टी</th><th class="n">बाँकी उधारो</th><th class="n">खुद</th></tr></thead><tbody>' +
      list.map((f, i) => '<tr><td>' + nd(f.no) + '</td><td>' + esc(f.name) + '</td><td class="n">' + f0(f.pay) + '</td><td class="n">' + nd(f.n) + '</td><td class="n"><input class="inp num" style="width:70px" inputmode="decimal" data-i="' + i + '" data-f="sv" value="' + f.sv + '"></td><td class="n">' + (f.bal ? f0(f.bal) : '—') + '</td><td class="n"><input class="inp num" style="width:80px" inputmode="decimal" data-i="' + i + '" data-f="kt" value="' + f.kt + '"' + (f.cap ? '' : ' title="ऋण छैन"') + '></td><td class="n">' + (f.ds ? f0(f.ds) : '—') + '</td><td class="n">' + (f.ds ? '<input class="inp num" style="width:80px" inputmode="decimal" data-i="' + i + '" data-f="dc" value="' + f.dc + '">' : '—') + '</td><td class="n" data-rm="' + i + '"></td><td class="n" data-net="' + i + '"></td></tr>').join('') +
      '<tr><td colspan="2"><b>जम्मा</b></td><td class="n"><b id="tp"></b></td><td></td><td class="n"><b id="ts"></b></td><td></td><td class="n"><b id="tk"></b></td><td class="n"><b id="td"></b></td><td class="n"><b id="tdc"></b></td><td class="n"><b id="trm"></b></td><td class="n"><b id="tn"></b></td></tr></tbody></table></div>' +
      (list.length ? '' : '<div class="card">यो अवधिको दूध भुक्तानी सूची आएको छैन।</div>') +
      (bs ? '<h3>🧒 बाल बचत <small>' + esc(perLabel(bp)) + '</small></h3><div class="report"><table class="tbl"><thead><tr><th>खाता</th><th>नाम</th><th>कसको भुक्तानीबाट</th><th class="n">रकम</th></tr></thead><tbody>' + bs.rows.map((r, i) => '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + '</td><td>' + esc(r[2]) + '</td><td class="n"><input class="inp num" style="width:80px" inputmode="decimal" data-b="' + i + '" value="' + esc(bpu.ed[i] !== undefined ? bpu.ed[i] : r[3]) + '"></td></tr>').join('') + '<tr><td colspan="3"><b>जम्मा</b></td><td class="n"><b id="tb"></b></td></tr></tbody></table></div>' : '') +
      '<h3>🎉 अन्य / ऐच्छिक बचत</h3><div class="card"><form id="of" onsubmit="return false"><div class="row2">' + numIn('ono', 'दूध नं.', '') + numIn('oamt', 'रकम (रु.)', '') + '</div><button class="btn green" id="oad">➕ थप्ने</button></form></div>' +
      ((osv.add || []).length ? '<div class="report"><table class="tbl"><thead><tr><th>दूध नं</th><th>सदस्य</th><th class="n">रकम</th><th></th></tr></thead><tbody>' + osv.add.map((x, i) => '<tr><td>' + nd(x[0]) + '</td><td>' + esc(perName(br, x[0])) + '</td><td class="n">' + f0(x[2]) + '</td><td><button class="btn grey orm" data-i="' + i + '">✖</button></td></tr>').join('') + '<tr><td colspan="2"><b>जम्मा</b></td><td class="n"><b>' + f0(sumc(osv.add, 2)) + '</b></td><td></td></tr></tbody></table></div>' : '<p class="muted">अहिलेसम्म कुनै अन्य बचत थपिएको छैन।</p>') +
      '<button class="btn big green" id="sub">✅ पेश गर्ने (तीनवटै एकैपटक)</button> <a class="btn blue" href="#/per?b=' + br + '&k=milkpay&p=' + per + '">🖨️ भुक्तानी हेर्ने / प्रिन्ट</a>',
    after() {
      const f = document.querySelector('.ctl form'), go2 = () => go('#/psub?b=' + (f.elements.b ? f.elements.b.value : br) + '&p=' + f.elements.p.value + (f.elements.l ? '&l=' + f.elements.l.value : '') + (f.elements.s ? '&s=' + f.elements.s.value : ''));
      Array.from(f.elements).forEach(e => { if (e.name) e.onchange = go2; });
      const dcOf = (x, i) => Math.max(0, Math.min(g(i, 'dc'), x.ds, x.pay - x.other - g(i, 'sv') - g(i, 'kt')));   // dana udharo comes last: only what is left after saving and loan
      const g = (i, k) => { const el = document.querySelector('[data-i="' + i + '"][data-f="' + k + '"]'); return el ? +toNum(el.value) || 0 : 0; };
      const calc = () => { let tp = 0, ts = 0, tk = 0, td = 0, tdc = 0, trm = 0, tn = 0; list.forEach((x, i) => { const sv = g(i, 'sv'), kt = g(i, 'kt'), dc = dcOf(x, i), net = x.pay - x.other - dc - sv - kt, c = document.querySelector('[data-net="' + i + '"]'); c.textContent = f0(net); c.style.color = net < 0 ? '#c0392b' : ''; document.querySelector('[data-rm="' + i + '"]').textContent = x.ds ? f0(x.ds - dc) : '—'; tp += x.pay; ts += sv; tk += kt; td += x.ds; tdc += dc; trm += x.ds - dc; tn += net; });
        $('#tdc').textContent = f0(tdc); $('#trm').textContent = f0(trm);
        $('#tp').textContent = f0(tp); $('#ts').textContent = f0(ts); $('#tk').textContent = f0(tk); $('#td').textContent = f0(td); $('#tn').textContent = f0(tn);
        if (bs) { let t = 0; bs.rows.forEach((r, i) => { t += +toNum(document.querySelector('[data-b="' + i + '"]').value) || 0; }); $('#tb').textContent = f0(t); } };
      calc(); document.querySelectorAll('[data-i],[data-b]').forEach(el => el.oninput = calc);
      $('#rs').onclick = () => { list.forEach((x, i) => { document.querySelector('[data-i="' + i + '"][data-f="kt"]').value = loanSugg(x.pay, g(i, 'sv'), x.other, x.cap); }); calc(); };
      $('#alld').onclick = () => { list.forEach((x, i) => { const el = document.querySelector('[data-i="' + i + '"][data-f="dc"]'); if (el) el.value = Math.max(0, Math.min(x.ds, x.pay - x.other - g(i, 'sv') - g(i, 'kt'))); }); calc(); };
      $('#oad').onclick = () => { const v = vals($('#of')), no = toNum(v.ono), amt = toNum(v.oamt); if (!no || !amt) { toast('दूध नं. र रकम लेख्नुहोस्'); return; } osv.add = (osv.add || []).concat([[no, perName(br, no), amt]]); putRec('pup', osv); persist(); render(); };
      document.querySelectorAll('.orm').forEach(b => b.onclick = () => { osv.add.splice(+b.dataset.i, 1); putRec('pup', osv); persist(); render(); });
      $('#sub').onclick = () => {
        const neg = list.filter((x, i) => x.pay - x.other - dcOf(x, i) - g(i, 'sv') - g(i, 'kt') < 0).length;
        if (!confirm((neg ? '⚠️ ' + neg + ' कृषकको खुद रकम ऋणात्मक छ।\n' : '') + 'मासिक बचत, ऋण कट्टी र बाल बचत एकैपटक पेश गर्ने? किसानले भनेजति दाना कट्टी हुन्छ, बाँकी उधारो अर्को भुक्तानीका लागि रहन्छ।')) return;
        const ms = {}, ln = {}; list.forEach((x, i) => { ms[x.no] = g(i, 'sv'); ln[x.no] = g(i, 'kt'); });
        if (bs) { bpu.ed = {}; bs.rows.forEach((r, i) => { const v = +toNum(document.querySelector('[data-b="' + i + '"]').value) || 0; if (v !== (+r[3] || 0)) bpu.ed[i] = v; }); putRec('pup', bpu); }
        openDs.forEach(x => { if (x.per === per) { x.per = ''; putRec('dsale', x); } });
        list.forEach((f, i) => { let d = dcOf(f, i); if (!d) return; openDs.filter(x => !x.per && +x.no === f.no).sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach(x => { if (d <= 0) return; const t = Math.min(+x.amt || 0, d); d -= t; if (t >= (+x.amt || 0)) { x.per = per; putRec('dsale', x); } else { const c = Object.assign({}, x, { id: 'ds_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), amt: t, per }); x.amt = (+x.amt || 0) - t; putRec('dsale', x); putRec('dsale', c); } }); });
        putRec('psub', { id: 'ps_' + per + '_' + br, br, branch: br, per, lper: lp || '', bper: bp || '', at: nowIso(), ms, ln, st: 'submitted' }); persist(); cloudSync(); toast('✔ पेश भयो — कार्यालयमा सिंक हुन्छ'); render();
      };
    },
  };
};

/* ---------- one super admin edits branch stock; others only look ---------- */
const isSuper = () => cloud().phone === FB_OWNER;

/* ---------- farmer name change: branch asks, admin approves ---------- */
R.nreq = (a, q) => {
  const l = (S.nreq || []).filter(x => !x.del).sort((x, y) => String(y.u).localeCompare(String(x.u))), top = lvl() <= 2;
  if (q.m) { const m = byId('mem', q.m); if (!m) return { title: '✏️ नाम सच्याउने', html: '<div class="card">सदस्य भेटिएन।</div>' };
    return { title: '✏️ नाम सच्याउन अनुरोध', html: '<div class="card"><b>' + esc(m.name) + '</b><br><small>दूध नं. ' + nd(m.fno) + ' · ' + esc(brName(m.br)) + '</small></div><form id="f" class="card" onsubmit="return false">' + txtIn('nw', 'सही नाम', m.name) + txtIn('why', 'कारण (वैकल्पिक)', '') + '<button class="btn big green" id="go1">📨 एडमिनलाई पठाउने</button></form><p class="help">एडमिनले स्वीकृत गरेपछि मात्र नाम बदलिन्छ।</p>',
      after() { $('#go1').onclick = () => { const v = vals($('#f')), nw = v.nw.trim(); if (!nw || nw === m.name) { toast('नयाँ नाम लेख्नुहोस्'); return; } putRec('nreq', { id: 'nr_' + Date.now().toString(36), br: m.br, branch: m.br, mid: m.id, no: m.fno, old: m.name, nw, why: v.why.trim(), st: 'pending' }); persist(); cloudSync(); toast('✔ अनुरोध पठाइयो'); go('#/nreq'); }; } }; }
  const rows = (top ? l : l.filter(x => !myBranch() || x.br === myBranch()));
  return { title: '✏️ नाम सच्याउने अनुरोध', html: (rows.length ? rows.map(x => '<div class="card"><b>' + esc(x.old) + ' → ' + esc(x.nw) + '</b><br><small>' + esc(brName(x.br)) + ' · दूध नं. ' + nd(x.no) + (x.why ? ' · ' + esc(x.why) : '') + ' · ✍️ ' + esc(x.by || '') + '</small><br>' + (x.st === 'pending' ? (top ? '<button class="btn green ok" data-id="' + x.id + '">✔ स्वीकृत</button> <button class="btn grey no" data-id="' + x.id + '">✖ अस्वीकार</button>' : '⏳ स्वीकृति बाँकी') : x.st === 'approved' ? '✔ स्वीकृत भयो' : '✖ अस्वीकार भयो') + '</div>').join('') : '<div class="card">कुनै अनुरोध छैन।</div>') + (myBranch() ? '<a class="btn grey" href="#/mem">👨‍🌾 सदस्य सूची (नाम खोजेर सच्याउन)</a>' : ''),
    after() {
      document.querySelectorAll('.ok').forEach(b => b.onclick = () => { const x = anyId('nreq', b.dataset.id), m = anyId('mem', x.mid); if (m) { m.name = x.nw; putRec('mem', m); } x.st = 'approved'; putRec('nreq', x); persist(); cloudSync(); render(); });
      document.querySelectorAll('.no').forEach(b => b.onclick = () => { const x = anyId('nreq', b.dataset.id); x.st = 'rejected'; putRec('nreq', x); persist(); cloudSync(); render(); });
    } };
};
ACC.nreq = 4;

/* ---------- दूध प्रविष्टि जाँच (super admin only): which branch/day/session is missing, and odd milk / fat ---------- */
const MCHK_BR = ['देउराली', 'थिङगाउ', 'चिसापानी', 'कार्कीपाटि', 'देबिटार', 'छागे', 'पदाली'];
function mchkImport(m) {
  putRec('mchk', { id: 'mchk1', at: m.at, days: m.days }); persist(); return 1;
}
function mchkAnalyse(days) {
  const ds = Object.keys(days).sort(), miss = [], odd = [];
  ds.forEach((d, di) => MCHK_BR.forEach((b, bi) => {
    const x = days[d][bi], pv = di ? days[ds[di - 1]][bi] : null, lab = d.slice(5).replace('08-', 'मं ').replace('09-', 'पौ ');
    [['बिहान', 0, 2, 4], ['साँझ', 1, 3, 5]].forEach(([sn, qi, fi, si]) => {
      const q = x ? +x[qi] || 0 : 0, f = x ? +x[fi] || 0 : 0;
      if (!q) {   // isolated hole: same session has milk the day before and the day after → probably a missed entry
        const nx = di < ds.length - 1 ? days[ds[di + 1]][bi] : null, hole = !!(pv && +pv[qi] && nx && +nx[qi]);
        miss.push({ d, lab, b, sn, hole }); return; }
      if (f && f < 2) odd.push({ d, lab, b, sn, t: 'FAT ' + f + ' (२ भन्दा कम)' });
      const p = pv ? +pv[qi] || 0 : 0, pf = pv ? +pv[fi] || 0 : 0;   // first day / previous session absent → skipped
      if (di && p && Math.abs(q - p) / p > 0.5) odd.push({ d, lab, b, sn, t: 'दूध ' + p + ' → ' + q });
      if (di && pf && f && f < pf - 1) odd.push({ d, lab, b, sn, t: 'FAT ' + pf + ' → ' + f });
    });
  }));
  return { ds, miss, odd };
}
R.mchk = () => {
  if (!isSuper()) return { title: '🔎 दूध प्रविष्टि जाँच', html: '<div class="alert orange">यो रिपोर्ट सुपर एडमिनले मात्र हेर्न सक्छ।</div>' };
  const r = live('mchk')[0]; if (!r) return { title: '🔎 दूध प्रविष्टि जाँच', html: '<div class="card">अहिले डाटा छैन। कार्यालयले तयार पारेको फाइल ☁️ अनलाइन पेजको import बाट हाल्नुहोस्।</div>' };
  const a = mchkAnalyse(r.days), cell = (b, d) => { const x = r.days[d][MCHK_BR.indexOf(b)], c = (v, h) => v ? '<span style="color:#1b7f3b">✔</span>' : '<b style="color:' + (h ? '#ef6c00' : '#c62828') + '">' + (h ? '⚠' : '✘') + '</b>', hs = (sn) => a.miss.some(y => y.hole && y.b === b && y.d === d && y.sn === sn); return '<td style="text-align:center;white-space:nowrap">' + c(x && +x[0], hs('बिहान')) + c(x && +x[1], hs('साँझ')) + '</td>'; };
  const lab = d => d.slice(5).replace('08-', 'मं ').replace('09-', 'पौ ');
  return { title: '🔎 दूध प्रविष्टि जाँच', html: '<div class="card"><b>Dairy co. बाट: ' + esc(nd(r.at.replace(/-/g, '/'))) + ' सम्मको १५ दिन</b><br><small>कोठामा पहिलो चिन्ह = बिहान, दोस्रो = साँझ। ✘ = भरिएको छैन।</small></div>' +
    '<div class="report"><table class="tbl"><thead><tr><th>शाखा</th>' + a.ds.map(d => '<th>' + esc(nd(lab(d))) + '</th>').join('') + '</tr></thead><tbody>' +
    MCHK_BR.map(b => '<tr><td>' + esc(b) + '</td>' + a.ds.map(d => cell(b, d)).join('') + '</tr>').join('') + '</tbody></table></div>' +
    '<div class="card"><b>⚠️ बीचमा एक दिन छुटेको — सम्भावित त्रुटि (' + nd(a.miss.filter(x => x.hole).length) + ')</b><small> — अघिल्लो र पछिल्लो दिन दूध आएको तर यो सत्र खाली।</small>' + (a.miss.some(x => x.hole) ? '<ul>' + a.miss.filter(x => x.hole).map(x => '<li>' + esc(nd(x.lab) + ' · ' + x.b + ' · ' + x.sn) + '</li>').join('') + '</ul>' : '<p>केही छैन ✅</p>') + '</div>' +
    '<div class="card"><b>भरिन बाँकी (' + nd(a.miss.length) + ')</b>' + (a.miss.length ? '<ul>' + MCHK_BR.map(b => { const l = a.miss.filter(x => x.b === b); return l.length ? '<li><b>' + esc(b) + ':</b> ' + l.map(x => esc(nd(x.lab) + ' ' + x.sn)).join(', ') + '</li>' : ''; }).join('') + '</ul>' : '<p>सबै पूरा ✅</p>') + '</div>' +
    '<div class="card"><b>असामान्य (शाखाको जम्मा) (' + nd(a.odd.length) + ')</b><small> — दूध ५०% भन्दा बढी फरक, FAT २ भन्दा कम वा अघिल्लोभन्दा १ ले घटेको। पहिलो दिन र अघिल्लो सत्र नभएको छोडिएको छ।</small>' + (a.odd.length ? '<ul>' + a.odd.map(x => '<li>' + esc(nd(x.lab) + ' · ' + x.b + ' · ' + x.sn + ' · ' + x.t) + '</li>').join('') + '</ul>' : '<p>केही छैन ✅</p>') + '</div>' +
    '<div class="alert orange">ℹ️ दैनिक बिक्री र कृषक प्रविष्टिसँग तुलना पछि थपिन्छ।</div>' };
};
ACC.mchk = 1;

/* ========== Session हिसाब: Dairy co. "Milk Session" report copy + branch add/less planning (super admin) ========== */
ACC.sess = 1;
const SS_BR = ['देउराली', 'थिङगाउ', 'चिसापानी', 'कार्कीपाटि', 'देबिटार', 'छागे', 'पदाली', 'गाईफार्म'];
// row: [salesL, salesFU, chalanOutL, chalanOutFU, chalanInL, chalanInFU, farmMorningL, farmEveningL, farmFU, salesAmt, farmAmt]
function ssnImport(m) {
  const old = live('ssn').find(r => r.id === 'ssnd') || { id: 'ssnd' };
  const rec = Object.assign({}, old, { id: 'ssnd', at: m.at, rate: m.rate, me: m.me, ee: m.ee, ses: Object.assign({}, old.ses || {}, m.ses), live: m.live || [] });
  putRec('ssn', rec); persist(); return Object.keys(m.ses).length;
}
const ssCalc = (r, rate, me, ee) => {
  const sL = r[0] + r[2] - r[4], sF = r[1] + r[3] - r[5];   // sales total = own sale + chalan out − chalan in
  const sAmt = sF * rate + r[6] * me + r[7] * ee, fAmt = r[8] * rate + r[6] * me + r[7] * ee;   // the sales extra uses the purchased (farmer) morning / evening litres
  return { sL, sF, sAmt, fAmt, diff: sAmt - fAmt, fL: r[6] + r[7] };
};
R.sess = (a, q) => {
  if (!isSuper() && lvl() > 1) return { title: '🧮 Session हिसाब', html: '<div class="alert orange">यो स्क्रिन सुपर एडमिनका लागि मात्र हो।</div>' };
  const d = live('ssn').find(r => r.id === 'ssnd'), ad = live('ssn').find(r => r.id === 'ssna') || { id: 'ssna', adj: {}, mgr: {} };
  if (!d) return { title: '🧮 Session हिसाब', html: '<div class="card">अहिले डाटा छैन। कार्यालयबाट पठाइएको <b>Dairy_session_hisab.json</b> ☁️ अनलाइन पेजको import बाट हाल्नुहोस्।</div>' };
  const keys = Object.keys(d.ses).sort((x, y) => MEMMON.indexOf(+x.split('-')[0]) - MEMMON.indexOf(+y.split('-')[0]) || x.localeCompare(y)), key = keys.includes(q.k) ? q.k : keys[keys.length - 1];
  const rate = +q.r || d.rate || 14.4, me = q.me !== undefined && q.me !== '' ? +q.me : d.me, ee = q.ee !== undefined && q.ee !== '' ? +q.ee : d.ee;
  const rows = d.ses[key], adj = (ad.adj || {})[key] || {}, mg = ad.mgr || {};
  const live1 = (d.live || []).includes(key), lab = k => { const [m, s] = k.split('-'); return monName(+m) + ' ' + (s === '1' ? '१–१५' : '१६–अन्त्य'); };
  const C = rows.map((r, i) => { const c = ssCalc(r, rate, me, ee), x = adj[i] || [0, 0]; c.adjS = c.sAmt + (+x[0] || 0) - (+x[1] || 0); c.net = c.adjS - c.fAmt; return c; });
  const mgrPay = i => { const g = mg[i] || [0, 0, 0], x = adj[i] || [0, 0, '', 0]; return C[i].fL * (+g[1] || 0) + (rows[i][8]) * (+g[0] || 0) + (+x[3] || 0) * (+g[2] || 0) / 100; };
  const ctl = '<div class="card ctl"><form onsubmit="return false"><div class="chips">' + keys.map(k => '<a class="chip ' + (k === key ? 'on' : '') + '" href="#/sess?k=' + k + '">' + esc(lab(k)) + '</a>').join('') + '</div>' +
    '<div class="row2">' + numIn('r', 'दर / फ्याट युनिट', rate) + numIn('me', 'बिहान थप (रु./लि.)', me) + '</div><div class="row2">' + numIn('ee', 'साँझ थप (रु./लि.)', ee) + '</div></form></div>';
  const row = i => { const c = C[i], r = rows[i], net = c.net;
    return '<tr><td><b>' + esc(SS_BR[i]) + '</b></td><td class="n">' + f0(c.sL) + '</td><td class="n">' + f2(c.sF) + '</td><td class="n">' + f0(c.fL) + '</td><td class="n">' + f2(r[8]) + '</td><td class="n">' + f0(c.sAmt) + '</td><td class="n">' + (c.adjS !== c.sAmt ? f0(c.adjS - c.sAmt) : '—') + '</td><td class="n">' + f0(c.fAmt) + '</td><td class="n"><b style="color:' + (net < 0 ? '#c0392b' : '#1b7f3b') + '">' + f0(net) + '</b></td></tr>'; };
  const tot = (f) => rows.reduce((t, r, i) => t + f(i), 0);
  const adjRow = i => { const x = adj[i] || [0, 0, '', 0], g = mg[i] || [0, 0, 0];
    return '<tr><td><b>' + esc(SS_BR[i]) + '</b></td><td><input class="inp num" style="width:80px" inputmode="decimal" data-a="' + i + '" data-f="0" value="' + (x[0] || '') + '" placeholder="थप +"></td><td><input class="inp num" style="width:80px" inputmode="decimal" data-a="' + i + '" data-f="1" value="' + (x[1] || '') + '" placeholder="घट −"></td><td><input class="inp" style="width:130px" data-a="' + i + '" data-f="2" value="' + esc(x[2] || '') + '" placeholder="कारण"></td><td><input class="inp num" style="width:90px" inputmode="decimal" data-a="' + i + '" data-f="3" value="' + (x[3] || '') + '" placeholder="कृषकबाट सङ्कलन"></td></tr>'; };
  const mgRow = i => { const g = mg[i] || [0, 0, 0]; return '<tr><td><b>' + esc(SS_BR[i]) + '</b></td><td><input class="inp num" style="width:70px" inputmode="decimal" data-m="' + i + '" data-f="0" value="' + (g[0] || '') + '"></td><td><input class="inp num" style="width:70px" inputmode="decimal" data-m="' + i + '" data-f="1" value="' + (g[1] || '') + '"></td><td><input class="inp num" style="width:70px" inputmode="decimal" data-m="' + i + '" data-f="2" value="' + (g[2] || '') + '"></td><td class="n">' + f0(mgrPay(i)) + '</td></tr>'; };
  return {
    title: '🧮 Session हिसाब',
    html: ctl + (live1 ? '<div class="alert orange">⚠️ यो session अझै चलिरहेको वा बिक्री प्रविष्टि अधुरो छ — फरक रकम अन्तिम होइन।</div>' : '') +
      '<div class="card"><b>' + esc(lab(key)) + ' · २०८३</b><small> — Dairy co. "Milk Session" रिपोर्टको प्रतिलिपि (अन्तिम अपडेट: ' + esc(nd(String(d.at || '').replace(/-/g, '/'))) + ')</small></div>' +
      '<div class="report"><table class="tbl"><thead><tr><th>शाखा</th><th class="n">बिक्री लि.<br><small>(+चलान आउट −इन)</small></th><th class="n">बिक्री फ्याट युनिट</th><th class="n">कृषक लि.</th><th class="n">कृषक फ्याट युनिट</th><th class="n">बिक्री रकम</th><th class="n">थप(+)/घट(−)</th><th class="n">कृषक रकम (खरिद)</th><th class="n">शाखाले पाउनुपर्ने (बाँकी)</th></tr></thead><tbody>' + rows.map((r, i) => row(i)).join('') +
      '<tr><td><b>जम्मा</b></td><td class="n">' + f0(tot(i => C[i].sL)) + '</td><td class="n">' + f2(tot(i => C[i].sF)) + '</td><td class="n">' + f0(tot(i => C[i].fL)) + '</td><td class="n">' + f2(tot(i => rows[i][8])) + '</td><td class="n">' + f0(tot(i => C[i].sAmt)) + '</td><td class="n">' + f0(tot(i => C[i].adjS - C[i].sAmt)) + '</td><td class="n">' + f0(tot(i => C[i].fAmt)) + '</td><td class="n"><b>' + f0(tot(i => C[i].net)) + '</b></td></tr></tbody></table></div>' +
      '<p class="help"><b>सूत्र (Dairy co. जस्तै):</b> कृषक रकम = फ्याट युनिट × दर + बिहान लि. × बिहान थप + साँझ लि. × साँझ थप। बिक्री रकम = बिक्री फ्याट युनिट × दर + (खरिदको बिहान लि. × बिहान थप + साँझ लि. × साँझ थप); बिक्री = आफ्नो बिक्री + चलान आउट − चलान इन। थप (+) / घट (−) बिक्री रकममा लाग्छ र शाखाले पाउनुपर्ने बाँकी = समायोजित बिक्री रकम − कृषक रकम (<span style="color:#1b7f3b">हरियो</span> = शाखाले पाउने, <span style="color:#c0392b">रातो</span> = कमी)।</p>' +
      '<h3>➕➖ बिक्री रकममा थप / घट <small>' + esc(lab(key)) + '</small></h3><div class="report"><table class="tbl"><thead><tr><th>शाखा</th><th>थप (+)</th><th>घट (−)</th><th>कारण</th><th>कृषकबाट सङ्कलन</th></tr></thead><tbody>' + rows.slice(0, 8).map((r, i) => adjRow(i)).join('') + '</tbody></table></div>' +
      '<button class="btn green" id="sv">💾 थप / घट सुरक्षित गर्ने</button>' +
      '<h3>👤 शाखा सञ्चालकको पारिश्रमिक <small>(दर सेटिङ — सबै session मा लागू)</small></h3><div class="report"><table class="tbl"><thead><tr><th>शाखा</th><th>रु./फ्याट युनिट</th><th>रु./लिटर</th><th>% सङ्कलनको</th><th class="n">यस session को पारिश्रमिक</th></tr></thead><tbody>' + rows.slice(0, 8).map((r, i) => mgRow(i)).join('') + '<tr><td colspan="4"><b>जम्मा</b></td><td class="n"><b>' + f0(tot(i => i < 8 ? mgrPay(i) : 0)) + '</b></td></tr></tbody></table></div>' +
      '<button class="btn green" id="sm">💾 पारिश्रमिक दर सुरक्षित गर्ने</button><p class="help">पारिश्रमिक = कृषक फ्याट युनिट × दर + कृषक लिटर × दर + (कृषकबाट सङ्कलन × %)। दरहरू तपाईंले तोक्नुहोस्; खाली = ०।</p>',
    after() {
      const f = document.querySelector('.ctl form'), go2 = () => go('#/sess?k=' + key + '&r=' + f.elements.r.value + '&me=' + f.elements.me.value + '&ee=' + f.elements.ee.value);
      ['r', 'me', 'ee'].forEach(n => { f.elements[n].onchange = go2; });
      $('#sv').onclick = () => { const o = Object.assign({}, ad.adj || {}); o[key] = {}; document.querySelectorAll('[data-a]').forEach(el => { const i = el.dataset.a, k = +el.dataset.f; (o[key][i] = o[key][i] || [0, 0, '', 0])[k] = k === 2 ? el.value.trim() : (+toNum(el.value) || 0); }); ad.adj = o; ad.id = 'ssna'; putRec('ssn', ad); persist(); cloudSync(); toast('✔ सुरक्षित भयो'); render(); };
      $('#sm').onclick = () => { const o = {}; document.querySelectorAll('[data-m]').forEach(el => { const i = el.dataset.m, k = +el.dataset.f; (o[i] = o[i] || [0, 0, 0])[k] = +toNum(el.value) || 0; }); ad.mgr = o; ad.id = 'ssna'; putRec('ssn', ad); persist(); cloudSync(); toast('✔ सुरक्षित भयो'); render(); };
    },
  };
};
