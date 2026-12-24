/**
 * सेतीदेवी दाना व्यवस्थापन — Google Sheet सर्भर (Google Apps Script)
 *
 * Every phone sends its records here and receives the records made on other phones.
 * Each kind of record has its own tab (Chalan, Stock_In, Payments, Staff, Attendance ...).
 * Readable columns are for people; the last column "json" is the full record the app uses.
 *
 * Setup: see SETUP-GUIDE.md.  Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 */

var APP = 'setidevi-dana', SERVER_V = 4;
var MAX_FAILS = 5, LOCK_MINUTES = 15;

// tab name + readable columns for every kind of record
var SCHEMA = {
  chalans:   { sheet: 'Chalan',       cols: ['chalan_no', 'date', 'party', 'items', 'total', 'cash_received', 'vehicle', 'driver', 'note', 'discount', 'status'] },
  purchases: { sheet: 'Stock_In',     cols: ['date', 'supplier', 'bill_no', 'items', 'total', 'paid', 'note', 'landed_cost', 'status'] },
  adjusts:   { sheet: 'Return_Adjust', cols: ['date', 'type', 'item', 'qty', 'party', 'amount', 'note'] },
  payments:  { sheet: 'Payments',     cols: ['date', 'party', 'in_out', 'amount', 'mode', 'note'] },
  items:     { sheet: 'Items',        cols: ['name', 'unit', 'buy_rate', 'sale_rate', 'opening', 'min_qty', 'active'] },
  parties:   { sheet: 'Centers',      cols: ['name', 'type', 'phone', 'opening', 'active'] },
  staff:     { sheet: 'Staff',        cols: ['name', 'phone', 'post', 'join_date', 'pay_type', 'salary', 'active'] },
  attend:    { sheet: 'Attendance',   cols: ['date', 'staff', 'status'] },
  staffpay:  { sheet: 'Staff_Pay',    cols: ['date', 'staff', 'type', 'amount', 'mode', 'note'] },
  work:      { sheet: 'Daily_Work',   cols: ['date', 'staff', 'work'] },
  machines:  { sheet: 'Machines',     cols: ['name', 'no', 'dept', 'status', 'capacity_kg_hr', 'last_service', 'active'] },
  units:     { sheet: 'Departments',  cols: ['name', 'type', 'active'] },
  xcats:     { sheet: 'Expense_Types', cols: ['name', 'cost_group', 'active'] },
  prods:     { sheet: 'Production',   cols: ['date', 'product', 'machine', 'operator', 'start', 'end', 'hours', 'bora', 'kg', 'waste_kg', 'reject_kg', 'down_min', 'electric_units', 'raw_used', 'status', 'note'] },
  expenses:  { sheet: 'Expenses',     cols: ['date', 'category', 'description', 'amount', 'mode', 'paid_to', 'dept', 'product', 'machine', 'bora', 'status'] },
  reports:   { sheet: 'Reports',      cols: ['report_no', 'date', 'category', 'dept', 'details', 'status'] },
  comments:  { sheet: 'Comments',     cols: ['date', 'on', 'comment'] },
  msgs:      { sheet: 'Instructions', cols: ['date', 'kind', 'to', 'title', 'text', 'due'] },
  acks:      { sheet: 'Done_Delivered', cols: ['kind', 'status', 'note'] },
  audits:    { sheet: 'Audit',        cols: ['date', 'kind', 'record', 'action', 'reason'] },
  bitems:    { sheet: 'Branch_Items', cols: ['name', 'category', 'variant', 'unit', 'active'] },
  bmoves:    { sheet: 'Branch_Stock', cols: ['date', 'branch', 'item', 'kind', 'qty', 'to_branch', 'note'] },
  cows:      { sheet: 'Farm_Cows',   cols: ['tag', 'name', 'breed', 'sex', 'status', 'born', 'mother', 'source', 'price', 'weight_kg', 'note'] },
  fmilk:     { sheet: 'Farm_Milk',   cols: ['date', 'cow', 'morning_l', 'evening_l', 'total_l'] },
  fmsale:    { sheet: 'Farm_Milk_Sale', cols: ['date', 'to', 'litres', 'fat', 'rate', 'amount', 'note'] },
  ftreat:    { sheet: 'Farm_Treatment', cols: ['date', 'cow', 'problem', 'medicine', 'vet', 'cost', 'follow_up', 'result', 'note'] },
  fbreed:    { sheet: 'Farm_Breeding', cols: ['date', 'cow', 'what', 'bull_semen', 'result', 'expected_calving', 'calf', 'note'] },
  fvacc:     { sheet: 'Farm_Vaccine', cols: ['date', 'cow', 'kind', 'name', 'next', 'cost', 'note'] },
  ffeed:     { sheet: 'Farm_Feed',   cols: ['date', 'cow', 'feed', 'qty_kg', 'rate', 'amount', 'note'] },
  fexp:      { sheet: 'Farm_Income_Expense', cols: ['date', 'in_out', 'category', 'amount', 'note'] },
  vehs:      { sheet: 'Vehicles',    cols: ['name', 'no', 'fuel', 'meter_unit', 'start_meter', 'service_every', 'insurance', 'bluebook', 'road_tax', 'pollution', 'active'] },
  vtrips:    { sheet: 'Vehicle_Trips', cols: ['date', 'vehicle', 'kind', 'chalan', 'place', 'goods', 'bora', 'trips', 'meter_from', 'meter_to', 'fare', 'note'] },
  vfuel:     { sheet: 'Vehicle_Fuel', cols: ['date', 'vehicle', 'what', 'litres', 'rate', 'amount', 'meter', 'place', 'note'] },
  vserv:     { sheet: 'Vehicle_Repair', cols: ['date', 'vehicle', 'kind', 'details', 'cost', 'meter', 'workshop', 'next_service_at', 'note'] },
  vexp:      { sheet: 'Vehicle_Expense', cols: ['date', 'vehicle', 'kind', 'amount', 'note'] },
  conf:      { sheet: 'Settings',     cols: ['org', 'addr', 'phone', 'pan'] },
};
var USER_COLS = ['phone', 'name', 'pin_hash', 'salt', 'token', 'role', 'active', 'created', 'last_sync', 'fails', 'locked_until', 'app_version', 'dept'];

