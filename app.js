// HBAB Partner Network: page logic. Data lives in Supabase; privacy is enforced by the
// database rules in supabase/schema.sql, so this file only decides what to show.
// With config.js left blank, the page opens a preview with sample data (demo.js).
{
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeUrl = u => typeof u === 'string' && /^https:\/\/[^\s]+$/.test(u) ? u : '';
const FOCUS = ['Applications and resumes','Interview prep','Lab and R&D careers','Business development','Biotech consulting','Clinical and regulatory','Founding a startup','MD, PhD or grad school'];
const FILTERS = { kind: [['','All'],['Internship','Internships'],['Job','Jobs'],['Research','Research']],
                  schedule: [['','Any'],['Part-time','Part-time'],['Full-time','Full-time']],
                  mode: [['','Any'],['On-site','On-site'],['Hybrid','Hybrid'],['Remote','Remote']] };
const STATUS = [['submitted','Submitted'],['reviewing','Reviewing'],['interview','Interview'],['offer','Offer'],['not_selected','Not selected']];
const statusName = k => (STATUS.find(s => s[0] === k) || [,''])[1];
const ROLE_NAME = {student:'Student',partner:'Partner',mentor:'Mentor',board:'Board'};
const TABS = {
  student: [['jobs','Opportunities'],['mentors','Coffee chats'],['apps','My applications']],
  partner: [['jobs','Opportunities'],['post','Your postings'],['mentors','Coffee chats']],
  mentor:  [['jobs','Opportunities'],['mentors','Coffee chats']],
  board:   [['jobs','Opportunities'],['mentors','Coffee chats'],['post','Post a role'],['board','Board']]
};
const S = { sb:null, demo:false, session:null, profile:null, postings:[], mentors:[], apps:[], profiles:[], f:{kind:'',schedule:'',mode:''}, applyFor:null };

const todayStr = () => { const d = new Date(); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const parseDay = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y,m-1,d); };
const fmtDate = s => s ? parseDay(s).toLocaleDateString(undefined,{month:'short',day:'numeric'}) : '';
const fmtTs = t => t ? new Date(t).toLocaleDateString(undefined,{month:'short',day:'numeric'}) : '';
const daysLeft = s => Math.round((parseDay(s) - parseDay(todayStr())) / 864e5);
const isOpen = p => p.status !== 'closed' && (!p.deadline || p.deadline >= todayStr());
const initials = s => String(s || '?').trim().split(/\s+/).slice(0,2).map(w => w[0]).join('').toUpperCase();
const hue = s => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
const avatar = (name, cls='') => `<span class="av ${cls}" style="--h:${hue(name)}" aria-hidden="true">${esc(initials(name))}</span>`;
const banner = (text, warn) => { $('#banner').innerHTML = text ? `<div class="note${warn?' warn':''}">${esc(text)}</div>` : ''; };
const setMsg = (el, text, err) => { el.textContent = text; el.className = 'msg' + (err ? ' err' : ''); };
const friendly = e => { const m = (e && e.message) || ''; if (/row-level security|violates/i.test(m)) return "You don't have access to do that. If you think you should, ask the HBAB board."; if (/duplicate key/i.test(m)) return 'You have already applied to this one.'; return m || 'Something went wrong. Please try again.'; };
const greet = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; };

// ---------- helix drawing for the hero ----------
function helix(){
  const W = 560, H = 420, n = 15, parts = [];
  for (let i = 0; i <= n; i++) {
    const y = 20 + i * (H - 40) / n, t = i / n * Math.PI * 2.4, a = Math.sin(t), x1 = 300 + a * 120, x2 = 300 - a * 120, depth = Math.cos(t);
    parts.push(`<line x1="${x1.toFixed(1)}" y1="${y.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y.toFixed(1)}" stroke="rgba(255,255,255,${(.12 + .1 * Math.abs(a)).toFixed(2)})" stroke-width="3" stroke-linecap="round"/>`);
    parts.push(`<circle cx="${x1.toFixed(1)}" cy="${y.toFixed(1)}" r="${(7 + 3 * depth).toFixed(1)}" fill="#fdb515" opacity="${(.55 + .45 * (depth + 1) / 2).toFixed(2)}"/>`);
    parts.push(`<circle cx="${x2.toFixed(1)}" cy="${y.toFixed(1)}" r="${(7 - 3 * depth).toFixed(1)}" fill="#ffffff" opacity="${(.35 + .5 * (1 - depth) / 2).toFixed(2)}"/>`);
  }
  return `<svg class="helix" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${parts.join('')}</svg>`;
}

