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
function signInOptions() {
  return primary('Sign in','login')+(home.hosted?'':button('Create account','signup'))
}
function signInPath() {
  const path='/'+location.hash
  return '/signin-with-chatgpt?return_to='+encodeURIComponent(path)
}
function account() {
  if(!user) return auth()
  dialog('My account',`<h3>${esc(user.name)}</h3><p>@${esc(user.handle)}</p>
    <p>${home.hosted?'Signed in with ChatGPT. Use this same account on your phone to open your passes.':'Sign in on a second device with a one-time code from this session.'}</p>
    <div class="actions">${home.hosted?'':button('Get device code','deviceCode')}${button('Sign out','logout')}</div>`)
}
function auth(mode='login') {
  if(home.hosted) {
    const reason=route==='manage'?'Create and manage your events.':route==='invite'?'Accept your team invitation.':e?'Continue with '+esc(e.title)+'.':'Access your registrations and saved schedule.'
    return dialog('Sign in to OpenVenue',`<div class="signin">${logo}<h3>${reason}</h3>
      <p>Use the same account on every device to keep your tickets together.</p>
      <a class="authlink primary" target="_top" href="${esc(signInPath())}">Continue with ChatGPT</a>
      ${button('Open with pass code','gatePass',e?.id||'')}
      <a href="#" class="authlink" data-do="browse">Browse as a guest</a></div>`)
  }
  if(mode==='device') return form('Sign in with a device code','device',
    '<p>On a device already signed in, open My account and select Get device code.</p>'+
    input('code','One-time device code','text','','required autocomplete="one-time-code" maxlength="24"'),'Sign in',button('Use password','login','','quiet'))
  const signup=mode==='signup',recover=mode==='recover'
  const title=signup?'Create account':recover?'Reset password':'Sign in'
  form(title,mode,(signup?input('name','Full name','text','','required autocomplete="name"'):'')+
    input('handle','Username','text','','required minlength="3" maxlength="32" pattern="[a-zA-Z0-9_\\-]+" autocomplete="username"')+
    (recover?input('recovery','Recovery key'):'')+
    input('password',recover?'New password':'Password · minimum 10 characters','password','',`required minlength="10" maxlength="200" autocomplete="${signup||recover?'new':'current'}-password"`)+
    button('Show password','reveal','','quiet'),title,
    `<div class="actions">${signup||recover?button('Back to sign in','login','','quiet'):button('Create account','signup','','quiet')+button('Use device code','device','','quiet')+button('Forgot password?','recover','','quiet')}</div>`)
}
function credentials(recovery) {
  dialog('Save your recovery key',`<p>Keep this private. You will need it if you forget your password. It is shown only once.</p><code>${recovery}</code><div class="actions">${button('Copy key','copy',recovery)}${primary('Continue','resume')}</div>`)
}
function shell(content) {
  const nav=[['','compass','Discover'],['passes','ticket','My passes'],['agenda','calendar','My schedule'],['manage','grid','Organize']]
  const active=e ? (e.role?'manage':e.me?'passes':'') : route
  const host=active==='manage'
  root.innerHTML=`<aside>
    <a href="#" class="brand">${logo}OpenVenue</a>
    <nav>${nav.map(([path,i,title])=>`<a class="${active===path?'selected':''}" href="#${path}" ${active===path?'aria-current="page"':''}>${icon(i)}${title}</a>`).join('')}</nav>
    <div class="sidebottom"><small>${home.demo?'Temporary demo':'Open source · MIT'}</small>
    ${user?`<button class="account" data-do="account" aria-label="My account"><b class="avatar">${esc(user.name[0].toUpperCase())}</b><span><strong>${esc(user.name)}</strong><small>My account</small></span></button>`:''}</div>
    </aside>
    <main><header><div class="crumb">${e?`<a href="#${active}">${host?'Organizer dashboard':e.me?'My passes':'All events'}</a>`:host?'Organizer workspace':'Attendee portal'} ${home.demo?tag('Demo'):''}</div>
    <div class="actions">${button(icon('refresh'),'refresh','','quiet','aria-label="Refresh" title="Refresh"')}
    ${e?button(icon('share')+' Share','share'):host&&user?primary(icon('plus')+' Create event','create'):''}
    ${!user?primary('Sign in','login'):button(esc(user.name[0].toUpperCase()),'account','','mobile avatar','aria-label="My account"')}</div></header>
    ${content}</main>`
  document.title=(e?e.title:nav.find(n=>n[0]===route)?.[2]||'Events')+' · OpenVenue'
}
function ticketArt() {
  return `<svg viewBox="0 0 340 208" class="tickets" aria-hidden="true">
    <g fill="none" stroke="#a49bef" opacity=".5">${Array.from({length:10},(_,i)=>`<ellipse cx="174" cy="110" rx="${143+i*7}" ry="${58+i*4}" transform="rotate(-23 174 110)"/>`).join('')}</g>
    <g transform="translate(44 38) rotate(12 120 60)"><rect width="218" height="113" rx="14" fill="#ff9978"/><path d="M17 26h130M17 40h95" stroke="#642d48" stroke-width="6"/></g>
    <g transform="translate(68 57) rotate(-12 110 54)"><path d="M14 0h192q14 0 14 14v30a12 12 0 0 0 0 24v30q0 14-14 14H14Q0 112 0 98V68a12 12 0 0 0 0-24V14Q0 0 14 0Z" fill="#ceff80"/>
    <path d="M161 1v110" stroke="#344432" stroke-width="2" stroke-dasharray="5 5"/>
    <g fill="#25214a"><path d="M45 13l7 16 17-6-8 16 15 10-18 3 2 18-15-10-14 10 2-18-18-3 15-10-8-16 17 6z"/>
    <rect x="20" y="81" width="118" height="6" rx="3"/><rect x="20" y="93" width="80" height="4" rx="2"/>
    ${Array.from({length:11},(_,i)=>`<rect x="178" y="${14+8*i}" width="28" height="${i%3+2}"/>`).join('')}</g></g>
    <path fill="#fff5bb" d="M298 18q0 21 20 21-20 0-20 21 0-21-20-21 20 0 20-21M26 140q0 14 14 14-14 0-14 14 0-14-14-14 14 0 14-14"/>
  </svg>`
}
function discover() {
  const events=home.events.filter(c=>c.status!=='Draft').sort((a,b)=>Number(a.status==='Finished')-Number(b.status==='Finished'))
  const next=events.find(c=>c.registration==='Confirmed' && c.status!=='Finished')
  shell(`<div class="hero"><div><h1>Find your next event</h1>
    <p>Explore workshops, hackathons and campus events.</p>
    <div class="actions">${button('Enter event code','joinEvent')}<a href="#passes">My passes</a></div></div>${ticketArt()}</div>
    ${next?`<a class="next" href="#event/${next.id}">${icon('ticket')}<span>Up next · ${esc(next.title)}<small>${timing(next)} · ${esc(next.venue)}</small></span><strong>View pass</strong></a>`:''}
    ${home.demo&&!user?button('Try organizer view','demo'):''}<div class="catalog"><h2>Browse events</h2><label class="search">${icon('search')}<input type="search" id="search" placeholder="Search by event, venue or host" aria-label="Search events"></label></div>
    <div class="filters"><div class="actions">${['All','Hackathon','Workshop','Event'].map((t,i)=>button(['All','Hackathons','Workshops','General'][i],'filter',t,i?'chip':'chip active')).join('')}</div>
    <label class="availability"><input type="checkbox" id="openOnly"> Open for registration</label></div>
    <div class="cards">${events.map(card).join('')}</div>
    <section class="box blank" id="noResults" ${events.length?'hidden':''}>${icon('calendar')}<h3>${events.length?'No matching events':'No published events yet'}</h3>
    <p>${events.length?'Try another search or category.':'Have an invitation? Enter the event code or paste the link from your organizer.'}</p>
    ${events.length?button('Clear filters','reset'):button('Find my pass','gatePass')}</section>
    <div class="hostline">Hosting an event? <a class="link" href="#manage">Open organizer workspace</a></div>`)
}
function wallet(agenda) {
  const mine=home.events.filter(c=>c.registration)
  const heading=agenda?'My schedule':'My passes'
  const intro=agenda?'Your confirmed events and reserved sessions. Times are shown in the event’s local time zone.':'View your QR codes, waitlist positions and attendance.'
  const wrap=body=>shell(`<h1>${heading}</h1><p>${intro}</p><div class="wallet">${body}</div>`)
  if(!user) return wrap(block('Sign in to find your '+(agenda?'schedule':'passes'),'<p>Use the account you registered with.</p><div class="actions">'+signInOptions()+'</div>')+
    (agenda?'':block('Already have a pass code?', '<p>Open your QR at the gate with your event code and private pass code.</p>'+button('Open with pass code','gatePass'))))
  const emptyState=block(agenda?'No confirmed plans yet':'No passes yet',`<p>Register for an event or claim a pass from your organizer.</p><div class="actions"><a href="#" class="link">Discover events</a>${button('Enter event code','joinEvent')}${button('Find my pass','gatePass')}</div>`)
  if(!mine.length) return wrap(emptyState)
  if(agenda) {
    const items=mine.filter(c=>c.registration==='Confirmed').flatMap(c=>[
      {...c,event:c.id,room:c.venue},...(c.reservations||[]).map(s=>({...s,event:c.id,parent:c.title,timezone:c.timezone}))
    ]).sort((a,b)=>a.start.localeCompare(b.start))
    return wrap(items.length?block('Your itinerary',items.map(s=>row(`<b class="date">${timing(s)} · ${esc(s.timezone)}</b>
      <h3>${esc(s.title)}</h3><small>${esc(s.parent||'Event')} · ${esc(s.room)}</small>`,
      `<a class="link" href="#event/${s.event}/schedule">Schedule</a>${button('Calendar','calendar',s.event+'/'+s.id)}`)).join('')):emptyState)
  }
  return wrap(mine.map(c=>`<section class="box walletcard"><div class="row"><div class="actions">${tag(c.checked?'Checked in':c.registration)}${c.position?tag('Position '+c.position):''}${tag(c.type)}</div>
    <small>${c.status==='Finished'?'Finished':esc(c.timezone)}</small></div>
    <h2>${esc(c.title)}</h2><p>${timing(c)} · ${esc(c.venue)}</p>
    <div class="actions">${c.registration==='Confirmed'?primary('Show QR pass','ticket',c.id):''}
    <a class="link" href="#event/${c.id}">Event details</a><a class="link" href="#event/${c.id}/map">Venue map</a>
    <a class="link" href="#event/${c.id}/help">Help desk</a></div></section>`).join(''))
}
function passDialog(data) {
  if(data.me?.status!=='Confirmed') return load()
  dialog('Event pass',`<div class="ticketprint"><h2>${esc(data.title)}</h2>
    <p>${timing(data)} · ${esc(data.timezone)}<br>${esc(data.venue)}</p>
    ${data.id?'<small>Event code · '+esc(data.id)+'</small>':''}${qr(data.me.code)}<strong>${esc(data.me.name)}</strong><code>${data.me.code}</code>
    ${tag(data.me.checked?'Checked in':'Confirmed')}</div>${primary('Print or save PDF','print')}`)
}
function calendar(id) {
  const [event,entry]=id.split('/')
  const c=find(home.events,event)
  const s=entry===event?c:find(c.reservations,entry)
  const clean=v=>v.replace(/\\/g,'\\\\').replace(/[,;]/g,'\\$&').replace(/[\r\n]+/g,'\\n')
  const local=v=>v.replace(/[-:]/g,'')+'00'
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//OpenVenue//Events//EN','BEGIN:VEVENT',
    'UID:'+s.id+'@openvenue','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z',
    'DTSTART;TZID='+c.timezone+':'+local(s.start),'DTEND;TZID='+c.timezone+':'+local(s.end),
    'SUMMARY:'+clean(s.title),'LOCATION:'+clean(s.room||c.venue),'URL:'+eventUrl(event),'END:VEVENT','END:VCALENDAR','']
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}))
  a.download='openvenue-'+s.id+'.ics'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