/* ------------------------------------------------------------------ who may do what (checked here, not only in the app)
 * admin 1 owner · top 2 management · sup/staff 3 supervisor · op 4 operator */
var LEVEL = { admin: 1, top: 2, sup: 3, staff: 3, op: 4, br: 4, farm: 4, drv: 4 };   // br = branch manager: only the own branch (users.dept = branch id)
var BR_WRITE = { bmoves: 1, msgs: 1, acks: 1, comments: 1 };
var FARM_K = { cows: 1, fmilk: 1, fmsale: 1, ftreat: 1, fbreed: 1, fvacc: 1, ffeed: 1, fexp: 1 };      // the cow farm's own records
var VEH_K = { vtrips: 1, vfuel: 1, vserv: 1, vexp: 1 };                                              // the tractor driver's records
var DRV_WRITE = { msgs: 1, acks: 1, comments: 1 };
var TX = { purchases: 1, chalans: 1, payments: 1, adjusts: 1, staffpay: 1, prods: 1, expenses: 1, reports: 1 };
var MASTER = { vehs: 1, bitems: 1, items: 1, machines: 1, units: 1, xcats: 1, staff: 1, conf: 1 };            // only levels 1-2 change these
var OP_WRITE = { msgs: 1, prods: 1, expenses: 1, reports: 1, attend: 1, work: 1, acks: 1, comments: 1 };
var OP_READ = { items: 1, machines: 1, units: 1, xcats: 1, conf: 1, staff: 1, attend: 1, prods: 1, expenses: 1, reports: 1, work: 1, msgs: 1, acks: 1, comments: 1 };
var OP_OWN = { prods: 1, expenses: 1, reports: 1, work: 1 };
var DEPT_READ = { expenses: 1, reports: 1, staff: 1, staffpay: 1, attend: 1 };               // a supervisor sees only the own department's
function lvl_(u) { return LEVEL[String(u.v[5] || 'staff')] || 4; }
function done_(r) { var s = r.st || 'approved'; return s === 'approved' || s === 'completed'; }
// '' = allowed, otherwise the reason it is refused. `old` is the record as the server has it.
function refuse_(L, phone, dept, kind, old, rec, role) {
  if (kind === 'audits') return old ? 'append_only' : '';
  if (L <= 2) return '';
  var mine = old && String(old.uid || '') === phone;
  if (role === 'drv') { if (VEH_K[kind]) return ''; if (!DRV_WRITE[kind]) return 'role'; }
  else if (role === 'farm' && FARM_K[kind]) return '';
  if (role === 'br' || role === 'farm') {
    if (!BR_WRITE[kind]) return 'role';
    if (kind === 'bmoves') { if (old && !mine) return 'role'; return String(rec.del ? (old && old.branch) : rec.branch) === dept && dept ? '' : 'branch'; }
  }
  if (FARM_K[kind] || VEH_K[kind]) return L === 3 ? '' : 'role';
  if (kind === 'bmoves') return L === 3 ? '' : 'role';
  if (kind === 'machines' && L === 3 && old && !rec.del) return '';                        // supervisor may mark a machine running / serviced
  if (MASTER[kind]) return 'master';
  if (L === 4 && !OP_WRITE[kind]) return 'role';
  if (kind === 'parties') return old && rec.del ? 'role' : '';
  if (kind === 'msgs') return old && !mine ? 'role' : '';
  if (kind === 'comments' || kind === 'acks') return old && !mine ? 'role' : '';
  if (kind === 'attend' || kind === 'work') return L === 4 && old && !mine ? 'role' : '';
  if (TX[kind]) {
    if (old && old.del) return 'deleted';
    if (old && done_(old)) return 'approved';
    if (rec.del) return old && mine && old.st === 'draft' ? '' : 'delete';
    if (old && L === 4 && !mine) return 'role';
    if (old && L === 3 && !mine && dept && old.dept && old.dept !== dept) return 'dept';
    var s = rec.st || 'approved';
    if (s === 'review' || s === 'returned') return L === 3 && old && !mine && (old.st === 'submitted' || old.st === s) ? '' : 'status';
    if (s === 'rejected' || s === 'completed') return 'status';
    return '';
  }
  return 'role';
}
// what one person may receive (null = nothing)
function filter_(L, phone, dept, role, kind, r) {
  if (kind === 'audits' && L > 2) return null;
  if (kind === 'msgs' && L > 2 && !r.del && String(r.uid) !== phone) { var t = r.to || 'all'; if (!(t === 'all' || t === 'r:' + (role === 'staff' ? 'sup' : role) || (dept && t === 'd:' + dept) || t === 'u:' + phone)) return null; }
  if (L <= 2 || r.del) return r;
  var mine = String(r.uid || '') === phone;
  if (role === 'drv') {                                                      // tractor driver: vehicle records; chalans without prices
    if (VEH_K[kind] || kind === 'vehs' || kind === 'msgs') return r;
    if (kind === 'acks' || kind === 'comments') return mine || String(r.to || '') === phone ? r : null;
    if (kind === 'chalans') { var c = {}; for (var ck in r) c[ck] = r[ck]; c.lines = (r.lines || []).map(function (l) { return { item: l.item, qty: l.qty, rate: '' }; }); c.total = ''; c.disc = ''; c.recv = ''; return c; }
    if (kind === 'parties') { var pp = {}; for (var pk in r) pp[pk] = r[pk]; pp.opening = ''; return pp; }
    if (kind !== 'items' && kind !== 'conf') return null;
  }
  if (role === 'farm' && FARM_K[kind]) return r;
  if (role === 'br' || role === 'farm') {                                    // a branch manager: own branch only
    if (kind === 'bmoves') return dept && (r.branch === dept || r.to === dept) ? r : null;
    if (kind === 'chalans') return dept && r.party === dept ? r : null;
    if (kind === 'parties') return r;
    if (kind === 'bitems' || kind === 'msgs') return r;
    if (kind === 'acks' || kind === 'comments') return mine || String(r.to || '') === phone || String(r.id || '').indexOf('dl_') === 0 ? r : null;
    if (kind !== 'items' && kind !== 'conf') return null;
  }
  if (kind === 'bmoves' || kind === 'bitems') { if (L === 3) return r; if (kind === 'bitems') return r; return null; }
  if (L === 3) return DEPT_READ[kind] && dept && r.dept && r.dept !== dept && !mine ? null : r;
  if (!OP_READ[kind]) return null;
  if (OP_OWN[kind] && !mine) return null;
  if (kind === 'comments' && !mine && String(r.to || '') !== phone) return null;
  if (kind === 'acks' && !mine) return null;
  if (kind === 'items' || kind === 'staff' || kind === 'conf') { var o = {}; for (var k in r) o[k] = r[k]; ['buyRate', 'saleRate', 'formula', 'opening', 'salary', 'otRate', 'phone', 'cashOpen', 'bankOpen'].forEach(function (x) { if (o[x] !== undefined && !(kind === 'conf' && x === 'phone')) o[x] = ''; }); return o; }
  return r;
}

