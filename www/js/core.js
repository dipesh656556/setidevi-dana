'use strict';
/* ========== Core: state, storage, formatting, widgets ========== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const APP_VERSION = '2.7.0';

// Every record has: id, u (last change time), by (user), del (true = deleted, kept so the delete reaches other phones)
const COLS = ['items', 'parties', 'purchases', 'chalans', 'payments', 'adjusts', 'staff', 'attend', 'staffpay', 'work'];
const NEW_COLS = ['machines', 'units', 'xcats', 'prods', 'expenses', 'reports', 'comments', 'msgs', 'acks', 'audits'];
const NEW3 = ['bitems', 'bmoves'];               // branch furniture / tools / supplies and their movements
const NEW4 = ['cows', 'fmilk', 'fmsale', 'ftreat', 'fbreed', 'fvacc', 'ffeed', 'fexp', 'vehs', 'vtrips', 'vfuel', 'vserv', 'vexp'];   // cow farm + tractor records
const NEW5 = ['mem', 'msal', 'per', 'fv', 'pup', 'bodr', 'dsale', 'psub', 'nreq', 'mchk', 'ssn', 'ctx', 'cdy'];   // farmers + their milk (copied from Dairy co.)
NEW_COLS.forEach(c => COLS.push(c)); NEW5.forEach(c => { COLS.push(c); NEW_COLS.push(c); }); NEW3.forEach(c => { COLS.push(c); NEW_COLS.push(c); }); NEW4.forEach(c => { COLS.push(c); NEW_COLS.push(c); });
// business records that go through: draft → submitted → review → approved
const TX = ['purchases', 'chalans', 'payments', 'adjusts', 'staffpay', 'prods', 'expenses', 'reports'];

const SEED_PARTIES = [
  ['p_c1', 'देउराली', 'center'], ['p_c2', 'चिशापानी', 'center'], ['p_c3', 'पदाली', 'center'], ['p_c4', 'थिङगाँउ', 'center'],
  ['p_c5', 'देबिटार देउराली', 'center'], ['p_c6', 'कार्कीपाटी', 'center'], ['p_c7', 'छाँगे', 'center'], ['p_farm', 'गाई फार्म', 'farm'],
];
const SEED_ITEMS = [
  ['i_1', 'भटमास पिना', 'बोरा'], ['i_2', 'पिना', 'बोरा'], ['i_3', 'डि.ओ.सि. (DOC)', 'बोरा'],
  ['i_4', 'मिनरल्स', 'केजी'], ['i_5', 'मकै', 'केजी'], ['i_6', 'खुदो', 'केजी'],
];
// the four things the factory makes; Bora weight, rates and formula are all editable in the app
const SEED_FG = [['fg_dana', 'दाना', 'Dana', 'DN'], ['fg_pitho', 'पिठो', 'Pitho', 'PT'], ['fg_dhuto', 'ढुटो', 'Dhuto', 'DH'], ['fg_pina', 'पिना (उत्पादन)', 'Pina', 'PN']];
const VEH0 = 'सेतीदेवी ट्याक्टर (म प्र ०३-००२ त ०३२६)';
// things a branch keeps: [id, name, kind, unit]
const SEED_BITEMS = [['bi_table', 'टेबल', 'furn', 'थान'], ['bi_chair_p', 'कुर्सी (प्लास्टिक)', 'furn', 'थान'], ['bi_chair_w', 'कुर्सी (काठ)', 'furn', 'थान'], ['bi_rack', 'र्‍याक / दराज', 'furn', 'थान'],
  ['bi_pump', 'मिल्क पम्प', 'tool', 'थान'], ['bi_pipe', 'पाइप (दूध तान्ने)', 'tool', 'मिटर'], ['bi_can40', 'दूध क्यान (४० लिटर)', 'tool', 'थान'], ['bi_bucket', 'बाल्टिन', 'tool', 'थान'], ['bi_lacto', 'ल्याक्टोमिटर', 'tool', 'थान'], ['bi_scale', 'तराजु / मेसिन', 'tool', 'थान'],
  ['bi_surf', 'सर्फ (वासिङ पाउडर)', 'clean', 'प्याकेट'], ['bi_soap', 'साबुन', 'clean', 'थान'], ['bi_brush', 'ब्रस', 'clean', 'थान'], ['bi_cloth', 'पोछा / सफा गर्ने कपडा', 'clean', 'थान'], ['bi_liquid', 'सफा गर्ने झोल (डिटर्जेन्ट)', 'clean', 'लिटर']];
// things the cow farm keeps in store: feed and medicine (the farm is a branch, so these use the branch-things register)
const SEED_FITEMS = [['bi_f_dana', 'गाईको दाना', 'feed', 'केजी'], ['bi_f_ghas', 'सुकेको घाँस / हे', 'feed', 'केजी'], ['bi_f_paral', 'पराल', 'feed', 'केजी'], ['bi_f_mineral', 'मिनरल मिक्स', 'feed', 'केजी'], ['bi_f_salt', 'नुन', 'feed', 'केजी'],
  ['bi_f_calc', 'क्यालसियम (औषधि)', 'med', 'बोतल'], ['bi_f_worm', 'जुकाको औषधि', 'med', 'थान'], ['bi_f_anti', 'एन्टिबायोटिक', 'med', 'थान'], ['bi_f_vacc', 'खोपको औषधि', 'med', 'डोज'], ['bi_f_semen', 'सिमेन (कृत्रिम गर्भाधान)', 'med', 'डोज']];
const SEED_UNITS = [['u_prod', 'उत्पादन', 'dept'], ['u_store', 'गोदाम', 'dept'], ['u_sale', 'बिक्री / ढुवानी', 'dept'], ['u_admin', 'प्रशासन / लेखा', 'dept'], ['w_main', 'मुख्य गोदाम', 'wh'], ['b_main', 'मुख्य शाखा', 'branch']];
const SEED_XCATS = [['x_labour', 'ज्याला / मजदुरी', 'labour'], ['x_repair', 'मेसिन मर्मत', 'maint'], ['x_elec', 'बिजुली', 'elec'], ['x_fuel', 'इन्धन', 'trans'], ['x_trans', 'ढुवानी / यातायात', 'trans'], ['x_load', 'लोड / अनलोड', 'trans'], ['x_office', 'कार्यालय खर्च', 'other'], ['x_food', 'खाजा / खाना', 'other'], ['x_pack', 'प्याकिङ (बोरा, धागो)', 'pack'], ['x_maint', 'सम्भार (सर्भिस)', 'maint'], ['x_other', 'अन्य खर्च', 'other']];

const DEFAULT_STATE = () => ({
  v: 1,
  settings: {
    org: 'श्री सेतीदेवी दुग्ध उत्पादक सहकारी संस्था लि.', addr: '', phone: '', pan: '',
    digits: 'ne', big: false, seeded: false, shareText: true, showBal: true, lang: 'ne', cal: 'bs', vehicle: VEH0, labourMode: 'paid', deadline: '17:00', cashOpen: 0, bankOpen: 0, unusual: 2, boraKg: 50,
  },
  items: [], parties: [], purchases: [], chalans: [], payments: [], adjusts: [], staff: [], attend: [], staffpay: [], work: [], conf: [],
  machines: [], units: [], xcats: [], prods: [], expenses: [], reports: [], comments: [], msgs: [], acks: [], audits: [], bitems: [], bmoves: [], ...Object.fromEntries(NEW4.concat(NEW5).map(c => [c, []])), users: [], fileq: {},
  dirty: {},
});
let S = DEFAULT_STATE();

/* ---------- text & numbers ---------- */
const DEV = '०१२३४५६७८९';
function nd(x) { x = String(x); return S.settings.digits === 'en' ? x : x.replace(/[0-9]/g, d => DEV[d]); }
function toNum(v) {
  if (v == null) return 0;
  v = String(v).replace(/[०-९]/g, d => DEV.indexOf(d)).replace(/,/g, '').trim();
  const n = parseFloat(v); return isFinite(n) ? n : 0;
}
const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
const r3 = n => Math.round((n + Number.EPSILON) * 1000) / 1000;
function money(n, rs = true) {
  const s = Math.abs(r2(n)).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return (n < -0.004 ? '-' : '') + (rs ? 'रु. ' : '') + nd(s);
}
function num(n, dec = 2) { return nd(r3(n).toLocaleString('en-IN', { maximumFractionDigits: dec })); }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
const MONTHS = BS.MONTHS.ne, WEEK = BS.WEEK.ne;
function bsLabel(s, week) {
  if (!s || !BS.valid(s)) return '—';
  const { y, m, d } = BS.parse(s);
  if (S.settings.cal === 'ad') return nd(adLabel(s)) + (week ? ' (' + WEEK[BS.weekday(s)] + ')' : '');
  let o = nd(d) + ' ' + MONTHS[m - 1] + ' ' + nd(y);
  if (week) o = WEEK[BS.weekday(s)] + ', ' + o;
  return o;
}
const bsShort = s => nd(!s ? '' : S.settings.cal === 'ad' && BS.valid(s) ? BS.toAD(s).toISOString().slice(0, 10) : s);
function monthLabel(y, m) { return MONTHS[m - 1] + ' ' + nd(y); }
function adLabel(s) { return BS.toAD(s).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }); }
const fyLabel = fy => nd(String(fy).slice(-3) + '/' + String(fy + 1).slice(-2));
const inRange = (d, a, b) => d >= a && d <= b;
const byDate = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.u || '') < (b.u || '') ? -1 : 1);

