'use strict';
/* ========== Cow farm: herd, milk, treatment, breeding, vaccination, feed, farm income & expense ==========
   Also holds the small form/list engine that the tractor screens (veh.js) use too. */
const ops = a => a.map(x => ({ v: x, label: x }));
const optDate = (n, label, val) => '<label class="check"><input type="checkbox" name="' + n + '_on"' + (val ? ' checked' : '') + '> ' + label + '</label><div class="od" data-for="' + n + '"' + (val ? '' : ' hidden') + '>' + dateField(n, val || BS.today(), '') + '</div>';
const readOpt = (v, n) => v[n + '_on'] ? v[n] : '';
const bindOpt = f => $$('input[type=checkbox][name$=_on]', f).forEach(cb => cb.addEventListener('change', () => { const d = $('.od[data-for="' + cb.name.slice(0, -3) + '"]', f); if (d) d.hidden = !cb.checked; }));
const nz = x => x === '' || x == null ? '' : nd(x);
const dleft = d => BS.diffDays(BS.today(), d);
const leftTxt = n => n < 0 ? nd(-n) + ' दिन ढिलो' : n === 0 ? 'आज' : nd(n) + ' दिनमा';

/* ---------- one engine for "list + form" screens ---------- */
const FORMS = {};
function recRoute(k, F) {
  FORMS[k] = F;
  R[k] = (a, q) => {
    const [from, to] = F.all ? ['0000-00-00', '9999-99-99'] : getRange(q), key = F.filter, fv = key ? q[key] || '' : '';
    const list = live(k).filter(r => (F.all || inRange(r.date, from, to)) && (!key || !fv || r[key] === fv)).sort(byDate).reverse().slice(0, 300);
    return {
      title: F.title,
      html: (F.all ? '' : rangeBar(from, to, k)) + (key ? '<div class="card ctl">' + selIn('flt', F.filterLabel, opt0('सबै').concat(F.filterOpts()), fv) + '</div>' : '') +
        '<a class="btn big green" href="#/' + k + '_e/new' + (fv ? '?' + key + '=' + fv : '') + '">➕ ' + F.add + '</a>' + (F.top ? F.top(list, from, to) : '') +
        (list.map(r => { const x = F.row(r); return listRow('#/' + k + '_e/' + r.id, x[0], x[1], x[2]); }).join('') || '<div class="empty">अभिलेख छैन</div>') + (F.links || ''),
      after() { if (!F.all) bindRange(k); const s = $('select[name=flt]'); if (s) s.onchange = () => go('#/' + k + (s.value ? '?' + key + '=' + s.value : '')); },
    };
  };
  R[k + '_e'] = (id, q) => {
    const old = id && id !== 'new' ? byId(k, id) : null;
    if (id && id !== 'new' && !old) return { title: F.title, html: '<div class="empty">भेटिएन</div>' };
    const d = old || Object.assign({ date: BS.today() }, F.def ? F.def(q) : {}, key0(F, q));
    const can = !old || lvl() <= 3 || isMine(old);
    return {
      title: (old ? '✏️ ' : '➕ ') + F.title,
      html: '<form id="f" class="card" onsubmit="return false">' + dateField('date', d.date, '📅 मिति') + F.html(d) +
        (can ? '<button class="btn big green" id="save">💾 सेभ</button>' + (old ? '<button class="btn red" id="del">🗑️ मेटाउने</button>' : '') : '') + '</form>' + (old ? '<p class="help">✍️ ' + esc(old.by || '') + ' · ' + when(old.u) + '</p>' : ''),
      after() {
        const f = $('#f'); bindOpt(f); F.after && F.after(f, d);
        if (!can) { $$('input,select,button', f).forEach(x => x.disabled = true); return; }
        $('#save').onclick = () => {
          const v = vals(f), o = F.read(v, d); if (typeof o === 'string') { toast(o); return; }
          const rec = saveRec(k, Object.assign(old ? clone(old) : { id: (F.pre || k) + uid() }, { date: v.date }, o));
          F.post && F.post(rec, old); toast('✔ सेभ भयो'); go('#/' + (F.back || k));
        };
        const x = $('#del'); if (x) x.onclick = async () => { if (await ask('यो अभिलेख मेटाउने?')) { delRec(k, old.id); F.gone && F.gone(old); history.back(); } };
      },
    };
  };
}
const key0 = (F, q) => F.filter && q[F.filter] ? { [F.filter]: q[F.filter] } : {};
ACC.farm = 3;

/* ---------- herd ---------- */
const COW_ST = { milk: '🥛 दूध दिने', dry: '⏸️ सुकेको (दूध नदिने)', heifer: '🐄 बाछी (गाभिन हुन बाँकी)', calf: '🍼 बाछा / बाछी', bull: '🐂 साँढे / गोरु', sold: '💰 बिक्री भएको', dead: '☠️ मरेको' };
const COW_BREED = ['HF (होल्सटिन)', 'जर्सी', 'क्रस', 'स्थानीय', 'भैंसी'];
const GONE = ['sold', 'dead'];
const cowsAll = () => live('cows').sort((a, b) => String(a.tag).localeCompare(String(b.tag), undefined, { numeric: true }));
const herd = () => cowsAll().filter(c => !GONE.includes(c.status));
const cowName = id => { if (id === 'all' || !id) return 'सबै गाई'; const c = anyId('cows', id); return c ? c.tag + (c.name ? ' ' + c.name : '') : '?'; };
const cowOpts = all => (all ? [{ v: 'all', label: 'सबै गाई (बथान)' }] : opt0('गाई छान्नुहोस्')).concat(herd().map(c => ({ v: c.id, label: cowName(c.id) })));
const farmBranch = () => myBranch() || (live('parties').find(p => p.type === 'farm') || {}).id || 'main';
const milkOn = (cow, d) => { const r = anyId('fmilk', 'fm_' + cow + '_' + d); return r && !r.del ? (+r.am || 0) + (+r.pm || 0) : 0; };
const milkDay = d => r3(live('fmilk').filter(r => r.date === d).reduce((a, r) => a + (+r.am || 0) + (+r.pm || 0), 0));
const milkRange = (f, t) => live('fmilk').filter(r => inRange(r.date, f, t));

