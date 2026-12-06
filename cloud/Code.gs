/**
 * सेतीदेवी दाना व्यवस्थापन — Google Sheet सर्भर (Google Apps Script)
 *
 * Every phone sends its records here and receives the records made on other phones.
 * Each kind of record has its own tab (Chalan, Stock_In, Payments, Staff, Attendance ...).
 * Readable columns are for people; the last column "json" is the full record the app uses.
 *
 * Setup: see SETUP-GUIDE.md.  Deploy → New deployment → Web app → Execute as: Me → Who has access: Anyone.
 */

var APP = 'setidevi-dana';
var MAX_FAILS = 5, LOCK_MINUTES = 15;

// tab name + readable columns for every kind of record
var SCHEMA = {
  chalans:   { sheet: 'Chalan',       cols: ['chalan_no', 'date', 'party', 'items', 'total', 'cash_received', 'vehicle', 'driver', 'note'] },
  purchases: { sheet: 'Stock_In',     cols: ['date', 'supplier', 'bill_no', 'items', 'total', 'paid', 'note'] },
  adjusts:   { sheet: 'Return_Adjust', cols: ['date', 'type', 'item', 'qty', 'party', 'amount', 'note'] },
  payments:  { sheet: 'Payments',     cols: ['date', 'party', 'in_out', 'amount', 'mode', 'note'] },
  items:     { sheet: 'Items',        cols: ['name', 'unit', 'buy_rate', 'sale_rate', 'opening', 'min_qty', 'active'] },
  parties:   { sheet: 'Centers',      cols: ['name', 'type', 'phone', 'opening', 'active'] },
  staff:     { sheet: 'Staff',        cols: ['name', 'phone', 'post', 'join_date', 'pay_type', 'salary', 'active'] },
  attend:    { sheet: 'Attendance',   cols: ['date', 'staff', 'status'] },
  staffpay:  { sheet: 'Staff_Pay',    cols: ['date', 'staff', 'type', 'amount', 'mode', 'note'] },
  work:      { sheet: 'Daily_Work',   cols: ['date', 'staff', 'work'] },
  conf:      { sheet: 'Settings',     cols: ['org', 'addr', 'phone', 'pan'] },
};
var USER_COLS = ['phone', 'name', 'pin_hash', 'salt', 'token', 'role', 'active', 'created', 'last_sync', 'fails', 'locked_until', 'app_version'];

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
  usersSheet_();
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
      case 'ping': return out_({ ok: true, app: APP });
      default: return out_({ ok: false, error: 'unknown_action' });
    }
  } catch (err) { return out_({ ok: false, error: 'server', message: String(err && err.message || err) }); }
}

/* ------------------------------------------------------------------ users */
function register_(req) {
  var phone = clean_(req.phone), pin = clean_(req.pin), name = String(req.name || '').trim();
  if (phone.length < 7) return { ok: false, error: 'bad_phone' };
  if (!/^\d{4}$/.test(pin)) return { ok: false, error: 'bad_pin' };
  if (!name) return { ok: false, error: 'no_name' };
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (findUser_(phone)) return { ok: false, error: 'exists' };
    var first = rows_(usersSheet_()).length === 0;   // first person becomes admin and is active at once
    var salt = Utilities.getUuid(), token = Utilities.getUuid();
    usersSheet_().appendRow(["'" + phone, name, hash_(salt, pin), salt, token, first ? 'admin' : 'staff', first ? 'yes' : 'no', now_(), '', 0, '', String(req.version || '')]);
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
  return { ok: true, token: token, name: String(v[1]), role: String(v[5] || 'staff') };
}
function auth_(req) {
  var u = findUser_(clean_(req.phone));
  if (!u || !req.token || String(u.v[4]) !== String(req.token)) return null;
  if (String(u.v[6]).toLowerCase() !== 'yes') return 'disabled';
  return u;
}

/* ------------------------------------------------------------------ sync */
// req: { phone, token, since, upserts: { kind: [ {id, view:{...}, rec:{...}} ] } }
// reply: { ok, changes: { kind: [rec] }, cursor, more }
function sync_(req) {
  var u = auth_(req);
  if (u === 'disabled') return { ok: false, error: 'disabled' };
  if (!u) return { ok: false, error: 'auth' };
  var who = String(u.v[1]);
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    Object.keys(req.upserts || {}).forEach(function (kind) {
      if (!SCHEMA[kind]) return;
      var list = req.upserts[kind] || []; if (!list.length) return;
      var sh = sheet_(SCHEMA[kind].sheet, headers_(kind));
      var data = rows_(sh), index = {};
      data.forEach(function (r, i) { index[String(r[0])] = i; });
      var appends = [];
      list.forEach(function (it) {
        var rec = it.rec || {}, view = it.view || {};
        var old = index[String(it.id)] !== undefined ? data[index[String(it.id)]] : null;
        if (old) { // keep the newer one if two phones changed the same record
          try {
            var o = JSON.parse(old[old.length - 1] || '{}');
            if (o.u && rec.u && o.u > rec.u) { // ours is newer: send it back to that phone
              old[1] = nextNo_(); sh.getRange(index[String(it.id)] + 2, 2).setValue(old[1]); return;
            }
          } catch (e) {}
        }
        var by = !rec.by || rec.by === 'मोबाइल' ? who : rec.by;
        var cols = SCHEMA[kind].cols.map(function (c, k) {
          if (rec.del && old) return old[5 + k];            // deleted: keep what it was, marked deleted = yes
          var x = view[c]; return txt_(x === undefined || x === null ? '' : x);
        });
        var row = [String(it.id), nextNo_(), rec.del ? 'yes' : '', by, rec.u || now_()].concat(cols)
          .concat([JSON.stringify(rec)]);
        if (old) { data[index[String(it.id)]] = row; sh.getRange(index[String(it.id)] + 2, 1, 1, row.length).setValues([row]); }
        else { appends.push(row); index[String(it.id)] = -1; }
      });
      if (appends.length) sh.getRange(sh.getLastRow() + 1, 1, appends.length, appends[0].length).setValues(appends);
    });
    saveSeq_();
    // send back everything changed after `since`
    var since = Number(req.since || 0), changes = {}, cursor = since, count = 0, LIMIT = 3000, more = false;
    var all = [];
    Object.keys(SCHEMA).forEach(function (kind) {
      var sh = ss_().getSheetByName(SCHEMA[kind].sheet); if (!sh) return;
      rows_(sh).forEach(function (r) { var n = Number(r[1]); if (n > since) all.push([n, kind, r[r.length - 1]]); });
    });
    all.sort(function (a, b) { return a[0] - b[0]; });
    for (var i = 0; i < all.length; i++) {
      if (count >= LIMIT) { more = true; break; }
      try { (changes[all[i][1]] = changes[all[i][1]] || []).push(JSON.parse(all[i][2])); } catch (e) {}
      cursor = all[i][0]; count++;
    }
    u.sh.getRange(u.row, 9).setValue(now_()); u.sh.getRange(u.row, 12).setValue(String(req.version || ''));
    return { ok: true, changes: changes, cursor: cursor, more: more };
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