/* ---------- records ---------- */
const live = col => S[col].filter(r => !r.del);
const byId = (col, id) => S[col].find(r => r.id === id && !r.del);
const anyId = (col, id) => S[col].find(r => r.id === id);
function me() { return (typeof cloud === 'function' && cloud().name) || 'मोबाइल'; }
const clone = o => JSON.parse(JSON.stringify(o));
const myId = () => (typeof cloud === 'function' && cloud().phone) || 'local';
// counted in stock, accounts and cost: everything entered, except drafts and records sent back / rejected
const NOT_COUNTED = ['draft', 'returned', 'rejected'];
const stOf = r => r.st || 'approved';               // records made before version 2 have no status = approved
const cnt = col => live(col).filter(r => !NOT_COUNTED.includes(stOf(r)));
const NO_AUDIT = ['attend', 'acks', 'comments', 'audits', 'work'];
function saveRec(col, rec, why = '') {
  const i = S[col].findIndex(r => r.id === rec.id), old = i >= 0 ? S[col][i] : null;
  if (old && !old.del && !NO_AUDIT.includes(col) && old !== rec) audit(col, old, rec, why);
  rec.u = new Date().toISOString(); rec.by = me();
  if (!rec.uid) rec.uid = (old && old.uid) || myId();
  if (why) rec.why = why;
  if (i >= 0) S[col][i] = rec; else S[col].push(rec);
  S.dirty[col + ':' + rec.id] = 1; persist(); return rec;
}
// keep the previous version of every changed record: who, when, why
function audit(col, old, rec, why) {
  const strip = r => { const o = clone(r); ['u', 'by', 'why', 'appr'].forEach(k => delete o[k]); return JSON.stringify(o); };
  if (!rec.del && strip(old) === strip(rec)) return;
  const id = 'h' + uid(), u = new Date().toISOString();
  S.audits.push({ id, u, by: me(), uid: myId(), date: BS.today(), col, rid: rec.id, act: rec.del ? 'del' : stOf(old) !== stOf(rec) && !why ? 'st' : 'edit', why, before: clone(old) });
  S.dirty['audits:' + id] = 1;
}
function delRec(col, id, why = '') {
  const r = S[col].find(x => x.id === id); if (!r) return;
  saveRec(col, { id, del: true, date: r.date || '', uid: r.uid || '' }, why);
}
function seed() {
  const t0 = '2000-01-01T00:00:00.000Z';
  if (!S.settings.seeded2) {
    SEED_FG.forEach(([id, name, en, code], i) => { if (!anyId('items', id)) S.items.push({ id, name, en, code, kind: 'fg', unit: 'बोरा', boraKg: 50, buyRate: '', saleRate: '', prodRate: '', target: '', opening: 0, minQty: '', bom: [], formula: {}, order: i + 1, active: true, u: t0, by: '' }); });
    SEED_UNITS.forEach(([id, name, type], i) => { if (!anyId('units', id)) S.units.push({ id, name, type, order: i + 1, active: true, u: t0, by: '' }); });
    SEED_XCATS.forEach(([id, name, bucket], i) => { if (!anyId('xcats', id)) S.xcats.push({ id, name, bucket, order: i + 1, active: true, u: t0, by: '' }); });
    S.settings.seeded2 = true; persist();
  }
  if (!S.settings.seeded3) {
    SEED_BITEMS.forEach(([id, name, cat, unit], i) => { if (!anyId('bitems', id)) S.bitems.push({ id, name, cat, variant: '', unit, order: i + 1, active: true, u: t0, by: '' }); });
    if (!anyId('items', 'i_2b')) S.items.push({ id: 'i_2b', name: 'पिना (५० केजी)', unit: 'बोरा', kgPer: 50, buyRate: '', saleRate: 3000, opening: 0, minQty: '', order: 2.5, active: true, u: t0, by: '' });
    S.settings.seeded3 = true; persist();
  }
  if (!S.settings.seeded4) {
    SEED_FITEMS.forEach(([id, name, cat, unit], i) => { if (!anyId('bitems', id)) S.bitems.push({ id, name, cat, variant: '', unit, order: 100 + i, active: true, u: t0, by: '' }); });
    if (!anyId('vehs', 'v_1')) S.vehs.push({ id: 'v_1', name: 'सेतीदेवी ट्याक्टर', no: 'म प्र ०३-००२ त ०३२६', fuel: 'डिजेल', munit: 'घण्टा', meter: '', ins: '', blue: '', tax: '', poll: '', svcEvery: 250, active: true, order: 1, u: t0, by: '' });
    S.settings.seeded4 = true; persist();
  }
  if (S.settings.seeded) return;
  SEED_PARTIES.forEach(([id, name, type], i) => { if (!anyId('parties', id)) S.parties.push({ id, name, type, phone: '', opening: 0, order: i + 1, active: true, u: t0, by: '' }); });
  SEED_ITEMS.forEach(([id, name, unit], i) => { if (!anyId('items', id)) S.items.push({ id, name, unit, buyRate: '', saleRate: '', opening: 0, minQty: '', order: i + 1, active: true, u: t0, by: '' }); });
  S.settings.seeded = true; persist();
}