R.cows = (a, q) => {
  const st = q.s || '', k = (q.k || '').trim(), td = BS.today(), cs = cowsAll().filter(c => (st ? c.status === st : !GONE.includes(c.status)) && (!k || (c.tag + ' ' + (c.name || '')).includes(k)));
  const n = s => cowsAll().filter(c => c.status === s).length;
  return {
    title: '🐄 गाई / बथान',
    html: '<div class="row2"><a class="btn big green" href="#/cow/new">➕ नयाँ गाई</a><a class="btn big blue" href="#/fmilk">🥛 आजको दूध</a></div>' +
      '<div class="chips"><a class="chip ' + (!st ? 'on' : '') + '" href="#/cows">सबै (' + nd(herd().length) + ')</a>' + Object.entries(COW_ST).map(([s, nm]) => '<a class="chip ' + (st === s ? 'on' : '') + '" href="#/cows?s=' + s + '">' + nm + ' (' + nd(n(s)) + ')</a>').join('') + '</div>' +
      '<div class="card ctl"><input class="inp" id="ck" placeholder="🔎 ट्याग नं. / नाम खोज्ने" value="' + esc(k) + '"></div>' +
      (cs.map(c => listRow('#/cow/' + c.id, '🐄', '<b>' + esc(cowName(c.id)) + '</b><small>' + esc(COW_ST[c.status] || '') + (c.breed ? ' · ' + esc(c.breed) : '') + (c.dob ? ' · जन्म ' + bsShort(c.dob) : '') + '</small>', c.status === 'milk' ? num(milkOn(c.id, td) || milkOn(c.id, BS.addDays(td, -1))) + ' <small>लि.</small>' : '')).join('') || '<div class="empty">गाई छैन — "नयाँ गाई" थिचेर थप्नुहोस्</div>') + farmLinks(),
    after() { const i = $('#ck'); i.onchange = () => go('#/cows?k=' + encodeURIComponent(i.value) + (st ? '&s=' + st : '')); },
  };
};
const farmLinks = () => '<h3>📋 अरू रेकर्ड</h3><div class="mgrid">' + [['fmilk', '🥛', 'दैनिक दूध'], ['fmsale', '🚚', 'दूध बिक्री'], ['ftreat', '💊', 'उपचार'], ['fbreed', '🍼', 'प्रजनन / ब्याउने'], ['fvacc', '💉', 'खोप / जुका'], ['ffeed', '🌾', 'दाना / घाँस'], ['fexp', '💰', 'आम्दानी / खर्च'], ['binv', '🪑', 'भण्डार / सामान'], ['fdue', '⏰', 'आउँदै गरेका काम'], ['reports', '📊', 'रिपोर्ट']].map(x => '<a href="#/' + x[0] + '"><span>' + x[1] + '</span>' + x[2] + '</a>').join('') + '</div>';
R.cow = (id, q) => {
  const old = id && id !== 'new' ? anyId('cows', id) : null;
  if (id && id !== 'new' && (!old || old.del)) return { title: 'गाई', html: '<div class="empty">भेटिएन</div>' };
  const c = old || { tag: '', name: '', breed: COW_BREED[0], sex: 'F', dob: '', status: 'milk', mother: '', src: 'born', price: '', weight: '', note: '' };
  const can = !old || lvl() <= 3 || isFarm();
  const hist = old ? [].concat(
    live('ftreat').filter(r => r.cow === id).map(r => [r.date, '💊', 'उपचार: ' + r.problem + (r.medicine ? ' — ' + r.medicine : ''), '#/ftreat_e/' + r.id]),
    live('fbreed').filter(r => r.cow === id).map(r => [r.date, '🍼', (BRK[r.kind] || '') + (r.bull ? ' · ' + r.bull : ''), '#/fbreed_e/' + r.id]),
    live('fvacc').filter(r => r.cow === id || r.cow === 'all').map(r => [r.date, '💉', r.kind + ': ' + r.name, '#/fvacc_e/' + r.id])
  ).sort((a, b) => a[0] < b[0] ? 1 : -1).slice(0, 25) : [];
  const days = old ? [...Array(14).keys()].map(i => BS.addDays(BS.today(), -i)) : [], ml = days.map(d => milkOn(id, d)), act = ml.filter(x => x > 0);
  return {
    title: old ? '🐄 ' + esc(cowName(id)) : '➕ नयाँ गाई',
    html: '<form id="f" class="card" onsubmit="return false">' + txtIn('tag', '🏷️ ट्याग / नं. (जस्तै: १२)', c.tag) + txtIn('name', '📛 नाम (भए)', c.name) +
      selIn('breed', 'जात', ops(COW_BREED), c.breed) + '<div class="lb">लिङ्ग</div>' + choice('sex', [{ v: 'F', label: '♀️ पोथी' }, { v: 'M', label: '♂️ भाले' }], c.sex, 'two') +
      selIn('status', 'अहिलेको अवस्था', Object.entries(COW_ST).map(([v, label]) => ({ v, label })), c.status) + optDate('dob', '🎂 जन्म मिति थाहा छ', c.dob) +
      selIn('mother', '👩 आमा (फार्मकै भए)', opt0('—').concat(cowsAll().filter(x => x.id !== id).map(x => ({ v: x.id, label: cowName(x.id) }))), c.mother) +
      '<div class="lb">कहाँबाट आयो?</div>' + choice('src', [{ v: 'born', label: '🏠 फार्ममै जन्मेको' }, { v: 'bought', label: '🛒 किनेको' }], c.src, 'two') +
      numIn('price', '💰 किनेको / बिक्री मूल्य (रु.)', nz(c.price)) + numIn('weight', '⚖️ तौल (केजी, भए)', nz(c.weight)) + txtIn('note', '📝 कैफियत', c.note) +
      (can ? '<button class="btn big green" id="save">💾 सेभ</button>' + (old ? '<button class="btn red" id="del">🗑️ मेटाउने</button>' : '') : '') + '</form>' +
      (old ? '<div class="kpis">' + kpi('पछिल्लो १४ दिनको दूध', num(r3(ml.reduce((a, b) => a + b, 0))) + ' <small>लि.</small>', act.length ? 'औसत ' + num(r3(act.reduce((a, b) => a + b, 0) / act.length)) + ' लि./दिन' : '', '#/fmilk') + '</div>' +
        '<div class="row2"><a class="btn blue" href="#/ftreat_e/new?cow=' + id + '">💊 उपचार</a><a class="btn blue" href="#/fbreed_e/new?cow=' + id + '">🍼 प्रजनन</a></div><div class="row2"><a class="btn grey" href="#/fvacc_e/new?cow=' + id + '">💉 खोप / जुका</a><a class="btn grey" href="#/ffeed_e/new?cow=' + id + '">🌾 दाना</a></div>' +
        '<h3>🕘 इतिहास</h3>' + (hist.map(h => listRow(h[3], h[1], '<b>' + esc(h[2]) + '</b><small>' + bsLabel(h[0]) + '</small>', '')).join('') || '<div class="empty">केही छैन</div>') : ''),
    after() {
      const f = $('#f'); bindOpt(f); if (!can) { $$('input,select,button', f).forEach(x => x.disabled = true); return; }
      $('#save').onclick = () => {
        const v = vals(f); if (!v.tag.trim()) { toast('ट्याग नं. लेख्नुहोस्'); return; }
        if (cowsAll().some(x => x.id !== (old && old.id) && String(x.tag).trim() === v.tag.trim() && !GONE.includes(x.status))) { toast('यो ट्याग नं. अर्को गाईको छ'); return; }
        saveRec('cows', Object.assign(old ? clone(old) : { id: 'cw' + uid() }, { tag: v.tag.trim(), name: v.name.trim(), breed: v.breed, sex: v.sex, status: v.status, dob: readOpt(v, 'dob'), mother: v.mother, src: v.src, price: toNum(v.price) || '', weight: toNum(v.weight) || '', note: v.note.trim() }));
        toast('✔ सेभ भयो'); go('#/cows');
      };
      const d = $('#del'); if (d) d.onclick = async () => { if (await ask('यो गाईको अभिलेख मेटाउने? (बिक्री / मृत्यु भए "अवस्था" फेर्नुहोस्)')) { delRec('cows', old.id); go('#/cows'); } };
    },
  };
};

