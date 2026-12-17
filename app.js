import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js';
import { getAuth, signInWithEmailAndPassword, onAuthStateChanged, signOut } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';
import { getFirestore, collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc, query, orderBy, limit, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';

const $ = id => document.getElementById(id);
const CONFIGURED = Boolean(window.MINDVEXA_FIREBASE_CONFIG?.apiKey);
let auth=null, db=null, currentUser=null, demo=false, activePage='overview', editContext=null;
const demoStoreKey='mindvexa-admin-demo-v1';
const initialDemo={
 puzzles:[
  {id:'nl_0001',title:'Double Step',type:'NUMBER_LOGIC',difficulty:'EASY',status:'PUBLISHED',language:'en',payload:'{"sequence":[2,4,6,8,null],"options":[9,10,11,12]}',answer:'10',explanation:'Add 2 each time.',estimatedSeconds:45},
  {id:'mm_0001',title:'Pattern Recall',type:'MEMORY_MATCH',difficulty:'MEDIUM',status:'PUBLISHED',language:'en',payload:'{"sequence":[1,3,2,4]}',answer:'1,3,2,4',explanation:'Repeat the sequence.',estimatedSeconds:90},
  {id:'wl_0001',title:'Hidden Word',type:'WORD_PUZZLE',difficulty:'EASY',status:'DRAFT',language:'en',payload:'{"letters":"P U Z Z L E"}',answer:'PUZZLE',explanation:'Rearrange the letters.',estimatedSeconds:60}],
 dailyChallenges:[{id:'2026-12-09',dateKey:'2026-12-09',easyPuzzleId:'nl_0001',mediumPuzzleId:'mm_0001',hardPuzzleId:'wl_0001',status:'PUBLISHED',contentVersion:1}],
 puzzlePacks:[{id:'core-en-v1',title:'Core English Pack',version:1,language:'en',puzzleCount:3,status:'PUBLISHED',isPremium:false,contentUrl:'',publishedAt:'2026-12-09'}],
 leaderboard:[{id:'u_1001',displayName:'PuzzleFox',score:850,period:'daily',countryCode:'IN',submittedAt:'2026-12-09T09:00:00Z',reviewStatus:'OK'},{id:'u_1002',displayName:'LogicBee',score:790,period:'daily',countryCode:'US',submittedAt:'2026-12-09T08:30:00Z',reviewStatus:'OK'}],
 users:[{id:'u_1001',displayName:'PuzzleFox',email:'fox@example.test',countryCode:'IN',createdAt:'2026-11-21',status:'ACTIVE'},{id:'u_1002',displayName:'LogicBee',email:'bee@example.test',countryCode:'US',createdAt:'2026-11-18',status:'ACTIVE'}],
 subscriptions:[{id:'sub_001',uid:'u_1001',productId:'mindvexa_premium',basePlan:'yearly-auto',status:'ACTIVE',expiresAt:'2027-11-21'},{id:'sub_002',uid:'u_1002',productId:'mindvexa_premium',basePlan:'monthly-auto',status:'CANCELLED',expiresAt:'2026-12-18'}],
 appSettings:[{id:'global',dailyQuestEnabled:true,leaderboardEnabled:true,minimumAppVersion:1,maintenanceMode:false,announcement:'Welcome to Mindvexa!'}]
};
function readDemo(){try{return JSON.parse(localStorage.getItem(demoStoreKey))||structuredClone(initialDemo)}catch{return structuredClone(initialDemo)}}
let store=readDemo(); function saveDemo(){localStorage.setItem(demoStoreKey,JSON.stringify(store))}
function toast(msg){$('toast').textContent=msg;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2500)}
function notice(msg){$('notice').textContent=msg;$('notice').classList.remove('hidden')}
function esc(v=''){return String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function fmt(v){return v==null?'—':esc(v)}
function setLoggedIn(name,role){$('login').classList.add('hidden');$('app').classList.remove('hidden');$('adminName').textContent=name||'Administrator';$('adminRole').textContent=role||'Admin';$('modeLabel').textContent=demo?'Demo data':'Firebase live';$('connectionLabel').textContent=demo?'Local demo workspace':'Connected to Firebase';}
function showLoginError(msg){$('loginError').textContent=msg}
async function startFirebase(){
 try { const cfg=window.MINDVEXA_FIREBASE_CONFIG; const app=initializeApp(cfg);auth=getAuth(app);db=getFirestore(app);
  onAuthStateChanged(auth,async user=>{if(!user){$('login').classList.remove('hidden');$('app').classList.add('hidden');return}try{const a=await getDoc(doc(db,'admins',user.uid));if(!a.exists()||a.data().active!==true)throw new Error('This account is not an active Mindvexa administrator.');currentUser=user;demo=false;setLoggedIn(user.email,a.data().role||'Admin');render()}catch(e){showLoginError(e.message);await signOut(auth)}})
 }catch(e){showLoginError('Firebase configuration could not be loaded. Use demo mode or configure admin/firebase-config.js.');console.error(e)}
}
async function getRows(key){if(demo)return store[key]||[];if(key==='leaderboard'){const wk=dt=>{const t=new Date(Date.UTC(dt.getFullYear(),dt.getMonth(),dt.getDate()));const day=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-day);const y=t.getUTCFullYear();const w=Math.ceil((((t-Date.UTC(y,0,1))/86400000)+1)/7);return y+'-W'+String(w).padStart(2,'0')};const now=new Date();const periods=['global',wk(now),wk(new Date(now.getTime()-7*86400000))];const all=[];for(const p of periods){try{const entries=await getDocs(query(collection(db,'leaderboard',p,'entries'),limit(100)));entries.docs.forEach(d=>all.push({id:d.id,period:p,...d.data(),displayName:d.data().name,score:d.data().points}))}catch(e){console.error(e)}}return all}let snap=await getDocs(query(collection(db,key),limit(200)));return snap.docs.map(d=>({id:d.id,...d.data()}))}
async function saveRow(key,id,data){if(demo){let rows=store[key]||[];if(id){const i=rows.findIndex(x=>x.id===id);if(i>=0)rows[i]={...rows[i],...data};else rows.push({id,...data})}else rows.push({id:'demo_'+Date.now(),...data});store[key]=rows;saveDemo();return}if(id)await setDoc(doc(db,key,id),{...data,updatedAt:serverTimestamp()},{merge:true});else await addDoc(collection(db,key),{...data,createdAt:serverTimestamp(),updatedAt:serverTimestamp()})}
async function removeRow(key,id){if(demo){store[key]=(store[key]||[]).filter(x=>x.id!==id);saveDemo()}else await deleteDoc(doc(db,key,id))}
const config={
 puzzles:{title:'Puzzle manager',collection:'puzzles',add:'Add puzzle',fields:[['title','Puzzle title','text'],['type','Puzzle type','select',['NUMBER_LOGIC','MEMORY_MATCH','VISUAL_LOGIC','WORD_PUZZLE','SUDOKU']],['difficulty','Difficulty','select',['EASY','MEDIUM','HARD']],['language','Language code','text'],['status','Status','select',['DRAFT','REVIEW','PUBLISHED','ARCHIVED']],['estimatedSeconds','Estimated seconds','number'],['payload','Puzzle payload (JSON)','textarea'],['answer','Answer','text'],['explanation','Explanation','textarea']]},
 daily:{title:'Daily challenges',collection:'dailyChallenges',add:'Schedule challenge',fields:[['dateKey','UTC date key (YYYY-MM-DD)','date'],['easyPuzzleId','Easy puzzle ID','text'],['mediumPuzzleId','Medium puzzle ID','text'],['hardPuzzleId','Hard puzzle ID','text'],['status','Status','select',['DRAFT','SCHEDULED','PUBLISHED']],['contentVersion','Content version','number']]},
 packs:{title:'Puzzle packs',collection:'puzzlePacks',add:'Create pack',fields:[['title','Pack title','text'],['version','Version','number'],['language','Language code','text'],['puzzleCount','Puzzle count','number'],['status','Status','select',['DRAFT','PUBLISHED','RETIRED']],['isPremium','Premium pack','select',['false','true']],['contentUrl','Content JSON URL','url']]},
 leaderboard:{title:'Leaderboard',collection:'leaderboard',readonly:true}, users:{title:'Users',collection:'users',readonly:true},subscriptions:{title:'Subscriptions',collection:'subscriptions',readonly:true},
 settings:{title:'App settings',collection:'appSettings',add:'Edit global settings',fields:[['dailyQuestEnabled','Daily quest enabled','select',['true','false']],['leaderboardEnabled','Leaderboard enabled','select',['true','false']],['minimumAppVersion','Minimum app version','number'],['maintenanceMode','Maintenance mode','select',['true','false']],['announcement','Announcement','textarea']]}
};
function metric(label,value,sub){return `<div class="metric"><div class="label">${label}</div><strong>${value}</strong><small>${sub}</small></div>`}

