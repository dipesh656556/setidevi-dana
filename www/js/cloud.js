'use strict';
/* ========== Online: one shared Google Sheet for every phone (phone + PIN login) ========== */
const SYNC_COLS = COLS.concat(['conf']);
const cloud = () => (S.cloud = S.cloud || { url: '', phone: '', token: '', name: '', role: '', cursor: 0, lastSync: '', lastError: '' });
const cloudUrl = () => (typeof CLOUD_URL !== 'undefined' && CLOUD_URL) || cloud().url || '';
const loggedIn = () => !!(cloud().token && cloud().phone);
const cleanDigits = s => String(s || '').replace(/[०-९]/g, d => DEV.indexOf(d)).replace(/\D/g, '');

// Readable columns written to the Google Sheet (the full record is stored too, in the "json" column)
function cloudView(col, r) {
  if (r.del) return { deleted: 'yes' };
  const lines = l => (l || []).map(x => itemName(x.item) + ' ' + x.qty + ' ' + itemUnit(x.item) + ' @' + x.rate).join(', ');
  switch (col) {
    case 'items': return { name: r.name, unit: r.unit, buy_rate: r.buyRate, sale_rate: r.saleRate, opening: r.opening, min_qty: r.minQty, active: r.active === false ? 'no' : 'yes' };
    case 'parties': return { name: r.name, type: (PTYPE[r.type] || '').replace(/^\S+\s/, ''), phone: r.phone, opening: r.opening, active: r.active === false ? 'no' : 'yes' };
    case 'chalans': return { chalan_no: (r.fy ? String(r.fy).slice(-2) + '-' : '') + r.no, date: r.date, party: partyName(r.party), items: lines(r.lines), total: r.total, cash_received: r.recv || '', vehicle: r.vehicle, driver: r.driver ? staffName(r.driver) : '', note: r.note };
    case 'purchases': return { date: r.date, supplier: r.party ? partyName(r.party) : '', bill_no: r.bill, items: lines(r.lines), total: r.total, paid: r.paid || '', note: r.note };
    case 'payments': return { date: r.date, party: partyName(r.party), in_out: r.dir === 'out' ? 'भुक्तानी दिइयो' : 'रकम प्राप्त', amount: r.amount, mode: r.mode === 'bank' ? 'बैंक' : 'नगद', note: r.note };
    case 'adjusts': return { date: r.date, type: (ADJ[r.type] || {}).name || r.type, item: itemName(r.item), qty: r.qty, party: r.party ? partyName(r.party) : '', amount: r.amount || '', note: r.note };
    case 'staff': return { name: r.name, phone: r.phone, post: r.post, join_date: r.join, pay_type: r.payType === 'day' ? 'दैनिक' : 'मासिक', salary: r.salary, active: r.active === false ? 'no' : 'yes' };
    case 'attend': return { date: r.date, staff: staffName(r.staff), status: (ATT[r.status] || {}).name || r.status };
    case 'staffpay': return { date: r.date, staff: staffName(r.staff), type: r.type === 'advance' ? 'एडभान्स' : r.type === 'bonus' ? 'बोनस/अन्य' : 'तलब', amount: r.amount, mode: r.mode === 'bank' ? 'बैंक' : 'नगद', note: r.note };
    case 'work': return { date: r.date, staff: staffName(r.staff), work: r.text };
    case 'conf': return { org: r.org, addr: r.addr, phone: r.phone, pan: r.pan };
  }
  return {};
}
function pushSettings() {
  const st = S.settings; S.conf = S.conf || [];
  saveRec('conf', { id: 'org', org: st.org, addr: st.addr, phone: st.phone, pan: st.pan });
}
function applyConf() {
  const c = (S.conf || []).find(x => x.id === 'org' && !x.del); if (!c) return;
  ['org', 'addr', 'phone', 'pan'].forEach(k => { if (c[k] !== undefined) S.settings[k] = c[k]; });
}
async function cloudCall(body) {
  const url = cloudUrl(); if (!url) throw new Error('no_url');
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' });
  const txt = await r.text(); let j;
  try { j = JSON.parse(txt); } catch (e) { throw new Error('bad_response'); }
  return j;
}
const ERR = { not_found: 'यो फोन नम्बर दर्ता छैन', wrong_pin: 'PIN मिलेन', locked: 'धेरै पटक गलत PIN — १५ मिनेटपछि प्रयास गर्नुहोस्', exists: 'यो नम्बर पहिले नै दर्ता छ — लगइन गर्नुहोस्', pending: 'दर्ता भयो। एडमिनले Google Sheet को Users पानामा active = yes गरेपछि लगइन गर्न सकिन्छ', disabled: 'यो खाता बन्द गरिएको छ', bad_phone: 'फोन नम्बर मिलेन', bad_pin: 'PIN ४ अंकको हुनुपर्छ', no_name: 'नाम लेख्नुहोस्', auth: 'फेरि लगइन गर्नुहोस्', no_url: 'सर्भर ठेगाना राखिएको छैन', bad_response: 'सर्भरबाट जवाफ मिलेन (ठेगाना जाँच्नुहोस्)' };
const pendingCount = () => Object.keys(S.dirty || {}).length;