/* ---------- storage (IndexedDB, falls back to localStorage) ---------- */
const DB = {
  db: null,
  open() {
    return new Promise(res => {
      try {
        const r = indexedDB.open('setidevi-dana', 1);
        r.onupgradeneeded = () => { r.result.createObjectStore('kv'); };
        r.onsuccess = () => { this.db = r.result; res(true); };
        r.onerror = () => res(false);
      } catch (e) { res(false); }
    });
  },
  get(k) {
    return new Promise(res => {
      if (!this.db) { try { return res(JSON.parse(localStorage.getItem('dana_' + k))); } catch (e) { return res(null); } }
      try { const q = this.db.transaction('kv', 'readonly').objectStore('kv').get(k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); } catch (e) { res(null); }
    });
  },
  put(k, v) {
    return new Promise(res => {
      if (!this.db) { try { localStorage.setItem('dana_' + k, JSON.stringify(v)); } catch (e) { toast('मेमोरी भरियो!'); } return res(); }
      try { const tx = this.db.transaction('kv', 'readwrite'); tx.objectStore('kv').put(v, k); tx.oncomplete = () => res(); tx.onerror = () => res(); } catch (e) { res(); }
    });
  },
};
const isDemo = () => { try { return localStorage.getItem('dana_demo') === '1'; } catch (e) { return false; } };
const SKEY = isDemo() ? 'demo' : 'state';   // sample data lives in its own store and is never uploaded
async function loadState() {
  await DB.open();
  const s = await DB.get(SKEY);
  if (s && s.v) { const d = DEFAULT_STATE(); S = Object.assign(d, s); S.settings = Object.assign(d.settings, s.settings); COLS.concat(['conf']).forEach(c => { if (!Array.isArray(S[c])) S[c] = []; }); S.users = S.users || []; S.fileq = S.fileq || {}; S.dirty = S.dirty || {}; }
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}
}
let saveTimer = null;
const _cc = new Map();   // cost results, thrown away whenever data changes
function persist() { _cc.clear(); clearTimeout(saveTimer); saveTimer = setTimeout(() => DB.put(SKEY, JSON.parse(JSON.stringify(S))), 50); if (typeof scheduleSync === 'function') scheduleSync(); }
function flush() { clearTimeout(saveTimer); return DB.put(SKEY, JSON.parse(JSON.stringify(S))); }