/* ---------- daily milk: one screen for every cow ---------- */
R.fmilk = (a, q) => {
  const d = q.date && BS.valid(q.date) ? q.date : BS.today(), td = BS.today();
  const cs = herd().filter(c => c.status === 'milk' || milkOn(c.id, d) > 0 || c.status === 'dry' && false);
  const row = c => { const r = anyId('fmilk', 'fm_' + c.id + '_' + d) || {}, ok = !r.del; return '<div class="lrow2 fm" data-cow="' + c.id + '"><div class="ln"><b>' + esc(cowName(c.id)) + '</b><small>हिजो ' + num(milkOn(c.id, BS.addDays(d, -1))) + ' लि.</small></div><label><small>बिहान</small><input class="inp num am" inputmode="decimal" value="' + (ok && r.am ? nd(r.am) : '') + '" placeholder="०"></label><label><small>साँझ</small><input class="inp num pm" inputmode="decimal" value="' + (ok && r.pm ? nd(r.pm) : '') + '" placeholder="०"></label></div>'; };
  const { y, m } = BS.parse(d), ms = BS.monthStart(y, m), mt = r3(milkRange(ms, d).reduce((x, r) => x + (+r.am || 0) + (+r.pm || 0), 0)), nds = new Set(milkRange(ms, d).map(r => r.date)).size;
  return {
    title: '🥛 दैनिक दूध',
    html: '<div class="card">' + dateField('date', d, '📅 मिति') + '</div><div class="amtbox"><span>यो दिनको जम्मा दूध <small id="mc"></small></span><b id="mt">०</b></div>' +
      (cs.length ? '<div class="lines">' + cs.map(row).join('') + '</div><button class="btn big green" id="save">💾 सेभ</button>' : '<div class="alert orange">दूध दिने गाई छैन — पहिले <a href="#/cow/new"><u>गाई थप्नुहोस्</u></a> (अवस्था: दूध दिने)।</div>') +
      '<div class="kpis">' + kpi('यो महिनाको जम्मा', num(mt) + ' <small>लि.</small>', nds ? 'औसत ' + num(r3(mt / nds)) + ' लि./दिन' : '', '#/rep/f_milk') + kpi('हिजो', num(milkDay(BS.addDays(d, -1))) + ' <small>लि.</small>', '', '#/fmilk?date=' + BS.addDays(d, -1)) + '</div>' +
      '<a class="btn grey" href="#/fmsale">🚚 दूध बिक्री (डेरीमा पठाएको)</a><a class="btn grey" href="#/cows">🐄 सबै गाई</a>',
    after() {
      const rows = $$('.fm'), tot = () => { let t = 0, n = 0; rows.forEach(r => { const x = toNum($('.am', r).value) + toNum($('.pm', r).value); t += x; if (x > 0) n++; }); $('#mt').textContent = num(r3(t)) + ' लि.'; $('#mc').textContent = n ? '(' + nd(n) + ' गाई)' : ''; };
      rows.forEach(r => $$('input', r).forEach(i => i.addEventListener('input', tot))); tot();
      const dp = $('.datef input[name=date]'); if (dp) dp.addEventListener('change', () => { if (dp.value !== d) go('#/fmilk?date=' + dp.value); });
      const s = $('#save'); if (s) s.onclick = () => {
        rows.forEach(r => {
          const cow = r.dataset.cow, am = r3(toNum($('.am', r).value)), pm = r3(toNum($('.pm', r).value)), id = 'fm_' + cow + '_' + d, old = anyId('fmilk', id);
          if (am || pm) saveRec('fmilk', Object.assign(old && !old.del ? clone(old) : { id }, { date: d, cow, am, pm })); else if (old && !old.del) delRec('fmilk', id);
        });
        toast('✔ दूध सेभ भयो'); go('#/fmilk?date=' + d);
      };
    },
  };
};