function renderHero(){
  const h = $('#hero');
  if (!S.session) {
    h.className = 'hero';
    h.innerHTML = `${helix()}<div class="wrap hero-in"><div><h1>Biotech roles and mentors, just for HBAB</h1>
      <p class="lede">Jobs, internships and research positions from our partner companies, plus 20-minute coffee chats with people already working in biotech.</p></div>
      <form id="signinForm" class="signin-card form" style="margin:0">
        <div><h2>Sign in or join</h2><p class="muted small">We email you a sign-in link, so there's no password.</p></div>
        <label>Email<input name="email" type="email" required autocomplete="email" placeholder="you@berkeley.edu"></label>
        <label>I'm joining as<select name="role"><option value="student">An HBAB student</option><option value="partner">A partner company</option><option value="mentor">A biotech mentor</option></select></label>
        <div class="two"><label>Name<input name="full_name" maxlength="80" autocomplete="name"></label><label>School or company<input name="org" maxlength="80"></label></div>
        <button class="btn pri block" type="submit" id="signinBtn">Email me a sign-in link</button>
        <div class="msg" id="signinMsg" aria-live="polite"></div>
      </form></div>`;
    return;
  }
  const p = S.profile, ok = p && p.status === 'approved';
  const first = (p?.full_name || '').split(' ')[0];
  const open = S.postings.filter(isOpen).length, mentors = S.mentors.filter(m => m.active).length;
  const sub = !ok ? 'Your account is almost ready.' : p.role === 'partner' ? 'Post roles and review the HBAB students who apply.' : p.role === 'mentor' ? 'Keep your booking link current so students can find time with you.' : p.role === 'board' ? 'Here is what is happening across the network.' : 'New roles from HBAB partners, and mentors ready to help.';
  h.className = 'hero compact';
  h.innerHTML = `${helix()}<div class="wrap hero-in"><div><h1>${esc(greet())}${first ? ', ' + esc(first) : ''}</h1><p class="lede">${esc(sub)}</p>
    ${ok ? `<div class="kpis"><div class="kpi"><b>${open}</b><span>open roles</span></div><div class="kpi"><b>${mentors}</b><span>mentors</span></div>${p.role === 'student' ? `<div class="kpi"><b>${S.apps.filter(a => a.student_id === S.session.user.id).length}</b><span>applications</span></div>` : ''}</div>` : ''}</div></div>`;
}

// ---------- routing ----------
function allowedTabs(){ const p = S.profile; return p && p.status === 'approved' ? TABS[p.role] || [] : []; }
function route(){
  const views = ['signin','wait','jobs','mentors','post','apps','board'];
  let v;
  if (!S.session) v = 'signin';
  else if (!S.profile || S.profile.status !== 'approved') v = 'wait';
  else { const tabs = allowedTabs(); v = (location.hash||'').slice(1); if (!tabs.some(t => t[0] === v)) v = tabs[0][0]; }
  for (const x of views) $('#v-'+x).hidden = x !== v;
  $('#tabs').innerHTML = allowedTabs().map(([t,l]) => `<a class="tab" href="#${t}"${t===v?' aria-current="page"':''}>${l}</a>`).join('');
  if (v === 'board') loadBoard();
}
addEventListener('hashchange', route);

function renderWho(){
  const p = S.profile;
  $('#who').innerHTML = S.session ? `<div class="me">${avatar(p?.full_name || S.session.user.email, 'round')}<div>${esc(p?.full_name || S.session.user.email)}${p ? `<small>${esc(ROLE_NAME[p.role])}${p.org ? ' · ' + esc(p.org) : ''}</small>` : ''}</div></div><button class="btn sm" id="signOut" type="button">Sign out</button>` : '';
  const b = $('#signOut'); if (b) b.onclick = async () => { await S.sb.auth.signOut(); location.hash = ''; };
}