/* ---------- UI helpers ---------- */
function toast(msg) {
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('show'), 2000);
}
function modal(html, cls = '') {
  const m = $('#modal'); m.className = 'modal show ' + cls;
  m.innerHTML = '<div class="sheet">' + html + '</div>';
  m.onclick = e => { if (e.target === m) closeModal(); };
  return m;
}
function closeModal() { const m = $('#modal'); m.className = 'modal'; m.innerHTML = ''; }
function ask(msg, danger = true) {
  return new Promise(res => {
    const m = modal('<div class="ask"><p>' + esc(msg) + '</p><div class="row2"><button class="btn big ' + (danger ? 'red' : 'green') + '" data-a="1">हो</button><button class="btn big grey" data-a="0">होइन</button></div></div>');
    $$('[data-a]', m).forEach(b => b.onclick = () => { closeModal(); res(b.dataset.a === '1'); });
  });
}
function go(h) { if (location.hash === h) render(); else location.hash = h; }
function vals(root) {
  const o = {}; $$('[name]', root).forEach(el => { if (el.type === 'checkbox') o[el.name] = el.checked; else o[el.name] = el.value; }); return o;
}
function fld(label, inner, cls = '') { return '<label class="fld ' + cls + '"><span class="lb">' + label + '</span>' + inner + '</label>'; }
function numIn(name, label, val, extra = '') {
  return fld(label, '<input class="inp num" name="' + name + '" inputmode="decimal" autocomplete="off" value="' + esc(val === 0 || val ? val : '') + '" ' + extra + '>');
}
function txtIn(name, label, val, extra = '') {
  return fld(label, '<input class="inp" name="' + name + '" autocomplete="off" value="' + esc(val || '') + '" ' + extra + '>');
}
function selIn(name, label, opts, val, extra = '') {
  return fld(label, '<select class="inp" name="' + name + '" ' + extra + '>' + opts.map(o => '<option value="' + esc(o.v) + '"' + (String(o.v) === String(val) ? ' selected' : '') + '>' + esc(o.label) + '</option>').join('') + '</select>');
}
function choice(name, opts, val, cls = '') {
  return '<div class="choice ' + cls + '" data-name="' + name + '">' + opts.map(o =>
    '<button type="button" class="ch ' + (String(o.v) === String(val) ? 'on' : '') + '" data-v="' + esc(o.v) + '">' +
    (o.icon ? '<span class="ic">' + o.icon + '</span>' : '') + '<span class="tx">' + o.label + '</span></button>').join('') +
    '<input type="hidden" name="' + name + '" value="' + esc(val ?? '') + '"></div>';
}
function dateField(name, val, label) {
  return (label ? '<div class="lb">' + label + '</div>' : '') +
    '<div class="datef" data-name="' + name + '"><button type="button" class="dp-btn" data-dp="-1">◀</button>' +
    '<button type="button" class="dp-show"><b>' + bsLabel(val, true) + '</b><small>' + adLabel(val) + '</small></button>' +
    '<button type="button" class="dp-btn" data-dp="1">▶</button><input type="hidden" name="' + name + '" value="' + val + '"></div>';
}
function monthGrid(y, m, opts = {}) {
  const first = BS.str(y, m, 1); const wd = BS.weekday(first); const n = BS.dim(y, m); const td = BS.today();
  let h = '<div class="cal-grid">' + WEEK.map((w, i) => '<div class="cal-h ' + (i === 6 ? 'sat' : '') + '">' + w + '</div>').join('');
  for (let i = 0; i < wd; i++) h += '<div></div>';
  for (let d = 1; d <= n; d++) {
    const s = BS.str(y, m, d); const a = BS.toAD(s);
    h += '<button type="button" class="cal-d ' + (s === td ? 'today ' : '') + (s === opts.sel ? 'sel ' : '') + (BS.weekday(s) === 6 ? 'sat' : '') + '" data-date="' + s + '">' +
      '<b>' + nd(d) + '</b><small>' + a.getUTCDate() + '</small></button>';
  }
  return h + '</div>';
}
function openDatePicker(cur, onPick) {
  let { y, m } = BS.parse(cur);
  const draw = () => {
    const years = []; for (let i = BS.START; i <= BS.END; i++) years.push(i);
    const mm = modal('<div class="dp"><div class="dp-top"><button class="btn grey dpm" data-k="-1">◀</button>' +
      '<select class="inp dpy">' + years.map(v => '<option ' + (v === y ? 'selected' : '') + ' value="' + v + '">' + nd(v) + '</option>').join('') + '</select>' +
      '<select class="inp dpmo">' + MONTHS.map((n, i) => '<option ' + (i + 1 === m ? 'selected' : '') + ' value="' + (i + 1) + '">' + n + '</option>').join('') + '</select>' +
      '<button class="btn grey dpm" data-k="1">▶</button></div>' + monthGrid(y, m, { sel: cur }) +
      '<div class="row2"><button class="btn green dptoday">आज</button><button class="btn grey dpclose">रद्द</button></div></div>');
    $$('.dpm', mm).forEach(b => b.onclick = () => { m += +b.dataset.k; if (m < 1) { m = 12; y--; } if (m > 12) { m = 1; y++; } y = Math.min(BS.END, Math.max(BS.START, y)); draw(); });
    $('.dpy', mm).onchange = e => { y = +e.target.value; draw(); };
    $('.dpmo', mm).onchange = e => { m = +e.target.value; draw(); };
    $$('.cal-d', mm).forEach(b => b.onclick = () => { closeModal(); onPick(b.dataset.date); });
    $('.dptoday', mm).onclick = () => { closeModal(); onPick(BS.today()); };
    $('.dpclose', mm).onclick = closeModal;
  };
  draw();
}
function setDateField(box, v) {
  const inp = $('input', box); inp.value = v;
  $('.dp-show', box).innerHTML = '<b>' + bsLabel(v, true) + '</b><small>' + adLabel(v) + '</small>';
  inp.dispatchEvent(new Event('change', { bubbles: true }));
}
document.addEventListener('click', e => {
  const ch = e.target.closest('.ch');
  if (ch) {
    const box = ch.closest('.choice'); $$('.ch', box).forEach(b => b.classList.toggle('on', b === ch));
    const inp = box.querySelector('input[type=hidden]'); inp.value = ch.dataset.v; inp.dispatchEvent(new Event('change', { bubbles: true }));
    return;
  }
  const dpb = e.target.closest('.dp-btn');
  if (dpb) { const box = dpb.closest('.datef'); const v = BS.addDays($('input', box).value, +dpb.dataset.dp); if (BS.valid(v)) setDateField(box, v); return; }
  const dps = e.target.closest('.dp-show');
  if (dps) { const box = dps.closest('.datef'); openDatePicker($('input', box).value, v => setDateField(box, v)); }
});
// Month picker (year + month selects) used by reports
function monthPicker(y, m) {
  const years = []; for (let i = BS.START; i <= BS.END; i++) years.push(i);
  return '<div class="mpick"><select class="inp" id="mp-y">' + years.map(v => '<option ' + (v === y ? 'selected' : '') + ' value="' + v + '">' + nd(v) + '</option>').join('') + '</select>' +
    '<select class="inp" id="mp-m">' + MONTHS.map((n, i) => '<option ' + (i + 1 === m ? 'selected' : '') + ' value="' + (i + 1) + '">' + n + '</option>').join('') + '</select></div>';
}