/* ------------------------------------------------------------------ helpers */
// Works both ways: script opened from a Sheet (Extensions → Apps Script) or made alone at script.google.com
var SS_ = null;
function ss_() {
  if (SS_) return SS_;
  SS_ = SpreadsheetApp.getActiveSpreadsheet();
  if (SS_) return SS_;
  var p = PropertiesService.getScriptProperties(), id = p.getProperty('SHEET_ID');
  if (id) { try { SS_ = SpreadsheetApp.openById(id); return SS_; } catch (e) {} }
  SS_ = SpreadsheetApp.create('सेतीदेवी दाना डाटा');
  p.setProperty('SHEET_ID', SS_.getId());
  return SS_;
}
// Run this once (▶ Run → setup) to give permission and see the Sheet's address in the Execution log
function setup() {
  usersSheet_(); Object.keys(SCHEMA).forEach(function (k) { upgrade_(sheet_(SCHEMA[k].sheet, headers_(k)), k); });
  Logger.log('✔ तयार। डाटा यो Google Sheet मा बस्छ: ' + ss_().getUrl());
}
function now_() { return new Date().toISOString(); }
function txt_(v) { return (typeof v === 'string' && v !== '' && /^[=+\-@0-9]/.test(v)) ? "'" + v : v; } // keep text as text
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function sheet_(name, headers) {
  var sh = ss_().getSheetByName(name);
  if (!sh) {
    sh = ss_().insertSheet(name);
    sh.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold').setBackground('#e7f5ec');
    sh.setFrozenRows(1);
  }
  return sh;
}
function headers_(kind) { return ['id', 'server_no', 'deleted', 'changed_by', 'changed_at'].concat(SCHEMA[kind].cols).concat(['json']); }
// tabs made by the first version get the new columns before the json column
function upgrade_(sh, kind) {
  var h = headers_(kind), n = sh.getLastColumn(); if (n >= h.length) return;
  sh.insertColumnsBefore(n, h.length - n); sh.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight('bold').setBackground('#e7f5ec');
}
function rows_(sh) { var n = sh.getLastRow(); return n < 2 ? [] : sh.getRange(2, 1, n - 1, sh.getLastColumn()).getValues(); }
function usersSheet_() { return sheet_('Users', USER_COLS); }
function findUser_(phone) {
  var sh = usersSheet_(), rows = rows_(sh);
  for (var i = 0; i < rows.length; i++) if (String(rows[i][0]).replace(/\D/g, '') === String(phone)) return { sh: sh, row: i + 2, v: rows[i] };
  return null;
}
function hash_(salt, pin) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + pin, Utilities.Charset.UTF_8)); }
function clean_(p) { return String(p || '').replace(/[०-९]/g, function (d) { return '०१२३४५६७८९'.indexOf(d); }).replace(/\D/g, ''); }
// ever-increasing change number, so each phone can ask "what changed after no. X?"
var SEQ_ = null;
function nextNo_() {
  if (SEQ_ === null) SEQ_ = Number(PropertiesService.getScriptProperties().getProperty('SEQ') || 0);
  SEQ_ = Math.max(SEQ_ + 1, Date.now()); return SEQ_;
}
function saveSeq_() { if (SEQ_ !== null) PropertiesService.getScriptProperties().setProperty('SEQ', String(SEQ_)); }