// ---------- sign in ----------
$('#hero').addEventListener('submit', async e => {
  if (e.target.id !== 'signinForm') return;
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target)), m = $('#signinMsg');
  if (!S.sb) return setMsg(m, 'The site is not connected to its database yet.', true);
  $('#signinBtn').disabled = true; setMsg(m, 'Sending...');
  const { error } = await S.sb.auth.signInWithOtp({ email: v.email.trim(), options: {
    emailRedirectTo: location.origin + location.pathname,
    data: { role: v.role, full_name: v.full_name.trim(), org: v.org.trim() } } });
  $('#signinBtn').disabled = false;
  if (error) setMsg(m, friendly(error), true);
  else setMsg(m, S.demo ? 'In the real site, a sign-in link would now be on its way.' : 'Check your email for a sign-in link. It may take a minute.');
});

function renderWait(){
  const p = S.profile;
  $('#waitText').textContent = !p ? 'Setting up your account...'
    : p.status === 'rejected' ? 'Your account was not approved. If you think this is a mistake, contact HBAB through the main site.'
    : p.role === 'student' ? 'Your account is waiting for HBAB board approval. Signing in with your berkeley.edu email gets you in right away.'
    : 'Thanks for joining. The HBAB board approves partner and mentor accounts, and you will be able to use the network once that is done.';
}

// ---------- data ----------
async function loadProfile(){
  for (let i = 0; i < 4; i++) {
    const { data } = await S.sb.from('profiles').select('*').eq('id', S.session.user.id).maybeSingle();
    if (data) { S.profile = data; return; }
    await new Promise(r => setTimeout(r, 800));
  }
  S.profile = null;
}
async function loadAll(){
  if (!S.profile || S.profile.status !== 'approved') return;
  const [p, m, a] = await Promise.all([
    S.sb.from('postings').select('*').order('created_at', {ascending:false}),
    S.sb.from('mentors').select('*').order('name'),
    S.sb.from('applications').select('*').order('created_at', {ascending:false})
  ]);
  if (p.error || m.error || a.error) banner('Part of the network could not load. Refresh the page to try again.', true); else banner('');
  S.postings = p.data || []; S.mentors = m.data || []; S.apps = a.data || [];
  renderAll();
}
function renderAll(){ renderHero(); renderPosts(); renderMentors(); renderMyPosts(); renderMyApps(); if (S.profile?.role === 'board' && !$('#v-board').hidden) renderBoard(); }

// ---------- opportunities ----------
for (const [key, id] of [['kind','#kindChips'],['schedule','#schedChips'],['mode','#modeChips']]) {
  $(id).innerHTML = FILTERS[key].map(([v,l]) => `<button type="button" class="chip" data-v="${v}" aria-pressed="${v===''}">${l}</button>`).join('');
  $(id).addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; S.f[key] = b.dataset.v; for (const c of $(id).querySelectorAll('.chip')) c.setAttribute('aria-pressed', c === b); renderPosts(); });
}
$('#q').addEventListener('input', renderPosts);
$('#clearFilters').onclick = () => { S.f = {kind:'',schedule:'',mode:''}; $('#q').value = ''; for (const c of document.querySelectorAll('.filters .chip')) c.setAttribute('aria-pressed', c.dataset.v === ''); renderPosts(); };