let syncing = false, syncTimer = null;
function scheduleSync(ms = 3000) { if (!loggedIn()) return; clearTimeout(syncTimer); syncTimer = setTimeout(() => cloudSync(), ms); }
async function cloudSync(manual) {
  if (!loggedIn() || syncing) return false;
  if (!navigator.onLine) { if (manual) toast('📵 इन्टरनेट छैन'); return false; }
  syncing = true; const c = cloud();
  try {
    let more = true, rounds = 0, got = 0;
    while (more && rounds < 20) {
      rounds++;
      const keys = Object.keys(S.dirty || {}).slice(0, 150);
      const up = {}, sent = {};
      keys.forEach(k => {
        const i = k.indexOf(':'), col = k.slice(0, i), id = k.slice(i + 1);
        const r = (S[col] || []).find(x => x.id === id);
        if (!r) { delete S.dirty[k]; return; }
        (up[col] = up[col] || []).push({ id, view: cloudView(col, r), rec: r }); sent[k] = r.u;
      });
      const res = await cloudCall({ action: 'sync', phone: c.phone, token: c.token, version: APP_VERSION, since: c.cursor || 0, upserts: up });
      if (!res.ok) {
        if (res.error === 'auth' || res.error === 'disabled') { c.token = ''; c.lastError = ERR[res.error]; flush(); toast('🔒 ' + c.lastError); return false; }
        throw new Error(res.error || 'error');
      }
      // what we sent is now on the server (unless it changed again meanwhile)
      Object.keys(sent).forEach(k => { const i = k.indexOf(':'); const r = (S[k.slice(0, i)] || []).find(x => x.id === k.slice(i + 1)); if (r && r.u === sent[k]) delete S.dirty[k]; });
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
      more = Object.keys(S.dirty).length > 0 || res.more;
    }
    applyConf(); fixDupChalans();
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
function refreshCloudBadge() { const el = $('#cloudbadge'); if (el) el.outerHTML = cloudBadge(); }
function cloudBadge() {
  if (!loggedIn()) return '<a id="cloudbadge" class="cloudbadge ' + (cloud().lastError ? 'err' : 'off') + '" href="#/cloud">☁️ ' + (cloud().lastError ? esc(cloud().lastError) : 'अनलाइन छैन — यहाँ थिचेर लगइन गर्नुहोस्') + '</a>';
  const c = cloud(), p = pendingCount();
  const ago = c.lastSync ? Math.round((Date.now() - new Date(c.lastSync)) / 60000) : null;
  const txt = c.lastError ? '⚠️ ' + esc(c.lastError) : p ? '⏳ ' + nd(p) + ' रेकर्ड पठाउन बाँकी' : '✔ सिंक भएको' + (ago !== null ? ' · ' + (ago < 1 ? 'भर्खरै' : ago < 60 ? nd(ago) + ' मिनेट अघि' : nd(Math.round(ago / 60)) + ' घण्टा अघि') : '');
  return '<a id="cloudbadge" class="cloudbadge ' + (c.lastError ? 'err' : p ? 'wait' : 'ok') + '" href="#/cloud">☁️ ' + esc(c.name) + ' · ' + txt + '</a>';
}

R.cloud = () => {
  const c = cloud();
  const urlBox = (typeof CLOUD_URL !== 'undefined' && CLOUD_URL) ? '' :
    '<details class="card" ' + (c.url ? '' : 'open') + '><summary class="lb">⚙️ सर्भर ठेगाना (Google Sheet को Web app URL)</summary>' + txtIn('url', 'ठेगाना', c.url, 'inputmode="url" placeholder="https://script.google.com/macros/s/…/exec"') + '<button type="button" class="btn grey" id="saveurl">💾 ठेगाना सेभ</button></details>';
  if (!loggedIn()) {
    return {
      title: '☁️ अनलाइन',
      html: '<div class="card"><p class="help">☁️ लगइन गरेपछि यो फोनको सबै रेकर्ड Google Sheet मा जान्छ र अरू फोनमा पनि देखिन्छ। इन्टरनेट नभए पनि काम गर्न मिल्छ — इन्टरनेट आएपछि आफैं पठाउँछ।</p></div>' +
        (c.lastError ? '<div class="alert orange">' + esc(c.lastError) + '</div>' : '') + urlBox +
        '<form id="f" class="card" onsubmit="return false">' + choice('mode', [{ v: 'login', icon: '🔑', label: 'लगइन' }, { v: 'register', icon: '🆕', label: 'नयाँ दर्ता' }], 'login', 'two') +
        txtIn('phone', '📞 मोबाइल नम्बर', c.phone || '', 'inputmode="tel"') +
        '<div id="nm" hidden>' + txtIn('name', '👤 तपाईंको नाम', '') + '</div>' +
        fld('🔢 ४ अंकको PIN', '<input class="inp num pin" name="pin" inputmode="numeric" maxlength="4" autocomplete="off" type="password">') +
        '<div id="pin2" hidden>' + fld('🔢 PIN फेरि', '<input class="inp num pin" name="pin2" inputmode="numeric" maxlength="4" autocomplete="off" type="password">') + '</div>' +
        '<button class="btn big green" id="go">✔ लगइन</button></form>' +
        '<p class="help">पहिलो पटक दर्ता गर्ने व्यक्ति एडमिन हुन्छ। अरूले दर्ता गरेपछि एडमिनले Google Sheet को <b>Users</b> पानामा <b>active</b> मा <b>yes</b> लेख्नुपर्छ।</p>',
      after() {
        const f = $('#f'); const mode = () => vals(f).mode;
        f.addEventListener('change', e => { if (e.target.name === 'mode') { const reg = mode() === 'register'; $('#nm').hidden = !reg; $('#pin2').hidden = !reg; $('#go').textContent = reg ? '✔ दर्ता गर्ने' : '✔ लगइन'; } });
        const su = $('#saveurl'); if (su) su.onclick = () => { c.url = ($('input[name=url]').value || '').trim(); c.lastError = ''; persist(); toast('✔ सेभ भयो'); };
        $('#go').onclick = async () => {
          const v = vals(f); const phone = cleanDigits(v.phone), pin = cleanDigits(v.pin);
          if (phone.length < 7) { toast('मोबाइल नम्बर लेख्नुहोस्'); return; }
          if (pin.length !== 4) { toast('४ अंकको PIN लेख्नुहोस्'); return; }
          const reg = mode() === 'register';
          if (reg && !v.name.trim()) { toast('नाम लेख्नुहोस्'); return; }
          if (reg && cleanDigits(v.pin2) !== pin) { toast('दुवै PIN मिलेन'); return; }
          if (!cloudUrl()) { toast('⚠️ पहिले सर्भर ठेगाना राख्नुहोस्'); return; }
          const b = $('#go'); b.disabled = true; b.textContent = '⏳ …';
          try {
            const res = await cloudCall(reg ? { action: 'register', phone, pin, name: v.name.trim() } : { action: 'login', phone, pin });
            if (!res.ok) { c.lastError = ''; toast('⚠️ ' + (ERR[res.error] || res.error)); if (res.error === 'pending') { c.phone = phone; c.lastError = ERR.pending; persist(); render(); } return; }
            Object.assign(c, { phone, token: res.token, name: res.name, role: res.role, lastError: '', cursor: 0 });
            // everything on this phone goes up once
            SYNC_COLS.forEach(col => (S[col] || []).forEach(r => { if (r.u && r.u > '2001') S.dirty[col + ':' + r.id] = 1; }));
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
    html: cloudBadge() + '<div class="card"><div class="kv"><span>👤 ' + esc(c.name) + (c.role === 'admin' ? ' (एडमिन)' : '') + '</span><b>📞 ' + nd(c.phone) + '</b></div>' +
      '<div class="kv"><span>⏳ पठाउन बाँकी</span><b>' + nd(pendingCount()) + '</b></div>' +
      '<p class="help">अन्तिम सिंक: ' + (c.lastSync ? new Date(c.lastSync).toLocaleString('en-GB') : '—') + '</p>' +
      '<button class="btn big green" id="sync">🔄 अहिले सिंक गर्ने</button><button class="btn grey" id="full">⬇️ सबै डाटा फेरि तान्ने</button></div>' +
      '<p class="help">इन्टरनेट भएको बेला हरेक सेभपछि र हरेक ५ मिनेटमा आफैं सिंक हुन्छ।</p>' +
      '<button class="btn red" id="logout">🚪 लगआउट</button>' + urlBox,
    after() {
      $('#sync').onclick = async () => { await cloudSync(true); render(); };
      $('#full').onclick = async () => { c.cursor = 0; await cloudSync(true); render(); };
      $('#logout').onclick = async () => {
        if (pendingCount() && !(await ask('⚠️ ' + nd(pendingCount()) + ' रेकर्ड अझै Sheet मा पुगेको छैन। फेरि पनि लगआउट गर्ने?'))) return;
        Object.assign(c, { token: '', lastSync: '', lastError: '' }); persist(); render();
      };
      const su = $('#saveurl'); if (su) su.onclick = () => { c.url = ($('input[name=url]').value || '').trim(); persist(); toast('✔ सेभ भयो'); };
    },
  };
};
