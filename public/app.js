import {art,icon,logo} from './art.js'
import {qr} from './qr.js'

const $ = s=>document.querySelector(s)
const root=$('#root'), modal=$('#dialog')
const esc = (s='')=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const fmt = (s,time=false)=>new Date(s.length===16?s+'Z':s).toLocaleString('en-GB',{
  day:'numeric',month:'short',year:'numeric',...(time?{hour:'2-digit',minute:'2-digit'}:{}),
  ...(s.length===16?{timeZone:'UTC'}:{})})
const timing = s=>fmt(s.start,true)+' – '+(s.start.slice(0,10)===s.end.slice(0,10)?s.end.slice(11):fmt(s.end,true))
const external = (url,label)=>url?`<a class="link" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`:''
const button = (label,action,id='',style='secondary',extra='')=>`<button type="button" class="${style}" data-do="${action}" data-id="${esc(id)}" ${extra}>${label}</button>`
const primary=(label,action,id)=>button(label,action,id,'primary')
const opt = (value,text,current)=>`<option value="${esc(value)}" ${value===current?'selected':''}>${esc(text)}</option>`
const select=(name,label,items,current='')=>`<label>${label}<select name="${name}">${items.map(i=>Array.isArray(i)?opt(...i,current):opt(i,i,current)).join('')}</select></label>`
const input=(name,label,type='text',v='',more='required')=>`<label>${label}<input name="${name}" type="${type}" value="${esc(v)}" ${more}></label>`
const hidden=(name,v)=>`<input type="hidden" name="${name}" value="${esc(v)}">`
const area=(name,label,v='',required=true)=>`<label>${label}<textarea name="${name}" rows="3" ${required?'required':''}>${esc(v)}</textarea></label>`
const tag = text=>`<span class="tag ${['Open','Confirmed','Done','Resolved'].includes(text)?'green':''}">${esc(text)}</span>`
const empty = text=>`<p class="empty">${text}</p>`
const block=(title,body,controls='')=>`<section class="box"><div class="row"><h2>${title}</h2>${controls}</div>${body}</section>`
const row=(content,controls='')=>`<div class="row item"><div>${content}</div><div class="actions">${controls}</div></div>`
const remove=(list,id,floor='')=>button('Remove','delete',id,'quiet',`data-list="${list}" data-floor="${floor}"`)
const find=(items,id)=>items?.find(x=>x.id===id)
let home,user,e,route,page,manager,desk,help,judge,toastTimer,loadId=0,stream,busy=false
const eventUrl = id=>location.href.split('#')[0]+'#event/'+id
function toast(message) {
  const t=$('#toast')
  clearTimeout(toastTimer)
  t.textContent=message
  t.classList.add('show')
  toastTimer=setTimeout(()=>t.classList.remove('show'),4000)
}
async function api(path,data) {
  const res = await fetch('/api/'+path,data ? {
    method:'POST',headers:{'Content-Type':'application/json','X-OpenVenue':'1'},body:JSON.stringify(data)
  }:{})
  const value=await res.json()
  if (!res.ok) throw Error(value.error)
  return value
}
function dialog(title,content) {
  modal.innerHTML=`<div class="row"><h2>${title}</h2>${button(icon('close'),'close','','quiet','aria-label="Close"')}</div>${content}`
  if (!modal.open) modal.showModal()
  modal.scrollTop=0
}
modal.onclose=()=>{stream?.getTracks().forEach(t=>t.stop());stream=null}
function form(title,action,fields,submit='Save',footer='') {
  dialog(title,`<form data-form="${action}">${fields}<div class="error" role="alert"></div><button class="primary">${submit}</button></form>${footer}`)
}
function auth(mode='login') {
  if(home.hosted) {
    const back=encodeURIComponent('/'+location.hash)
    return dialog('Sign in to OpenVenue', '<p>Use your ChatGPT account to manage events and passes.</p><a class="authlink primary" target="_top" href="/signin-with-chatgpt?return_to='+back+'">Sign in with ChatGPT</a>')
  }
  const signup=mode==='signup', recover=mode==='recover'
  const title=signup?'Create account':recover?'Reset password':'Sign in'
  form(title,mode,(signup?input('name','Full name'):'')+input('handle','Username','text','','required minlength="3" maxlength="32" pattern="[a-zA-Z0-9_\\-]+" autocomplete="username"')
    +(recover?input('recovery','Recovery key'):'')+input('password',recover?'New password':'Password · minimum 10 characters','password','','required minlength="10" maxlength="200"'),title,
    `<div class="actions">${signup||recover?button('Back to sign in','login','','quiet'):button('Create account','signup','','quiet')+button('Forgot password?','recover','','quiet')}</div>`)
}
function credentials(recovery) {
  dialog('Save your recovery key',`<p>Keep this private. You will need it if you forget your password. It is shown only once.</p><code>${recovery}</code><div class="actions">${button('Copy key','copy',recovery)}${primary('Continue','close')}</div>`)
}
function shell(content) {
  const nav=[['','compass','Discover'],['manage','calendar','My events'],['passes','ticket','My passes']]
  const active=e ? (e.role?'manage':e.me?'passes':'') : route
  root.innerHTML=`<aside>
    <a href="#" class="brand">${logo}OpenVenue</a>
    <nav>${nav.map(([path,i,title])=>`<a class="${active===path?'selected':''}" href="#${path}">${icon(i)}${title}</a>`).join('')}</nav>
    <div class="sidebottom"><small>${home.demo?'Temporary demo':'Open source · MIT'}</small>
    ${user?`<div class="account"><b class="avatar">${esc(user.name[0].toUpperCase())}</b><div><strong>${esc(user.name)}</strong><small>@${esc(user.handle)}</small></div>${button(icon('exit'),'logout','','quiet','aria-label="Sign out" title="Sign out"')}</div>`:button('Sign in','login')}</div>
    </aside>
    <main><header><div class="crumb">${e?`<a href="#${active}">All events</a>`:'Event workspace'} ${home.demo?tag('Demo'):''}</div>
    <div class="actions">${button(icon('refresh'),'refresh','','quiet','aria-label="Refresh" title="Refresh"')}
    ${!user?button('Sign in','login'):button(icon('exit'),'logout','','mobile quiet','aria-label="Sign out"')}
    ${e?button(icon('share')+' Share','share'):primary(icon('plus')+' Create event','create')}</div></header>
    ${content}</main>`
  document.title=(e?e.title:'Events')+' · OpenVenue'
}
function card(c) {
  const left=c.capacity-c.count
  return `<a class="card" href="#event/${c.id}" data-type="${c.type}" data-search="${esc((c.title+' '+c.venue+' '+c.organizer).toLowerCase())}">
    <div class="banner">${art(c.type)}<b>${c.type}</b></div>
    <div class="cardbody"><div class="row"><strong class="date">${fmt(c.start)} · ${c.start.slice(11)}</strong>${tag(c.role||c.registration||c.status)}</div>
    <h2>${esc(c.title)}</h2><p>${icon('pin')}${esc(c.venue)}</p>
    <div class="row foot"><span>${icon('people')}${c.role?c.count+' / '+c.capacity+' confirmed':c.status!=='Open'?c.status:left?left+' spots left':'Waitlist open'}</span></div></div></a>`
}
function list() {
  const manage=route==='manage', passes=route==='passes'
  const events=home.events.filter(c=>manage?c.role:passes?c.registration:c.status!=='Draft')
  if (!passes && !events.length && (user || !manage) && !home.demo) {
    const drafts=home.events.filter(c=>c.role && c.status==='Draft')
    const options=[
      ['Hackathon','Create teams, collect projects and score submissions.'],
      ['Workshop','Schedule sessions and let attendees reserve seats.'],
      ['Event','Manage registration, venue maps and check-in.']
    ]
    return shell(`<div class="welcome"><h1>Plan your next event</h1><p>Choose a format to start a private draft. Invite your team when you’re ready.</p></div>
      <div class="cards templates">${options.map(([type,note])=>`<button type="button" data-do="create" data-id="${type}" class="card template">
        <span class="banner">${art(type)}</span><span class="cardbody"><span class="row"><strong>${type==='Event'?'General event':type}</strong>${icon('plus')}</span>
        <span class="caption">${note}</span></span></button>`).join('')}</div>
      ${drafts.length?`<h2 class="drafts">Continue planning</h2><div class="cards">${drafts.map(card).join('')}</div>`:''}`)
  }
  const title=manage?'My events':passes?'My passes':'Discover events'
  const intro=manage?'Plan and run the events you organize.':passes?'Your registrations, reservations and check-in passes.':'Explore upcoming hackathons, workshops and community events.'
  shell(`<h1>${title}</h1><p>${intro}</p>
    ${!user && home.demo?`<div class="demo row">${'Explore with sample data. Changes last until the demo stops.'} ${button('Try organizer view '+icon('arrow'),'demo')}</div>`:''}
    ${!user && (manage||passes)?block('Your workspace',primary('Sign in','login')+button('Create account','signup')):
    `<div class="filters"><div class="actions">${['All','Hackathon','Workshop','Event'].map((t,i)=>button(i?t+'s':'All events','filter',t,i?'chip':'chip active')).join('')}</div>
    <label class="search">${icon('search')}<input type="search" id="search" placeholder="Search events or places" aria-label="Search events"></label></div>
    <div class="cards">${events.map(card).join('')}</div>
    <div id="noResults" ${events.length?'hidden':''}>${block(events.length?'No matching events':passes?'No passes yet':manage?'Organize your first event':'No public events yet',
      events.length?'Try another search or category.':passes?'<a class="link" href="#">Browse events</a>':`<p>Create a draft, invite your team and open registration when you’re ready.</p>${primary('Create event','create')}`)}</div>`}`)
}
function filter() {
  const type=$('.chip.active').dataset.id
  const query=$('#search').value.trim().toLowerCase()
  let count=0
  for (const c of document.querySelectorAll('.card')) {
    c.hidden=(type!=='All' && type!==c.dataset.type) || !c.dataset.search.includes(query)
    if (!c.hidden) count++
  }
  $('#noResults').hidden=!!count
}
function dashboard() {
  manager=['Owner','Manager'].includes(e.role)
  desk=manager || e.role==='Check-in'
  help=manager || e.role==='Support'
  judge=manager || e.role==='Judge'
  const tabs=[
    ['overview','grid','Overview',overview],['schedule','clock','Schedule',schedule],
    ['map','map','Venue map',venue],
    ...(e.type==='Hackathon'?[['projects','judge','Hackathon',hackathon]]:[]),
    ...(desk?[['attendance','ticket','Check-in',attendance]]:[]),
    ...(e.role?[['staff','people','Team & tasks',staff]]:[]),
    ...(e.me||e.role?[['help','chat','Help desk',support]]:[]),
    ...(manager?[['reports','calendar','Reports',reports]]:[])
  ]
  const current=tabs.find(t=>t[0]===page) || tabs[0]
  const join=e.role?tag(e.role):e.me?tag(e.me.status):e.status==='Open'?primary(e.count<e.capacity?'Register free':'Join waitlist','register'):''
  shell(`<div class="cover"><div><div class="actions">${tag(e.type)}${tag(e.status)}${e.role||e.me?join:''}</div>
    <h1>${esc(e.title)}</h1>
    <p>${icon('clock')}${timing(e)} · ${esc(e.timezone)}</p><p>${icon('pin')}${esc(e.venue)}</p>
    <div class="actions">${manager?button('Edit details','edit')+primary(e.status==='Draft'?'Publish event':'Change status','status'):!e.me&&!e.role?join+button('Claim existing pass','claim'):''}</div></div>${art(e.type)}</div>
    <div class="tabs">${tabs.map(([path,i,label])=>`<a href="#event/${e.id}/${path}" class="${path===current[0]?'active':''}">${icon(i)}${label}</a>`).join('')}</div>
    <div id="panel">${current[3]()}</div>`)
  const nav=$('.tabs')
  nav.scrollLeft=Math.max(0,$('.tabs .active').offsetLeft-nav.offsetLeft-12)
}
function overview() {
  const stats=`<div class="stats">${[[e.count+' / '+e.capacity,'Confirmed'],[e.sessions.length,'Sessions'],
    ...(desk?[[e.attendees.filter(a=>a.checked).length,'Checked in'],[e.attendees.length-e.count,'Waitlisted']]:[]),
    ...(e.role?[[e.tasks.filter(t=>t.state!=='Done').length,'Open tasks']]:[])].map(([v,l])=>`<div><strong>${v}</strong><small>${l}</small></div>`).join('')}</div>`
  const pass=e.me ? block('Your event pass',e.me.status==='Confirmed'?
    `<div class="pass">${qr(e.me.code)}<div><h3>${esc(e.me.name)}</h3><code>${e.me.code}</code>${e.me.checked?tag('Checked in'):''}<p>Show this code at the entrance.</p></div></div>`:
    '<p>You are on the waitlist. Refresh to see if a seat has opened.</p>',
    e.me.checked?button('Certificate','certificate'):e.status!=='Finished'?button('Cancel registration','cancel'):''):''
  return stats+pass+`<div class="columns"><div>${block('About the event',`<p class="prose">${esc(e.description||'Details coming soon.')}</p><small>Organized by ${esc(e.organizer)}</small>`)}
    ${block('Schedule',e.sessions.slice(0,3).map(s=>row(`<strong>${esc(s.title)}</strong><small>${timing(s)} · ${esc(s.room)}</small>`)).join('')||empty('No sessions yet.'),`<a class="link" href="#event/${e.id}/schedule">See all</a>`)}</div>
    <div>${block('Announcements',e.notices.map(n=>row(`<small>${esc(n.by)} · ${fmt(n.at,true)}</small><p class="prose">${esc(n.text)}</p>${external(n.url,'Open link')}`,manager?remove('notices',n.id):'')).join('')||empty('Updates will appear here.'),manager?button('Post update','notice'):'')}
    ${e.me?.checked?block('How was your experience?',button(e.review?'Edit feedback':'Leave feedback','feedback')):''}</div></div>`
}
function schedule() {
  const reserve=e.me?.status==='Confirmed' && e.status!=='Finished'
  return block('Sessions · '+esc(e.timezone),e.sessions.map(s=>row(
    `<strong class="date">${timing(s)}</strong><h3>${esc(s.title)}</h3><p>${esc(s.room)} ${s.speaker?' · '+esc(s.speaker):''}</p>
    <small>${s.count} of ${s.capacity} seats booked</small>${s.roster?.length?`<details><summary>Booked attendees</summary>${s.roster.map(esc).join(', ')}</details>`:''}`,
    manager?button('Edit','session',s.id)+remove('sessions',s.id):s.booked?tag('Booked')+(reserve?button('Release seat','release',s.id):''):
    reserve?s.count<s.capacity?primary('Reserve seat','book',s.id):tag('Full'):'')).join('')||empty('No sessions scheduled.'),manager?primary('Add session','session'):'')
}
function venue() {
  return block(esc(e.venue),external(e.directions,'Get directions')+
    (manager?'<p>Upload a floor plan, then click or tap the image to mark a location.</p>':''),
    manager?primary('Add floor','floor'):'')+
    (e.floors.map(f=>block(esc(f.name),`<div class="floor">
    <img src="${'/images/'+(home.hosted?e.id+'/':'')+f.image}" alt="${esc(f.name)}" ${manager?`data-do="pin" data-id="${f.id}"`:''}>
    ${f.pins.map((p,i)=>`<button class="pin" style="left:${p.x}%;top:${p.y}%" data-do="marker" data-id="${p.id}" title="${esc(p.name)}">${i+1}</button>`).join('')}</div>
    ${f.pins.map((p,i)=>row(`<strong>${i+1}. ${esc(p.name)}</strong><p>${esc(p.note)}</p>`,manager?remove('pins',p.id,f.id):'')).join('')}`,manager?remove('floors',f.id):'')).join('')||empty('No floor plans yet.'))
}
function attendance() {
  return block('Guest list',`<div class="filters"><label class="search">${icon('search')}<input id="guestSearch" type="search" placeholder="Name, email or organization" aria-label="Find guest"></label>
    ${button('Enter pass code','code')}${'BarcodeDetector' in window?primary('Scan QR','scan'):''}</div>
    <div id="guests">${guests('')}</div>`,(manager?button('Import roster','import'):'')+button('Export CSV','csv'))
}
function guests(search) {
  return e.attendees.filter(a=>[a.name,a.contact,a.organization,a.reference].join(' ').toLowerCase().includes(search.toLowerCase())).map(a=>row(
    `<strong>${esc(a.name)}</strong> ${tag(a.status)}<small>${esc(a.contact)} · ${esc(a.organization)} ${esc(a.reference)}</small><small>${a.sessions.map(esc).join(' · ')}</small>${a.checked?'<small>Checked in '+fmt(a.checked,true)+'</small>':''}`,
    (manager && a.claim ? button('Copy claim code','copy',a.claim)+(!a.checked?button('Remove','removeImport',a.id,'quiet'):''):'')+
    (manager && e.sessions.length && a.status==='Confirmed' && e.status!=='Finished'?button('Assign slot','slot',a.id):'')+
    (a.status==='Confirmed' && !['Draft','Finished'].includes(e.status)?(a.checked?button('Undo check-in','undo',a.id):primary('Check in','checkin',a.id)):''))).join('')||empty('No attendees found.')
}
function staff() {
  const owner=e.role==='Owner'
  const people=block('Organizing team',e.staff.map(s=>row(`<strong>${esc(s.name)}</strong> ${tag(s.role)}<small>@${esc(s.handle)}</small>`,
    owner && s.role!=='Owner'?button('Remove','removeStaff',s.id,'quiet'):'')).join('')+
    (e.invites||[]).map(i=>row('Invite · '+esc(i.role)+'<small>Expires '+fmt(new Date(i.expires).toISOString(),true)+'</small>',
      button('Copy link','copy',location.href.split('#')[0]+'#invite/'+e.id+'/'+i.code)+button('Revoke','revoke',i.id,'quiet'))).join(''),owner?primary('Invite staff','invite'):'')
  const tasks=block('Task board',e.tasks.map(t=>row(`<strong>${esc(t.title)}</strong> ${tag(t.state)}<small>${esc(find(e.staff,t.assignee)?.name||'Unassigned')} ${t.due?' · '+fmt(t.due,true):''}</small>`,
    (manager||user.id===t.assignee?button('Update','move',t.id):'')+(manager?button('Assign','assign',t.id)+remove('tasks',t.id):''))).join('')||empty('No tasks yet.'),manager?primary('New task','task'):'')
  return tasks+people
}
function support() {
  const queue=(list,internal)=>block(internal?'Internal team issues':'Attendee questions',list.map(t=>row(
    `<strong>${esc(t.name)}</strong> ${tag(t.state)}<small>${fmt(t.at,true)}</small><p class="prose">${esc(t.text)}</p>
    ${t.reply?`<div class="reply">${esc(t.by)} · ${esc(t.reply)}</div>`:''}`,
    help?button('Respond','respond',t.id):'')).join('')||empty('No requests yet.'),
    internal||e.me?primary('New request',internal?'internal':'request'):'')
  return (help||e.me?queue(e.tickets,false):'')+(e.role?queue(e.internal,true):'')
}
function reports() {
  const average=e.feedback.reduce((a,f)=>a+f.rating,0)/e.feedback.length
  return block('Feedback',e.feedback.length?`<h3>${average.toFixed(1)} / 5 · ${e.feedback.length} reviews</h3>`+
    e.feedback.map(f=>row(esc(f.text),tag(f.rating+'/5'))).join(''):empty('No feedback yet.'),button('Export attendance','csv'))+
    block('Recent staff activity',e.audit.map(a=>row(`<strong>${esc(a.by)}</strong> · ${esc(a.action)} ${esc(a.detail)}`,fmt(a.at,true))).join('')||empty('No activity yet.'))
}
function hackathon() {
  const build=e.phase==='Building' && e.status!=='Finished'
  const project=p=>p?`<h3>${esc(p.title)}</h3><p class="prose">${esc(p.description)}</p>${external(p.url,'View submission')}`:empty('No project submitted.')
  const info=block('Hackathon · '+e.phase,`<p>Up to ${e.teamSize} members per team. Each judge awards up to 10 points each for impact, execution and originality. Rankings use the mean total.</p>`,
    manager?primary('Change phase','phase'):'')
  const mine=e.team?block(esc(e.team.name),`<p>${e.team.members.map(esc).join(', ')}</p>${build?button('Copy team code','copy',e.team.code):''}${project(e.team.project)}
    <div class="actions">${build?primary(e.team.project?'Edit project':'Submit project','submit')+(e.team.project?button('Withdraw','withdraw'):''):''}</div>`,build?button('Leave team','leave'):''):
    e.me?.status==='Confirmed' && build?block('Find your team',primary('Create team','team')+button('Join with code','join')):''
  const entries=judge?block('Submissions',e.entries.map(t=>row(`<strong>${esc(t.name)}</strong><small>${t.members.map(esc).join(', ')}</small>${project(t.project)}`,
    t.project && e.phase==='Judging'?button(t.score?'Edit score':'Score','score',t.id):'')).join('')||empty('No teams yet.')):''
  const scores=e.ranking?block(e.phase==='Results'?'Results':'Private standings',e.ranking.map((r,i)=>row(
    `<strong>${i+1}. ${esc(r.name)}</strong> · ${esc(r.project)}<small>${r.judges} judges</small>`,tag((r.average??'–')+' / 30'))).join('')||empty('No results yet.')):''
  return info+mine+scores+entries
}