function dueLabel(p){
  if (!p.deadline) return '<span class="due">Rolling deadline</span>';
  const d = daysLeft(p.deadline);
  return `<span class="due${d <= 7 ? ' soon' : ''}">${d === 0 ? 'Closes today' : d <= 7 ? `Closes in ${d} day${d === 1 ? '' : 's'}` : 'Apply by ' + esc(fmtDate(p.deadline))}</span>`;
}
function renderPosts(){
  const q = $('#q').value.trim().toLowerCase(), f = S.f;
  const isStudent = S.profile?.role === 'student';
  const applied = new Map(S.apps.filter(a => a.student_id === S.session?.user.id).map(a => [a.posting_id, a]));
  const open = S.postings.filter(isOpen);
  const list = open.filter(p => (!f.kind || p.kind === f.kind) && (!f.schedule || p.schedule === f.schedule) && (!f.mode || p.mode === f.mode)
    && (!q || [p.company,p.title,p.description,p.requirements,p.location].join(' ').toLowerCase().includes(q)));
  $('#resultCount').textContent = open.length ? `${list.length} of ${open.length} open role${open.length === 1 ? '' : 's'}` : '';
  if (!list.length) { $('#postList').innerHTML = `<div class="empty">${open.length ? 'Nothing matches these filters. Try clearing them.' : 'No openings yet. New roles from HBAB partners will show up here.'}</div>`; return; }
  $('#postList').innerHTML = list.map(p => { const portal = safeUrl(p.portal_url), a = applied.get(p.id);
    const action = !isStudent ? '' : a ? `<span class="pill ok">Applied ${esc(fmtTs(a.created_at))}</span>` : `<button class="btn pri sm" type="button" data-apply="${esc(p.id)}">Apply</button>`;
    return `<article class="role">
      <div class="role-top">${avatar(p.company)}<div class="who-co"><div class="co">${esc(p.company)}</div><div class="loc">${esc(p.location || 'Location flexible')}</div></div><span class="kind ${esc(p.kind)}">${esc(p.kind)}</span></div>
      <h3>${esc(p.title)}</h3>
      <div class="pills"><span class="pill">${esc(p.schedule)}</span><span class="pill">${esc(p.mode)}</span>${p.pay ? `<span class="pill">${esc(p.pay)}</span>` : ''}</div>
      <details><summary>About the role</summary><p class="desc">${esc(p.description)}</p>${p.requirements ? `<p class="desc"><b>Who should apply:</b> ${esc(p.requirements)}</p>` : ''}</details>
      <div class="role-foot">${dueLabel(p)}<div class="row">${portal ? `<a class="btn sm" href="${esc(portal)}" target="_blank" rel="noopener">Company site</a>` : ''}${action}</div></div></article>`; }).join('');
}
$('#postList').addEventListener('click', e => { const b = e.target.closest('[data-apply]'); if (b) openApply(b.dataset.apply); });

// ---------- applying ----------
function openApply(pid){
  const p = S.postings.find(x => x.id === pid); if (!p) return; S.applyFor = pid;
  $('#applyCo').textContent = p.company; $('#applyTitle').textContent = p.title;
  const f = $('#applyForm'), last = S.apps.find(a => a.student_id === S.session.user.id) || {};
  f.elements.full_name.value = last.full_name || S.profile.full_name || '';
  f.elements.email.value = last.email || S.session.user.email || '';
  for (const k of ['year','major','resume_url','linkedin_url']) if (last[k]) f.elements[k].value = last[k];
  f.elements.why.value = ''; setMsg($('#applyMsg'), '');
  $('#applyDlg').showModal();
}
for (const id of ['#applyCancel','#applyX']) $(id).onclick = () => $('#applyDlg').close();
$('#applyForm').addEventListener('submit', async e => {
  e.preventDefault();
  const v = Object.fromEntries(new FormData(e.target)), m = $('#applyMsg'), p = S.postings.find(x => x.id === S.applyFor);
  $('#applySubmit').disabled = true; setMsg(m, 'Sending...');
  const { error } = await S.sb.from('applications').insert({ posting_id: S.applyFor, full_name: v.full_name.trim(), email: v.email.trim(), year: v.year,
    major: v.major.trim(), resume_url: v.resume_url.trim(), linkedin_url: v.linkedin_url.trim() || null, why: v.why.trim() });
  $('#applySubmit').disabled = false;
  if (error) return setMsg(m, friendly(error), true);
  setMsg(m, 'Application sent.' + (p && safeUrl(p.portal_url) ? ' This company also has its own site, so apply there too.' : ''));
  await loadAll(); setTimeout(() => $('#applyDlg').close(), 1800);
});

