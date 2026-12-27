'use strict';
/* ========== Online: one shared Firebase database for every phone (phone + PIN login) — see fbsrv.js ========== */
const SYNC_COLS = COLS.concat(['conf']);
// an older server does not know the new kinds of record: keep them waiting on the phone until it is updated
const srvOld = () => loggedIn() && !!cloud().lastSync && !(cloud().srv >= 4);
const canSend = k => { const c = k.slice(0, k.indexOf(':')), v = cloud().srv || 0; return NEW4.includes(c) ? v >= 4 : NEW3.includes(c) ? v >= 3 : v >= 2 || !NEW_COLS.includes(c); };
const cloud = () => (S.cloud = S.cloud || { url: '', phone: '', token: '', name: '', role: '', cursor: 0, lastSync: '', lastError: '' });
const loggedIn = () => !isDemo() && !!(cloud().token && cloud().phone);
const cleanDigits = s => String(s || '').replace(/[०-९]/g, d => DEV.indexOf(d)).replace(/\D/g, '');

// Readable columns written to the Google Sheet (the full record is stored too, in the "json" column)
function cloudView(col, r) {
  if (r.del) return { deleted: 'yes' };
  const lines = l => (l || []).map(x => itemName(x.item) + ' ' + x.qty + ' ' + itemUnit(x.item) + ' @' + x.rate).join(', ');
  switch (col) {
    case 'items': return { name: r.name, unit: r.unit, buy_rate: r.buyRate, sale_rate: r.saleRate, opening: r.opening, min_qty: r.minQty, active: r.active === false ? 'no' : 'yes' };
    case 'parties': return { name: r.name, type: (PTYPE[r.type] || '').replace(/^\S+\s/, ''), phone: r.phone, opening: r.opening, active: r.active === false ? 'no' : 'yes' };
    case 'chalans': return { chalan_no: (r.fy ? String(r.fy).slice(-2) + '-' : '') + r.no, date: r.date, party: partyName(r.party), items: lines(r.lines), total: r.total, discount: r.disc || '', status: (ST[stOf(r)] || {}).name, cash_received: r.recv || '', vehicle: r.vehicle, driver: r.driver ? staffName(r.driver) : '', note: r.note };
    case 'purchases': return { date: r.date, supplier: r.party ? partyName(r.party) : '', bill_no: r.bill, items: lines(r.lines), total: r.total, landed_cost: landed(r).total, status: (ST[stOf(r)] || {}).name, paid: r.paid || '', note: r.note };
    case 'payments': return { date: r.date, party: partyName(r.party), in_out: r.dir === 'out' ? 'भुक्तानी दिइयो' : 'रकम प्राप्त', amount: r.amount, mode: r.mode === 'bank' ? 'बैंक' : 'नगद', note: r.note };
    case 'adjusts': return { date: r.date, type: (ADJ[r.type] || {}).name || r.type, item: itemName(r.item), qty: r.qty, party: r.party ? partyName(r.party) : '', amount: r.amount || '', note: r.note };
    case 'staff': return { name: r.name, phone: r.phone, post: r.post, join_date: r.join, pay_type: r.payType === 'day' ? 'दैनिक' : 'मासिक', salary: r.salary, active: r.active === false ? 'no' : 'yes' };
    case 'attend': return { date: r.date, staff: staffName(r.staff), status: (ATT[r.status] || {}).name || r.status };
    case 'staffpay': return { date: r.date, staff: staffName(r.staff), type: r.type === 'advance' ? 'एडभान्स' : r.type === 'bonus' ? 'बोनस' : r.type === 'deduct' ? 'कटौती' : 'तलब', amount: r.amount, mode: r.mode === 'bank' ? 'बैंक' : 'नगद', note: r.note };
    case 'work': return { date: r.date, staff: staffName(r.staff), work: r.text };
    case 'machines': return { name: r.name, no: r.no, dept: unitName(r.dept), status: (MST[r.status] || {}).name, capacity_kg_hr: r.cap, last_service: r.lastService, active: r.active === false ? 'no' : 'yes' };
    case 'units': return { name: r.name, type: r.type, active: r.active === false ? 'no' : 'yes' };
    case 'xcats': return { name: r.name, cost_group: BUCKETS[r.bucket], active: r.active === false ? 'no' : 'yes' };
    case 'prods': return { date: r.date, product: itemName(r.item), machine: machName(r.machine), operator: staffName(r.operator), start: r.start, end: r.end, hours: r.hours, bora: r.bora, kg: r.kg, waste_kg: r.waste, reject_kg: r.reject, down_min: r.down, electric_units: r.units, raw_used: (r.raws || []).filter(l => l.used).map(l => itemName(l.item) + ' ' + l.used + ' ' + itemUnit(l.item)).join(', '), status: (ST[stOf(r)] || {}).name, note: r.note };
    case 'expenses': return { date: r.date, category: xcatName(r.cat), description: r.desc, amount: r.amount, mode: r.mode, paid_to: r.to, dept: unitName(r.dept), product: r.item ? itemName(r.item) : '', machine: machName(r.machine), bora: r.bora, status: (ST[stOf(r)] || {}).name };
    case 'reports': return { report_no: r.no, date: r.date, category: RC[r.cat], dept: unitName(r.dept), details: r.text, status: (ST[stOf(r)] || {}).name };
    case 'comments': return { date: r.date, on: TXNAME[r.col], comment: r.text };
    case 'msgs': return { date: r.date, kind: MK[r.kind], to: toName(r.to), title: r.title, text: r.text, due: r.due };
    case 'acks': return { kind: r.kind === 'dlv' ? 'डेलिभरी' : 'निर्देशन', status: r.st || '', note: r.note || '' };
    case 'audits': return { date: r.date, kind: r.col, record: r.rid, action: r.act, reason: r.why };
    case 'bitems': return { name: r.name, category: (BCAT[r.cat] || ''), variant: r.variant, unit: r.unit, active: r.active === false ? 'no' : 'yes' };
    case 'bmoves': return { date: r.date, branch: brName(r.branch), item: bitemName(r.item), kind: (BMK[r.kind] || {}).name, qty: r.qty, to_branch: r.to ? brName(r.to) : '', note: r.note };
    case 'cows': return { tag: r.tag, name: r.name, breed: r.breed, sex: r.sex, status: COW_ST[r.status], born: r.dob, mother: r.mother ? cowName(r.mother) : '', source: r.src === 'bought' ? 'किनेको' : 'फार्ममै', price: r.price || '', weight_kg: r.weight || '', note: r.note };
    case 'fmilk': return { date: r.date, cow: cowName(r.cow), morning_l: r.am || '', evening_l: r.pm || '', total_l: r3((+r.am || 0) + (+r.pm || 0)) };
    case 'fmsale': return { date: r.date, to: r.to, litres: r.lit, fat: r.fat || '', rate: r.rate || '', amount: r.amount || '', note: r.note };
    case 'ftreat': return { date: r.date, cow: cowName(r.cow), problem: r.problem, medicine: r.medicine, vet: r.vet, cost: r.cost || '', follow_up: r.next || '', result: r.res, note: r.note };
    case 'fbreed': return { date: r.date, cow: cowName(r.cow), what: (BRK[r.kind] || '').replace(/^\S+\s/, ''), bull_semen: r.bull || '', result: r.result === 'positive' ? 'गाभिन' : r.result === 'negative' ? 'गाभिन छैन' : '', expected_calving: r.exp || '', calf: r.calfTag || '', note: r.note };
    case 'fvacc': return { date: r.date, cow: cowName(r.cow), kind: r.kind, name: r.name, next: r.next || '', cost: r.cost || '', note: r.note };
    case 'ffeed': return { date: r.date, cow: cowName(r.cow), feed: r.item ? bitemName(r.item) : r.what, qty_kg: r.qty, rate: r.rate || '', amount: r.amount || '', note: r.note };
    case 'fexp': return { date: r.date, in_out: r.kind === 'in' ? 'आम्दानी' : 'खर्च', category: r.cat, amount: r.amount, note: r.note };
    case 'vehs': return { name: r.name, no: r.no, fuel: r.fuel, meter_unit: r.munit, start_meter: r.meter || '', service_every: r.svcEvery || '', insurance: r.ins || '', bluebook: r.blue || '', road_tax: r.tax || '', pollution: r.poll || '', active: r.active === false ? 'no' : 'yes' };
    case 'vtrips': return { date: r.date, vehicle: vehName(r.veh), kind: (VK[r.kind] || '').replace(/^\S+\s/, ''), chalan: r.chalan ? chalanNo(anyId('chalans', r.chalan) || {}) : '', place: r.place, goods: r.what, bora: r.bora || '', trips: r.n || 1, meter_from: r.m0 || '', meter_to: r.m1 || '', fare: r.fare || '', note: r.note };
    case 'vfuel': return { date: r.date, vehicle: vehName(r.veh), what: r.what, litres: r.lit, rate: r.rate || '', amount: r.amount || '', meter: r.meter || '', place: r.place, note: r.note };
    case 'vserv': return { date: r.date, vehicle: vehName(r.veh), kind: r.kind, details: r.desc, cost: r.cost || '', meter: r.meter || '', workshop: r.shop, next_service_at: r.nextm || '', note: r.note };
    case 'vexp': return { date: r.date, vehicle: vehName(r.veh), kind: r.kind, amount: r.amount, note: r.note };
    case 'conf': return { org: r.org, addr: r.addr, phone: r.phone, pan: r.pan };
  }
  return {};
}
const CONF_KEYS = ['org', 'addr', 'phone', 'pan', 'labourMode', 'deadline', 'cashOpen', 'bankOpen', 'unusual', 'boraKg', 'vehicle'];
function pushSettings() {
  const st = S.settings; S.conf = S.conf || [];
  const o = { id: 'org' }; CONF_KEYS.forEach(k => { o[k] = st[k]; }); saveRec('conf', o);
}
function applyConf() {
  const c = (S.conf || []).find(x => x.id === 'org' && !x.del); if (!c) return;
  CONF_KEYS.forEach(k => { if (c[k] !== undefined) S.settings[k] = c[k]; });
}
const ERR = { not_found: 'यो फोन नम्बर दर्ता छैन (एडमिनले प्रयोगकर्ता बनाउनुपर्छ)', wrong_pin: 'मोबाइल नम्बर वा PIN मिलेन', locked: 'धेरै पटक गलत PIN — १५ मिनेटपछि प्रयास गर्नुहोस्', exists: 'यो नम्बर पहिले नै दर्ता छ — लगइन गर्नुहोस्', pending: 'दर्ता भयो। एडमिनले ⚙️ सेटिङ → 👥 प्रयोगकर्ता बाट स्वीकृत गरेपछि लगइन गर्न सकिन्छ', disabled: 'यो खाता बन्द गरिएको छ', bad_phone: 'फोन नम्बर मिलेन', bad_pin: 'PIN ४ देखि ६ अंकको हुनुपर्छ', denied: 'यो काम गर्ने अनुमति छैन', last_admin: 'कम्तीमा एक जना एडमिन चालु हुनुपर्छ', no_name: 'नाम लेख्नुहोस्', auth: 'फेरि लगइन गर्नुहोस्', no_url: 'सर्भर ठेगाना राखिएको छैन', bad_response: 'सर्भरबाट जवाफ मिलेन', offline: 'इन्टरनेट छैन', server: 'सर्भरमा समस्या — केही बेरपछि फेरि प्रयास गर्नुहोस्', no_sdk: 'एप पूरै डाउनलोड भएको छैन — एप फेरि खोल्नुहोस्', nopin: 'बाँकी परिवर्तन सेभ भयो। तर अर्काको PIN एडमिनले फेर्न मिल्दैन — उसले आफैं ☁️ अनलाइन → PIN फेर्ने गर्नुपर्छ (बिर्सेमा खाता मेटेर फेरि बनाउनुहोस्)' };
const pendingCount = () => Object.keys(S.dirty || {}).length + Object.keys(S.fileq || {}).length;