/* ---------- list + form screens ---------- */
const BRK = { heat: '🔥 गर्मी देखिएको', ai: '💉 कृत्रिम गर्भाधान (AI)', preg: '🔍 गर्भ जाँच', calving: '🍼 ब्याएको', abort: '⚠️ गर्भपतन' };
const TRES = ['चलिरहेको', 'निको भयो', 'मरेको'];
const FEXP_IN = ['दूध बिक्री', 'गाई / बाछा बिक्री', 'गोबर / मल बिक्री', 'अनुदान', 'अन्य आम्दानी'], FEXP_OUT = ['कामदार (तलब / ज्याला)', 'औषधि / उपचार', 'दाना / घाँस', 'बिजुली / पानी', 'मर्मत', 'गाई खरिद', 'अन्य खर्च'];
const cowFilter = { filter: 'cow', filterLabel: '🐄 गाई', filterOpts: () => herd().map(c => ({ v: c.id, label: cowName(c.id) })).concat([{ v: 'all', label: 'सबै गाई (बथान)' }]) };
recRoute('fmsale', {
  title: '🚚 दूध बिक्री', add: 'दूध बिक्री लेख्ने', back: 'fmsale', pre: 'fs',
  def: () => ({ to: 'सेतीदेवी डेरी', lit: '', fat: '', rate: '', amount: '' }),
  html: d => txtIn('to', '🏪 कसलाई (डेरी / ग्राहक)', d.to) + numIn('lit', '🥛 दूध (लिटर)', nz(d.lit)) + '<div class="row2">' + numIn('fat', 'फ्याट %', nz(d.fat)) + numIn('rate', 'दर (रु./लि.)', nz(d.rate)) + '</div>' + numIn('amount', '💰 जम्मा रकम (रु.)', nz(d.amount)) + '<p class="help" id="hint"></p>' + txtIn('note', '📝 कैफियत', d.note),
  after: f => { const u = () => { const v = vals(f), a = r2(toNum(v.lit) * toNum(v.rate)); $('#hint').textContent = a ? 'लिटर × दर = ' + money(a) : ''; }; f.addEventListener('input', u); u(); },
  read: v => !(toNum(v.lit) > 0) ? 'दूधको परिमाण लेख्नुहोस्' : { to: v.to.trim(), lit: r3(toNum(v.lit)), fat: toNum(v.fat) || '', rate: toNum(v.rate) || '', amount: r2(toNum(v.amount) || toNum(v.lit) * toNum(v.rate)), note: v.note.trim() },
  row: r => ['🚚', '<b>' + esc(r.to || 'दूध बिक्री') + '</b><small>' + bsLabel(r.date) + (r.fat ? ' · फ्याट ' + nd(r.fat) : '') + '</small>', num(r.lit) + ' लि.<br><small>' + money(r.amount, false) + '</small>'],
  top: (l) => '<div class="kpis">' + kpi('जम्मा दूध', num(sumBy(l, 'lit')) + ' <small>लि.</small>', '', '#/fmsale') + kpi('जम्मा रकम', money(sumBy(l, 'amount'), false), '', '#/fmsale') + '</div>',
});
recRoute('ftreat', Object.assign({
  title: '💊 उपचार', add: 'उपचार लेख्ने', back: 'ftreat', pre: 'ft',
  def: q => ({ cow: q.cow || '', problem: '', medicine: '', vet: '', cost: '', next: '', res: TRES[0], note: '' }),
  html: d => selIn('cow', '🐄 गाई', cowOpts(false), d.cow) + txtIn('problem', '🤒 समस्या / रोग (जस्तै: थुनेलो, ज्वरो)', d.problem, 'list="tprob"') + '<datalist id="tprob">' + ['थुनेलो', 'ज्वरो', 'झाडापखाला', 'खुट्टाको समस्या', 'पेट फुल्ने', 'दूध घट्ने', 'घाउ / चोट', 'फुल नहाल्ने'].map(x => '<option value="' + x + '">').join('') + '</datalist>' +
    txtIn('medicine', '💊 दिएको औषधि', d.medicine) + txtIn('vet', '👨‍⚕️ डाक्टर / प्राविधिक', d.vet) + numIn('cost', '💰 खर्च (रु.)', nz(d.cost)) + optDate('next', '🔁 फेरि जाँच / औषधि दिने मिति', d.next) + selIn('res', 'अवस्था', ops(TRES), d.res) + txtIn('note', '📝 कैफियत', d.note),
  read: v => !v.cow ? 'गाई छान्नुहोस्' : !v.problem.trim() ? 'समस्या लेख्नुहोस्' : { cow: v.cow, problem: v.problem.trim(), medicine: v.medicine.trim(), vet: v.vet.trim(), cost: r2(toNum(v.cost)) || '', next: readOpt(v, 'next'), res: v.res, note: v.note.trim() },
  row: r => ['💊', '<b>' + esc(cowName(r.cow)) + ' — ' + esc(r.problem) + '</b><small>' + bsLabel(r.date) + (r.medicine ? ' · ' + esc(r.medicine) : '') + ' · ' + esc(r.res || '') + '</small>', r.cost ? money(r.cost, false) : ''],
  top: l => '<div class="kpis">' + kpi('उपचार खर्च', money(sumBy(l, 'cost'), false), nd(l.length) + ' उपचार', '#/ftreat') + kpi('चलिरहेको', nd(l.filter(r => r.res === TRES[0]).length), '', '#/ftreat') + '</div>',
}, cowFilter));
recRoute('fbreed', Object.assign({
  title: '🍼 प्रजनन / ब्याउने', add: 'प्रजनन रेकर्ड', back: 'fbreed', pre: 'fb',
  def: q => ({ cow: q.cow || '', kind: 'ai', bull: '', result: 'positive', note: '' }),
  html: d => selIn('cow', '🐄 गाई', cowOpts(false), d.cow) + '<div class="lb">के भयो?</div>' + choice('kind', Object.entries(BRK).map(([v, label]) => ({ v, label })), d.kind, 'wrap') +
    '<div id="bb" hidden>' + txtIn('bull', '🐂 सिमेन / साँढेको नाम', d.bull) + '</div><div id="bp" hidden>' + selIn('result', 'नतिजा', [{ v: 'positive', label: '✅ गाभिन छ' }, { v: 'negative', label: '❌ गाभिन छैन' }], d.result) + '</div>' +
    '<div id="bc" hidden>' + txtIn('calfTag', '🍼 बाछो / बाछीको ट्याग नं. (सूचीमा थप्न)', '') + '<div class="lb">लिङ्ग</div>' + choice('calfSex', [{ v: 'F', label: '♀️ बाछी' }, { v: 'M', label: '♂️ बाछो' }], 'F', 'two') + '</div><p class="help" id="hint"></p>' + txtIn('note', '📝 कैफियत', d.note),
  after: f => { const u = () => { const v = vals(f); $('#bb').hidden = v.kind !== 'ai'; $('#bp').hidden = v.kind !== 'preg'; $('#bc').hidden = v.kind !== 'calving'; $('#hint').textContent = v.kind === 'ai' ? 'गर्भ जाँच: ' + bsLabel(BS.addDays(v.date, 60)) + ' · ब्याउने अनुमान: ' + bsLabel(BS.addDays(v.date, 283)) : ''; }; f.addEventListener('change', u); f.addEventListener('click', () => setTimeout(u, 0)); u(); },
  read: (v, d) => !v.cow ? 'गाई छान्नुहोस्' : Object.assign({ cow: v.cow, kind: v.kind, bull: v.kind === 'ai' ? v.bull.trim() : '', result: v.kind === 'preg' ? v.result : '', note: v.note.trim(), exp: v.kind === 'ai' ? BS.addDays(v.date, 283) : '', chk: v.kind === 'ai' ? BS.addDays(v.date, 60) : '' }, v.kind === 'calving' && v.calfTag.trim() ? { calfTag: v.calfTag.trim(), calfSex: v.calfSex } : {}),
  post: (rec, old) => {
    if (rec.kind === 'calving') {
      const c = anyId('cows', rec.cow); if (c && c.status !== 'milk') saveRec('cows', Object.assign(clone(c), { status: 'milk' }));
      if (rec.calfTag && !(old && old.calfTag) && !cowsAll().some(x => x.tag === rec.calfTag)) saveRec('cows', { id: 'cw' + uid(), tag: rec.calfTag, name: '', breed: (c || {}).breed || COW_BREED[0], sex: rec.calfSex || 'F', status: 'calf', dob: rec.date, mother: rec.cow, src: 'born', price: '', weight: '', note: '' });
    }
  },
  row: r => [({ heat: '🔥', ai: '💉', preg: '🔍', calving: '🍼', abort: '⚠️' })[r.kind] || '🍼', '<b>' + esc(cowName(r.cow)) + '</b><small>' + bsLabel(r.date) + ' · ' + (BRK[r.kind] || '') + (r.bull ? ' · ' + esc(r.bull) : '') + (r.kind === 'preg' ? (r.result === 'positive' ? ' · गाभिन' : ' · गाभिन छैन') : '') + '</small>', r.exp ? '<small>ब्याउने<br>' + bsShort(r.exp) + '</small>' : ''],
}, cowFilter));
recRoute('fvacc', Object.assign({
  title: '💉 खोप / जुका', add: 'खोप / जुका लेख्ने', back: 'fvacc', pre: 'fv',
  def: q => ({ cow: q.cow || 'all', kind: 'खोप', name: '', cost: '', every: '', note: '' }),
  html: d => selIn('cow', '🐄 कुन गाईलाई', cowOpts(true), d.cow) + '<div class="lb">के गरेको?</div>' + choice('kind', ['खोप', 'जुकाको औषधि', 'अन्य'].map(x => ({ v: x, label: x })), d.kind, 'wrap') +
    txtIn('name', '💉 नाम (जस्तै: खुरे रोग FMD)', d.name, 'list="vnm"') + '<datalist id="vnm">' + ['खुरे / मुखे रोग (FMD)', 'घाँटी सुन्निने (HS)', 'कालो खुट्टे (BQ)', 'ब्रुसेलोसिस', 'थुनेलो जाँच', 'जुका (पेट)', 'जुका (कलेजो)'].map(x => '<option value="' + x + '">').join('') + '</datalist>' +
    numIn('every', '🔁 कति दिनपछि फेरि दिने (दिन)', nz(d.every)) + numIn('cost', '💰 खर्च (रु.)', nz(d.cost)) + txtIn('note', '📝 कैफियत', d.note),
  read: (v) => !v.name.trim() ? 'नाम लेख्नुहोस्' : { cow: v.cow, kind: v.kind, name: v.name.trim(), every: toNum(v.every) || '', next: toNum(v.every) > 0 ? BS.addDays(v.date, toNum(v.every)) : '', cost: r2(toNum(v.cost)) || '', note: v.note.trim() },
  row: r => ['💉', '<b>' + esc(r.name) + '</b><small>' + bsLabel(r.date) + ' · ' + esc(cowName(r.cow)) + ' · ' + esc(r.kind || '') + '</small>', r.next ? '<small>अर्को<br>' + bsShort(r.next) + '</small>' : ''],
}, cowFilter));
recRoute('ffeed', Object.assign({
  title: '🌾 दाना / घाँस खुवाएको', add: 'दाना / घाँस लेख्ने', back: 'ffeed', pre: 'ff',
  def: q => ({ cow: q.cow || 'all', item: '', what: '', qty: '', rate: '', amount: '', note: '' }),
  html: d => selIn('cow', '🐄 कसलाई', cowOpts(true), d.cow) + selIn('item', '📦 भण्डारबाट (घट्छ)', opt0('— भण्डारको होइन / अरू —').concat(bitems().filter(i => i.cat === 'feed' || i.cat === 'med').map(i => ({ v: i.id, label: bitemName(i.id) + ' — ' + i.unit }))), d.item) +
    '<div id="wh">' + txtIn('what', '🌿 के खुवाएको (जस्तै: हरियो घाँस)', d.what) + '</div>' + numIn('qty', '🔢 परिमाण (केजी)', nz(d.qty)) + '<div class="row2">' + numIn('rate', 'दर (रु./केजी)', nz(d.rate)) + numIn('amount', 'जम्मा रु.', nz(d.amount)) + '</div><p class="help" id="hint"></p>' + txtIn('note', '📝 कैफियत', d.note),
  after: f => { const u = () => { const v = vals(f); $('#hint').textContent = v.item ? 'अहिले भण्डारमा: ' + num(bstock(farmBranch())[v.item] || 0) + ' ' + bUnit(v.item) : ''; $('#wh').hidden = !!v.item; }; f.addEventListener('change', u); u(); },
  read: v => !(toNum(v.qty) > 0) ? 'परिमाण लेख्नुहोस्' : !v.item && !v.what.trim() ? 'के खुवाएको लेख्नुहोस्' : { cow: v.cow, item: v.item, what: v.item ? '' : v.what.trim(), qty: r3(toNum(v.qty)), rate: toNum(v.rate) || '', amount: r2(toNum(v.amount) || toNum(v.qty) * toNum(v.rate)) || '', note: v.note.trim() },
  post: rec => { const id = 'bm_' + rec.id; if (rec.item) saveRec('bmoves', Object.assign(anyId('bmoves', id) && !anyId('bmoves', id).del ? clone(anyId('bmoves', id)) : { id }, { date: rec.date, branch: farmBranch(), item: rec.item, kind: 'out', qty: rec.qty, to: '', note: 'खुवाएको: ' + cowName(rec.cow) })); else if (anyId('bmoves', id) && !anyId('bmoves', id).del) delRec('bmoves', id); },
  gone: old => { const id = 'bm_' + old.id; if (anyId('bmoves', id) && !anyId('bmoves', id).del) delRec('bmoves', id); },
  row: r => ['🌾', '<b>' + esc(r.item ? bitemName(r.item) : r.what) + '</b><small>' + bsLabel(r.date) + ' · ' + esc(cowName(r.cow)) + '</small>', num(r.qty) + ' <small>केजी</small>' + (r.amount ? '<br><small>' + money(r.amount, false) + '</small>' : '')],
}, cowFilter));
recRoute('fexp', {
  title: '💰 फार्मको आम्दानी / खर्च', add: 'आम्दानी / खर्च लेख्ने', back: 'fexp', pre: 'fx',
  def: q => ({ kind: q.k || 'out', cat: '', amount: '', note: '' }),
  html: d => '<div class="lb">के हो?</div>' + choice('kind', [{ v: 'in', icon: '📥', label: 'आम्दानी' }, { v: 'out', icon: '📤', label: 'खर्च' }], d.kind, 'two') + '<div id="ci">' + selIn('cati', 'प्रकार', ops(FEXP_IN), d.cat) + '</div><div id="co">' + selIn('cato', 'प्रकार', ops(FEXP_OUT), d.cat) + '</div>' + numIn('amount', '💰 रकम (रु.)', nz(d.amount)) + txtIn('note', '📝 विवरण (कसलाई, किन)', d.note),
  after: f => { const u = () => { const k = vals(f).kind; $('#ci').hidden = k !== 'in'; $('#co').hidden = k === 'in'; }; f.addEventListener('change', u); f.addEventListener('click', () => setTimeout(u, 0)); u(); },
  read: v => !(toNum(v.amount) > 0) ? 'रकम लेख्नुहोस्' : { kind: v.kind, cat: v.kind === 'in' ? v.cati : v.cato, amount: r2(toNum(v.amount)), note: v.note.trim() },
  row: r => [r.kind === 'in' ? '📥' : '📤', '<b>' + esc(r.cat || '') + '</b><small>' + bsLabel(r.date) + (r.note ? ' · ' + esc(r.note) : '') + '</small>', '<b class="' + (r.kind === 'in' ? 'pos' : 'neg') + '">' + (r.kind === 'in' ? '+' : '−') + money(r.amount, false) + '</b>'],
  top: l => '<div class="kpis">' + kpi('आम्दानी', money(sumBy(l.filter(r => r.kind === 'in'), 'amount'), false), '', '#/fexp') + kpi('खर्च', money(sumBy(l.filter(r => r.kind !== 'in'), 'amount'), false), '', '#/fexp') + '</div><a class="btn grey" href="#/rep/f_pl">📈 फार्मको नाफा / नोक्सान</a>',
});
ACC.fmilk = ACC.fmsale = ACC.ftreat = ACC.fbreed = ACC.fvacc = ACC.ffeed = ACC.fexp = ACC.cows = ACC.cow = ACC.fdue = 3;
['fmsale', 'ftreat', 'fbreed', 'fvacc', 'ffeed', 'fexp'].forEach(k => { ACC[k + '_e'] = 3; FARM_OK.push(k + '_e'); });