/* ------------------------------------------------------------------ entry points */
function doGet(e) { return out_({ ok: true, app: APP, time: now_(), note: 'सेतीदेवी दाना व्यवस्थापन सर्भर चलिरहेको छ' }); }
function doPost(e) {
  var req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return out_({ ok: false, error: 'bad_request' }); }
  try {
    switch (req.action) {
      case 'register': return out_(register_(req));
      case 'login': return out_(login_(req));
      case 'sync': return out_(sync_(req));
      case 'setpin': return out_(setpin_(req));
      case 'users': return out_(users_(req));
      case 'setuser': return out_(setuser_(req));
      case 'putfile': return out_(putfile_(req));
      case 'getfile': return out_(getfile_(req));
      case 'backup': return out_(backup_(req));
      case 'ping': return out_({ ok: true, app: APP, v: SERVER_V });
      default: return out_({ ok: false, error: 'unknown_action' });
    }
  } catch (err) { return out_({ ok: false, error: 'server', message: String(err && err.message || err) }); }
}

/* ------------------------------------------------------------------ users */
function register_(req) {
  var phone = clean_(req.phone), pin = clean_(req.pin), name = String(req.name || '').trim();
  if (phone.length < 7) return { ok: false, error: 'bad_phone' };
  if (!/^\d{4,6}$/.test(pin)) return { ok: false, error: 'bad_pin' };
  if (!name) return { ok: false, error: 'no_name' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (findUser_(phone)) return { ok: false, error: 'exists' };
    var first = rows_(usersSheet_()).length === 0;   // first person becomes admin and is active at once
    var salt = Utilities.getUuid(), token = Utilities.getUuid();
    usersSheet_().appendRow(["'" + phone, name, hash_(salt, pin), salt, token, first ? 'admin' : 'op', first ? 'yes' : 'no', now_(), '', 0, '', String(req.version || ''), '']);
    if (!first) return { ok: false, error: 'pending' };
    return { ok: true, token: token, name: name, role: 'admin' };
  } finally { lock.releaseLock(); }
}
function login_(req) {
  var phone = clean_(req.phone), pin = clean_(req.pin);
  var u = findUser_(phone); if (!u) return { ok: false, error: 'not_found' };
  var v = u.v;
  if (v[10] && new Date(v[10]) > new Date()) return { ok: false, error: 'locked' };
  if (hash_(v[3], pin) !== v[2]) {
    var fails = (Number(v[9]) || 0) + 1;
    u.sh.getRange(u.row, 10, 1, 2).setValues([[fails >= MAX_FAILS ? 0 : fails, fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60000).toISOString() : '']]);
    return { ok: false, error: fails >= MAX_FAILS ? 'locked' : 'wrong_pin' };
  }
  if (String(v[6]).toLowerCase() !== 'yes') return { ok: false, error: 'pending' };
  var token = v[4] || Utilities.getUuid();
  u.sh.getRange(u.row, 5).setValue(token); u.sh.getRange(u.row, 10, 1, 2).setValues([[0, '']]);
  return { ok: true, token: token, name: String(v[1]), role: String(v[5] || 'staff'), dept: String(v[12] || '') };
}
function auth_(req) {
  var u = findUser_(clean_(req.phone));
  if (!u || !req.token || String(u.v[4]) !== String(req.token)) return null;
  if (String(u.v[6]).toLowerCase() !== 'yes') return 'disabled';
  return u;
}