function renderMyApps(){
  const mine = S.apps.filter(a => a.student_id === S.session?.user.id);
  if (!mine.length) { $('#myApps').innerHTML = '<div class="empty">You haven\'t applied to anything yet. Browse <a href="#jobs">Opportunities</a>.</div>'; return; }
  $('#myApps').innerHTML = mine.map(a => { const p = S.postings.find(x => x.id === a.posting_id) || {}; const portal = safeUrl(p.portal_url);
    return `<div class="post-card"><div class="head"><div class="role-top">${avatar(p.company)}<div><div class="co">${esc(p.company || 'Posting removed')}</div><h3>${esc(p.title || '')}</h3></div></div><span class="status ${esc(a.status)}">${esc(statusName(a.status))}</span></div>
    <div class="row" style="justify-content:space-between"><span class="due">Sent ${esc(fmtTs(a.created_at))}${p.id && !isOpen(p) ? ' · role now closed' : ''}</span><div class="row">${portal ? `<a class="btn sm" href="${esc(portal)}" target="_blank" rel="noopener">Company site</a>` : ''}<button class="btn sm ghost danger" type="button" data-withdraw="${esc(a.id)}">Withdraw</button></div></div></div>`; }).join('');
}
$('#myApps').addEventListener('click', async e => {
  const b = e.target.closest('[data-withdraw]'); if (!b) return;
  if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to withdraw'; return; }
  b.disabled = true; const { error } = await S.sb.from('applications').delete().eq('id', b.dataset.withdraw);
  if (error) { b.disabled = false; b.textContent = 'Could not withdraw'; } else loadAll();
});

// ---------- partner postings ----------
const POST_FIELDS = ['company','title','kind','schedule','location','mode','pay','deadline','description','requirements','portal_url'];
function resetPostForm(){ const f = $('#postForm'); f.reset(); f.elements.id.value = ''; $('#postSubmit').textContent = 'Post opportunity'; $('#postHeading').textContent = 'Post an opportunity'; if (S.profile?.org && S.profile.role === 'partner') f.elements.company.value = S.profile.org; }
$('#postForm').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, v = Object.fromEntries(new FormData(f)), m = $('#postMsg');
  const row = {}; for (const k of POST_FIELDS) row[k] = (v[k] || '').trim();
  row.deadline = row.deadline || null; row.portal_url = row.portal_url || null; row.updated_at = new Date().toISOString();
  $('#postSubmit').disabled = true; setMsg(m, 'Saving...');
  const { error } = v.id ? await S.sb.from('postings').update(row).eq('id', v.id) : await S.sb.from('postings').insert(row);
  $('#postSubmit').disabled = false;
  if (error) return setMsg(m, friendly(error), true);
  setMsg(m, v.id ? 'Changes saved.' : 'Posted. HBAB students can see it now.');
  resetPostForm(); loadAll();
});
$('#postReset').addEventListener('click', e => { e.preventDefault(); resetPostForm(); setMsg($('#postMsg'), ''); });

