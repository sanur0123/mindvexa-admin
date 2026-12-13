import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, collection, doc, getDoc, getDocs, deleteDoc, query, orderBy, limit } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const $ = id => document.getElementById(id);
let auth, db, page = 'overview';
let lbPeriod = 'global', lbCustom = '', lbCountry = 'IN';

const COUNTRIES = {IN:'India',US:'United States',GB:'United Kingdom',CA:'Canada',AU:'Australia',PK:'Pakistan',BD:'Bangladesh',NP:'Nepal',LK:'Sri Lanka',AE:'United Arab Emirates',SA:'Saudi Arabia',QA:'Qatar',KW:'Kuwait',OM:'Oman',BH:'Bahrain',SG:'Singapore',MY:'Malaysia',ID:'Indonesia',PH:'Philippines',TH:'Thailand',VN:'Vietnam',JP:'Japan',KR:'South Korea',CN:'China',DE:'Germany',FR:'France',IT:'Italy',ES:'Spain',NL:'Netherlands',IE:'Ireland',SE:'Sweden',CH:'Switzerland',PL:'Poland',UA:'Ukraine',RU:'Russia',TR:'Turkey',BR:'Brazil',MX:'Mexico',AR:'Argentina',ZA:'South Africa',NG:'Nigeria',EG:'Egypt',KE:'Kenya',NZ:'New Zealand'};