function need_(req, L) { var u = auth_(req); if (!u || u === 'disabled') return null; return lvl_(u) <= L ? u : null; }
function setpin_(req) {
  var u = auth_(req); if (!u || u === 'disabled') return { ok: false, error: 'auth' };
  if (u.v[10] && new Date(u.v[10]) > new Date()) return { ok: false, error: 'locked' };
  if (hash_(u.v[3], clean_(req.old)) !== u.v[2]) {
    var f = (Number(u.v[9]) || 0) + 1; u.sh.getRange(u.row, 10, 1, 2).setValues([[f >= MAX_FAILS ? 0 : f, f >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60000).toISOString() : '']]);
    return { ok: false, error: 'wrong_pin' };
  }
  return newpin_(u, req.pin);
}
function newpin_(u, pin) {
  pin = clean_(pin); if (!/^\d{4,6}$/.test(pin)) return { ok: false, error: 'bad_pin' };
  var salt = Utilities.getUuid(), token = Utilities.getUuid();           // a new token signs out every other phone using the old PIN
  u.sh.getRange(u.row, 3, 1, 3).setValues([[hash_(salt, pin), salt, token]]);
  return { ok: true, token: token };
}
function users_(req) {
  if (!need_(req, 1)) return { ok: false, error: 'denied' };
  return { ok: true, users: rows_(usersSheet_()).map(function (v) { return { id: clean_(v[0]), name: String(v[1]), role: String(v[5] || 'staff'), active: String(v[6]).toLowerCase() === 'yes', dept: String(v[12] || ''), lastSync: String(v[8] || '') }; }) };
}
function setuser_(req) {
  var a = need_(req, 1); if (!a) return { ok: false, error: 'denied' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var u = findUser_(clean_(req.target));
    if (!u) {                                                              // owner makes an account for someone
      var ph = clean_(req.target), pin = clean_(req.pin), nm = String(req.name || '').trim();
      if (ph.length < 7) return { ok: false, error: 'bad_phone' }; if (!/^\d{4,6}$/.test(pin)) return { ok: false, error: 'bad_pin' }; if (!nm) return { ok: false, error: 'no_name' };
      var salt = Utilities.getUuid();
      usersSheet_().appendRow(["'" + ph, txt_(nm), hash_(salt, pin), salt, '', LEVEL[req.role] ? req.role : 'op', 'yes', now_(), '', 0, '', '', String(req.dept || '')]);
      hist_('users', ph, String(a.v[1]), 'new', '', '', JSON.stringify({ role: req.role, dept: req.dept })); return { ok: true };
    }
    var role = LEVEL[req.role] ? req.role : String(u.v[5]), act = req.active === undefined ? String(u.v[6]) : req.active ? 'yes' : 'no';
    if (String(u.v[5]) === 'admin' && String(u.v[6]).toLowerCase() === 'yes' && (role !== 'admin' || act !== 'yes')) {
      var n = rows_(usersSheet_()).filter(function (v) { return String(v[5]) === 'admin' && String(v[6]).toLowerCase() === 'yes'; }).length;
      if (n <= 1) return { ok: false, error: 'last_admin' };
    }
    u.sh.getRange(u.row, 6, 1, 2).setValues([[role, act]]); u.sh.getRange(u.row, 13).setValue(String(req.dept === undefined ? u.v[12] || '' : req.dept));
    if (act !== 'yes') u.sh.getRange(u.row, 5).setValue('');
    hist_('users', clean_(u.v[0]), String(a.v[1]), 'edit', '', JSON.stringify({ role: u.v[5], active: u.v[6], dept: u.v[12] }), JSON.stringify({ role: role, active: act, dept: req.dept }));
    if (req.pin) { var r = newpin_(u, req.pin); if (!r.ok) return r; }
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/* ------------------------------------------------------------------ history: every change, kept for ever */
var HIST_ = [];
function hist_(kind, id, who, act, why, before, after) {
  var sh = sheet_('History', ['time', 'kind', 'id', 'changed_by', 'action', 'reason', 'before', 'after']);
  sh.appendRow([now_(), kind, String(id), txt_(who), act, txt_(why || ''), before, after]);
}
function flushHist_() {
  if (!HIST_.length) return; var sh = sheet_('History', ['time', 'kind', 'id', 'changed_by', 'action', 'reason', 'before', 'after']);
  sh.getRange(sh.getLastRow() + 1, 1, HIST_.length, 8).setValues(HIST_); HIST_ = [];
}

/* ------------------------------------------------------------------ bill photos: kept as text in the Files tab */
var CHUNK = 45000, FILE_COLS = ['id', 'uploaded_by', 'time', 'parts'];
function fileRow_(sh, id) { var n = sh.getLastRow(); if (n < 2) return 0; var ids = sh.getRange(2, 1, n - 1, 1).getValues(); for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) return i + 2; return 0; }
function putfile_(req) {
  var u = need_(req, 4); if (!u) return { ok: false, error: 'auth' };
  var d = String(req.data || ''); if (!/^data:(image\/|application\/pdf)/.test(d) || d.length > 600000 || !/^f[a-z0-9]+$/.test(String(req.id))) return { ok: false, error: 'bad_file' };
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var sh = sheet_('Files', FILE_COLS); if (fileRow_(sh, req.id)) return { ok: true };
    var parts = []; for (var i = 0; i < d.length; i += CHUNK) parts.push('~' + d.substr(i, CHUNK));
    var row = [String(req.id), "'" + clean_(u.v[0]), now_(), parts.length].concat(parts);
    if (sh.getMaxColumns() < row.length) sh.insertColumnsAfter(sh.getMaxColumns(), row.length - sh.getMaxColumns());
    sh.getRange(sh.getLastRow() + 1, 1, 1, row.length).setValues([row]); return { ok: true };
  } finally { lock.releaseLock(); }
}
function getfile_(req) {
  var u = need_(req, 4); if (!u) return { ok: false, error: 'auth' };
  var sh = ss_().getSheetByName('Files'); if (!sh) return { ok: false, error: 'not_found' }; var r = fileRow_(sh, req.id); if (!r) return { ok: false, error: 'not_found' };
  var h = sh.getRange(r, 1, 1, 4).getValues()[0];
  if (lvl_(u) === 4 && clean_(h[1]) !== clean_(u.v[0])) return { ok: false, error: 'denied' };
  return { ok: true, data: sh.getRange(r, 5, 1, Number(h[3])).getValues()[0].map(function (x) { return String(x).slice(1); }).join('') };
}