function intent(action='') {
  try {
    if(action) sessionStorage.setItem('ov-next',JSON.stringify({path:location.hash,action,expires:Date.now()+600000}))
    else sessionStorage.removeItem('ov-next')
  } catch {}
}
function resume() {
  if(!user || modal.open) return
  let next
  try {next=JSON.parse(sessionStorage.getItem('ov-next'))} catch {}
  if(!next) return
  intent()
  if(next.expires<Date.now()) return
  if(!location.hash && /^#event\/[a-zA-Z0-9_-]{16}(\/[a-z]+)?$/.test(next.path)) {
    sessionStorage.setItem('ov-next',JSON.stringify(next))
    location.hash=next.path
    return
  }
  if(next.path!==location.hash) return
  if(e && !e.role && !e.me && ['register','claim'].includes(next.action)) command({dataset:{do:next.action}})
  if(route==='manage' && next.action==='create') editor(false)
}

function card(c) {
  const left=c.capacity-c.count
  return `<a class="card" href="#event/${c.id}" data-status="${c.status}" data-type="${c.type}" data-search="${esc((c.title+' '+c.venue+' '+c.organizer).toLowerCase())}">
    <div class="banner">${art(c.type)}<b>${c.type}</b></div>
    <div class="cardbody"><div class="row"><strong class="date">${fmt(c.start)} · ${c.start.slice(11)}</strong>${tag(c.role||c.registration||c.status)}</div>
    <h2>${esc(c.title)}</h2><p>${icon('pin')}${esc(c.venue)}</p>
    <div class="row foot"><span>${icon('people')}${c.role?c.count+' / '+c.capacity+' confirmed':c.status!=='Open'?c.status:left?left+' spots left':'Waitlist open'}</span></div></div></a>`
}
function list() {
  if(route==='passes' || route==='agenda') return wallet(route==='agenda')
  if(route!=='manage') return discover()
  if(!user) return shell(`<h1>Organizer workspace</h1>${block('Host an event','<p>Sign in to create an event, manage your team and check in participants.</p><div class="actions">'+signInOptions()+'</div>')}<a class="link" href="#">Attending instead? Browse events</a>`)

  const events=home.events.filter(c=>c.role)
  if (!events.length) {
    const options=[
      ['Hackathon','Create teams, collect projects and score submissions.'],
      ['Workshop','Schedule sessions and let attendees reserve seats.'],
      ['Event','Manage registration, venue maps and check-in.']
    ]
    return shell(`<div class="welcome"><h1>Plan your next event</h1><p>Choose a format to start a private draft. Invite your team when you’re ready.</p></div>
      <div class="cards templates">${options.map(([type,note])=>`<button type="button" data-do="create" data-id="${type}" class="card template">
        <span class="banner">${art(type)}</span><span class="cardbody"><span class="row"><strong>${type==='Event'?'General event':type}</strong>${icon('plus')}</span>
        <span class="caption">${note}</span></span></button>`).join('')}</div>`)
  }
  shell(`<h1>My events</h1><p>Manage the events you organize or help run.</p>
    <div class="cards wallet">${events.map(card).join('')}</div>`)
}
function filter() {
  const type=$('.chip.active').dataset.id
  const query=$('#search').value.trim().toLowerCase()
  let count=0
  for (const c of document.querySelectorAll('.card')) {
    c.hidden=($('#openOnly').checked && c.dataset.status!=='Open') || (type!=='All' && type!==c.dataset.type) || !c.dataset.search.includes(query)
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
    `<div class="pass">${qr(e.me.code)}<div><h3>${esc(e.me.name)}</h3><small>Event code · ${e.id}</small><small>Private pass code</small><code>${e.me.code}</code>${button('Open full pass','ticket',e.id)} ${e.me.checked?tag('Checked in'):''}<p>Show this code at the entrance.</p></div></div>`:
    `<p>Your waitlist position is ${e.position}. Refresh to see if a seat has opened.</p>`,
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
  try {await navigator.clipboard.writeText(text);toast('Copied');if(modal.open){const control=modal.querySelector('[data-do=copy]:focus');if(control) control.textContent='Copied'}}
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
    case 'login': case 'signup': case 'recover': case 'device': return auth(action)
    case 'account': return account()
    case 'browse': intent(); modal.close(); return
    case 'resume': modal.close(); return resume()
    case 'deviceCode': {
      const {code}=await api('auth',{action:'deviceCode'})
      return dialog('One-time sign-in code',`<p>Enter this code only on your own device. It grants account access and expires in five minutes.</p><code>${code}</code>${button('Copy code','copy',code)}`)
    }
    case 'reveal': {
      const field=modal.querySelector('[name=password]')
      field.type=field.type==='password'?'text':'password'
      btn.textContent=field.type==='password'?'Show password':'Hide password'
      return
    }
    case 'reset': return discover()
    case 'gatePass':
      return form('Open your QR pass','gatePass',input('event','Event code or link','text',id)+input('code','Private pass code','password','','required minlength="16" maxlength="16" autocomplete="off"')+
        '<p>Use the code printed under your QR. To claim an imported registration, open the event instead.</p>','Show pass')
    case 'joinEvent': return form('Find an event','joinEvent',input('invite','Event code or event link')+'<p>For a private claim code, open the event first and select Claim existing pass.</p>','Open event')
    case 'ticket': return passDialog(await api('events/'+id))
    case 'calendar': return calendar(id)

    case 'demo': case 'logout':
      if (home.hosted) return dialog('Sign out', '<a class="authlink primary" href="/signout-with-chatgpt?return_to=%2F" target="_top">Sign out of OpenVenue</a>')
      return submit({action})
    case 'create': return user?editor(false,id||'Hackathon'):auth()
    case 'edit': return editor(true)
    case 'copy': return copy(id)
    case 'share': return e.status==='Draft'?toast('Publish the event before sharing.'):
      dialog('Share event',`<p>Event code</p><code>${e.id}</code><div class="actions">${button('Copy code','copy',e.id)}${primary('Copy event link','copy',eventUrl(e.id))}</div>`)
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
      if(!user){intent('claim');return auth()}
      return form('Claim your pass','claim',input('claim','Private code from the organizer'),'Claim pass')
    case 'slot':
      return form('Manage reservations','book',hidden('participant',id)+
        select('id','Session',e.sessions.map(s=>[s.id,s.title+' · '+fmt(s.start,true)]))+
        select('release','Action',[['','Reserve'],['yes','Release']]))
    case 'register':
      if(!user){intent('register');return auth()}
      return form('Register for '+esc(e.title),action,`<p>Your contact details will be visible to organizers and check-in staff.</p>`+
        input('name','Name on pass','text',user.name,'required maxlength="80" autocomplete="name"')+input('contact','Contact email','email',home.contact||'','required autocomplete="email"')+input('organization','College or organization (optional)','text','',''),e.count<e.capacity?'Confirm registration':'Join waitlist')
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
  const y=['register','claim'].includes(b.action)?0:scrollY
  dashboard()
  window.scrollTo(0,y)
  toast(b.action==='checkin'?(b.undo?'Check-in reversed':'Checked in'):b.action==='register'?e.me.status:'Saved')
}
async function submit(b) {
  if(['joinEvent','gatePass'].includes(b.action)) {
    const raw=(b.event||b.invite).trim()
    const id=raw.match(/^(?:https?:\/\/[^#]+#event\/|#event\/)?([\w-]{16})(?:\/[a-z]+)?$/i)?.[1]
    if(!id) throw Error('Enter a 16-character event code or the event link.')
    if(b.action==='gatePass') return passDialog(await api('events/'+id,{action:'gatePass',code:b.code.trim()}))
    await api('events/'+id)
    modal.close()
    location.hash='event/'+id
    return
  }
  if (['signup','login','demo','device','logout','recover'].includes(b.action)) {
    const account=await api('auth',b)
    modal.close()
    if (b.action==='demo') location.hash='manage'
    else if (b.action==='logout') location.hash=''
    await load(!account.recovery)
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
  if (['search','openOnly'].includes(ev.target.id)) filter()
  if (ev.target.id==='guestSearch') $('#guests').innerHTML=guests(ev.target.value)
})
async function load(continueLogin=true) {
  const version=++loadId
  const [path,id,tab]=location.hash.slice(1).split('/')
  try {
    const data=await api('home')
    const current=path==='event' && /^[\w-]+$/.test(id)?await api('events/'+id):null
    if (version!==loadId) return
    home=data
    user=home.user
    e=current
    route=path==='attend'?'':path
    page=tab
    if (path==='invite' && /^[\w-]{16}$/.test(id) && /^[\w-]{32}$/.test(tab)) {
      shell(block('Join an organizing team',user?`<p>Accept this invitation as @${esc(user.handle)}?</p>${primary('Accept invitation','accept')}`:signInOptions()))
    } else if (e) dashboard()
    else list()
    if(continueLogin) resume()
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
