'use strict';
/* ========== Reports, settings, backup ========== */
R.reports = () => ({
  title: '📊 रिपोर्ट',
  html: '<div class="tiles small">' +
    '<a class="tile c1" href="#/rday"><span class="ic">📅</span>दैनिक रिपोर्ट</a>' +
    '<a class="tile c2" href="#/rsales"><span class="ic">🏪</span>सेन्टर अनुसार बिक्री</a>' +
    '<a class="tile c4" href="#/rstock"><span class="ic">📦</span>स्टक आम्दानी-खर्च</a>' +
    '<a class="tile c3" href="#/purchases"><span class="ic">📥</span>खरिद सूची</a>' +
    '<a class="tile c11" href="#/payments"><span class="ic">💰</span>रकम कारोबार</a>' +
    '<a class="tile c8" href="#/parties"><span class="ic">📒</span>खाता बाँकी</a>' +
    '<a class="tile c5" href="#/salary"><span class="ic">👷</span>तलब पाना</a>' +
    '<a class="tile c9" href="#/backup"><span class="ic">💾</span>Excel / ब्याकअप</a></div>',
});

function salesMatrix(from, to) {
  const ch = live('chalans').filter(c => inRange(c.date, from, to));
  const pids = [...new Set(ch.map(c => c.party))];
  const parties = customers().filter(p => pids.includes(p.id)).concat(pids.filter(id => !customers().find(p => p.id === id)).map(id => anyId('parties', id) || { id, name: '?' }));
  const iids = [...new Set(ch.flatMap(c => (c.lines || []).map(l => l.item)))];
  const items = allItems().filter(i => iids.includes(i.id));
  const Q = {}, A = {};
  ch.forEach(c => (c.lines || []).forEach(l => { const k = c.party + '|' + l.item; Q[k] = (Q[k] || 0) + (+l.qty || 0); A[c.party] = (A[c.party] || 0) + r2(l.qty * l.rate); }));
  return { ch, parties, items, Q, A };
}
R.rsales = (a, q) => {
  const [from, to] = getRange(q);
  const { ch, parties, items, Q, A } = salesMatrix(from, to);
  const tq = i => parties.reduce((s, p) => s + (Q[p.id + '|' + i.id] || 0), 0);
  const ta = parties.reduce((s, p) => s + (A[p.id] || 0), 0);
  return {
    title: '🏪 सेन्टर अनुसार बिक्री',
    html: rangeBar(from, to, 'rsales') + '<div class="amtbox"><span>' + nd(ch.length) + ' चलान</span><b>' + money(ta) + '</b></div>' +
      (ch.length ? '<div class="report"><table class="tbl"><thead><tr><th>सेन्टर</th>' + items.map(i => '<th class="n">' + esc(i.name) + '<br><small>' + esc(i.unit || '') + '</small></th>').join('') + '<th class="n">रकम</th></tr></thead><tbody>' +
        parties.map(p => '<tr class="tap" onclick="go(\'#/chalans?from=' + from + '&to=' + to + '&party=' + p.id + '\')"><td>' + esc(p.name) + '</td>' + items.map(i => '<td class="n">' + (Q[p.id + '|' + i.id] ? num(Q[p.id + '|' + i.id]) : '') + '</td>').join('') + '<td class="n">' + money(A[p.id] || 0, false) + '</td></tr>').join('') +
        '</tbody><tfoot><tr><td>जम्मा</td>' + items.map(i => '<td class="n">' + num(tq(i)) + '</td>').join('') + '<td class="n">' + money(ta, false) + '</td></tr></tfoot></table></div>' +
        '<button class="btn blue" id="sh">📤 रिपोर्ट पठाउने</button>' : '<div class="empty">यो मितिमा बिक्री छैन</div>'),
    after() {
      bindRange('rsales');
      const sh = $('#sh'); if (sh) sh.onclick = () => showDoc({
        title: '🏪 सेन्टर अनुसार दाना बिक्री', sub: bsLabel(from) + (from !== to ? ' देखि ' + bsLabel(to) + ' सम्म' : ''),
        table: { cols: [{ h: 'सेन्टर', flex: 1 }].concat(items.map(i => ({ h: i.name, r: 1 }))).concat([{ h: 'रकम', r: 1 }]), rows: parties.map(p => [p.name].concat(items.map(i => Q[p.id + '|' + i.id] ? num(Q[p.id + '|' + i.id]) : '')).concat([money(A[p.id] || 0, false)])), foot: [['जम्मा'].concat(items.map(i => num(tq(i)))).concat([money(ta, false)])] },
      }, 'Bikri-' + from + '-' + to, 'सेन्टर अनुसार बिक्री ' + bsLabel(from) + (from !== to ? ' - ' + bsLabel(to) : ''));
    },
  };
};
function shareStock(from, to) {
  const rows = stockTable(from, to);
  showDoc({
    title: '📦 स्टक रिपोर्ट', sub: bsLabel(from) + ' देखि ' + bsLabel(to) + ' सम्म',
    table: { cols: [{ h: 'सामान', flex: 1 }, { h: 'एकाइ' }, { h: 'सुरु', r: 1 }, { h: 'आम्दानी', r: 1 }, { h: 'चलान', r: 1 }, { h: 'फिर्ता', r: 1 }, { h: 'मिलान', r: 1 }, { h: 'बाँकी', r: 1 }], rows: rows.map(r => [r.item.name, r.item.unit || '', num(r.open), num(r.inq), num(r.outq), num(r.ret), num(r.adj), num(r.bal)]) },
  }, 'Stock-' + to, 'स्टक रिपोर्ट ' + bsLabel(to));
}
R.rstock = (a, q) => {
  const [from, to] = getRange(q);
  const rows = stockTable(from, to);
  return {
    title: '📦 स्टक आम्दानी-खर्च',
    html: rangeBar(from, to, 'rstock') + '<div class="report"><table class="tbl"><thead><tr><th>सामान</th><th class="n">सुरु</th><th class="n">आम्दानी</th><th class="n">चलान</th><th class="n">फिर्ता</th><th class="n">मिलान</th><th class="n">बाँकी</th><th class="n">मूल्य</th></tr></thead><tbody>' +
      rows.map(r => '<tr class="tap" onclick="go(\'#/item/' + r.item.id + '?from=' + from + '&to=' + to + '\')"><td>' + esc(r.item.name) + ' <small>' + esc(r.item.unit || '') + '</small></td><td class="n">' + num(r.open) + '</td><td class="n">' + num(r.inq) + '</td><td class="n">' + num(r.outq) + '</td><td class="n">' + num(r.ret) + '</td><td class="n">' + num(r.adj) + '</td><td class="n"><b>' + num(r.bal) + '</b></td><td class="n">' + money(r.value, false) + '</td></tr>').join('') +
      '</tbody><tfoot><tr><td>जम्मा मूल्य</td><td></td><td></td><td></td><td></td><td></td><td></td><td class="n">' + money(rows.reduce((s, r) => s + r.value, 0), false) + '</td></tr></tfoot></table></div>' +
      '<p class="help">मूल्य = बाँकी × खरिद दर</p><button class="btn blue" id="sh">📤 स्टक रिपोर्ट पठाउने</button>',
    after() { bindRange('rstock'); $('#sh').onclick = () => shareStock(from, to); },
  };
};
R.rday = d => {
  const date = d && BS.valid(d) ? d : BS.today();
  const ch = live('chalans').filter(c => c.date === date).sort(byDate);
  const pu = live('purchases').filter(c => c.date === date);
  const py = live('payments').filter(c => c.date === date);
  const items = {}; ch.forEach(c => c.lines.forEach(l => { items[l.item] = (items[l.item] || 0) + (+l.qty || 0); }));
  const tot = ch.reduce((a, c) => a + c.total, 0), cash = ch.reduce((a, c) => a + (+c.recv || 0), 0) + py.filter(p => p.dir !== 'out').reduce((a, p) => a + p.amount, 0);
  const spec = () => ({
    title: '📅 दैनिक रिपोर्ट', sub: bsLabel(date, true),
    table: { cols: [{ h: 'चलान नं.' }, { h: 'पाउने' }, { h: 'सामान', flex: 1 }, { h: 'रकम', r: 1 }], rows: ch.map(c => [chalanNo(c), partyName(c.party), c.lines.map(l => itemName(l.item) + ' ' + num(l.qty)).join(', '), money(c.total, false)]), foot: [['', 'जम्मा', Object.entries(items).map(([i, q]) => itemName(i) + ' ' + num(q)).join(', '), money(tot, false)]] },
    after: [['आजको बिक्री', money(tot, false)], ['आज प्राप्त नगद/बैंक', money(cash, false)], ['आज खरिद (स्टक आम्दानी)', money(pu.reduce((a, p) => a + p.total, 0), false)], ['जम्मा लिनुपर्ने (सबै सेन्टर)', money(customers().reduce((a, p) => a + Math.max(0, partyBalance(p.id, date)), 0), false), true]],
  });
  return {
    title: '📅 दैनिक रिपोर्ट',
    html: '<div class="card ctl">' + dateField('date', date) + '</div>' +
      '<div class="stats"><div><span>चलान</span><b>' + nd(ch.length) + '</b></div><div><span>बिक्री</span><b>' + money(tot, false) + '</b></div><div><span>प्राप्त</span><b>' + money(cash, false) + '</b></div></div>' +
      '<h3>📦 आज गएको सामान</h3>' + (Object.keys(items).length ? '<table class="tbl">' + Object.entries(items).map(([i, q]) => '<tr><td>' + esc(itemName(i)) + '</td><td class="n">' + num(q) + ' ' + esc(itemUnit(i)) + '</td><td class="n">बाँकी स्टक: ' + num(stockOf(i, date)) + '</td></tr>').join('') + '</table>' : '<div class="empty">छैन</div>') +
      '<h3>🧾 चलान</h3>' + ch.map(c => listRow('#/chview/' + c.id, chalanNo(c), '<b>' + esc(partyName(c.party)) + '</b><small>' + c.lines.map(l => esc(itemName(l.item)) + ' ' + num(l.qty)).join(', ') + '</small>', money(c.total, false))).join('') +
      (pu.length ? '<h3>📥 खरिद</h3>' + pu.map(p => listRow('#/purchase/' + p.id, '📥', esc(p.party ? partyName(p.party) : '—') + '<small>' + p.lines.map(l => esc(itemName(l.item)) + ' ' + num(l.qty)).join(', ') + '</small>', money(p.total, false))).join('') : '') +
      (py.length ? '<h3>💰 रकम</h3>' + py.map(p => listRow('#/pay/' + p.id, p.dir === 'out' ? '💸' : '💰', esc(partyName(p.party)), money(p.amount, false))).join('') : '') +
      '<button class="btn big blue" id="sh">📤 दैनिक रिपोर्ट पठाउने</button>',
    after() { $('.ctl input[name=date]').addEventListener('change', e => go('#/rday/' + e.target.value)); $('#sh').onclick = () => showDoc(spec(), 'Dainik-' + date, 'दैनिक रिपोर्ट ' + bsLabel(date)); },
  };
};