// ===== live pages (Leaderboard / Battles / Invites / live Overview) =====
let lbPeriod = 'global', lbCustom = '', lbCountry = 'IN';
const COUNTRIES = {IN:'India',US:'United States',GB:'United Kingdom',CA:'Canada',AU:'Australia',PK:'Pakistan',BD:'Bangladesh',NP:'Nepal',LK:'Sri Lanka',AE:'United Arab Emirates',SA:'Saudi Arabia',QA:'Qatar',KW:'Kuwait',OM:'Oman',BH:'Bahrain',SG:'Singapore',MY:'Malaysia',ID:'Indonesia',PH:'Philippines',TH:'Thailand',VN:'Vietnam',JP:'Japan',KR:'South Korea',CN:'China',DE:'Germany',FR:'France',IT:'Italy',ES:'Spain',NL:'Netherlands',IE:'Ireland',SE:'Sweden',CH:'Switzerland',PL:'Poland',UA:'Ukraine',RU:'Russia',TR:'Turkey',BR:'Brazil',MX:'Mexico',AR:'Argentina',ZA:'South Africa',NG:'Nigeria',EG:'Egypt',KE:'Kenya',NZ:'New Zealand'};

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

async function board(period, n = 100) {
  const s = await getDocs(query(collection(db, 'leaderboard', period, 'entries'), orderBy('points', 'desc'), limit(n)));
  return s.docs.map(d => ({ id: d.id, ...d.data() }));
}