function applicantTable(rows){
  if (!rows.length) return '<p class="muted small">No applications yet.</p>';
  return `<div class="scroll"><table><thead><tr><th>Applicant</th><th>Year and major</th><th>Links</th><th>Why this role</th><th>Status</th></tr></thead><tbody>${rows.map(a => `<tr>
    <td><b>${esc(a.full_name)}</b><br><small>${esc(a.email)}</small><br><small>${esc(fmtTs(a.created_at))}</small></td><td>${esc(a.year)}<br>${esc(a.major)}</td>
    <td>${safeUrl(a.resume_url) ? `<a href="${esc(a.resume_url)}" target="_blank" rel="noopener">Resume</a>` : ''}${safeUrl(a.linkedin_url) ? `<br><a href="${esc(a.linkedin_url)}" target="_blank" rel="noopener">LinkedIn</a>` : ''}</td>
    <td style="min-width:220px">${esc(a.why)}</td>
    <td><select data-status="${esc(a.id)}" aria-label="Status for ${esc(a.full_name)}">${STATUS.map(([k,l]) => `<option value="${k}"${a.status===k?' selected':''}>${l}</option>`).join('')}</select></td></tr>`).join('')}</tbody></table></div>`;
}
function postingCard(p, rows, board){
  return `<div class="post-card"><div class="head"><div class="role-top">${avatar(p.company)}<div><div class="co">${esc(p.company)}</div><h3>${esc(p.title)}</h3></div></div><span class="count">${rows.length} applied</span></div>
    <div class="pills"><span class="pill${isOpen(p) ? ' ok' : ''}">${isOpen(p) ? 'Open' : 'Closed'}</span><span class="pill">${esc(p.kind)}</span><span class="pill">${esc(p.schedule)}</span><span class="pill">${p.deadline ? 'Apply by ' + esc(fmtDate(p.deadline)) : 'Rolling'}</span></div>
    ${applicantTable(rows)}
    <div class="row">${board ? '' : `<button class="btn sm" type="button" data-edit="${esc(p.id)}">Edit</button>`}<button class="btn sm" type="button" data-toggle="${esc(p.id)}">${p.status === 'closed' ? 'Reopen' : 'Close'}</button>${rows.length ? `<button class="btn sm" type="button" data-csv="${esc(p.id)}">Download applicants</button>` : ''}<button class="btn sm ghost danger" type="button" data-del="${esc(p.id)}">${board ? 'Remove posting' : 'Delete'}</button></div></div>`;
}
function renderMyPosts(){
  const me = S.session?.user.id, mine = S.postings.filter(p => p.created_by === me);
  if (S.profile?.role === 'partner' && S.profile.org && !$('#postForm').elements.company.value) $('#postForm').elements.company.value = S.profile.org;
  $('#myPosts').innerHTML = mine.length ? mine.map(p => postingCard(p, S.apps.filter(a => a.posting_id === p.id), false)).join('') : '<div class="empty">Your postings and their applicants will show up here.</div>';
}
async function postAction(e){
  const sel = e.target.closest('[data-status]');
  if (sel && e.type === 'change') { sel.disabled = true; const { error } = await S.sb.from('applications').update({ status: sel.value }).eq('id', sel.dataset.status); sel.disabled = false; if (error) banner(friendly(error), true); else { const a = S.apps.find(x => x.id === sel.dataset.status); if (a) a.status = sel.value; } return; }
  if (e.type !== 'click') return;
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.csv) return downloadCsv(b.dataset.csv);
  if (b.dataset.edit) { const p = S.postings.find(x => x.id === b.dataset.edit), f = $('#postForm'); for (const k of POST_FIELDS) f.elements[k].value = p[k] || ''; f.elements.id.value = p.id; $('#postSubmit').textContent = 'Save changes'; $('#postHeading').textContent = 'Edit posting'; f.scrollIntoView({behavior:'smooth', block:'start'}); return; }
  if (b.dataset.toggle) { const p = S.postings.find(x => x.id === b.dataset.toggle); b.disabled = true; const { error } = await S.sb.from('postings').update({ status: p.status === 'closed' ? 'open' : 'closed', updated_at: new Date().toISOString() }).eq('id', p.id); if (error) { b.disabled = false; banner(friendly(error), true); } else loadAll(); return; }
  if (b.dataset.del) { if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to delete'; return; } b.disabled = true; const { error } = await S.sb.from('postings').delete().eq('id', b.dataset.del); if (error) { b.disabled = false; banner(friendly(error), true); } else loadAll(); }
}
for (const id of ['#myPosts','#boardApps']) { $(id).addEventListener('click', postAction); $(id).addEventListener('change', postAction); }
function downloadCsv(pid){
  const p = S.postings.find(x => x.id === pid) || {}, q = v => '"' + String(v ?? '').replace(/"/g,'""') + '"';
  const rows = S.apps.filter(a => a.posting_id === pid);
  const csv = [['Name','Email','Year','Major','Resume','LinkedIn','Why this role','Status','Applied']].concat(rows.map(a => [a.full_name,a.email,a.year,a.major,a.resume_url,a.linkedin_url,a.why,statusName(a.status),fmtTs(a.created_at)])).map(r => r.map(q).join(',')).join('\n');
  const url = URL.createObjectURL(new Blob([csv], {type:'text/csv'})), link = document.createElement('a');
  link.href = url; link.download = `${(p.company||'company')}-${(p.title||'role')}-applicants.csv`.replace(/[^\w.-]+/g,'-'); link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---------- mentors ----------
$('#focusChecks').innerHTML = FOCUS.map(f => `<label><input type="checkbox" name="focus" value="${esc(f)}">${esc(f)}</label>`).join('');
$('#focusFilter').innerHTML += FOCUS.map(f => `<option>${esc(f)}</option>`).join('');
$('#focusFilter').addEventListener('input', renderMentors);
let mentorFilled = false;
function renderMentors(){
  const ff = $('#focusFilter').value, me = S.session?.user.id;
  const list = S.mentors.filter(m => m.active && safeUrl(m.booking_url) && (!ff || (m.focus || []).includes(ff)));
  $('#mentorList').innerHTML = list.length ? list.map(m => `<article class="mentor"><div class="mentor-top">${avatar(m.name, 'round lg')}<div><h3>${esc(m.name)}</h3><div class="title">${esc(m.title)} at ${esc(m.company)}</div></div></div>
    ${m.bio ? `<p class="bio">${esc(m.bio)}</p>` : ''}${(m.focus || []).length ? `<div class="pills">${m.focus.map(f => `<span class="pill">${esc(f)}</span>`).join('')}</div>` : ''}${m.availability ? `<p class="free">Usually free ${esc(m.availability)}</p>` : ''}
    <a class="btn pri block" href="${esc(safeUrl(m.booking_url))}" target="_blank" rel="noopener">Book 20 minutes</a></article>`).join('')
    : `<div class="empty">${S.mentors.length ? 'No mentors with this focus yet.' : 'No mentors yet. Mentors from partner companies will show up here.'}</div>`;
  const canMentor = ['mentor','board'].includes(S.profile?.role);
  $('#mentorSide').hidden = !canMentor;
  const mine = S.mentors.find(m => m.id === me); $('#mentorDelete').hidden = !mine;
  if (canMentor && !mentorFilled) { mentorFilled = true; const f = $('#mentorForm');
    if (mine) { for (const k of ['name','company','title','bio','booking_url','availability']) f.elements[k].value = mine[k] || ''; f.elements.active.checked = mine.active; for (const c of f.querySelectorAll('[name=focus]')) c.checked = (mine.focus || []).includes(c.value); }
    else { f.elements.name.value = S.profile.full_name || ''; f.elements.company.value = S.profile.org || ''; } }
}
$('#mentorForm').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, fd = new FormData(f), m = $('#mentorMsg');
  const row = { id: S.session.user.id, name: fd.get('name').trim(), company: fd.get('company').trim(), title: fd.get('title').trim(), bio: fd.get('bio').trim(),
    booking_url: fd.get('booking_url').trim(), availability: fd.get('availability').trim(), focus: fd.getAll('focus'), active: f.elements.active.checked, updated_at: new Date().toISOString() };
  setMsg(m, 'Saving...');
  const { error } = await S.sb.from('mentors').upsert(row);
  if (error) return setMsg(m, friendly(error), true);
  setMsg(m, row.active ? 'Saved. Students can book you now.' : 'Saved. You are hidden from students.'); loadAll();
});
$('#mentorDelete').addEventListener('click', async e => {
  const b = e.target; if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Tap again to remove'; return; }
  const { error } = await S.sb.from('mentors').delete().eq('id', S.session.user.id);
  b.dataset.sure = ''; b.textContent = 'Remove my profile';
  if (!error) { $('#mentorForm').reset(); mentorFilled = false; loadAll(); }
});