/* ------------------------------------------------------------------ automatic backup: one copy per weekday + one per month, in separate Sheets */
function backupKey_() { return Utilities.formatDate(new Date(), 'Asia/Kathmandu', 'yyyy-MM-dd'); }
function backup_(req) {
  if (req && !need_(req, 2)) return { ok: false, error: 'denied' };
  var p = PropertiesService.getScriptProperties(), day = backupKey_(); if (p.getProperty('BACKUP_DAY') === day) return { ok: true, done: true };
  p.setProperty('BACKUP_DAY', day);
  try {
    copyTo_('BK_' + new Date().getDay(), 'दाना ब्याकअप — वार ' + (new Date().getDay() + 1));
    if (p.getProperty('BACKUP_MONTH') !== day.slice(0, 7)) { copyTo_('BKM_' + day.slice(0, 7), 'दाना ब्याकअप — महिना ' + day.slice(0, 7)); p.setProperty('BACKUP_MONTH', day.slice(0, 7)); }
  } catch (e) { p.deleteProperty('BACKUP_DAY'); throw e; }
  return { ok: true };
}
function copyTo_(prop, name) {
  var p = PropertiesService.getScriptProperties(), id = p.getProperty(prop), to = null;
  if (id) { try { to = SpreadsheetApp.openById(id); } catch (e) {} }
  if (!to) { to = SpreadsheetApp.create(name); p.setProperty(prop, to.getId()); }
  ss_().getSheets().forEach(function (sh) {
    if (sh.getName() === 'Files') return;                                   // photos are large and never change
    var n = sh.getLastRow(), c = sh.getLastColumn(); if (!n || !c) return;
    var t = to.getSheetByName(sh.getName()) || to.insertSheet(sh.getName()); t.clear();
    var v = sh.getRange(1, 1, n, c).getValues().map(function (r) { return r.map(txt_); });
    if (t.getMaxRows() < n) t.insertRowsAfter(t.getMaxRows(), n - t.getMaxRows()); if (t.getMaxColumns() < c) t.insertColumnsAfter(t.getMaxColumns(), c - t.getMaxColumns());
    t.getRange(1, 1, n, c).setValues(v);
  });
}