let syncing = false, syncTimer = null;
function scheduleSync(ms = 3000) { if (!loggedIn()) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => cloudSync(), ms); }
async function cloudSync(manual) {
  if (!loggedIn() || syncing) return false;
  if (!navigator.onLine) { if (manual) toast('📵 इन्टरनेट छैन'); return false; }
  syncing = true; const c = cloud();
  try {
    let more = true, rounds = 0, got = 0, res0 = {};
    while (more && rounds < 20) {
      rounds++;
      const keys = Object.keys(S.dirty || {}).filter(canSend).slice(0, 150);
      const up = {}, sent = {};
      keys.forEach(k => {
        const i = k.indexOf(':'), col = k.slice(0, i), id = k.slice(i + 1);
        const r = (S[col] || []).find(x => x.id === id);
        if (!r) { delete S.dirty[k]; return; }
        (up[col] = up[col] || []).push({ id, view: cloudView(col, r), rec: r }); sent[k] = r.u;
      });
      const res = await cloudCall({ action: 'sync', phone: c.phone, token: c.token, version: APP_VERSION, since: c.cursor || 0, upserts: up }); res0 = res;
      if (!res.ok) {
        if (res.error === 'auth' || res.error === 'disabled') { c.token = ''; c.locked = true; c.lastError = ERR[res.error]; flush(); toast('🔒 ' + c.lastError); return false; }
        throw new Error(res.error || 'error');
      }
      // what we sent is now on the server (unless it changed again meanwhile)
      Object.keys(sent).forEach(k => { const i = k.indexOf(':'); const r = (S[k.slice(0, i)] || []).find(x => x.id === k.slice(i + 1)); if (r && r.u === sent[k]) delete S.dirty[k]; });
      c.srv = res.v || 1;
      if (res.users) S.users = res.users;
      (res.rejected || []).forEach(x => { if (x.gone && S[x.kind]) S[x.kind] = S[x.kind].filter(r => r.id !== x.id); });
      if ((res.rejected || []).length) toast('🔒 ' + nd(res.rejected.length) + ' परिवर्तनको अनुमति नभएकोले फिर्ता भयो');
      // take changes made on other phones
      Object.keys(res.changes || {}).forEach(col => {
        if (!SYNC_COLS.includes(col)) return; S[col] = S[col] || [];
        res.changes[col].forEach(r => {
          if (!r || !r.id) return;
          const j = S[col].findIndex(x => x.id === r.id);
          if (j < 0) { S[col].push(r); got++; }
          else if (!S.dirty[col + ':' + r.id] || (r.u || '') >= (S[col][j].u || '')) { if (JSON.stringify(S[col][j]) !== JSON.stringify(r)) got++; S[col][j] = r; delete S.dirty[col + ':' + r.id]; }
        });
      });
      if (res.cursor) c.cursor = res.cursor;
      more = Object.keys(S.dirty).some(canSend) || res.more;
      if (res.name) c.name = res.name;
      // role or department changed → keep only what this person may now see
      if (res.role && (res.role !== c.role || (res.dept || '') !== (c.dept || '')) && !more) {
        c.role = res.role; c.dept = res.dept || ''; wipeSynced(); c.cursor = 0; more = true;
      }
    }
    applyConf(); if (lvl() <= 3) fixDupChalans(); migrate3();
    _cc.clear(); await sendPhotos(); localNotify();
    if (lvl() <= 2 && c.srv >= 2 && res0.backup) cloudCall({ action: 'backup', phone: c.phone, token: c.token }).catch(() => {});
    c.lastSync = new Date().toISOString(); c.lastError = '';
    await flush();
    if (manual) toast('☁️ सिंक भयो ✔');
    if (got && !document.querySelector('form') && !$('#modal').classList.contains('show')) render(); else refreshCloudBadge();
    return true;
  } catch (e) {
    c.lastError = ERR[e.message] || 'सिंक हुन सकेन — इन्टरनेट जाँच्नुहोस्'; flush();
    if (manual) toast('⚠️ ' + c.lastError);
    refreshCloudBadge(); return false;
  } finally { syncing = false; }
}
function wipeSynced() { const keep = r => r.u && r.u < '2001'; SYNC_COLS.forEach(col => { S[col] = (S[col] || []).filter(r => keep(r) || S.dirty[col + ':' + r.id]); }); S.settings.seeded = S.settings.seeded2 = S.settings.seeded3 = false; seed(); _cc.clear(); }
async function sendPhotos() { S.fileq = {}; }
function refreshCloudBadge() { const el = $('#cloudbadge'); if (el) el.outerHTML = cloudBadge(); }
function cloudBadge() {
  if (isDemo()) return '';
  if (srvOld()) return '<a id="cloudbadge" class="cloudbadge wait" href="#/cloud">☁️ सर्भर अपडेट गर्न बाँकी — नयाँ विभागका रेकर्ड यो फोनमा मात्र छन्</a>';
  if (!loggedIn()) return '<a id="cloudbadge" class="cloudbadge ' + (cloud().lastError ? 'err' : 'off') + '" href="#/cloud">☁️ ' + (cloud().lastError ? esc(cloud().lastError) : 'लगइन गर्न यहाँ थिच्नुहोस्') + '</a>';
  const c = cloud(), p = pendingCount();
  const ago = c.lastSync ? Math.round((Date.now() - new Date(c.lastSync)) / 60000) : null;
  const txt = c.lastError ? '⚠️ ' + esc(c.lastError) : p ? '⏳ ' + nd(p) + ' रेकर्ड पठाउन बाँकी' : '✔ सिंक भएको' + (ago !== null ? ' · ' + (ago < 1 ? 'भर्खरै' : ago < 60 ? nd(ago) + ' मिनेट अघि' : nd(Math.round(ago / 60)) + ' घण्टा अघि') : '');
  return '<a id="cloudbadge" class="cloudbadge ' + (c.lastError ? 'err' : p ? 'wait' : 'ok') + '" href="#/cloud">☁️ ' + esc(c.name) + ' · ' + txt + '</a>';
}