/* ---------- names ---------- */
const PTYPE = { center: '🏪 शाखा', farm: '🐄 फार्म', other: '👤 अन्य ग्राहक', supplier: '🚚 सप्लायर' };
const itemName = id => { const i = anyId('items', id); return i ? i.name : '?'; };
const itemUnit = id => { const i = anyId('items', id); return i ? i.unit || '' : ''; };
const partyName = id => { const p = anyId('parties', id); return p ? p.name : '?'; };
const staffName = id => { const s = anyId('staff', id); return s ? s.name : '—'; };
const sortOrder = (a, b) => (+a.order || 999) - (+b.order || 999) || String(a.name).localeCompare(String(b.name));
const isFG = i => !!i && i.kind === 'fg';
const itemSort = (a, b) => (isFG(a) ? 0 : 1) - (isFG(b) ? 0 : 1) || sortOrder(a, b);
const activeItems = () => live('items').filter(i => i.active !== false).sort(itemSort);
const fgItems = () => activeItems().filter(isFG);
const rawItems = () => activeItems().filter(i => !isFG(i));
const unitsOf = t => live('units').filter(x => x.type === t && x.active !== false).sort(sortOrder);
const unitName = id => { const x = anyId('units', id); return x ? x.name : ''; };
const machines = () => live('machines').filter(m => m.active !== false).sort(sortOrder);
const machName = id => { const m = anyId('machines', id); return m ? m.name + (m.no ? ' (' + nd(m.no) + ')' : '') : ''; };
const xcats = () => live('xcats').filter(x => x.active !== false).sort(sortOrder);
const xcatName = id => { const x = anyId('xcats', id); return x ? x.name : '?'; };
// KG in one unit of an item
function kgPer(it) { if (!it) return 0; if (isFG(it)) return toNum(it.boraKg) || toNum(S.settings.boraKg) || 50; return toNum(it.kgPer) || { 'केजी': 1, 'क्विन्टल': 100, 'मे.टन': 1000, 'बोरा': toNum(S.settings.boraKg) || 50 }[it.unit] || 0; }
const allItems = () => live('items').sort(itemSort);
const customers = () => live('parties').filter(p => p.type !== 'supplier').sort((a, b) => ({ center: 0, farm: 1, other: 2 }[a.type] - { center: 0, farm: 1, other: 2 }[b.type]) || sortOrder(a, b));
const suppliers = () => live('parties').filter(p => p.type === 'supplier').sort(sortOrder);
const activeStaff = () => live('staff').filter(s => s.active !== false).sort(sortOrder);

