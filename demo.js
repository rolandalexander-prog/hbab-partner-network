// Preview only. app.js loads this file when config.js is blank, so anyone can see the
// site with made-up sample data. Nothing here is saved, and every company and person is fictional.
(() => {
const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0'); };
const ago = n => new Date(Date.now() - n * 864e5).toISOString();
const seed = () => ({
  profiles: [
    {id:'u-student', email:'maya.sample@berkeley.edu', full_name:'Maya Chen', role:'student', org:'UC Berkeley', status:'approved', created_at:ago(30)},
    {id:'u-partner', email:'talent@northbay.example', full_name:'Jordan Reyes', role:'partner', org:'Northbay Biologics', status:'approved', created_at:ago(25)},
    {id:'u-mentor', email:'priya@helixa.example', full_name:'Priya Natarajan', role:'mentor', org:'Helixa Therapeutics', status:'approved', created_at:ago(20)},
    {id:'u-board', email:'board.sample@berkeley.edu', full_name:'Alex Park', role:'board', org:'HBAB', status:'approved', created_at:ago(60)},
    {id:'u-partner2', email:'people@cellsight.example', full_name:'Sam Okafor', role:'partner', org:'CellSight Diagnostics', status:'approved', created_at:ago(18)},
    {id:'u-pending', email:'lena@verdant.example', full_name:'Lena Ortiz', role:'partner', org:'Verdant Genomics', status:'pending', created_at:ago(1)},
    {id:'u-pending2', email:'omar@quill.example', full_name:'Omar Haddad', role:'mentor', org:'Quill Medtech', status:'pending', created_at:ago(2)},
    {id:'u-student2', email:'diego.sample@berkeley.edu', full_name:'Diego Alvarez', role:'student', org:'UC Berkeley', status:'approved', created_at:ago(15)}
  ],
  postings: [
    {id:'p1', created_by:'u-partner', company:'Northbay Biologics', title:'Process Development Intern', kind:'Internship', schedule:'Part-time', location:'Emeryville, CA', mode:'Hybrid', pay:'$28/hr', deadline:day(5),
     description:'Work with the upstream team on cell culture runs, track results and help write up experiment summaries. About 15 hours a week during the spring semester.', requirements:'MCB, BioE or ChemE majors with some wet lab time.', portal_url:'https://example.com/northbay/process-intern', status:'open', created_at:ago(3)},
    {id:'p2', created_by:'u-partner2', company:'CellSight Diagnostics', title:'Business Development Analyst', kind:'Job', schedule:'Full-time', location:'South San Francisco, CA', mode:'On-site', pay:'$85k to $95k', deadline:day(28),
     description:'Size markets for new diagnostic tests, build partner pipelines and prepare decks for leadership.', requirements:'Graduating seniors with strong Excel and an interest in healthcare business.', portal_url:'', status:'open', created_at:ago(6)},
    {id:'p3', created_by:'u-board', company:'Helixa Therapeutics', title:'Undergraduate Research Assistant, Gene Editing', kind:'Research', schedule:'Part-time', location:'Berkeley, CA', mode:'On-site', pay:'Unit credit or stipend', deadline:null,
     description:'Help a small team run CRISPR screens and keep the lab notebook organized. Training provided.', requirements:'At least one lab course. Freshmen and sophomores welcome.', portal_url:'', status:'open', created_at:ago(9)},
    {id:'p4', created_by:'u-partner', company:'Northbay Biologics', title:'Regulatory Affairs Intern', kind:'Internship', schedule:'Full-time', location:'Remote (US)', mode:'Remote', pay:'$30/hr', deadline:day(45),
     description:'Summer internship supporting FDA submissions: organizing documents, tracking guidance updates and drafting summaries.', requirements:'Strong writers from any major.', portal_url:'https://example.com/northbay/regulatory', status:'open', created_at:ago(1)},
    {id:'p5', created_by:'u-partner2', company:'CellSight Diagnostics', title:'Data Science Intern', kind:'Internship', schedule:'Part-time', location:'Remote', mode:'Remote', pay:'$32/hr', deadline:day(14),
     description:'Clean and analyze assay data with Python and help build dashboards for the lab team.', requirements:'Python and some statistics.', portal_url:'', status:'open', created_at:ago(4)}
  ],
  applications: [
    {id:'a1', posting_id:'p1', student_id:'u-student', full_name:'Maya Chen', email:'maya.sample@berkeley.edu', year:'Third year', major:'Molecular and Cell Biology', resume_url:'https://example.com/resume-maya', linkedin_url:null, why:'I spent last summer running cell culture in a campus lab and want to see how that work scales in industry.', status:'interview', created_at:ago(2)},
    {id:'a2', posting_id:'p2', student_id:'u-student', full_name:'Maya Chen', email:'maya.sample@berkeley.edu', year:'Third year', major:'Molecular and Cell Biology', resume_url:'https://example.com/resume-maya', linkedin_url:null, why:'I lead outreach for HBAB and want to move toward the business side of diagnostics.', status:'submitted', created_at:ago(1)},
    {id:'a3', posting_id:'p1', student_id:'u-student2', full_name:'Diego Alvarez', email:'diego.sample@berkeley.edu', year:'Second year', major:'Bioengineering', resume_url:'https://example.com/resume-diego', linkedin_url:'https://example.com/in/diego', why:'Bioprocess is exactly what I want to specialize in, and Emeryville is a short ride from campus.', status:'reviewing', created_at:ago(2)}
  ],
  mentors: [
    {id:'u-mentor', name:'Priya Natarajan', company:'Helixa Therapeutics', title:'Senior Scientist', focus:['Lab and R&D careers','MD, PhD or grad school','Interview prep'], bio:'Went from a Berkeley MCB degree to a PhD and then into gene editing. Happy to talk through grad school versus industry.', booking_url:'https://example.com/book/priya', availability:'Tuesday and Thursday afternoons', active:true},
    {id:'m2', name:'Marcus Bell', company:'CellSight Diagnostics', title:'Director of Business Development', focus:['Business development','Biotech consulting','Applications and resumes'], bio:'Former life sciences consultant. I review a lot of resumes and can tell you what stands out.', booking_url:'https://example.com/book/marcus', availability:'Friday mornings', active:true},
    {id:'m3', name:'Rachel Kim', company:'Northbay Biologics', title:'Regulatory Affairs Manager', focus:['Clinical and regulatory','Applications and resumes'], bio:'I help teams get products through the FDA and love explaining how regulatory careers start.', booking_url:'https://example.com/book/rachel', availability:'Monday evenings', active:true},
    {id:'m4', name:'Tom Alvarez', company:'Founder, Quill Medtech', title:'CEO', focus:['Founding a startup','Business development'], bio:'Started a medtech company out of a class project. Ask me anything about fundraising or first hires.', booking_url:'https://example.com/book/tom', availability:'Wednesday lunch', active:true}
  ]
});
let db = seed();
function client(role){
  const uid = 'u-' + role;
  if (role === 'pending') { const p = db.profiles.find(x => x.id === uid); if (p) p.status = 'pending'; }
  const session = role === 'none' ? null : { user: { id: uid, email: (db.profiles.find(p => p.id === uid) || {}).email || role + '@example.com' } };
  const query = t => {
    const f = []; let op = 'select', payload = null, single = false;
    const api = {
      select(){ return api }, order(){ return api }, eq(k,v){ f.push([k,v]); return api }, maybeSingle(){ single = true; return api },
      insert(p){ op = 'insert'; payload = p; return api }, update(p){ op = 'update'; payload = p; return api }, delete(){ op = 'delete'; return api }, upsert(p){ op = 'upsert'; payload = p; return api },
      then(res, rej){
        const match = r => f.every(([k,v]) => r[k] === v); let out = { data: null, error: null };
        if (op === 'select') { const r = db[t].filter(match); out.data = single ? (r[0] || null) : r.slice(); }
        if (op === 'insert') {
          if (t === 'applications' && db.applications.some(a => a.posting_id === payload.posting_id && a.student_id === uid)) out.error = { message: 'duplicate key' };
          else db[t].unshift({ id: 'n' + Date.now(), created_by: uid, student_id: uid, status: t === 'applications' ? 'submitted' : 'open', created_at: new Date().toISOString(), ...payload });
        }
        if (op === 'update') db[t].filter(match).forEach(r => Object.assign(r, payload));
        if (op === 'delete') { const gone = db[t].filter(match).map(r => r.id); db[t] = db[t].filter(r => !match(r)); if (t === 'postings') db.applications = db.applications.filter(a => !gone.includes(a.posting_id)); }
        if (op === 'upsert') { const i = db[t].findIndex(r => r.id === payload.id); if (i >= 0) db[t][i] = { ...db[t][i], ...payload }; else db[t].push(payload); }
        return Promise.resolve(out).then(res, rej);
      }
    };
    return api;
  };
  return { _session: session, from: query, auth: {
    onAuthStateChange(){}, signInWithOtp(){ return Promise.resolve({ error: null }) },
    signOut(){ document.querySelector('[data-as="none"]')?.click(); return Promise.resolve({}) } } };
}
window.HBAB_DEMO = { client };
})();