function editor(edit,kind='Hackathon') {
  const v=edit?e:{timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,capacity:100,teamSize:4,type:kind}
  form(edit?'Edit event':'Create event',edit?'edit':'create',
    input('title','Event name','text',v.title,'required maxlength="90"')+
    (edit?'':select('type','Event type',['Hackathon','Workshop','Event'],v.type))+
    area('description','Description',v.description,false)+
    `<div class="pair">${input('start','Starts','datetime-local',v.start)}${input('end','Ends','datetime-local',v.end)}</div>`+
    input('timezone','Event time zone','text',v.timezone)+input('venue','Venue or online location','text',v.venue)+
    input('directions','Directions or meeting URL (optional)','url',v.directions,'')+
    `<div class="pair">${input('capacity','Capacity','number',v.capacity,'required min="1" max="10000"')}
    ${input('teamSize','Max team size','number',v.teamSize,'required min="1" max="50"')}</div>`+
    (!edit && home.restricted?input('organizerCode','Organizer code','password'):''),
    edit?'Save changes':'Create draft')
  modal.querySelector('[name=teamSize]').closest('label').hidden=v.type!=='Hackathon'
}
function exportCSV() {
  const quote = v=>{
    let s=String(v??'')
    if (/^\s*[=+\-@]/.test(s)) s="'"+s
    return '"'+s.replaceAll('"','""')+'"'
  }
  const rows=[['Name','Username','Contact email','Organization','Reference','Status','Registered (UTC)','Checked in (UTC)','Sessions'],
    ...e.attendees.map(a=>[a.name,a.handle,a.contact,a.organization,a.reference,a.status,a.at,a.checked,a.sessions.join(' | ')])]
  const url=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv'}))
  const a=document.createElement('a')
  a.href=url
  a.download='attendance-'+e.id+'.csv'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(url),5000)
}
async function scan() {
  const detector=new BarcodeDetector({formats:['qr_code']})
  dialog('Scan a pass','<video muted playsinline></video><p>Point your camera at a check-in QR code.</p>')
  const video=modal.querySelector('video')
  try {
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}})
    video.srcObject=stream
    await video.play()
    while (modal.open && video.isConnected) {
      const [result]=await detector.detect(video)
      if (result) {
        modal.close()
        return mutate({action:'checkin',code:result.rawValue})
      }
      await new Promise(resolve=>setTimeout(resolve,180))
    }
  } finally {stream?.getTracks().forEach(t=>t.stop())}
}
async function copy(text) {
  try {await navigator.clipboard.writeText(text);toast('Copied')}
  catch {dialog('Copy this value',`<code>${esc(text)}</code>`)}
}
async function command(btn,ev) {
  const {do:action,id,list,floor}=btn.dataset
  const assignee=current=>select('assignee','Assigned to',[['','Unassigned'],...(e?.staff||[]).map(s=>[s.id,s.name+' (@'+s.handle+')'])],current)
  switch (action) {
    case 'refresh': return load()
    case 'filter':
      $('.chip.active').classList.remove('active')
      btn.classList.add('active')
      return filter()
    case 'close': return modal.close()
    case 'login': case 'signup': case 'recover': return auth(action)
    case 'demo': case 'logout':
      if (home.hosted) return dialog('Sign out', '<a class="authlink primary" href="/signout-with-chatgpt?return_to=%2F" target="_top">Sign out of OpenVenue</a>')
      return submit({action})
    case 'create': return user?editor(false,id||"Hackathon"):auth()
    case 'edit': return editor(true)
    case 'copy': return copy(id)
    case 'share': return e.status==='Draft'?toast('Publish the event before sharing.'):copy(eventUrl(e.id))
    case 'csv': return exportCSV()
    case 'scan': return scan()
    case 'print': return window.print()
    case 'certificate':
      return dialog('Attendance certificate',`<div class="certificate">${logo}<h2>Certificate of participation</h2>
        <p>This certifies that</p><h1>${esc(e.me.name)}</h1><p>attended</p><h2>${esc(e.title)}</h2>
        <p>${fmt(e.start)} · ${esc(e.venue)}</p><strong>Organized by ${esc(e.organizer)}</strong></div>${primary('Print / Save PDF','print')}`)
    case 'status':
      return form('Registration status',action,select('status','Visibility and registration',
        [['Draft','Draft · staff only'],['Open','Open · accept registrations'],['Closed','Closed · pause registration'],['Finished','Finished · end attendance']],e.status==='Draft'?'Open':e.status))
    case 'import':
      return form('Import roster','import','<p>Paste up to 500 rows from a spreadsheet, separated by tabs. Use name, email, organization and enrollment number in that order. The last two columns are optional. Skip the heading row.</p>'+area('rows','Spreadsheet rows'),'Import')
    case 'claim':
      return user?form('Claim your pass','claim',input('claim','Private code from the organizer'),'Claim pass'):auth()
    case 'slot':
      return form('Manage reservations','book',hidden('participant',id)+
        select('id','Session',e.sessions.map(s=>[s.id,s.title+' · '+fmt(s.start,true)]))+
        select('release','Action',[['','Reserve'],['yes','Release']]))
    case 'register':
      return user?form('Register for '+esc(e.title),action,`<p>${esc(user.name)} · Your contact details will be visible to organizers and check-in staff.</p>`+
        input('contact','Contact email','email')+input('organization','College or organization (optional)','text','',''),'Confirm registration'):auth()
    case 'notice':
      return form('Post an announcement',action,area('text','Public update')+input('url','Photo album or other link (optional)','url','',''),'Publish')
    case 'session': {
      const s=find(e.sessions,id)||{start:e.start,end:e.end,capacity:e.capacity}
      return form(id?'Edit session':'Add session',action,hidden('id',id)+input('title','Session name','text',s.title)+input('speaker','Speaker (optional)','text',s.speaker,'')+
        input('room','Room','text',s.room)+input('start','Starts · '+esc(e.timezone),'datetime-local',s.start)+input('end','Ends','datetime-local',s.end)+
        input('capacity','Seats','number',s.capacity,'required min="1"'))
    }
    case 'floor': return form('Upload floor plan',action,input('name','Floor or building')+input('image','Public image · PNG or JPEG up to 2 MB','file','','required accept="image/jpeg,image/png"'))
    case 'pin': {
      const rect=btn.getBoundingClientRect()
      return form('Add a marker',action,hidden('floor',id)+hidden('x',Math.round((ev.clientX-rect.x)*100/rect.width))+
        hidden('y',Math.round((ev.clientY-rect.y)*100/rect.height))+input('name','Location name')+area('note','Directions (optional)','',false))
    }
    case 'marker': {
      const pin=find(e.floors.flatMap(f=>f.pins),id)
      return dialog(esc(pin.name),`<p>${esc(pin.note)}</p>`)
    }
    case 'code': return form('Check in', 'checkin',input('code','Pass code'),'Check in')
    case 'invite':
      return form('Invite a staff member',action,select('role','Event role',['Volunteer','Check-in','Support','Judge','Manager'])+
        '<p>Copy the single-use link from the team list and send it privately. It expires in 24 hours. Managers can edit the event and view guest details.</p>','Generate invite')
    case 'task': return form('New task',action,input('title','Task')+assignee('')+input('due','Due · '+esc(e.timezone),'datetime-local','',''))
    case 'assign': return form('Assign task',action,hidden('id',id)+assignee(find(e.tasks,id).assignee))
    case 'move': return form('Update task',action,hidden('id',id)+select('state','Status',['To do','In progress','Done'],find(e.tasks,id).state))
    case 'request': case 'internal':
      return form(action==='internal'?'Report to the team':'Ask the help desk','request',hidden('internal',action==='internal'?'yes':'')+area('text','What do you need help with?'))
    case 'respond': {
      const t=find(e.tickets,id)||find(e.internal,id)
      return form('Respond to request',action,hidden('id',id)+select('state','Status',['Open','In progress','Resolved'],t.state)+area('reply','Response',t.reply))
    }
    case 'feedback': return form('Event feedback',action,select('rating','Rating out of 5',['5','4','3','2','1'],String(e.review?.rating))+area('text','Comments',e.review?.text,false))
    case 'team': return form('Create a team',action,input('name','Team name'))
    case 'join': return form('Join a team','team',input('code','Team code'))
    case 'submit': {
      const p=e.team.project
      return form('Project submission',action,input('title','Project title','text',p?.title)+area('description','Project pitch',p?.description)+input('url','Demo or repository URL','url',p?.url))
    }
    case 'score': {
      const entry=find(e.entries,id)
      return form('Score '+esc(entry.name),action,hidden('id',id)+['impact','execution','originality'].map(n=>input(n,n[0].toUpperCase()+n.slice(1)+' / 10','number',entry.score?.[n],'required min="0" max="10"')).join(''))
    }
    case 'phase': return form('Hackathon phase',action,select('phase','Stage',['Building','Judging','Results'],e.phase)+
      '<p>Judging locks teams and projects. Results publish the rankings. Returning to Building clears all scores.</p>')
    case 'accept': return submit({action})
    case 'checkin': case 'book': return mutate({action,id})
    default: {
      const warning={removeImport:'Remove this imported registration and release the seats?',cancel:'Cancel registration and release your seats?',removeStaff:'Remove this person’s access and unpublished scores?',revoke:'Revoke this link?',delete:'Remove this item and its associated data?',release:'Release this seat?',withdraw:'Withdraw your submission?',leave:'Leave this team?',undo:'Reverse this check-in?'}
      if (warning[action] && confirm(warning[action])) {
        const next={release:'book',withdraw:'submit',undo:'checkin'}[action]||action
        return mutate({action:next,id,list,floor,...(next!==action?{[action]:true}:{})})
      }
    }
  }
}