async function renderLiveOverview() {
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
let cleanDays = 7;
// Finds "guest" players: leaderboard entries not updated for `days` days whose player has no Google backup (users/{uid}).
async function findStaleGuests(days) {
  const cutoff = Date.now() - days * 86400000;
  const snap = await getDocs(query(collection(db, 'leaderboard', 'global', 'entries'), limit(500)));
  const old = snap.docs.filter(d => { const t = d.data().updatedAt; return t && t.toDate && t.toDate().getTime() < cutoff; });
  const guests = [];
  for (let i = 0; i < old.length; i += 20) {
    const chunk = old.slice(i, i + 20);
    const checks = await Promise.all(chunk.map(d => getDoc(doc(db, 'users', d.id)).then(u => u.exists(), () => true)));
    chunk.forEach((d, k) => { if (!checks[k]) guests.push({ id: d.id, name: d.data().name || '', points: d.data().points || 0 }); });
  }
  return guests;
}
async function removeFromAllBoards(uid) {
  const ids = ['global', monthKey(), weekKey(), dayKey(), ...Object.keys(COUNTRIES).map(c => 'country-' + c)];
  await Promise.allSettled(ids.map(p => deleteDoc(doc(db, 'leaderboard', p, 'entries', uid))));
}
async function runGuestCleanup() {
  const days = Math.max(1, parseInt($('cleanDays').value, 10) || 7);
  cleanDays = days;
  $('cleanBtn').disabled = true; $('cleanBtn').textContent = 'Checking...';
  try {
    const guests = await findStaleGuests(days);
    if (!guests.length) { toast('No guest players older than ' + days + ' days'); return; }
    const batch = guests.slice(0, 100);
    const list = batch.slice(0, 15).map(g => g.name + ' (' + g.points + ')').join(', ') + (batch.length > 15 ? ' ...' : '');
    if (!confirm('Found ' + guests.length + ' guest player(s) inactive for ' + days + '+ days.\n\nDelete ' + batch.length + ' now from all boards?\n' + list + '\n\nGoogle-signed-in players are never deleted.')) return;
    for (let i = 0; i < batch.length; i += 5) await Promise.all(batch.slice(i, i + 5).map(g => removeFromAllBoards(g.id)));
    toast('Deleted ' + batch.length + ' guest player(s)' + (guests.length > batch.length ? ' - run again for the rest' : ''));
  } catch (e) {
    console.error(e); notice('Cleanup error: ' + (e.code || e.message));
  } finally { render(); }
}
async function renderLiveLeaderboard() {
  const pid = periodId();
  const rows = pid ? await board(pid, 100) : [];
  const opt = (v, t) => `<option value="${v}" ${lbPeriod === v ? 'selected' : ''}>${t}</option>`;
  const copts = Object.entries(COUNTRIES).map(([c, n]) => `<option value="${c}" ${lbCountry === c ? 'selected' : ''}>${c} - ${esc(n)}</option>`).join('');
  $('content').innerHTML = `<div class="panel"><div class="panel-head"><h2>Clean up guest players</h2></div>
    <p class="muted-note" style="margin-bottom:10px">Deletes players who never signed in with Google and have not scored for the chosen number of days. Players signed in with Google are never deleted. Run it when you like (for example once a week).</p>
    <div class="toolbar"><span>Inactive for</span><input id="cleanDays" type="number" min="1" value="${cleanDays}" style="width:80px"><span>days</span><button class="primary" id="cleanBtn">Clean up guests</button></div></div>
  <div class="toolbar">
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
  $('cleanBtn').onclick = runGuestCleanup;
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

// Lists only guest players (leaderboard rows with no Google backup in users/{uid}); Google players are never shown here.
async function renderGuests() {
  $('content').innerHTML = '<div class="empty">Checking players...</div>';
  const snap = await getDocs(query(collection(db, 'leaderboard', 'global', 'entries'), limit(500)));
  const all = snap.docs;
  const guests = [];
  for (let i = 0; i < all.length; i += 20) {
    const chunk = all.slice(i, i + 20);
    const checks = await Promise.all(chunk.map(d => getDoc(doc(db, 'users', d.id)).then(u => u.exists(), () => true)));
    chunk.forEach((d, k) => { if (!checks[k]) guests.push({ id: d.id, ...d.data() }); });
  }
  guests.sort((a, b) => (b.points || 0) - (a.points || 0));
  $('content').innerHTML = `<div class="grid">${metric('Guest players', guests.length, 'Not signed in with Google')}${metric('Google players', all.length - guests.length, 'Protected, not shown here')}</div>
  <div class="toolbar"><button class="danger" id="gDelAll" ${guests.length ? '' : 'disabled'}>Delete all ${guests.length} guests</button></div>
  <div class="table-wrap"><table><thead><tr><th>#</th><th>Name</th><th>Points</th><th>Updated</th><th>Player id</th><th></th></tr></thead><tbody>
  ${guests.map((g, i) => `<tr><td class="rank">${i + 1}</td><td>${esc(g.name || '')}</td><td>${esc(g.points || 0)}</td><td>${esc(fmtDate(g.updatedAt))}</td><td class="mono">${esc(g.id)}</td><td><button class="text-btn danger" data-gdel="${esc(g.id)}">Delete</button></td></tr>`).join('') || '<tr><td colspan="6" class="empty">No guest players</td></tr>'}
  </tbody></table></div>
  <p class="muted-note">Shows leaderboard rows whose player never signed in with Google (no saved backup). Delete removes the player from Global, this month/week/day and all country boards. Players signed in with Google are never listed or deleted here. Checks the latest 500 Global rows.</p>`;
  document.querySelectorAll('[data-gdel]').forEach(b => b.onclick = async () => {
    if (!confirm('Delete this guest player from all boards?')) return;
    await removeFromAllBoards(b.dataset.gdel); toast('Deleted'); render();
  });
  if ($('gDelAll')) $('gDelAll').onclick = async () => {
    const batch = guests.slice(0, 100);
    if (!confirm('Delete ' + batch.length + ' guest player(s) from all boards?\n\nGoogle-signed-in players are not included.')) return;
    for (let i = 0; i < batch.length; i += 5) await Promise.all(batch.slice(i, i + 5).map(g => removeFromAllBoards(g.id)));
    toast('Deleted ' + batch.length + (guests.length > batch.length ? ' - run again for the rest' : '')); render();
  };
}

// Player reports from the app (leaderboard > tap a player > Report). Ban = removed from all boards and blocked from writing again.
async function renderReports() {
  const [rs, bs] = await Promise.all([
    getDocs(query(collection(db, 'moderationReports'), orderBy('createdAt', 'desc'), limit(100))),
    getDocs(query(collection(db, 'leaderboardBans'), limit(100)))
  ]);
  const reports = rs.docs.map(d => ({ id: d.id, ...d.data() }));
  const bans = bs.docs.map(d => ({ id: d.id, ...d.data() }));
  const open = reports.filter(r => (r.status || 'open').toLowerCase() === 'open');
  $('content').innerHTML = `<div class="grid">${metric('Open reports', open.length, 'Waiting for a decision')}${metric('Banned players', bans.length, 'Cannot appear on the leaderboard')}</div>
  <div class="section-title">Reports</div>
  <div class="table-wrap"><table><thead><tr><th>When</th><th>Player</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead><tbody>
  ${reports.map(r => `<tr><td>${esc(fmtDate(r.createdAt))}</td><td>${esc(r.targetName || r.entryId || '')}<div class="muted-note mono">${esc(r.targetUid || '')}</div></td><td>${esc(r.reason || '')}</td><td>${esc(r.status || 'open')}</td><td><div class="row-actions">
    ${r.targetUid ? `<button class="text-btn" data-rp-fix="${esc(r.id)}" data-uid="${esc(r.targetUid)}" data-name="${esc(r.targetName || '')}" data-reason="${esc(r.reason || '')}">Ask to change</button><button class="text-btn danger" data-rp-ban="${esc(r.id)}" data-uid="${esc(r.targetUid)}" data-name="${esc(r.targetName || '')}">Remove &amp; ban</button><button class="text-btn" data-rp-rm="${esc(r.targetUid)}">Remove row</button>` : ''}
    <button class="text-btn" data-rp-dismiss="${esc(r.id)}">Dismiss</button></div></td></tr>`).join('') || '<tr><td colspan="5" class="empty">No reports</td></tr>'}
  </tbody></table></div>
  <div class="section-title">Banned or asked to change</div>
  <div class="table-wrap"><table><thead><tr><th>Player</th><th>Type</th><th>Since</th><th>Actions</th></tr></thead><tbody>
  ${bans.map(b => `<tr><td>${esc(b.name || '')}<div class="muted-note mono">${esc(b.id)}</div></td><td>${b.mode === 'fix' ? 'Asked to change ' + esc(b.what || '') : 'Banned'}</td><td>${esc(fmtDate(b.createdAt))}</td><td><button class="text-btn" data-unban="${esc(b.id)}">Unban</button></td></tr>`).join('') || '<tr><td colspan="4" class="empty">Nobody is banned</td></tr>'}
  </tbody></table></div>
  <p class="muted-note">Ask to change hides the player and shows them a message the next time they open the app. They must change their name or photo before they can continue, and then they appear again by themselves. Remove &amp; ban deletes the player from every leaderboard and stops the app from writing their row again. Remove row only deletes the row, and it can come back on their next score. Unban lets them appear again.</p>`;
  const done = async (fn, msg) => { try { await fn(); toast(msg); render(); } catch (e) { console.error(e); notice('Error: ' + (e.code || e.message)); } };
  document.querySelectorAll('[data-rp-ban]').forEach(b => b.onclick = () => {
    if (!confirm('Remove ' + (b.dataset.name || 'this player') + ' from all leaderboards and ban them?')) return;
    done(async () => {
      await setDoc(doc(db, 'leaderboardBans', b.dataset.uid), { name: (b.dataset.name || '').slice(0, 40), mode: 'ban', createdAt: serverTimestamp(), bannedBy: currentUser.uid });
      await removeFromAllBoards(b.dataset.uid);
      await updateDoc(doc(db, 'moderationReports', b.dataset.rpBan), { status: 'actioned' });
    }, 'Player removed and banned');
  });
  document.querySelectorAll('[data-rp-fix]').forEach(b => b.onclick = () => {
    const reason = (b.dataset.reason || '').toLowerCase();
    const def = reason.includes('photo') ? 'photo' : reason.includes('name') ? 'name' : 'both';
    const what = (prompt('What must ' + (b.dataset.name || 'the player') + ' change?\nType: name, photo or both', def) || '').trim().toLowerCase();
    if (!['name', 'photo', 'both'].includes(what)) { if (what) toast('Type name, photo or both'); return; }
    const msg = what === 'name' ? 'Your name broke the community rules. Please choose a new name.'
      : what === 'photo' ? 'Your profile photo broke the community rules. Please remove it.'
      : 'Your name or photo broke the community rules. Please update both.';
    done(async () => {
      await setDoc(doc(db, 'leaderboardBans', b.dataset.uid), { name: (b.dataset.name || '').slice(0, 40), mode: 'fix', what, message: msg, createdAt: serverTimestamp(), bannedBy: currentUser.uid });
      await removeFromAllBoards(b.dataset.uid);
      await updateDoc(doc(db, 'moderationReports', b.dataset.rpFix), { status: 'asked to change' });
    }, 'Player will be asked to change ' + what);
  });
  document.querySelectorAll('[data-rp-rm]').forEach(b => b.onclick = () => {
    if (!confirm('Delete this player\'s leaderboard rows? They can come back on their next score.')) return;
    done(() => removeFromAllBoards(b.dataset.rpRm), 'Rows deleted');
  });
  document.querySelectorAll('[data-rp-dismiss]').forEach(b => b.onclick = () => {
    if (!confirm('Dismiss and delete this report?')) return;
    done(() => deleteDoc(doc(db, 'moderationReports', b.dataset.rpDismiss)), 'Dismissed');
  });
  document.querySelectorAll('[data-unban]').forEach(b => b.onclick = () => {
    if (!confirm('Allow this player on the leaderboard again?')) return;
    done(() => deleteDoc(doc(db, 'leaderboardBans', b.dataset.unban)), 'Unbanned');
  });
}

async function renderAnnounce() {
  const snap = await getDocs(query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(50)));
  const rows = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  $('content').innerHTML = `<div class="panel"><div class="panel-head"><h2>Send a message to all players</h2></div>
  <p class="muted-note" style="margin-bottom:12px">Players see it inside the app when they tap the bell on the Home screen. A red dot shows until they open it.</p>
  <div class="field" style="margin-bottom:10px"><input id="anTitle" placeholder="Title (max 60 characters)" maxlength="60" style="width:100%"></div>
  <div class="field" style="margin-bottom:12px"><textarea id="anBody" placeholder="Message (max 300 characters)" maxlength="300" rows="4" style="width:100%"></textarea></div>
  <button class="primary" id="anSend">Send to all players</button></div>
  <div class="section-title">Sent messages</div>
  <div class="table-wrap"><table><thead><tr><th>Title</th><th>Message</th><th>Sent</th><th>Actions</th></tr></thead><tbody>
  ${rows.map(r => `<tr><td>${esc(r.title || '')}</td><td>${esc(r.body || '')}</td><td>${esc(fmtDate(r.createdAt))}</td><td><button class="danger" data-an-del="${esc(r.id)}">Delete</button></td></tr>`).join('') || '<tr><td colspan="4" class="empty">No messages yet</td></tr>'}
  </tbody></table></div>`;
  $('anSend').onclick = async () => {
    const title = $('anTitle').value.trim();
    const body = $('anBody').value.trim();
    if (!title || !body) { toast('Write a title and a message'); return; }
    if (!confirm('Send this message to ALL players?')) return;
    try {
      await addDoc(collection(db, 'announcements'), { title: title.slice(0, 60), body: body.slice(0, 300), active: true, createdAt: serverTimestamp() });
      toast('Message sent');
      render();
    } catch (e) { console.error(e); notice('Could not send: ' + (e.code || e.message)); }
  };
  document.querySelectorAll('[data-an-del]').forEach(b => b.onclick = async () => {
    if (!confirm('Delete this message for everyone?')) return;
    try { await deleteDoc(doc(db, 'announcements', b.dataset.anDel)); toast('Deleted'); render(); }
    catch (e) { console.error(e); notice('Could not delete: ' + (e.code || e.message)); }
  });
}

async function render(){if(!currentUser&&!demo)return;const title=config[activePage]?.title||({overview:'Overview',analytics:'Analytics',battles:'Battles',invites:'Invites',announce:'Notifications',guests:'Guest players',reports:'Reports'}[activePage]);$('pageTitle').textContent=title;$('crumb').textContent='WORKSPACE / '+activePage.toUpperCase();if(!demo){try{if(activePage==='overview'){await renderLiveOverview();const liveHtml=$('content').innerHTML;try{await renderOverview()}catch(e){console.error(e)}$('content').innerHTML=liveHtml+'<div class="section-title">Content tools</div>'+$('content').innerHTML;bindGo();return}if(activePage==='leaderboard')return await renderLiveLeaderboard();if(activePage==='battles')return await renderBattles();if(activePage==='invites')return await renderInvites();if(activePage==='announce')return await renderAnnounce();if(activePage==='guests')return await renderGuests();if(activePage==='reports')return await renderReports()}catch(e){console.error(e);$('content').innerHTML='<div class="empty">Could not load data.</div>';notice('Error: '+(e.code||e.message)+(String(e.code).includes('permission')?' - publish the latest firestore.rules in Firebase.':''));return}}else if(activePage==='battles'||activePage==='invites'||activePage==='announce'||activePage==='guests'||activePage==='reports'){$('content').innerHTML='<div class="empty">This page is available after signing in with Firebase.</div>';return}if(activePage==='overview')return renderOverview();if(activePage==='analytics')return renderAnalytics();if(activePage==='leaderboard'||activePage==='users'||activePage==='subscriptions'||config[activePage])return renderTable(activePage)}
async function renderOverview(){const [p,d,u,s,l]=await Promise.all(['puzzles','dailyChallenges','users','subscriptions','leaderboard'].map(getRows));const published=p.filter(x=>x.status==='PUBLISHED').length;const active=s.filter(x=>x.status==='ACTIVE').length;$('content').innerHTML=`<div class="grid">${metric('Total puzzles',p.length,'Across all puzzle modes')}${metric('Published puzzles',published,'Available to clients')}${metric('Scheduled challenges',d.length,'Daily challenge records')}${metric('Active premium',active,'Verified subscription records')}</div><div class="panel"><div class="panel-head"><h2>Content operations</h2><span class="tag green">${demo?'DEMO':'CONNECTED'}</span></div><div class="quick-grid"><div class="quick"><b>▧ Puzzle library</b><span>${p.length} puzzle records · ${published} published</span></div><div class="quick"><b>◷ Daily challenges</b><span>${d.length} scheduled challenge records</span></div><div class="quick"><b>♜ Leaderboard</b><span>${l.length} visible sample entries</span></div></div></div><div class="panel"><div class="panel-head"><h2>Admin quick actions</h2></div><div class="toolbar"><button class="primary" data-go="puzzles">Manage puzzles</button><button class="ghost" data-go="daily">Schedule daily challenge</button><button class="ghost" data-go="packs">Publish a pack</button><button class="ghost" data-go="settings">App settings</button></div><p class="muted-note">Use a reviewer workflow before publishing competitive daily content. Production leaderboard scores and subscription entitlements must be verified by trusted backend services, not edited directly from this panel.</p></div>`;bindGo()}
async function renderAnalytics(){const [p,d,u,s,l]=await Promise.all(['puzzles','dailyChallenges','users','subscriptions','leaderboard'].map(getRows));$('content').innerHTML=`<div class="grid">${metric('Registered users',u.length,'Current user records')}${metric('Premium subscriptions',s.filter(x=>x.status==='ACTIVE').length,'Active status records')}${metric('Puzzle catalogue',p.length,'All statuses')}${metric('Daily challenge records',d.length,'Scheduled/published')}</div><div class="panel"><h2>Analytics integration</h2><p>Live DAU, retention, revenue and funnel analytics are not calculated by this lightweight console. Connect Firebase Analytics / BigQuery export and populate a secured <code>adminMetrics/daily</code> aggregate from scheduled backend jobs.</p><div class="stat-line"><span>Firebase Analytics</span><span class="tag orange">Setup required</span></div><div class="stat-line"><span>Crashlytics</span><span class="tag orange">Setup required</span></div><div class="stat-line"><span>Revenue / renewal metrics</span><span class="tag orange">Play Developer API required</span></div></div>`}
async function renderTable(page){const c=config[page],rows=await getRows(c.collection);let cols=page==='puzzles'?['title','type','difficulty','status','language']:page==='daily'?['dateKey','easyPuzzleId','mediumPuzzleId','hardPuzzleId','status']:page==='packs'?['title','version','language','puzzleCount','status','isPremium']:page==='leaderboard'?['displayName','score','period','countryCode','reviewStatus']:page==='users'?['displayName','email','countryCode','status']:page==='subscriptions'?['uid','productId','basePlan','status','expiresAt']:['id','dailyQuestEnabled','leaderboardEnabled','maintenanceMode','minimumAppVersion'];
 let html=`<div class="toolbar">${c.readonly?'':`<button class="primary" id="addBtn">＋ ${c.add}</button>`}<input id="search" placeholder="Search records…"><span class="muted-note">${rows.length} records · ${demo?'demo storage':'Firestore'}</span></div><div class="table-wrap"><table><thead><tr>${cols.map(x=>`<th>${x.replace(/[A-Z]/g,' $&')}</th>`).join('')}<th>Actions</th></tr></thead><tbody>`;
 if(!rows.length)html+=`<tr><td colspan="${cols.length+1}" class="empty">No records found.</td></tr>`;
 for(const r of rows){html+=`<tr>${cols.map(k=>`<td>${k==='status'||k==='reviewStatus'?`<span class="tag ${String(r[k]).includes('PUBLISHED')||r[k]==='ACTIVE'||r[k]==='OK'?'green':String(r[k]).includes('DRAFT')||r[k]==='CANCELLED'?'orange':''}">${fmt(r[k])}</span>`:fmt(r[k])}</td>`).join('')}<td><div class="row-actions">${c.readonly?(page==='leaderboard'?`<button class="text-btn" data-flag="${esc(r.id)}">Flag</button>`:'<span class="muted-note">View only</span>'):`<button class="text-btn" data-edit="${esc(r.id)}">Edit</button><button class="text-btn danger" data-delete="${esc(r.id)}">Delete</button>`}</div></td></tr>`}
 html+='</tbody></table></div>';$('content').innerHTML=html;
 $('search')?.addEventListener('input',e=>{const q=e.target.value.toLowerCase();document.querySelectorAll('tbody tr').forEach(tr=>tr.style.display=tr.textContent.toLowerCase().includes(q)?'':'none')});
 $('addBtn')?.addEventListener('click',()=>openEditor(page,null));document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>openEditor(page,rows.find(x=>x.id===b.dataset.edit)));document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{if(confirm('Delete this record? This cannot be undone.')){await removeRow(c.collection,b.dataset.delete);toast('Record deleted');render()}});document.querySelectorAll('[data-flag]').forEach(b=>b.onclick=async()=>{if(demo){const entry=store.leaderboard.find(x=>x.id===b.dataset.flag);if(entry)entry.reviewStatus='FLAGGED';saveDemo()}else{await addDoc(collection(db,'moderationReports'),{entryId:b.dataset.flag,reason:'Admin review requested',createdAt:serverTimestamp(),status:'OPEN',reportedBy:currentUser.uid})}toast('Entry sent for moderation review');render()})
}
function bindGo(){document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go))}
function go(page){activePage=page;document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.page===page));render()}
function openEditor(page,row){const c=config[page];editContext={page,row};$('modalTitle').textContent=row?'Edit record':c.add;$('formFields').innerHTML=c.fields.map(([key,label,type,opts])=>{let value=row?.[key]??(type==='date'?new Date().toISOString().slice(0,10):'');let input=type==='textarea'?`<textarea name="${key}">${esc(value)}</textarea>`:type==='select'?`<select name="${key}">${opts.map(o=>`<option value="${o}" ${String(value)===o?'selected':''}>${o}</option>`).join('')}</select>`:`<input name="${key}" type="${type}" value="${esc(value)}" ${type==='number'?'min="0"':''}>`;return `<div class="field ${type==='textarea'?'full-span':''}"><label>${label}</label>${input}</div>`}).join('');$('modal').classList.remove('hidden')}
function closeEditor(){$('modal').classList.add('hidden');editContext=null}
$('editorForm').addEventListener('submit',async e=>{e.preventDefault();if(!editContext)return;const {page,row}=editContext,fd=new FormData(e.target),data={};for(const [k,v] of fd.entries()){const field=config[page].fields.find(x=>x[0]===k);data[k]=field?.[2]==='number'?Number(v):field?.[2]==='select'&&(v==='true'||v==='false')?v==='true':v}
 if(page==='puzzles'){try{JSON.parse(data.payload||'{}')}catch{toast('Puzzle payload must be valid JSON');return}if(data.status==='PUBLISHED'&&!data.answer){toast('Add an answer before publishing');return}}
 if(page==='daily'&&!/^\d{4}-\d{2}-\d{2}$/.test(data.dateKey)){toast('Use YYYY-MM-DD for UTC date key');return}
 await saveRow(config[page].collection,row?.id,data);closeEditor();toast('Saved successfully');render()});
$('closeModal').onclick=closeEditor;$('cancelModal').onclick=closeEditor;$('refreshBtn').onclick=()=>render();$('year').textContent=new Date().getFullYear();
$('nav').addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(b)go(b.dataset.page)});
$('demoBtn').onclick=()=>{demo=true;store=readDemo();currentUser={email:'demo@mindvexa.local'};setLoggedIn('Demo Admin','Super Admin');notice('DEMO MODE: changes are stored only in this browser. Configure Firebase and administrator roles before using real user data.');render()};
$('loginBtn').onclick=async()=>{if(!auth){showLoginError('Firebase is not configured. Use demo mode to preview the dashboard.');return}try{await signInWithEmailAndPassword(auth,$('email').value,$('password').value);showLoginError('')}catch(e){showLoginError(e.message)}};
$('logoutBtn').onclick=async()=>{if(demo){demo=false;currentUser=null;$('app').classList.add('hidden');$('login').classList.remove('hidden')}else if(auth)await signOut(auth)};
if(CONFIGURED){const s=document.createElement('script');s.type='module';s.textContent='';startFirebase()}else{$('connectionLabel').textContent='Firebase setup required'}