/* ---------- what is coming up ---------- */
function farmDue() {
  const out = [], add = (date, ic, text, href, cow) => out.push({ date, left: dleft(date), ic, text, href, cow });
  const latest = (list, key) => { const m = {}; list.forEach(r => { const k = key(r); if (!m[k] || r.date >= m[k].date) m[k] = r; }); return Object.values(m); };
  latest(live('fvacc').filter(r => r.next), r => r.cow + '|' + r.name).forEach(r => add(r.next, '💉', cowName(r.cow) + ': ' + r.name + ' दोहोर्‍याउने', '#/fvacc_e/' + r.id, r.cow));
  live('ftreat').filter(r => r.next && r.res === TRES[0]).forEach(r => add(r.next, '💊', cowName(r.cow) + ': ' + r.problem + ' — फेरि जाँच', '#/ftreat_e/' + r.id, r.cow));
  const ev = {}; live('fbreed').sort(byDate).forEach(r => { (ev[r.cow] = ev[r.cow] || []).push(r); });
  Object.keys(ev).forEach(cow => {
    const c = anyId('cows', cow); if (!c || c.del || GONE.includes(c.status)) return;
    const l = ev[cow], i = l.map(x => x.kind).lastIndexOf('ai'); if (i < 0) return;
    const ai = l[i], after = l.slice(i + 1);
    if (after.some(x => x.kind === 'calving' || x.kind === 'abort' || (x.kind === 'preg' && x.result === 'negative'))) return;
    const pos = after.some(x => x.kind === 'preg' && x.result === 'positive');
    if (!pos) add(ai.chk || BS.addDays(ai.date, 60), '🔍', cowName(cow) + ': गर्भ जाँच गर्ने', '#/fbreed_e/new?cow=' + cow, cow);
    add(ai.exp || BS.addDays(ai.date, 283), '🍼', cowName(cow) + ': ब्याउने अनुमान' + (pos ? '' : ' (गर्भ जाँच बाँकी)'), '#/fbreed_e/new?cow=' + cow, cow);
  });
  return out.sort((a, b) => a.date < b.date ? -1 : 1);
}
R.fdue = () => {
  const l = farmDue().filter(x => x.left <= 60);
  return { title: '⏰ आउँदै गरेका काम', html: (l.map(x => listRow(x.href, x.ic, '<b>' + esc(x.text) + '</b><small>' + bsLabel(x.date) + '</small>', '<b class="' + (x.left < 0 ? 'neg' : x.left <= 3 ? 'warn' : '') + '">' + leftTxt(x.left) + '</b>')).join('') || '<div class="empty">६० दिनभित्र केही बाँकी छैन ✔</div>') + '<p class="help">खोप, उपचारको फेरि जाँच, गर्भ जाँच र ब्याउने अनुमान यहाँ आफैं देखिन्छन्।</p>' };
};