/* ---------- stock ---------- */
const ADJ = {
  ret: { name: '↩️ शाखाबाट फिर्ता', sign: 1, party: true },
  damage: { name: '🗑️ बिग्रेको / नष्ट', sign: -1 },
  use: { name: '🐄 आफ्नै प्रयोग', sign: -1 },
  plus: { name: '➕ गन्ती मिलान (बढी)', sign: 1 },
  minus: { name: '➖ गन्ती मिलान (कम)', sign: -1 },
};
// All stock movements of one item (or all items), sorted by date
const recvQty = l => (l.rqty === undefined || l.rqty === '' || l.rqty === null ? +l.qty || 0 : +l.rqty || 0);   // received may differ from bought
function movements(itemId) {
  const out = [];
  cnt('purchases').forEach(p => (p.lines || []).forEach(l => { if (!itemId || l.item === itemId) out.push({ date: p.date, item: l.item, qty: recvQty(l), kind: 'in', text: '📥 खरिद' + (p.party ? ': ' + partyName(p.party) : '') + (p.bill ? ' (बिल ' + nd(p.bill) + ')' : ''), ref: p, u: p.u }); }));
  cnt('chalans').forEach(c => (c.lines || []).forEach(l => { if (!itemId || l.item === itemId) out.push({ date: c.date, item: l.item, qty: -(+l.qty || 0), kind: 'out', text: '🧾 चलान ' + chalanNo(c) + ': ' + partyName(c.party), ref: c, u: c.u }); }));
  cnt('adjusts').forEach(a => { if (stOf(a) === 'approved' && (!itemId || a.item === itemId)) { const d = ADJ[a.type] || ADJ.plus; out.push({ date: a.date, item: a.item, qty: d.sign * (+a.qty || 0), kind: 'adj', text: d.name + (a.party ? ': ' + partyName(a.party) : '') + (a.note ? ' — ' + a.note : ''), ref: a, u: a.u }); } });
  cnt('prods').forEach(p => {
    if (!itemId || p.item === itemId) out.push({ date: p.date, item: p.item, qty: +p.bora || 0, kind: 'made', text: '🏭 उत्पादन' + (p.machine ? ': ' + machName(p.machine) : ''), ref: p, u: p.u });
    (p.raws || []).forEach(l => { if (+l.used && (!itemId || l.item === itemId)) out.push({ date: p.date, item: l.item, qty: -l.used, kind: 'used', text: '🏭 ' + itemName(p.item) + ' बनाउन प्रयोग', ref: p, u: p.u }); });
  });
  return out.sort(byDate);
}
function stockOf(itemId, upto = '9999') {
  const it = anyId('items', itemId); let q = toNum(it && it.opening);
  movements(itemId).forEach(m => { if (m.date <= upto) q += m.qty; });
  return r3(q);
}
function stockTable(from, to) {
  const rows = allItems().map(it => {
    const o = { item: it, open: toNum(it.opening), inq: 0, made: 0, used: 0, outq: 0, ret: 0, adj: 0 };
    movements(it.id).forEach(m => {
      if (m.date < from) o.open += m.qty;
      else if (m.date <= to) { if (m.kind === 'in') o.inq += m.qty; else if (m.kind === 'made') o.made += m.qty; else if (m.kind === 'used') o.used -= m.qty; else if (m.kind === 'out') o.outq -= m.qty; else if (m.ref.type === 'ret') o.ret += m.qty; else o.adj += m.qty; }
    });
    o.bal = r3(o.open + o.inq + o.made - o.used - o.outq + o.ret + o.adj);
    o.value = r2(o.bal * (itemCost(it.id, to) || toNum(it.saleRate)));
    return o;
  });
  return rows;
}
const lowStock = () => activeItems().filter(i => i.minQty !== '' && i.minQty != null && toNum(i.minQty) > 0 && stockOf(i.id) <= toNum(i.minQty));

