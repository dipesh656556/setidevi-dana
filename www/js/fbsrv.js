'use strict';
/* ========== Firebase (free Spark plan) in place of the Google Sheet server ==========
 * cloudCall() keeps the same actions the app always used (login, register, sync, setpin, users, setuser),
 * but now they run against Firebase Auth + Cloud Firestore. Who may read/write what is enforced by
 * firestore.rules (see /firebase/firestore.rules), not only by the app.
 *
 * Firestore layout
 *   users/{phone}        { name, role, dept, active, t }
 *   recs/{kind}__{id}    { k, i, j (record as JSON), u, t (server time), uid, aud [..tags..], p (redacted copy), st, del, br, dept }
 * Every reader asks for the "audience tags" that fit its role (array-contains) so one phone never downloads what it may not see.
 */
const FB_CONFIG = { apiKey: 'AIzaSyC8QU8qPt2DyShGIjG_fR5XRSkKqX3KD44', authDomain: 'setidevi-dana.firebaseapp.com', projectId: 'setidevi-dana', storageBucket: 'setidevi-dana.firebasestorage.app', messagingSenderId: '359479069467', appId: '1:359479069467:web:6930289bd0fd4427a2e1be' };
const FB_OWNER = '9860656556';                      // first owner account (see rules): may create himself as admin
const FB_V = 5;                                      // "server version" (the app gates new record kinds on this)
const fbEmail = ph => ph + '@setidevi.app';
const fbPw = pin => pin + '#Sd';                     // Firebase wants 6+ characters; PINs are 4–6 digits