/* ---------- farm manager's home ---------- */
function farmProfit(f, t) {
  const inc = sumBy(live('fmsale').filter(r => inRange(r.date, f, t)), 'amount') + sumBy(live('fexp').filter(r => r.kind === 'in' && inRange(r.date, f, t)), 'amount');
  const cost = { 'दाना / घाँस': sumBy(live('ffeed').filter(r => inRange(r.date, f, t)), 'amount'), 'उपचार': sumBy(live('ftreat').filter(r => inRange(r.date, f, t)), 'cost'), 'खोप / जुका': sumBy(live('fvacc').filter(r => inRange(r.date, f, t)), 'cost') };
  live('fexp').filter(r => r.kind !== 'in' && inRange(r.date, f, t)).forEach(r => { cost[r.cat] = (cost[r.cat] || 0) + r.amount; });
  const out = Object.values(cost).reduce((a, b) => a + b, 0), lit = sumBy(milkRange(f, t), r => (+r.am || 0) + (+r.pm || 0));
  return { inc: r2(inc), cost, out: r2(out), profit: r2(inc - out), lit: r3(lit) };
}
function farmHome(head, alerts) {
  const td = BS.today(), { y, m } = BS.parse(td), ms = BS.monthStart(y, m), P = farmProfit(ms, td), due = farmDue().filter(x => x.left <= 7), cs = herd();
  return {
    title: '🐄 ' + esc(brName(farmBranch())),
    html: head + alerts +
      '<div class="kpis">' + kpi('आजको दूध', num(milkDay(td)) + ' <small>लि.</small>', 'हिजो ' + num(milkDay(BS.addDays(td, -1))) + ' लि.', '#/fmilk', 'hero') + kpi('दूध दिने गाई', nd(cs.filter(c => c.status === 'milk').length), 'जम्मा बथान ' + nd(cs.length), '#/cows') + kpi('यो महिनाको दूध', num(P.lit) + ' <small>लि.</small>', '', '#/rep/f_milk') + kpi('यो महिनाको नाफा', '<span class="' + (P.profit < 0 ? 'neg' : 'pos') + '">' + money(P.profit, false) + '</span>', 'आम्दानी ' + money(P.inc, false) + ' · खर्च ' + money(P.out, false), '#/rep/f_pl') + '</div>' +
      (due.length ? '<a class="alert orange" href="#/fdue">⏰ ' + nd(due.length) + ' काम ७ दिनभित्र बाँकी: ' + esc(due[0].text) + '</a>' : '') +
      '<div class="tiles"><a class="tile c1" href="#/fmilk"><span class="ic">🥛</span>दूध भर्ने</a><a class="tile c7" href="#/ftreat_e/new"><span class="ic">💊</span>उपचार</a><a class="tile c8" href="#/fbreed_e/new"><span class="ic">🍼</span>प्रजनन / ब्याउने</a><a class="tile c2" href="#/fvacc_e/new"><span class="ic">💉</span>खोप / जुका</a><a class="tile c5" href="#/ffeed_e/new"><span class="ic">🌾</span>दाना / घाँस</a><a class="tile c9" href="#/fexp_e/new"><span class="ic">💰</span>आम्दानी / खर्च</a><a class="tile c3" href="#/cows"><span class="ic">🐄</span>गाई सूची</a><a class="tile c4" href="#/binv"><span class="ic">🪑</span>भण्डार / सामान</a><a class="tile c6" href="#/msgnew"><span class="ic">🙋</span>माग / अनुरोध</a></div>',
  };
}