async function mutate(b) {
  const eventId=e.id
  const updated=await api('events/'+eventId,{...b,version:e.version})
  if (e?.id!==eventId) return
  e=updated
  modal.close()
  const y=scrollY
  dashboard()
  window.scrollTo(0,y)
  toast(b.action==='checkin'?(b.undo?'Check-in reversed':'Checked in'):b.action==='register'?e.me.status:'Saved')
}
async function submit(b) {
  if (['signup','login','demo','guest','logout','recover'].includes(b.action)) {
    const account=await api('auth',b)
    modal.close()
    if (b.action==='demo') location.hash='manage'
    else if (b.action==='logout') location.hash=''
    await load()
    if (account.recovery) credentials(account.recovery)
    return
  }
  if (b.action==='create') {
    const created=await api('events',b)
    modal.close()
    location.hash='event/'+created.id
    return
  }
  if (b.action==='accept') {
    const [,id,code]=location.hash.slice(1).split('/')
    await api('events/'+id,{action:'accept',code})
    location.replace('#event/'+id+'/staff')
    return
  }
  if (b.action==='import') b.rows=b.rows.split(/\r?\n/).filter(s=>s.trim()).map(s=>s.split('\t'))
  if (b.image instanceof File) {
    const file=b.image
    if (file.size>2097152) throw Error('Maximum image size is 2 MB.')
    b.image=await new Promise((resolve,reject)=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result)
      reader.onerror=()=>reject(Error('Could not read image.'))
      reader.readAsDataURL(file)
    })
  }
  return mutate(b)
}