function esc(v = '') { return String(v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function toast(m) { const t = $('toast'); t.textContent = m; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2600); }
function notice(m) { const n = $('notice'); if (!m) { n.classList.add('hidden'); return; } n.textContent = m; n.classList.remove('hidden'); }
function pad(n) { return String(n).padStart(2, '0'); }
function monthKey(d = new Date()) { return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
function dayKey(d = new Date()) { return 'day-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function weekKey(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const w = Math.ceil((((t - y0) / 86400000) + 1) / 7);
  return t.getUTCFullYear() + '-W' + pad(w);
}
function fmtDate(ts) { try { return ts && ts.toDate ? ts.toDate().toLocaleString() : '—'; } catch { return '—'; } }
function fmtTime(s) { return s >= 0 && s < 9999 ? pad(Math.floor(s / 60)) + ':' + pad(s % 60) : (s === 9999 ? 'DNF' : '—'); }

function showLoginError(m) { $('loginError').textContent = m; }

onAuthStateChanged(auth = getAuth(initializeApp(window.MINDVEXA_FIREBASE_CONFIG)), async user => {
  db = getFirestore();
  if (!user) { $('login').classList.remove('hidden'); $('app').classList.add('hidden'); return; }
  try {
    const a = await getDoc(doc(db, 'admins', user.uid));
    if (!a.exists() || a.data().active !== true) throw new Error('This account is not an active Mindvexa administrator.');
    $('login').classList.add('hidden'); $('app').classList.remove('hidden');
    $('adminName').textContent = user.email; $('adminRole').textContent = a.data().role || 'Admin';
    render();
  } catch (e) { showLoginError(e.message); await signOut(auth); }
});

$('loginBtn').onclick = async () => {
  showLoginError('');
  try { await signInWithEmailAndPassword(auth, $('email').value.trim(), $('password').value); }
  catch (e) { showLoginError('Sign in failed. Check your email and password.'); }
};
$('logoutBtn').onclick = () => signOut(auth);
$('refreshBtn').onclick = () => render();
document.querySelectorAll('.nav-item').forEach(b => b.onclick = () => {
  document.querySelectorAll('.nav-item').forEach(x => x.classList.remove('active'));
  b.classList.add('active'); page = b.dataset.page; render();
});

const TITLES = { overview: 'Overview', leaderboard: 'Leaderboard', battles: 'Battles', invites: 'Invites' };
async function render() {
  $('pageTitle').textContent = TITLES[page]; $('crumb').textContent = 'WORKSPACE / ' + TITLES[page].toUpperCase();
  notice('');
  $('content').innerHTML = '<div class="empty">Loading…</div>';
  try {
    if (page === 'overview') await renderOverview();
    else if (page === 'leaderboard') await renderLeaderboard();
    else if (page === 'battles') await renderBattles();
    else await renderInvites();
  } catch (e) {
    console.error(e);
    $('content').innerHTML = '<div class="empty">Could not load data.</div>';
    notice('Error: ' + (e.code || e.message) + (String(e.code).includes('permission') ? ' - publish the latest firestore.rules in Firebase.' : ''));
  }
}
function metric(label, value, sub) { return `<div class="metric"><div class="label">${esc(label)}</div><strong>${esc(value)}</strong><small>${esc(sub)}</small></div>`; }

async function board(period, n = 100) {
  const s = await getDocs(query(collection(db, 'leaderboard', period, 'entries'), orderBy('points', 'desc'), limit(n)));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function renderOverview() {
  const [g, bs, cs, rs] = await Promise.all([
    board('global', 500),
    getDocs(query(collection(db, 'battles'), orderBy('createdAt', 'desc'), limit(200))),
    getDocs(query(collection(db, 'codes'), limit(500))),
    getDocs(query(collection(db, 'referrals'), limit(500)))
  ]);
  const bt = bs.docs.map(d => d.data()), ref = rs.docs.map(d => d.data());
  const cnt = (arr, f) => arr.filter(f).length;
  const top = g.slice(0, 5).map((e, i) => `<tr><td class="rank">${i + 1}</td><td>${esc(e.name)}</td><td>${esc(e.points)}</td></tr>`).join('');
  $('content').innerHTML = `<div class="grid">
    ${metric('Players on leaderboard', g.length >= 500 ? '500+' : g.length, 'Global board entries')}
    ${metric('Battles', bt.length, cnt(bt, b => b.status === 'playing') + ' playing · ' + cnt(bt, b => b.status === 'open') + ' waiting')}
    ${metric('Invite codes', cs.size, 'Players with a code')}
    ${metric('Invited friends', ref.length, cnt(ref, r => r.status === 'done') + ' completed · ' + cnt(ref, r => r.claimed) + ' rewarded')}
  </div>
  <div class="panel"><div class="panel-head"><h2>Top 5 players (Global)</h2></div>
  <div class="table-wrap"><table><thead><tr><th>#</th><th>Name</th><th>Points</th></tr></thead><tbody>${top || '<tr><td colspan="3" class="empty">No scores yet</td></tr>'}</tbody></table></div></div>
  <p class="muted-note">Counts use the latest 200-500 records. Scores and times come from players' devices and are not independently verified.</p>`;
}

function periodId() {
  if (lbPeriod === 'global') return 'global';
  if (lbPeriod === 'month') return monthKey();
  if (lbPeriod === 'week') return weekKey();
  if (lbPeriod === 'day') return dayKey();
  if (lbPeriod === 'country') return 'country-' + lbCountry;
  return lbCustom.trim();
}
async function renderLeaderboard() {
  const pid = periodId();
  const rows = pid ? await board(pid, 100) : [];
  const opt = (v, t) => `<option value="${v}" ${lbPeriod === v ? 'selected' : ''}>${t}</option>`;
  const copts = Object.entries(COUNTRIES).map(([c, n]) => `<option value="${c}" ${lbCountry === c ? 'selected' : ''}>${c} - ${esc(n)}</option>`).join('');
  $('content').innerHTML = `<div class="toolbar">
    <select id="lbSel">${opt('global', 'Global')}${opt('month', 'This month')}${opt('week', 'This week')}${opt('day', 'Today')}${opt('country', 'Country')}${opt('custom', 'Custom id')}</select>
    ${lbPeriod === 'country' ? `<select id="lbCountry">${copts}</select>` : ''}
    ${lbPeriod === 'custom' ? `<input id="lbCustom" placeholder="e.g. 2026-11 or 2026-W48 or day-2026-12-01" value="${esc(lbCustom)}"><button class="ghost" id="lbGo">Show</button>` : ''}
  </div>
  <div class="muted-note" style="margin-bottom:10px">Board: <b>${esc(pid)}</b> · top ${rows.length}</div>
  <div class="table-wrap"><table><thead><tr><th>#</th><th>Name</th><th>Points</th><th>Updated</th><th>Player id</th><th></th></tr></thead><tbody>
  ${rows.map((r, i) => `<tr><td class="rank">${i + 1}</td><td>${esc(r.name)}</td><td>${esc(r.points)}</td><td>${esc(fmtDate(r.updatedAt))}</td><td class="mono">${esc(r.id)}</td>
  <td><div class="row-actions"><button class="text-btn danger" data-del="${esc(r.id)}">Remove here</button><button class="text-btn danger" data-delall="${esc(r.id)}">Remove everywhere</button></div></td></tr>`).join('') || '<tr><td colspan="6" class="empty">No entries on this board</td></tr>'}
  </tbody></table></div>
  <p class="muted-note">"Remove here" deletes the player from this board only. "Remove everywhere" deletes them from Global, this month/week/day and all country boards. The app re-adds a player the next time they score, so this is a cleanup tool, not a ban.</p>`;
  $('lbSel').onchange = e => { lbPeriod = e.target.value; render(); };
  if ($('lbCountry')) $('lbCountry').onchange = e => { lbCountry = e.target.value; render(); };
  if ($('lbGo')) $('lbGo').onclick = () => { lbCustom = $('lbCustom').value; render(); };
  document.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    if (!confirm('Remove this player from board ' + pid + '?')) return;
    await deleteDoc(doc(db, 'leaderboard', pid, 'entries', b.dataset.del)); toast('Removed'); render();
  });
  document.querySelectorAll('[data-delall]').forEach(b => b.onclick = async () => {
    if (!confirm('Remove this player from ALL current boards?')) return;
    const ids = ['global', monthKey(), weekKey(), dayKey(), ...Object.keys(COUNTRIES).map(c => 'country-' + c)];
    await Promise.allSettled(ids.map(p => deleteDoc(doc(db, 'leaderboard', p, 'entries', b.dataset.delall))));
    toast('Removed from all boards'); render();
  });
}

async function renderBattles() {
  const s = await getDocs(query(collection(db, 'battles'), orderBy('createdAt', 'desc'), limit(100)));
  const rows = s.docs.map(d => ({ id: d.id, ...d.data() }));
  const tag = st => `<span class="tag ${st === 'playing' ? 'blue' : st === 'open' ? 'orange' : st === 'cancelled' ? 'red' : 'green'}">${esc(st)}</span>`;
  $('content').innerHTML = `<div class="table-wrap"><table><thead><tr><th>Code</th><th>Game</th><th>Creator</th><th>Opponent</th><th>Status</th><th>Created</th></tr></thead><tbody>
  ${rows.map(r => `<tr><td><b>${esc(r.id)}</b></td><td>${esc(r.game)}</td>
  <td>${esc(r.creatorName)}<br><small>${esc(fmtTime(r.creatorTime))}${r.creatorPaid ? ' · paid' : ''}</small></td>
  <td>${esc(r.opponentName || '—')}<br><small>${esc(fmtTime(r.opponentTime))}${r.opponentPaid ? ' · paid' : ''}</small></td>
  <td>${tag(r.status)}</td><td>${esc(fmtDate(r.createdAt))}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">No battles yet</td></tr>'}
  </tbody></table></div><p class="muted-note">Latest 100 battles. View only. Times are in mm:ss, DNF means the player left without finishing.</p>`;
}

async function renderInvites() {
  const [cs, rs] = await Promise.all([
    getDocs(query(collection(db, 'codes'), limit(300))),
    getDocs(query(collection(db, 'referrals'), limit(300)))
  ]);
  const codes = cs.docs.map(d => ({ id: d.id, ...d.data() }));
  const refs = rs.docs.map(d => ({ id: d.id, ...d.data() }));
  const byUid = {}; codes.forEach(c => byUid[c.uid] = c);
  const perInviter = {};
  refs.forEach(r => { const k = r.inviter; perInviter[k] = perInviter[k] || { total: 0, done: 0, claimed: 0 }; perInviter[k].total++; if (r.status === 'done') perInviter[k].done++; if (r.claimed) perInviter[k].claimed++; });
  const inv = Object.entries(perInviter).sort((a, b) => b[1].done - a[1].done);
  $('content').innerHTML = `<div class="grid">${metric('Invite codes', codes.length, 'Players with a code')}${metric('Invited friends', refs.length, 'Joined with a code')}${metric('Completed', refs.filter(r => r.status === 'done').length, 'Solved 3 puzzles')}${metric('Rewarded', refs.filter(r => r.claimed).length, 'Inviter got coins')}</div>
  <div class="section-title">Top inviters</div>
  <div class="table-wrap"><table><thead><tr><th>Inviter</th><th>Code</th><th>Invited</th><th>Completed</th><th>Rewarded</th></tr></thead><tbody>
  ${inv.map(([u, s]) => `<tr><td>${esc((byUid[u] || {}).name || 'Unknown')}<br><span class="mono">${esc(u)}</span></td><td>${esc((byUid[u] || {}).id || '—')}</td><td>${s.total}</td><td>${s.done}</td><td>${s.claimed}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No invites yet</td></tr>'}
  </tbody></table></div>`;
}