// ---------- board ----------
async function loadBoard(){
  if (S.profile?.role !== 'board') return;
  const { data, error } = await S.sb.from('profiles').select('*').order('created_at', {ascending:false});
  if (error) return banner(friendly(error), true);
  S.profiles = data || []; renderBoard();
}
$('#boardRefresh').onclick = () => { loadAll(); loadBoard(); };
function renderBoard(){
  const pend = S.profiles.filter(p => p.status === 'pending'), appr = S.profiles.filter(p => p.status === 'approved');
  $('#stats').innerHTML = [[S.postings.filter(isOpen).length,'open roles'],[S.apps.length,'applications'],[appr.filter(p => p.role==='partner').length,'partner accounts'],[S.mentors.filter(m => m.active).length,'active mentors'],[pend.length,'waiting for approval', pend.length > 0]]
    .map(([n,l,alert]) => `<div class="stat${alert ? ' alert' : ''}"><b>${n}</b><span>${l}</span></div>`).join('');
  $('#pending').innerHTML = pend.length ? pend.map(p => `<div class="person">${avatar(p.full_name || p.email, 'round')}<div class="info"><b>${esc(p.full_name || p.email)}</b><span>${esc(ROLE_NAME[p.role])}${p.org ? ' · ' + esc(p.org) : ''} · ${esc(p.email)}</span></div>
    <div class="row"><button class="btn sm pri" type="button" data-approve="${esc(p.id)}">Approve</button><button class="btn sm ghost danger" type="button" data-reject="${esc(p.id)}">Decline</button></div></div>`).join('')
    : '<div class="empty">Nobody is waiting for approval.</div>';
  $('#members').innerHTML = `<thead><tr><th>Member</th><th>Organization</th><th>Role</th><th>Access</th></tr></thead><tbody>${S.profiles.map(p => `<tr><td><b>${esc(p.full_name || '(no name)')}</b><br><small>${esc(p.email)}</small></td><td>${esc(p.org)}</td>
    <td><select data-role="${esc(p.id)}" aria-label="Role for ${esc(p.email)}">${Object.entries(ROLE_NAME).map(([k,l]) => `<option value="${k}"${p.role===k?' selected':''}>${l}</option>`).join('')}</select></td>
    <td><select data-access="${esc(p.id)}" aria-label="Access for ${esc(p.email)}">${[['approved','Approved'],['pending','Waiting'],['rejected','Declined']].map(([k,l]) => `<option value="${k}"${p.status===k?' selected':''}>${l}</option>`).join('')}</select></td></tr>`).join('')}</tbody>`;
  $('#boardApps').innerHTML = S.postings.length ? S.postings.map(p => postingCard(p, S.apps.filter(a => a.posting_id === p.id), true)).join('') : '<div class="empty">No postings yet.</div>';
}
async function setProfile(id, patch){ const { error } = await S.sb.from('profiles').update(patch).eq('id', id); if (error) banner(friendly(error), true); loadBoard(); }
$('#pending').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; b.disabled = true; if (b.dataset.approve) setProfile(b.dataset.approve, {status:'approved'}); if (b.dataset.reject) setProfile(b.dataset.reject, {status:'rejected'}); });
$('#members').addEventListener('change', e => { const s = e.target; if (s.dataset.role) setProfile(s.dataset.role, {role: s.value}); if (s.dataset.access) setProfile(s.dataset.access, {status: s.value}); });