R.cloud = () => {
  const c = cloud();
  const urlBox = '';
  if (!loggedIn()) {
    return {
      title: '☁️ अनलाइन',
      html: '<div class="card"><p class="help">☁️ लगइन गरेपछि यो फोनको सबै रेकर्ड Firebase मा सुरक्षित हुन्छ र अरू फोनमा पनि देखिन्छ। इन्टरनेट नभए पनि काम गर्न मिल्छ — इन्टरनेट आएपछि आफैं पठाउँछ।</p></div>' +
        (c.lastError ? '<div class="alert orange">' + esc(c.lastError) + '</div>' : '') + urlBox +
        '<form id="f" class="card" onsubmit="return false">' + choice('mode', [{ v: 'login', icon: '🔑', label: 'लगइन' }, { v: 'register', icon: '🆕', label: 'नयाँ दर्ता' }, { v: 'farmer', icon: '🧑‍🌾', label: 'कृषक' }], 'login', 'two') +
        '<div id="fm" hidden>' + selIn('fbr', '🏪 शाखा', Object.keys(MEMBR).map(k => ({ v: k, label: brName(MEMBR[k]) })), '1') + numIn('fno', '🥛 दूध नम्बर', '') + '</div><div id="phb">' + txtIn('phone', '📞 मोबाइल नम्बर', c.phone || '', 'inputmode="tel"') + '</div>' +
        '<div id="nm" hidden>' + txtIn('name', '👤 तपाईंको नाम', '') + '</div>' +
        fld('🔢 ४–६ अंकको PIN', '<input class="inp num pin" name="pin" inputmode="numeric" maxlength="6" autocomplete="off" type="password">') +
        '<div id="pin2" hidden>' + fld('🔢 PIN फेरि', '<input class="inp num pin" name="pin2" inputmode="numeric" maxlength="6" autocomplete="off" type="password">') + '</div>' +
        '<button class="btn big green" id="go">✔ लगइन</button></form>' +
        '<p class="help">पहिलो पटक दर्ता गर्ने व्यक्ति एडमिन हुन्छ। अरूले दर्ता गरेपछि एडमिनले एपमै <b>👥 प्रयोगकर्ता</b> मा गएर स्वीकृत गर्छ र तह (भूमिका) तोक्छ।</p>',
      after() {
        const f = $('#f'); const mode = () => vals(f).mode;
        f.addEventListener('change', e => { if (e.target.name === 'mode') { $('#fm').hidden = mode() !== 'farmer'; $('#phb').hidden = mode() === 'farmer'; const reg = mode() === 'register'; $('#nm').hidden = !reg; $('#pin2').hidden = !reg; $('#go').textContent = reg ? '✔ दर्ता गर्ने' : '✔ लगइन'; } });
        $('#go').onclick = async () => {
          const v = vals(f); const far = mode() === 'farmer', phone = far ? memPhone(MEMBR[v.fbr], toNum(v.fno)) : cleanDigits(v.phone), pin = cleanDigits(v.pin);
          if (far && !toNum(v.fno)) { toast('दूध नम्बर लेख्नुहोस्'); return; }
          if (phone.length < 7) { toast('मोबाइल नम्बर लेख्नुहोस्'); return; }
          if (pin.length < 4) { toast('४ देखि ६ अंकको PIN लेख्नुहोस्'); return; }
          const reg = mode() === 'register';
          if (reg && !v.name.trim()) { toast('नाम लेख्नुहोस्'); return; }
          if (reg && cleanDigits(v.pin2) !== pin) { toast('दुवै PIN मिलेन'); return; }
          const b = $('#go'); b.disabled = true; b.textContent = '⏳ …';
          try {
            const res = await cloudCall(reg ? { action: 'register', phone, pin, name: v.name.trim() } : { action: 'login', phone, pin });
            if (!res.ok) { c.lastError = ''; toast('⚠️ ' + (ERR[res.error] || res.error)); if (res.error === 'pending') { c.phone = phone; c.lastError = ERR.pending; persist(); render(); } return; }
            const first = !c.owner, other = c.owner && c.owner !== phone;
            if (other) { S.dirty = {}; S.fileq = {}; wipeSynced(); S.users = []; }       // another person's phone data is not mixed in
            Object.assign(c, { phone, token: res.token, name: res.name, role: res.role, dept: res.dept || '', owner: phone, locked: false, lastError: '', cursor: 0 });
            // everything on this phone goes up once
            if (first) SYNC_COLS.forEach(col => (S[col] || []).forEach(r => { if (r.u && r.u > '2001') S.dirty[col + ':' + r.id] = 1; }));
            persist();
            toast('⏳ डाटा मिलाउँदै…');
            await cloudSync(); toast('☁️ अनलाइन भयो ✔'); render();
          } catch (e) { toast('⚠️ ' + (ERR[e.message] || 'जडान हुन सकेन')); }
          finally { const b2 = $('#go'); if (b2) { b2.disabled = false; b2.textContent = mode() === 'register' ? '✔ दर्ता गर्ने' : '✔ लगइन'; } }
        };
      },
    };
  }
  return {
    title: '☁️ अनलाइन',
    html: cloudBadge() + '<div class="card"><div class="kv"><span>👤 ' + esc(c.name) + ' <small>' + roleName(myRole()) + (c.dept ? ' · ' + esc(placeName(c.dept)) : '') + '</small>' + '</span><b>📞 ' + nd(c.phone) + '</b></div>' +
      '<div class="kv"><span>⏳ पठाउन बाँकी</span><b>' + nd(pendingCount()) + '</b></div>' +
      '<p class="help">अन्तिम सिंक: ' + (c.lastSync ? new Date(c.lastSync).toLocaleString('en-GB') : '—') + '</p>' +
      '<button class="btn big green" id="sync">🔄 अहिले सिंक गर्ने</button><button class="btn grey" id="full">⬇️ सबै डाटा फेरि तान्ने</button></div>' +
      '<p class="help">इन्टरनेट भएको बेला हरेक सेभपछि र हरेक ५ मिनेटमा आफैं सिंक हुन्छ।</p>' +
      (lvl() === 1 ? '<label class="btn grey">📥 Dairy co. बाट आएको फाइल (सदस्य र दूध) import<input type="file" id="memf" accept=".json" hidden></label>' : '') + (lvl() === 1 ? '<button class="btn grey" id="mig">⬆️ यो फोनको सबै डाटा Firebase मा पठाउने (एकपटक)</button>' : '') +
      (c.srv >= 2 ? '<button class="btn grey" id="chpin">🔢 PIN फेर्ने</button>' : '') + (lvl() === 1 && c.srv >= 2 ? '<a class="btn blue" href="#/users">👥 प्रयोगकर्ता र तह</a>' : '') +
      '<button class="btn red" id="logout">🚪 लगआउट</button>' + urlBox,
    after() {
      $('#sync').onclick = async () => { await cloudSync(true); render(); };
      const cp = $('#chpin'); if (cp) cp.onclick = () => {
        const m = modal('<form onsubmit="return false"><h3>🔢 PIN फेर्ने</h3>' + ['पुरानो PIN', 'नयाँ PIN (४–६ अंक)'].map((l, i) => fld(l, '<input class="inp num pin" name="p' + i + '" inputmode="numeric" maxlength="6" type="password">')).join('') + '<button class="btn green" id="pok">💾 सेभ</button></form>');
        $('#pok').onclick = async () => { const v = vals(m); try { const r = await cloudCall({ action: 'setpin', phone: c.phone, token: c.token, old: cleanDigits(v.p0), pin: cleanDigits(v.p1) }); toast(r.ok ? '✔ PIN फेरियो' : '⚠️ ' + (ERR[r.error] || r.error)); if (r.ok) { c.token = r.token; persist(); closeModal(); } } catch (e) { toast('⚠️ ' + (ERR[e.message] || 'जडान हुन सकेन')); } };
      };
      const mf = $('#memf'); if (mf) mf.onchange = async () => { const f = mf.files[0]; if (!f) return; try { const n = memImport(await f.text()); toast('✔ ' + nd(n) + ' सदस्य थपियो / अपडेट भयो'); await cloudSync(true); render(); } catch (e) { toast('⚠️ फाइल मिलेन'); } };
      const mg = $('#mig'); if (mg) mg.onclick = async () => { if (!(await ask('यो फोनमा भएका सबै रेकर्ड Firebase मा पठाउने? (पहिले नै गएका फेरि लेखिँदैन, केही मिनेट लाग्न सक्छ)'))) return; let n = 0; SYNC_COLS.forEach(col => (S[col] || []).forEach(r => { if (r.u && r.u > '2001') { S.dirty[col + ':' + r.id] = 1; n++; } })); persist(); toast('⏳ ' + nd(n) + ' रेकर्ड पठाउँदै…'); await cloudSync(true); render(); };
      $('#full').onclick = async () => { c.cursor = 0; await cloudSync(true); render(); };
      $('#logout').onclick = async () => {
        if (pendingCount() && !(await ask('⚠️ ' + nd(pendingCount()) + ' रेकर्ड अझै Sheet मा पुगेको छैन। फेरि पनि लगआउट गर्ने?'))) return;
        try { await cloudCall({ action: 'logout' }); } catch (e) {}
        Object.assign(c, { token: '', lastSync: '', lastError: '', locked: true, owner: c.phone }); persist(); render();
      };
    },
  };
};