/* ---------- chalan numbers & money ---------- */
const chalanNo = c => nd((c.fy ? String(c.fy).slice(-2) + '-' : '') + c.no);
function devId() { if (!S.settings.devId) { S.settings.devId = uid(); persist(); } return S.settings.devId; }
// two phones offline can give the same number: the later one made on THIS phone gets a new number
function fixDupChalans() {
  const seen = {}; let n = 0;
  live('chalans').slice().sort((a, b) => (a.made || a.u || '') < (b.made || b.u || '') ? -1 : 1).forEach(c => {
    const k = c.fy + '-' + c.no;
    if (seen[k] && c.dev === devId()) { Object.assign(c, nextChalanNo(c.date)); saveRec('chalans', c); n++; }
    seen[c.fy + '-' + c.no] = 1;
  });
  if (n) toast('ℹ️ ' + nd(n) + ' चलानको नम्बर दोहोरिएकोले नयाँ नम्बर दिइयो');
}
function nextChalanNo(date) {
  const fy = BS.fyOf(date);
  const max = live('chalans').filter(c => c.fy === fy).reduce((a, c) => Math.max(a, +c.no || 0), 0);
  return { fy, no: max + 1 };
}
// quantities, the thing people look for first: "दाना 20 बोरा, मकै 50 केजी"
const linesText = lines => (lines || []).map(l => itemName(l.item) + ' ' + num(l.qty) + ' ' + itemUnit(l.item)).join(', ');
function unitTotals(lines) { const u = {}; (lines || []).forEach(l => { const k = itemUnit(l.item) || ''; u[k] = (u[k] || 0) + (+l.qty || 0); }); return Object.entries(u).map(([k, q]) => num(q) + ' ' + k).join(' + '); }
// one card per item: how much went out, on how many chalans
function qtyCards(chs) {
  const m = {}; chs.forEach(c => (c.lines || []).forEach(l => { const o = m[l.item] = m[l.item] || { q: 0, n: 0 }; o.q += +l.qty || 0; o.n++; }));
  const its = allItems().filter(i => m[i.id]); if (!its.length) return '';
  return '<div class="pcards">' + its.map(i => '<div class="pcard"><span>' + esc(i.name) + '</span><b>' + num(m[i.id].q) + ' <small>' + esc(i.unit || '') + '</small></b><small>' + nd(m[i.id].n) + ' चलान' + (isBr() ? '' : ' · स्टक ' + num(stockOf(i.id))) + '</small></div>').join('') + '</div>';
}
const linesTotal = lines => r2((lines || []).reduce((a, l) => a + r2((+l.qty || 0) * (+l.rate || 0)), 0));
// Positive = the party owes us (लिनुपर्ने); negative = we owe them (दिनुपर्ने)
function partyEntries(pid) {
  const e = [];
  cnt('chalans').forEach(c => { if (c.party === pid) { e.push({ date: c.date, text: '🧾 चलान नं. ' + chalanNo(c) + ' — ' + linesText(c.lines), dr: c.total, cr: 0, ref: c, u: c.u }); if (+c.recv) e.push({ date: c.date, text: '💵 चलानमा नगद प्राप्त', dr: 0, cr: +c.recv, ref: c, u: c.u + '1' }); } });
  cnt('payments').forEach(p => { if (p.party === pid) e.push({ date: p.date, text: (p.dir === 'out' ? '💸 भुक्तानी दिइयो' : '💰 रकम प्राप्त') + (p.mode === 'bank' ? ' (बैंक)' : '') + (p.note ? ' — ' + p.note : ''), dr: p.dir === 'out' ? +p.amount : 0, cr: p.dir === 'out' ? 0 : +p.amount, ref: p, u: p.u }); });
  cnt('purchases').forEach(p => { if (p.party === pid) { e.push({ date: p.date, text: '📥 खरिद' + (p.bill ? ' बिल ' + nd(p.bill) : ''), dr: 0, cr: p.total, ref: p, u: p.u }); if (+p.paid) e.push({ date: p.date, text: '💸 खरिदमा नगद दिइयो', dr: +p.paid, cr: 0, ref: p, u: p.u + '1' }); } });
  cnt('adjusts').forEach(a => { if (stOf(a) === 'approved' && a.type === 'ret' && a.party === pid && +a.amount) e.push({ date: a.date, text: '↩️ फिर्ता: ' + itemName(a.item) + ' ' + num(a.qty) + ' ' + itemUnit(a.item), dr: 0, cr: +a.amount, ref: a, u: a.u }); });
  return e.sort(byDate);
}
function partyBalance(pid, upto = '9999') {
  const p = anyId('parties', pid); let b = toNum(p && p.opening);
  partyEntries(pid).forEach(e => { if (e.date <= upto) b += (e.dr || 0) - (e.cr || 0); });
  return r2(b);
}
function balText(b) { return Math.abs(b) < 0.005 ? '<span class="ok">✔ फछ्र्यौट</span>' : b > 0 ? '<span class="neg">लिनुपर्ने ' + money(b) + '</span>' : '<span class="pos">दिनुपर्ने ' + money(-b) + '</span>'; }
function balPlain(b) { return Math.abs(b) < 0.005 ? 'फछ्र्यौट' : b > 0 ? 'लिनुपर्ने ' + money(b) : 'दिनुपर्ने ' + money(-b); }