/* ------------------------------------------------------------------ sync */
// req: { phone, token, since, upserts: { kind: [ {id, view:{...}, rec:{...}} ] } }
// reply: { ok, changes: { kind: [rec] }, cursor, more }
function sync_(req) {
  var u = auth_(req);
  if (u === 'disabled') return { ok: false, error: 'disabled' };
  if (!u) return { ok: false, error: 'auth' };
  var who = String(u.v[1]), phone = clean_(u.v[0]), role = String(u.v[5] || 'staff'), L = lvl_(u), dept = String(u.v[12] || ''), rejected = [];
  var props = PropertiesService.getScriptProperties(), all0 = props.getProperties(), maxs = {};
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    Object.keys(req.upserts || {}).forEach(function (kind) {
      if (!SCHEMA[kind]) return;
      var list = req.upserts[kind] || []; if (!list.length) return;
      var sh = sheet_(SCHEMA[kind].sheet, headers_(kind)); upgrade_(sh, kind);
      var data = rows_(sh), index = {};
      data.forEach(function (r, i) { index[String(r[0])] = i; });
      var appends = [];
      list.forEach(function (it) {
        var rec = it.rec || {}, view = it.view || {}, o = null;
        var at = index[String(it.id)]; if (at === -1) return;              // same id twice in one upload
        var old = at !== undefined ? data[at] : null;
        var back = function () { old[1] = nextNo_(); sh.getRange(at + 2, 2).setValue(old[1]); maxs[kind] = old[1]; };   // send the server's version to that phone again
        if (old) {
          try { o = JSON.parse(old[old.length - 1] || '{}'); } catch (e) {}
          if (o && o.u && rec.u && o.u === rec.u) return;                   // already have it
          if (o && o.u && rec.u && o.u > rec.u) { back(); return; }         // two phones changed it: the newer one stays
        }
        var no = refuse_(L, phone, dept, kind, o, rec, role);
        if (no) { rejected.push({ kind: kind, id: String(it.id), why: no, gone: !old }); if (old) back(); return; }
        rec.uid = o && o.uid ? o.uid : o ? rec.uid || '' : phone;           // who made it: never taken from the phone
        if (L > 2) rec.by = who;
        if (TX[kind] && !rec.del) {
          if (L > 2 && (!rec.st || rec.st === 'approved')) rec.st = 'submitted';
          if (L > 2) { rec.appr = (o && o.appr) || []; if (!o || o.st !== rec.st) { var ap = (it.rec.appr || []).slice(-1)[0] || {}; rec.appr = rec.appr.concat([{ st: rec.st, by: who, at: now_(), note: String(ap.note || '') }]); } }
        }
        if (kind !== 'audits' && (o || rec.del)) HIST_.push([now_(), kind, String(it.id), txt_(who), rec.del ? 'delete' : o && o.st !== rec.st ? 'status: ' + (rec.st || '') : 'edit', txt_(String(rec.why || '')), old ? old[old.length - 1] : '', JSON.stringify(rec)]);
        var by = !rec.by || rec.by === 'मोबाइल' ? who : rec.by; if (kind === 'audits') rec.by = by = who;
        var cols = SCHEMA[kind].cols.map(function (c, k) {
          if (rec.del && old) return old[5 + k];            // deleted: keep what it was, marked deleted = yes
          var x = view[c]; return txt_(x === undefined || x === null ? '' : x);
        });
        var row = [String(it.id), nextNo_(), rec.del ? 'yes' : '', by, rec.u || now_()].concat(cols)
          .concat([JSON.stringify(rec)]); maxs[kind] = row[1];
        if (old) { data[index[String(it.id)]] = row; sh.getRange(index[String(it.id)] + 2, 1, 1, row.length).setValues([row]); }
        else { appends.push(row); index[String(it.id)] = -1; }
      });
      if (appends.length) sh.getRange(sh.getLastRow() + 1, 1, appends.length, appends[0].length).setValues(appends);
    });
    flushHist_(); saveSeq_(); var mp = {}; Object.keys(maxs).forEach(function (k) { mp['MAX_' + k] = String(maxs[k]); all0['MAX_' + k] = String(maxs[k]); }); if (Object.keys(mp).length) props.setProperties(mp);
    // send back everything changed after `since`
    var since = Number(req.since || 0), changes = {}, cursor = since, count = 0, LIMIT = 3000, more = false;
    var all = [];
    Object.keys(SCHEMA).forEach(function (kind) {
      if (all0['MAX_' + kind] && Number(all0['MAX_' + kind]) <= since) return;   // nothing new of this kind
      var sh = ss_().getSheetByName(SCHEMA[kind].sheet); if (!sh) return;
      rows_(sh).forEach(function (r) { var n = Number(r[1]); if (n > since) all.push([n, kind, r[r.length - 1]]); });
    });
    all.sort(function (a, b) { return a[0] - b[0]; });
    for (var i = 0; i < all.length; i++) {
      if (count >= LIMIT) { more = true; break; }
      try { var f = filter_(L, phone, dept, role, all[i][1], JSON.parse(all[i][2])); if (f) (changes[all[i][1]] = changes[all[i][1]] || []).push(f); } catch (e) {}
      cursor = all[i][0]; count++;
    }
    u.sh.getRange(u.row, 9).setValue(now_()); u.sh.getRange(u.row, 12).setValue(String(req.version || ''));
    var dir = rows_(usersSheet_()).filter(function (v) { return String(v[6]).toLowerCase() === 'yes'; }).map(function (v) { return { id: clean_(v[0]), name: String(v[1]), role: String(v[5] || 'staff'), dept: String(v[12] || '') }; });
    return { ok: true, v: SERVER_V, changes: changes, cursor: cursor, more: more, rejected: rejected, role: role, dept: dept, name: who, users: dir, backup: L <= 2 && props.getProperty('BACKUP_DAY') !== backupKey_() };
  } finally { lock.releaseLock(); }
}