/* ---------- CSV (opens in Excel) & backup ---------- */
function csv(rows) { return '﻿' + rows.map(r => r.map(v => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\r\n'); }
R.backup = () => ({
  title: '💾 Excel / ब्याकअप',
  html: '<div class="card"><div class="lb">📊 Excel मा खोल्ने (CSV)</div>' +
    '<button class="btn blue" data-x="chalan">🧾 सबै चलान (सामान अनुसार)</button><button class="btn blue" data-x="stock">📦 स्टक (आजसम्म)</button><button class="btn blue" data-x="khata">📒 खाता बाँकी</button><button class="btn blue" data-x="att">🗓️ हाजिरी</button></div>' +
    '<div class="card"><div class="lb">💾 पूरा ब्याकअप</div><p class="help">सबै डाटा एउटा फाइलमा सेभ हुन्छ। फोन फेर्दा वा अनलाइन नभएमा यसैबाट फिर्ता ल्याउन सकिन्छ।</p>' +
    '<button class="btn green" id="bk">⬇️ ब्याकअप फाइल बनाउने</button><button class="btn grey" id="rs">⬆️ ब्याकअप फाइलबाट फिर्ता ल्याउने</button></div>',
  after() {
    const td = BS.today();
    $$('[data-x]').forEach(b => b.onclick = () => {
      const x = b.dataset.x; let rows;
      if (x === 'chalan') { rows = [['चलान नं', 'मिति', 'पाउने', 'सामान', 'परिमाण', 'एकाइ', 'दर', 'रकम', 'सवारी', 'चालक', 'नगद प्राप्त', 'कैफियत', 'प्रविष्टि गर्ने']]; live('chalans').sort(byDate).forEach(c => c.lines.forEach((l, i) => rows.push([chalanNo(c), c.date, partyName(c.party), itemName(l.item), l.qty, itemUnit(l.item), l.rate, r2(l.qty * l.rate), i ? '' : c.vehicle, i ? '' : c.driver ? staffName(c.driver) : '', i ? '' : c.recv || '', i ? '' : c.note, c.by]))); }
      if (x === 'stock') { rows = [['सामान', 'एकाइ', 'सुरु', 'आम्दानी', 'चलान', 'फिर्ता', 'मिलान', 'बाँकी', 'मूल्य']]; stockTable('2000-01-01', td).forEach(r => rows.push([r.item.name, r.item.unit, toNum(r.item.opening), r.inq, r.outq, r.ret, r.adj, r.bal, r.value])); }
      if (x === 'khata') { rows = [['नाम', 'प्रकार', 'फोन', 'बाँकी (+लिनुपर्ने / -दिनुपर्ने)']]; customers().concat(suppliers()).forEach(p => rows.push([p.name, PTYPE[p.type], p.phone, partyBalance(p.id)])); }
      if (x === 'att') { rows = [['मिति', 'कर्मचारी', 'हाजिरी']]; live('attend').sort(byDate).forEach(a => rows.push([a.date, staffName(a.staff), (ATT[a.status] || {}).name])); }
      saveFile('dana-' + x + '-' + td + '.csv', csv(rows), 'text/csv');
    });
    $('#bk').onclick = () => { const o = { app: 'setidevi-dana', ver: APP_VERSION, at: new Date().toISOString() }; COLS.forEach(c => o[c] = S[c]); o.settings = S.settings; saveFile('dana-backup-' + td + '.json', JSON.stringify(o), 'application/json'); };
    $('#rs').onclick = () => {
      const i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
      i.onchange = async () => {
        try {
          const o = JSON.parse(await i.files[0].text()); if (o.app !== 'setidevi-dana') throw new Error('यो दाना एपको ब्याकअप होइन');
          if (!(await ask('ब्याकअपको डाटा थप्ने? (एउटै रेकर्ड भए नयाँ राखिन्छ)', false))) return;
          let n = 0;
          COLS.forEach(c => (o[c] || []).forEach(r => { const j = S[c].findIndex(x => x.id === r.id); if (j < 0) { S[c].push(r); S.dirty[c + ':' + r.id] = 1; n++; } else if ((r.u || '') > (S[c][j].u || '')) { S[c][j] = r; S.dirty[c + ':' + r.id] = 1; n++; } }));
          persist(); toast('✔ ' + nd(n) + ' रेकर्ड फिर्ता आयो'); go('#/home');
        } catch (e) { toast('त्रुटि: ' + e.message); }
      };
      i.click();
    };
  },
});

/* ---------- settings ---------- */
R.settings = () => {
  const st = S.settings;
  return {
    title: '⚙️ सेटिङ',
    html: '<a class="btn big blue" href="#/cloud">☁️ अनलाइन (लगइन / सिंक)</a>' +
      '<div class="row2"><a class="btn grey" href="#/items">📦 सामानहरू</a><a class="btn grey" href="#/parties">🏪 सेन्टर / खाता</a></div>' +
      '<div class="row2"><a class="btn grey" href="#/staff">👷 कर्मचारी</a><a class="btn grey" href="#/backup">💾 ब्याकअप</a></div>' +
      '<form id="f" class="card" onsubmit="return false"><div class="lb">🏢 चलानमा देखिने संस्थाको विवरण</div>' +
      txtIn('org', 'संस्थाको नाम', st.org) + txtIn('addr', 'ठेगाना', st.addr) + '<div class="row2">' + txtIn('phone', 'फोन', st.phone, 'inputmode="tel"') + txtIn('pan', 'प्यान नं.', st.pan) + '</div>' +
      '<label class="check"><input type="checkbox" name="showBal" ' + (st.showBal !== false ? 'checked' : '') + '> चलानमा अघिल्लो बाँकी र जम्मा बाँकी देखाउने</label>' +
      '<label class="check"><input type="checkbox" name="shareText" ' + (st.shareText !== false ? 'checked' : '') + '> फोटोसँगै छोटो सन्देश पनि पठाउने</label>' +
      '<div class="lb">अंक</div>' + choice('digits', [{ v: 'ne', label: '१२३ नेपाली' }, { v: 'en', label: '123 English' }], st.digits, 'two') +
      '<label class="check"><input type="checkbox" name="big" ' + (st.big ? 'checked' : '') + '> ठूलो अक्षर</label>' +
      '<button class="btn big green" id="save">💾 सेभ</button></form><p class="help center">सेतीदेवी दाना व्यवस्थापन · संस्करण ' + nd(APP_VERSION) + '</p>',
    after() {
      $('#save').onclick = () => { const v = vals($('#f')); Object.assign(st, { org: v.org.trim(), addr: v.addr.trim(), phone: v.phone.trim(), pan: v.pan.trim(), showBal: v.showBal, shareText: v.shareText, digits: v.digits, big: v.big }); persist(); if (typeof pushSettings === 'function') pushSettings(); toast('✔ सेभ भयो'); render(); };
    },
  };
};