// ---------- start ----------
async function onSession(session){
  S.session = session; S.profile = null; mentorFilled = false;
  if (session) { await loadProfile(); renderWait(); await loadAll(); resetPostForm(); }
  renderWho(); renderHero(); route();
}
function startWith(client){
  S.sb = client;
  let last;
  S.sb.auth.onAuthStateChange((evt, session) => {
    const id = session?.user.id || null;
    if (id === last && evt !== 'SIGNED_OUT') return; last = id;
    setTimeout(() => onSession(session), 0); // never await Supabase calls inside this callback
  });
}
const cfg = window.HBAB_CONFIG || {};
if (window.supabase && cfg.supabaseUrl && cfg.supabaseAnonKey) {
  startWith(window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey));
} else {
  // Preview mode: sample data in this browser only, nothing is saved anywhere.
  S.demo = true;
  const go = () => {
    const D = window.HBAB_DEMO; if (!D) { renderHero(); route(); return banner('This site is not connected to its database yet. Add the Supabase address and key to config.js.', true); }
    const roles = [['student','Student'],['partner','Partner'],['mentor','Mentor'],['board','Board'],['pending','Waiting for approval'],['none','Signed out']];
    const bar = $('#demoBar'); let current = 'student';
    const paint = () => { bar.innerHTML = `<div class="demo"><div class="wrap"><b>Preview with sample data.</b><span>See it as:</span>${roles.map(([k,l]) => `<button type="button" data-as="${k}" aria-pressed="${k===current}">${l}</button>`).join('')}</div></div>`; };
    bar.addEventListener('click', e => { const b = e.target.closest('[data-as]'); if (!b) return; current = b.dataset.as; paint(); location.hash = ''; const c = D.client(current); S.sb = c; onSession(c._session); });
    paint(); const c = D.client(current); S.sb = c; onSession(c._session);
  };
  const s = document.createElement('script'); s.src = 'demo.js'; s.onload = go; s.onerror = go; document.body.appendChild(s);
}
}