/* ---------- farm reports ---------- */
const fOk = () => lvl() <= 3 || isFarm();
Object.assign(REP, {
  f_milk: ['🥛 दैनिक दूध उत्पादन', 'फार्म', ['cow'], ({ f, t, q }) => {
    const l = milkRange(f, t).filter(r => !q.cow || r.cow === q.cow), g = {}; l.forEach(r => { const x = g[r.date] = g[r.date] || { am: 0, pm: 0, n: 0 }; x.am += +r.am || 0; x.pm += +r.pm || 0; x.n++; });
    const ds = Object.keys(g).sort(), tot = r3(ds.reduce((a, d) => a + g[d].am + g[d].pm, 0));
    return { cols: [C('मिति'), C('गाई', 1), C('बिहान लि.', 1), C('साँझ लि.', 1), C('जम्मा लि.', 1), C('औसत/गाई', 1)], rows: ds.map(d => [bsLabel(d), nd(g[d].n), num(r3(g[d].am)), num(r3(g[d].pm)), num(r3(g[d].am + g[d].pm)), num(r3((g[d].am + g[d].pm) / g[d].n))]), foot: [['जम्मा', '', num(r3(ds.reduce((a, d) => a + g[d].am, 0))), num(r3(ds.reduce((a, d) => a + g[d].pm, 0))), num(tot), '']], after: [['दिन', nd(ds.length)], ['दैनिक औसत', ds.length ? num(r3(tot / ds.length)) + ' लि.' : '—']], sign: ['तयार गर्ने', 'जाँच गर्ने'] };
  }, 4],
  f_cow: ['🐄 गाई अनुसार दूध', 'फार्म', [], ({ f, t }) => {
    const l = milkRange(f, t), g = {}; l.forEach(r => { const x = g[r.cow] = g[r.cow] || { s: 0, d: 0 }; x.s += (+r.am || 0) + (+r.pm || 0); x.d++; });
    const rows = Object.keys(g).sort((a, b) => g[b].s - g[a].s).map(id => [cowName(id), nd(g[id].d), num(r3(g[id].s)), num(r3(g[id].s / g[id].d))]);
    return { cols: [C('गाई', 0, 1), C('दिन', 1), C('जम्मा लि.', 1), C('औसत लि./दिन', 1)], rows, sign: ['तयार गर्ने', 'जाँच गर्ने'] };
  }, 4],
  f_pl: ['📈 फार्मको नाफा नोक्सान', 'फार्म', [], ({ f, t }) => {
    const P = farmProfit(f, t), sale = sumBy(live('fmsale').filter(r => inRange(r.date, f, t)), 'amount'), oth = {}; live('fexp').filter(r => r.kind === 'in' && inRange(r.date, f, t)).forEach(r => { oth[r.cat] = (oth[r.cat] || 0) + r.amount; });
    const rows = [['आम्दानी', ''], ['   दूध बिक्री (डेरी / ग्राहक)', M0(sale)]].concat(Object.entries(oth).map(([k, v]) => ['   ' + k, M0(v)]), [['जम्मा आम्दानी', M0(P.inc)], ['खर्च', '']], Object.entries(P.cost).filter(x => x[1]).map(([k, v]) => ['   ' + k, M0(v)]), [['जम्मा खर्च', M0(P.out)]]);
    return { cols: [C('विवरण', 0, 1), C('रकम रु.', 1)], rows, foot: [[P.profit < 0 ? 'नोक्सान' : 'नाफा', M0(Math.abs(P.profit))]], after: [['दूध उत्पादन', num(P.lit) + ' लि.'], ['प्रति लिटर खर्च', P.lit ? money(r2(P.out / P.lit)) : '—'], ['प्रति लिटर आम्दानी', P.lit ? money(r2(P.inc / P.lit)) : '—']], sign: ['तयार गर्ने', 'स्वीकृत गर्ने'] };
  }, 4],
  f_herd: ['🐄 बथान सारांश', 'फार्म', [], () => {
    const rows = Object.entries(COW_ST).map(([s, n]) => [n.replace(/^\S+\s/, ''), nd(cowsAll().filter(c => c.status === s).length)]);
    return { asOf: 1, cols: [C('अवस्था', 0, 1), C('संख्या', 1)], rows, foot: [['चलिरहेको बथान', nd(herd().length)]], sign: ['तयार गर्ने', 'जाँच गर्ने'] };
  }, 4],
  f_due: ['⏰ खोप / गर्भ / उपचार तालिका', 'फार्म', [], () => ({ asOf: 1, cols: [C('मिति'), C('काम', 0, 1), C('बाँकी')], rows: farmDue().map(x => [bsLabel(x.date), x.text, leftTxt(x.left)]), sign: ['तयार गर्ने', 'जाँच गर्ने'] }), 4],
});
Object.assign(REPF, { cow: ['🐄 गाई', () => herd().map(c => [c.id, cowName(c.id)])] });