async function run(fn) {
  if (busy) return
  busy=true
  try {await fn()} catch (err) {
    const area=modal.open && modal.querySelector('.error')
    if (area) {area.textContent=err.message;area.scrollIntoView({block:'nearest'})}
    else {modal.close();toast(err.message)}
  } finally {busy=false}
}
document.addEventListener('click',ev=>{
  const btn=ev.target.closest('[data-do]')
  if (btn?.dataset.do==='close') return modal.close()
  if (btn) run(()=>command(btn,ev))
})
document.addEventListener('submit',ev=>{
  ev.preventDefault()
  const b=Object.fromEntries(new FormData(ev.target))
  run(()=>submit({...b,action:ev.target.dataset.form}))
})
document.addEventListener('input',ev=>{
  if (ev.target.name==='type') modal.querySelector('[name=teamSize]').closest('label').hidden=ev.target.value!=='Hackathon'
  if (ev.target.id==='search') filter()
  if (ev.target.id==='guestSearch') $('#guests').innerHTML=guests(ev.target.value)
})
async function load() {
  const version=++loadId
  const [path,id,tab]=location.hash.slice(1).split('/')
  try {
    const data=await api('home')
    const current=path==='event' && /^[\w-]+$/.test(id)?await api('events/'+id):null
    if (version!==loadId) return
    home=data
    user=home.user
    e=current
    route=path
    page=tab
    if (path==='invite' && /^[\w-]{16}$/.test(id) && /^[\w-]{32}$/.test(tab)) {
      shell(block('Join an organizing team',user?`<p>Accept this invitation as @${esc(user.handle)}?</p>${primary('Accept invitation','accept')}`:primary('Sign in','login')+button('Create account','signup')))
    } else if (e) dashboard()
    else list()
  } catch (error) {
    if (version===loadId) root.innerHTML=`<main>${block('Could not load this page',`<p>${esc(error.message)}</p><a class="link" href="#">Back to events</a> ${button('Retry','refresh')}`)}</main>`
  }
}
window.addEventListener('hashchange',()=>{
  modal.close()
  window.scrollTo(0,0)
  load()
})
load()