/* ------------------------------------------------------------------ one-click report tab (optional)
 * In the sheet: Extensions → Apps Script → choose "makeChalanReport" → Run.
 * Creates a "Chalan_Lines" tab: one row per item per chalan, easy for Pivot tables.
 */
function makeChalanReport() {
  var src = ss_().getSheetByName('Chalan'); if (!src) return;
  var items = {}; var it = ss_().getSheetByName('Items');
  if (it) rows_(it).forEach(function (r) { try { var o = JSON.parse(r[r.length - 1]); items[o.id] = o; } catch (e) {} });
  var parties = {}; var pt = ss_().getSheetByName('Centers');
  if (pt) rows_(pt).forEach(function (r) { try { var o = JSON.parse(r[r.length - 1]); parties[o.id] = o; } catch (e) {} });
  var out = [['chalan_no', 'date', 'month', 'party', 'item', 'qty', 'unit', 'rate', 'amount', 'entered_by']];
  rows_(src).forEach(function (r) {
    if (r[2] === 'yes') return;
    try {
      var c = JSON.parse(r[r.length - 1]);
      (c.lines || []).forEach(function (l) {
        var i = items[l.item] || {};
        out.push([(String(c.fy).slice(-2)) + '-' + c.no, "'" + c.date, "'" + String(c.date).slice(0, 7), (parties[c.party] || {}).name || '', i.name || '', l.qty, i.unit || '', l.rate, Math.round(l.qty * l.rate * 100) / 100, c.by || '']);
      });
    } catch (e) {}
  });
  var sh = ss_().getSheetByName('Chalan_Lines') || ss_().insertSheet('Chalan_Lines');
  sh.clear(); sh.getRange(1, 1, out.length, out[0].length).setValues(out);
  sh.getRange(1, 1, 1, out[0].length).setFontWeight('bold').setBackground('#e7f5ec'); sh.setFrozenRows(1);
}