/* ---------- staff ---------- */
const ATT = { P: { name: 'उपस्थित', short: 'उ', cls: 'p' }, H: { name: 'आधा दिन', short: '½', cls: 'h' }, L: { name: 'बिदा (तलबी)', short: 'बि', cls: 'l' }, A: { name: 'अनुपस्थित', short: 'अ', cls: 'a' } };
const attId = (sid, date) => 'a_' + sid + '_' + date;
const attOf = (sid, date) => { const a = byId('attend', attId(sid, date)); return a ? a.status : ''; };
// Monthly staff: every working day counts unless marked अनुपस्थित (½ day = half). Saturdays/holidays need no marking.
// Daily-wage staff: only days marked उपस्थित / बिदा / ½ are paid.  Overtime = hours × rate (rate defaults to one working hour's pay).
const WORK_HOURS = 8;
function otRate(s, days = 30) { return toNum(s.otRate) || r2(toNum(s.salary) / (s.payType === 'day' ? 1 : days) / WORK_HOURS); }
// earnings of one staff member between two dates that lie in the SAME month
function earnPart(s, a, b) {
  const { y, m } = BS.parse(a), days = BS.dim(y, m);
  const from = s.join && s.join > a ? s.join : a, to = s.left && s.left < b ? s.left : b;
  const c = { P: 0, H: 0, L: 0, A: 0 }; let ot = 0;
  live('attend').forEach(x => { if (x.staff === s.id && inRange(x.date, from, to)) { if (c[x.status] !== undefined) c[x.status]++; ot += +x.ot || 0; } });
  const span = from <= to ? BS.diffDays(from, to) + 1 : 0;
  const payDays = s.payType === 'day' ? c.P + c.L + c.H * 0.5 : Math.max(0, span - c.A - c.H * 0.5);
  const base = s.payType === 'day' ? r2(toNum(s.salary) * payDays) : r2(toNum(s.salary) / days * payDays);
  const otAmt = r2(ot * otRate(s, days));
  const bonus = r2(cnt('staffpay').filter(p => p.staff === s.id && p.type === 'bonus' && inRange(p.date, a, b)).reduce((x, p) => x + (+p.amount || 0), 0));
  return { c, days, span, payDays, ot, otAmt, bonus, base, hours: c.P * WORK_HOURS + c.H * WORK_HOURS / 2 + ot, earned: r2(base + otAmt + bonus) };
}
function earnIn(s, from, to) {   // any range, month by month
  let t = 0, { y, m } = BS.parse(from), g = 0;
  while (g++ < 400) { const ms = BS.monthStart(y, m); if (ms > to) break; const me = BS.monthEnd(y, m); t += earnPart(s, ms < from ? from : ms, me > to ? to : me).earned; m++; if (m > 12) { m = 1; y++; } }
  return r2(t);
}
function salaryMonth(s, y, m, upto = BS.today()) {
  const ms = BS.str(y, m, 1), me = BS.monthEnd(y, m), end = me < upto ? me : upto;
  const e = end >= ms ? earnPart(s, ms, end) : { c: { P: 0, H: 0, L: 0, A: 0 }, days: BS.dim(y, m), span: 0, payDays: 0, ot: 0, otAmt: 0, bonus: 0, base: 0, hours: 0, earned: 0 };
  const sum = f => r2(cnt('staffpay').filter(p => p.staff === s.id && inRange(p.date, ms, me) && f(p.type)).reduce((a, p) => a + (+p.amount || 0), 0));
  const adv = sum(t => t === 'advance'), ded = sum(t => t === 'deduct'), paid = sum(t => t !== 'advance' && t !== 'deduct');
  return Object.assign(e, { adv, ded, paid, net: r2(e.earned - adv - ded - paid) });
}
// Total still owed to a staff member up to a date (earned − all money given − deductions)
function staffDue(s, upto = BS.today()) {
  let due = toNum(s.opening);
  const start = s.join && BS.valid(s.join) ? s.join : (live('attend').filter(a => a.staff === s.id).map(a => a.date).sort()[0] || upto);
  if (start <= upto) due += earnIn(s, BS.monthStart(BS.parse(start).y, BS.parse(start).m), upto);
  cnt('staffpay').forEach(p => { if (p.staff === s.id && p.date <= upto) due -= +p.amount || 0; });
  return r2(due);
}

/* ---------- files ---------- */
const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
async function saveBin(name, b64, mime) {
  const C = window.Capacitor;
  if (isNative() && C.Plugins && C.Plugins.Filesystem) {
    try {
      const FS = C.Plugins.Filesystem;
      try { await FS.writeFile({ path: 'SetideviDana/' + name, data: b64, directory: 'DOCUMENTS', recursive: true }); } catch (e) {}
      const r = await FS.writeFile({ path: name, data: b64, directory: 'CACHE', recursive: true });
      if (C.Plugins.Share) await C.Plugins.Share.share({ title: name, files: [r.uri] }).catch(() => {});
      toast('✔ सेभ भयो'); return;
    } catch (e) { toast('त्रुटि: ' + e.message); return; }
  }
  const a = document.createElement('a'); a.href = 'data:' + mime + ';base64,' + b64; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  toast('✔ डाउनलोड भयो');
}
async function saveFile(name, content, mime) {
  const C = window.Capacitor;
  if (isNative() && C.Plugins && C.Plugins.Filesystem) {
    try {
      const FS = C.Plugins.Filesystem;
      try { await FS.writeFile({ path: 'SetideviDana/' + name, data: content, directory: 'DOCUMENTS', encoding: 'utf8', recursive: true }); } catch (e) {}
      const r = await FS.writeFile({ path: name, data: content, directory: 'CACHE', encoding: 'utf8', recursive: true });
      if (C.Plugins.Share) await C.Plugins.Share.share({ title: name, files: [r.uri] }).catch(() => {});
      toast('✔ सेभ भयो'); return;
    } catch (e) { toast('त्रुटि: ' + e.message); return; }
  }
  const blob = new Blob([content], { type: mime });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast('✔ डाउनलोड भयो');
}

function migrate3() {
  if (S.settings.mig3 || isDemo() || lvl() > 2 || (loggedIn() && !cloud().lastSync)) return;   // wait for the first sync, so a fresh phone never overwrites the server's rates
  const a = byId('items', 'i_2'), b = byId('items', 'i_2b');
  if (a && a.name === 'पिना') saveRec('items', Object.assign(clone(a), { name: 'पिना (४० केजी)', kgPer: 40, saleRate: a.saleRate || 2200 }));
  if (b && (!b.u || b.u < '2001')) saveRec('items', clone(b));
  S.settings.mig3 = true; persist();
}