const FARMKINDS = ['cows', 'fmilk', 'fmsale', 'ftreat', 'fbreed', 'fvacc', 'ffeed', 'fexp'];
const VEHKINDS = ['vtrips', 'vfuel', 'vserv', 'vexp'];
const SECRET = ['buyRate', 'saleRate', 'formula', 'opening', 'salary', 'otRate', 'phone', 'cashOpen', 'bankOpen'];
const fbLevel = role => ({ admin: 1, top: 2, sup: 3, staff: 3 }[role] || 4);
const fbRoleTag = role => 'r:' + (role === 'staff' ? 'sup' : role);
const fbDocId = (col, id, p) => (col + '__' + String(id).replace(/\//g, '%2F')) + (p ? '~p' : '');

// who can read a record (tags) — the redacted copy (prices hidden) is a second document
function fbAudience(col, r) {
  const u = 'u:' + (r.uid || ''), dept = r.dept ? 'sd:' + r.dept : 'm';   // sd: = this department's supervisor (an operator of the same department does not get it)
  switch (col) {
    case 'audits': return ['top'];
    case 'msgs': { const t = r.to || 'all'; return t === 'all' ? ['top', 'g', u] : ['top', u, t.replace('r:staff', 'r:sup')]; }
    case 'acks': case 'comments': { const a = ['top', u]; if (r.to) a.push('u:' + r.to); if (String(r.id || '').indexOf('dl_') === 0) a.push('br'); return a; }
    case 'chalans': return ['top', 'm', 'b:' + r.party];
    case 'parties': return ['top', 'm', 'br'];
    case 'items': case 'conf': case 'purchases': case 'adjusts': case 'payments': return ['top', 'm'];
    case 'staff': case 'staffpay': return ['top', dept];
    case 'expenses': case 'reports': return ['top', dept, u];
    case 'machines': case 'units': case 'xcats': case 'attend': return ['top', 'm', 'op'];
    case 'prods': case 'work': return ['top', 'm', u];
    case 'bitems': return ['top', 'g'];
    case 'mem': return ['top', 'm', 'b:' + r.br];
    case 'nreq': return ['top', 'm', 'b:' + r.br];
    case 'psub': return ['top', 'm', 'b:' + r.br];
    case 'dsale': return ['top', 'm', 'b:' + r.br];
    case 'fv': return ['top', 'u:' + (r.ph || '')];
    case 'bodr': return ['top', 'r:bod'];
    case 'mchk': case 'ssn': return ['top'];
    case 'ctx': case 'cdy': return ['top', u];
    case 'pup': return ['top', 'm', 'b:' + r.br];
    case 'per': return r.br === 'all' ? ['top'] : ['top', 'm', 'b:' + r.br];
    case 'bmoves': return ['top', 'm', 'farm', 'b:' + r.branch].concat(r.to ? ['b:' + r.to] : []);
  }
  if (FARMKINDS.includes(col)) return ['top', 'm', 'farm'];
  if (VEHKINDS.includes(col) || col === 'vehs') return ['top', 'm', 'drv'];
  return ['top'];
}
// the copy that lower roles get (prices, salaries, opening balances blanked)
function fbRedacted(col, r) {
  const o = Object.assign({}, r);
  if (col === 'items' || col === 'staff' || col === 'conf') { SECRET.forEach(x => { if (o[x] !== undefined && !(col === 'conf' && x === 'phone')) o[x] = ''; }); return { aud: ['op'], rec: o }; }
  if (col === 'chalans') { o.lines = (r.lines || []).map(l => ({ item: l.item, qty: l.qty, rate: '' })); o.total = ''; o.disc = ''; o.recv = ''; return { aud: ['drv'], rec: o }; }
  if (col === 'parties') { o.opening = ''; return { aud: ['drv'], rec: o }; }
  return null;
}
// the tags this person asks for
function fbTags(role, dept, ph) {
  const L = fbLevel(role), t = ['g', 'u:' + ph, fbRoleTag(role)];
  if (L <= 2) return ['top', 'g', 'u:' + ph, fbRoleTag(role)];
  if (L === 3) { t.push('m'); if (dept) t.push('sd:' + dept); }
  else if (role !== 'mem' && role !== 'bod') t.push('op');
  if (dept) t.push('d:' + dept);
  if (role === 'br' || role === 'farm') t.push('br', 'b:' + dept);
  if (role === 'farm') t.push('farm');
  if (role === 'drv') t.push('drv');
  return t;
}
const fbDenied = e => e && (e.code === 'permission-denied' || /permission|insufficient/i.test(String(e.message || '')));
const fbDocs = (col, rec, ph, ud) => {
  const mk = (aud, r, p) => ({ id: fbDocId(col, rec.id, p), data: { k: col, i: String(rec.id), j: JSON.stringify(r), u: String(rec.u || ''), uid: String(rec.uid || ph), aud, p: !!p, st: String(rec.st || 'approved'), del: !!rec.del, br: String(rec.branch || ''), dept: String(rec.dept || '') } });
  const out = [mk(fbAudience(col, rec), rec, false)], red = fbRedacted(col, rec);
  if (red) out.push(mk(red.aud, red.rec, true));
  return out;
};

// ------------------------------------------------------------------ the thin layer over the Firebase SDK (swapped by the tests)
const FBI = {
  app: null, auth: null, db: null, sec: null,
  init() {
    if (this.app) return; const F = window.FBSDK; if (!F) throw new Error('no_sdk');
    this.app = F.initializeApp(FB_CONFIG); this.auth = F.getAuth(this.app);
    this.db = F.initializeFirestore(this.app, { experimentalAutoDetectLongPolling: true, ignoreUndefinedProperties: true });
  },
  async ready() { this.init(); if (this.auth.authStateReady) await this.auth.authStateReady(); },
  phone() { const u = this.auth && this.auth.currentUser; return u && u.email ? u.email.split('@')[0] : ''; },
  async signIn(ph, pin) { this.init(); await window.FBSDK.signInWithEmailAndPassword(this.auth, fbEmail(ph), fbPw(pin)); },
  async signUp(ph, pin) { this.init(); await window.FBSDK.createUserWithEmailAndPassword(this.auth, fbEmail(ph), fbPw(pin)); },
  async signUpOther(ph, pin) {                       // the owner makes an account for someone else without being signed out
    this.init(); const F = window.FBSDK; if (!this.sec) { this.sec = F.initializeApp(FB_CONFIG, 'sec'); }
    const a = F.getAuth(this.sec); try { await F.createUserWithEmailAndPassword(a, fbEmail(ph), fbPw(pin)); } finally { try { await F.signOut(a); } catch (e) {} }
  },
  async signOut() { if (this.auth) await window.FBSDK.signOut(this.auth); },
  async changePw(old, pin) { const F = window.FBSDK, u = this.auth.currentUser; await F.reauthenticateWithCredential(u, F.EmailAuthProvider.credential(u.email, fbPw(old))); await F.updatePassword(u, fbPw(pin)); },
  async get(col, id) { const F = window.FBSDK, s = await F.getDoc(F.doc(this.db, col, id)); return s.exists() ? s.data() : null; },
  async setUser(ph, data) { const F = window.FBSDK; await F.setDoc(F.doc(this.db, 'users', ph), Object.assign({}, data, { t: F.serverTimestamp() })); },
  async allUsers() { const F = window.FBSDK, s = await F.getDocs(F.collection(this.db, 'users')); return s.docs.map(d => Object.assign({ id: d.id }, d.data())); },
  async batch(docs) { const F = window.FBSDK, b = F.writeBatch(this.db); docs.forEach(d => b.set(F.doc(this.db, 'recs', d.id), Object.assign({}, d.data, { t: F.serverTimestamp() }))); await b.commit(); },
  async byTag(tag, sinceMs, lim) {
    const F = window.FBSDK, s = await F.getDocs(F.query(F.collection(this.db, 'recs'), F.where('aud', 'array-contains', tag), F.where('t', '>', F.Timestamp.fromMillis(sinceMs)), F.orderBy('t'), F.limit(lim)));
    return s.docs.map(d => { const x = d.data(); return { id: d.id, k: x.k, i: x.i, j: x.j, t: x.t && x.t.toMillis ? x.t.toMillis() : 0 }; });
  },
  async getRec(id) { const x = await this.get('recs', id); return x ? { id, k: x.k, i: x.i, j: x.j, uid: x.uid, t: x.t && x.t.toMillis ? x.t.toMillis() : 0 } : null; },
};

// ------------------------------------------------------------------ actions
const fbNetErr = e => { const c = String(e && e.code || ''); return c === 'auth/network-request-failed' || c === 'unavailable' || /network|offline|failed to fetch/i.test(String(e && e.message || '')); };
function fbAuthErr(e) {
  const c = String(e && e.code || '');
  if (fbNetErr(e)) throw new Error('offline');
  if (c === 'auth/email-already-in-use') return { ok: false, error: 'exists' };
  if (c === 'auth/too-many-requests') return { ok: false, error: 'locked' };
  if (c === 'auth/user-disabled') return { ok: false, error: 'disabled' };
  if (c.indexOf('auth/') === 0) return { ok: false, error: 'wrong_pin' };     // wrong PIN and unknown phone look the same to Firebase
  throw e;
}
async function fbLogin(req) {
  const ph = cleanDigits(req.phone), pin = cleanDigits(req.pin);
  if (ph.length < 7) return { ok: false, error: 'bad_phone' }; if (!/^\d{4,6}$/.test(pin)) return { ok: false, error: 'bad_pin' };
  try { await FBI.signIn(ph, pin); } catch (e) { return fbAuthErr(e); }
  let ud = null; try { ud = await FBI.get('users', ph); } catch (e) { if (fbNetErr(e)) throw new Error('offline'); }
  if (!ud) { await FBI.signOut(); return { ok: false, error: 'not_found' }; }
  if (!ud.active) { await FBI.signOut(); return { ok: false, error: 'pending' }; }
  return { ok: true, token: 'fb', name: ud.name, role: ud.role, dept: ud.dept || '' };
}
async function fbRegister(req) {
  const ph = cleanDigits(req.phone), pin = cleanDigits(req.pin), name = String(req.name || '').trim();
  if (ph.length < 7) return { ok: false, error: 'bad_phone' }; if (!/^\d{4,6}$/.test(pin)) return { ok: false, error: 'bad_pin' }; if (!name) return { ok: false, error: 'no_name' };
  try { await FBI.signUp(ph, pin); } catch (e) { return fbAuthErr(e); }
  const owner = ph === FB_OWNER;
  try { await FBI.setUser(ph, { name, role: owner ? 'admin' : 'op', dept: '', active: owner }); }
  catch (e) { await FBI.signOut(); if (fbDenied(e)) return { ok: false, error: 'denied' }; throw e; }
  if (!owner) { await FBI.signOut(); return { ok: false, error: 'pending' }; }
  return { ok: true, token: 'fb', name, role: 'admin' };
}
async function fbSetPin(req) {
  try { await FBI.changePw(cleanDigits(req.old), cleanDigits(req.pin)); } catch (e) { const c = String(e && e.code || ''); if (fbNetErr(e)) throw new Error('offline'); if (c === 'auth/too-many-requests') return { ok: false, error: 'locked' }; return { ok: false, error: /^\d{4,6}$/.test(cleanDigits(req.pin)) ? 'wrong_pin' : 'bad_pin' }; }
  return { ok: true, token: 'fb' };
}
const fbUserRow = u => ({ id: u.id, name: u.name, role: u.role, active: !!u.active, dept: u.dept || '' });
async function fbUsers() {
  try { return { ok: true, users: (await FBI.allUsers()).map(fbUserRow) }; } catch (e) { if (fbDenied(e)) return { ok: false, error: 'denied' }; throw e; }
}
async function fbSetUser(req) {
  const ph = cleanDigits(req.target), nm = String(req.name || '').trim(), role = ['admin', 'top', 'sup', 'staff', 'op', 'br', 'farm', 'drv', 'bod', 'mem', 'cnt'].includes(req.role) ? req.role : 'op';
  let ex = null; try { ex = await FBI.get('users', ph); } catch (e) { if (fbDenied(e)) return { ok: false, error: 'denied' }; throw e; }
  try {
    if (!ex) {                                           // new account made by the owner
      const pin = cleanDigits(req.pin); if (ph.length < 7) return { ok: false, error: 'bad_phone' }; if (!/^\d{4,6}$/.test(pin)) return { ok: false, error: 'bad_pin' }; if (!nm) return { ok: false, error: 'no_name' };
      try { await FBI.signUpOther(ph, pin); } catch (e) { const r = fbAuthErr(e); if (r.error !== 'exists') return r; }   // already has a login (e.g. self-registered): just approve
      await FBI.setUser(ph, { name: nm, role, dept: String(req.dept || ''), active: true }); return { ok: true };
    }
    const act = req.active === undefined ? !!ex.active : !!req.active;
    if (ex.role === 'admin' && ex.active && (role !== 'admin' || !act)) { const n = (await FBI.allUsers()).filter(u => u.role === 'admin' && u.active).length; if (n <= 1) return { ok: false, error: 'last_admin' }; }
    await FBI.setUser(ph, { name: nm || ex.name, role, dept: req.dept === undefined ? ex.dept || '' : String(req.dept || ''), active: act });
    return { ok: true };
  } catch (e) { if (fbDenied(e)) return { ok: false, error: 'denied' }; throw e; }
}

let fbUsersAt = 0;
async function fbSync(req) {
  await FBI.ready(); const ph = FBI.phone();
  if (!ph || ph !== cleanDigits(req.phone)) return { ok: false, error: 'auth' };
  let ud; try { ud = await FBI.get('users', ph); } catch (e) { if (fbNetErr(e)) throw new Error('offline'); if (fbDenied(e)) return { ok: false, error: 'auth' }; throw e; }
  if (!ud) return { ok: false, error: 'auth' }; if (!ud.active) return { ok: false, error: 'disabled' };
  const role = ud.role, dept = ud.dept || '', L = fbLevel(role), rejected = [], changes = {}, back = {};
  const TXK = ['purchases', 'chalans', 'payments', 'adjusts', 'staffpay', 'prods', 'expenses', 'reports'];
  // 1) send what this phone changed
  const items = [];
  Object.keys(req.upserts || {}).forEach(col => (req.upserts[col] || []).forEach(it => {
    const rec = it.rec || {}; rec.uid = rec.uid || ph; if (L > 2) rec.by = ud.name;
    if (L > 2 && TXK.includes(col) && !rec.del && (!rec.st || rec.st === 'approved')) rec.st = 'submitted';
    items.push({ col, rec, docs: fbDocs(col, rec, ph, ud) });
  }));
  const bad = async x => {                            // refused: if the record exists, take the server's version back; else forget it
    let cur = null; try { cur = await FBI.getRec(x.docs[0].id); } catch (e) {}
    if (cur) {
      // our edit is newer but the record was first made by somebody else: keep the first maker and send again
      let theirs = {}; try { theirs = JSON.parse(cur.j); } catch (e) {}
      if (cur.uid && cur.uid !== x.rec.uid && String(x.rec.u || '') >= String(theirs.u || '')) {
        x.rec.uid = cur.uid; try { await FBI.batch(fbDocs(x.col, x.rec, ph, ud)); return; } catch (e) { if (fbNetErr(e)) throw new Error('offline'); if (!fbDenied(e)) throw e; }
      }
      (back[x.col] = back[x.col] || []).push(cur);
    } else rejected.push({ kind: x.col, id: String(x.rec.id), why: 'role', gone: true });
  };
  for (let i = 0; i < items.length; i += 15) {
    const part = items.slice(i, i + 15);
    try { await FBI.batch([].concat.apply([], part.map(x => x.docs))); }
    catch (e) {
      if (fbNetErr(e)) throw new Error('offline'); if (!fbDenied(e)) throw e;
      for (const x of part) { try { await FBI.batch(x.docs); } catch (e2) { if (fbNetErr(e2)) throw new Error('offline'); if (!fbDenied(e2)) throw e2; await bad(x); } }
    }
  }
  // 2) take what others changed (one small query per audience tag; 60 s overlap so nothing is missed)
  const since = Number(req.since || 0), tags = fbTags(role, dept, ph), LIM = 600; let cursor = since, more = false, hit = [];
  const got = {};
  for (const tag of tags) {
    let rows; try { rows = await FBI.byTag(tag, Math.max(0, since - 60000), LIM); } catch (e) { if (fbNetErr(e)) throw new Error('offline'); throw e; }
    rows.forEach(d => { got[d.id] = d; });
    if (rows.length >= LIM) { more = true; hit.push(rows[rows.length - 1].t); }
  }
  const all = Object.keys(got).map(k => got[k]).sort((a, b) => a.t - b.t);
  let maxT = since; all.forEach(d => { if (d.t > maxT) maxT = d.t; });
  cursor = hit.length ? Math.min.apply(null, hit) : Math.max(since, maxT);
  all.forEach(d => { try { (changes[d.k] = changes[d.k] || []).push(JSON.parse(d.j)); } catch (e) {} });
  Object.keys(back).forEach(k => back[k].forEach(d => { try { (changes[d.k] = changes[d.k] || []).push(JSON.parse(d.j)); } catch (e) {} }));
  // 3) the people list (names for messages) — not every time
  let users; if (Date.now() - fbUsersAt > 30 * 60000 || req.since === 0) { try { users = (await FBI.allUsers()).filter(u => u.active).map(u => ({ id: u.id, name: u.name, role: u.role, dept: u.dept || '' })); fbUsersAt = Date.now(); } catch (e) { if (!fbDenied(e)) { if (fbNetErr(e)) throw new Error('offline'); throw e; } } }
  const res = { ok: true, v: FB_V, changes, cursor, more, rejected, role, dept, name: ud.name, backup: false };
  if (users) res.users = users;
  return res;
}

async function cloudCall(body) {
  try {
    switch (body.action) {
      case 'login': return await fbLogin(body);
      case 'register': return await fbRegister(body);
      case 'sync': return await fbSync(body);
      case 'setpin': return await fbSetPin(body);
      case 'users': return await fbUsers();
      case 'setuser': { const r = await fbSetUser(body); if (r.ok) fbUsersAt = 0; return r; }
      case 'getfile': return { ok: false, error: 'not_found' };
      case 'backup': return { ok: true };
      case 'logout': await FBI.signOut(); return { ok: true };
      default: return { ok: false, error: 'unknown_action' };
    }
  } catch (e) { if (e && e.message === 'offline') throw e; if (e && e.message === 'no_sdk') throw e; throw new Error(fbNetErr(e) ? 'offline' : 'server'); }
}
