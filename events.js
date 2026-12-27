// Shared validation, authorization and event state transitions.
export function key(size=12) {
  const bytes=crypto.getRandomValues(new Uint8Array(size))
  return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
}
const stamp = () => new Date().toISOString()

export function check(condition, message, status = 400) {
  if (!condition) throw Object.assign(new Error(message), {status})
}

export function field(value, label, max = 100, optional = false) {
  const v = typeof value === 'string' ? value.trim() : ''
  check((optional || v) && v.length <= max, `Check ${label} (up to ${max} characters).`)
  return v
}

function number(value, min = 1, max = 10000) {
  check(typeof value==="number" || typeof value==="string" && /^\d+$/.test(value),"Enter a whole number.")
  const n = Number(value)
  check(value !== '' && Number.isInteger(n) && n >= min && n <= max, `Enter a number between ${min} and ${max}.`)
  return n
}

function choice(value, list) {
  check(list.includes(value), 'Invalid selection.')
  return value
}

function link(value, required = false) {
  const v = field(value, 'URL', 1000, !required)
  if (v) check(URL.canParse(v) && new URL(v).protocol === 'https:', 'Use a valid https:// link.')
  return v
}

function date(value) {
  check(typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)
    && Number.isFinite(Date.parse(value + 'Z'))
    && new Date(value+'Z').toISOString().slice(0,16) === value, 'Enter a valid local date and time.')
  return value
}

function details(b) {
  const start = date(b.start), end = date(b.end)
  check(start < end, 'End must be after start.')
  const timezone = field(b.timezone, 'time zone')
  try { new Intl.DateTimeFormat('en', {timeZone:timezone}) }
  catch { check(false, 'Use a time zone like Asia/Kolkata.') }
  return {
    title:field(b.title, 'event name', 90), type:choice(b.type,['Workshop','Hackathon','Event']),
    description:field(b.description,'description',2000,true), venue:field(b.venue,'venue',140),
    directions:link(b.directions), capacity:number(b.capacity), start,end,timezone,
    teamSize:b.type === 'Hackathon' ? number(b.teamSize,1,50) : 1
  }
}

export function createEvent(b, user) {
  return {
    ...details(b), id:key(), status:'Draft', version:1, owner:user.id, organizer:user.name,
    staff:[{...user,role:'Owner'}], invites:[], tasks:[], attendees:[], sessions:[], floors:[],
    notices:[], tickets:[], feedback:[], teams:[], audit:[], phase:'Building'
  }
}

const confirmed = e => e.attendees.filter(a => a.status === 'Confirmed')
const find = (list, id) => list.find(x => x.id === id)
const requireItem = (list,id) => {
  const item = find(list,id)
  check(item,'Entry not found.',404)
  return item
}
function promote(e) {
  let free = e.capacity - confirmed(e).length
  for (const a of e.attendees) {
    if (free <= 0) break
    if (a.status === 'Waitlisted') {
      a.status = 'Confirmed'
      free--
    }
  }
}

export function summary(e, uid) {
  const {id,title,type,status,venue,start,end,timezone,organizer,capacity,version} = e
  const mine=uid && find(e.attendees,uid)
  const personal=mine ? {
    registration:mine.status,checked:!!mine.checked,
    position:mine.status==='Waitlisted'?e.attendees.filter(a=>a.status==='Waitlisted').indexOf(mine)+1:undefined,
    reservations:e.sessions.filter(s=>s.bookings.includes(uid)).map(({id,title,room,start,end})=>({id,title,room,start,end}))
  } : {}
  return {id,title,type,status,venue,start,end,timezone,organizer,capacity,version,
    count:confirmed(e).length, role:find(e.staff,uid)?.role, ...personal}
}

// A gate pass is a bearer ticket. Return no identity or account details.
export function gatePass(e, code) {
  const ticket = typeof code==='string' && /^[A-Za-z0-9_-]{16}$/.test(code) &&
    e.attendees.find(a=>a.status==='Confirmed' && a.code===code)
  check(ticket && e.status!=='Draft','No confirmed pass matches those codes.',404)
  const {title,venue,timezone,start,end}=e
  return {title,venue,timezone,start,end,me:{code,status:'Confirmed',checked:!!ticket.checked}}
}

function ranking(e) {
  return e.teams.filter(t=>t.project).map(t=>{
    const scores = Object.values(t.scores)
    const total = scores.reduce((sum,s)=>sum+s.impact+s.execution+s.originality,0)
    return {name:t.name, project:t.project.title, judges:scores.length,
      average:scores.length ? Math.round(total/scores.length*100)/100 : null}
  }).sort((a,b)=>(b.average ?? -1)-(a.average ?? -1))
}

// Build an allowlist for each audience. Never serialize the stored event directly.
export function view(e, uid) {
  const card = summary(e,uid)
  const role = card.role, manager = ['Owner','Manager'].includes(role)
  const desk = manager || role === 'Check-in'
  const help = manager || role === 'Support'
  const judge = manager || role === 'Judge'
  const me = find(e.attendees,uid)
  check(e.status !== 'Draft' || role, 'Event not found.',404)
  const {description,directions,floors,notices,teamSize,phase} = e
  const names = desk ? new Map(e.attendees.map(a=>[a.id,a.name])) : null
  const sessions = e.sessions.map(({bookings,...s})=>({
    ...s, count:bookings.length, booked:bookings.includes(uid),
    roster:desk ? bookings.map(id=>names.get(id)) : undefined
  }))
  const data = {...card,description,directions,floors,notices,teamSize,phase,sessions,me}
  if (role) {
    data.staff = e.staff
    data.tasks = e.tasks
    data.internal = e.tickets.filter(t=>t.internal)
  }
  if (role === 'Owner') data.invites = e.invites.filter(i=>i.expires>Date.now())
  if (manager) {
    data.audit = e.audit
    data.feedback = e.feedback
  }
  if (desk) {
    const reserved = new Map(e.attendees.map(a=>[a.id,[]]))
    for (const s of e.sessions) for (const id of s.bookings) reserved.get(id).push(s.title)
    data.attendees = e.attendees.map(({code,claim,...a})=>({
      ...a,sessions:reserved.get(a.id),claim:manager ? claim : undefined
    }))
  }
  if (uid) {
    data.tickets = e.tickets.filter(t=>!t.internal && (help || t.user === uid))
    data.review = e.feedback.find(f=>f.user===uid)
  }
  if (e.type==='Hackathon') {
    const team = e.teams.find(t=>t.members.includes(uid))
    const members = t=>t.members.map(id=>find(e.attendees,id).name)
    if (team) data.team = {name:team.name,code:team.code,members:members(team),project:team.project}
    if (judge) data.entries = e.teams.map(t=>({
      id:t.id,name:t.name,members:members(t),project:t.project,score:t.scores[uid]
    }))
    if (manager || phase==='Results') data.ranking = ranking(e)
  }
  return data
}

function schedule(e,b) {
  const old = b.id ? requireItem(e.sessions,b.id) : null
  const session = {
    id:old?.id || key(), title:field(b.title,'session title'), speaker:field(b.speaker,'host',100,true),
    room:field(b.room,'room'),start:date(b.start),end:date(b.end),
    capacity:number(b.capacity),bookings:old?.bookings || []
  }
  check(session.start >= e.start && session.end <= e.end && session.end>session.start,
    'Session must fit within the event.')
  check(session.capacity>=session.bookings.length,'Capacity is below existing reservations.')
  for (const s of e.sessions) {
    if (s.id===session.id || !overlap(s,session)) continue
    check(s.room.toLowerCase()!==session.room.toLowerCase(),'This room is already booked.')
    check(!s.bookings.some(id=>session.bookings.includes(id)),'This would double-book an attendee.')
  }
  if (old) Object.assign(old,session)
  else e.sessions.push(session)
  e.sessions.sort((a,b)=>a.start.localeCompare(b.start))
}
const overlap = (a,b)=>a.start<b.end && b.start<a.end

function removeMember(e,uid) {
  const team = e.teams.find(t=>t.members.includes(uid))
  if (!team) return
  check(e.phase==='Building','Teams are locked for judging.')
  check(team.members.length>1 || !team.project,'Remove your project before leaving the last spot.')
  team.members = team.members.filter(id=>id!==uid)
  if (!team.members.length) e.teams.splice(e.teams.indexOf(team),1)
}

export function act(e,user,b,images) {
  const uid = user.id, role = find(e.staff,uid)?.role
  const owner = role==='Owner', manager = owner || role==='Manager'
  const me = find(e.attendees,uid), attending = me?.status==='Confirmed'
  const team = e.teams.find(t=>t.members.includes(uid))
  const allow = ok=>check(ok,'You do not have access to this action.',403)
  const active = ()=>check(e.status!=='Draft' && e.status!=='Finished','This event is not active.')
  const build = ()=>{
    active()
    allow(attending)
    check(e.type==='Hackathon' && e.phase==='Building','Teams and submissions are locked.')
  }
  let detail = ''
  switch (b.action) {
    case 'edit': {
      allow(manager)
      const next = details({...b,type:e.type})
      check(next.capacity>=confirmed(e).length,'Capacity is below confirmed registrations.')
      check(e.sessions.every(s=>s.start>=next.start && s.end<=next.end),'Move sessions inside the new dates first.')
      check(e.teams.every(t=>t.members.length<=next.teamSize),'A team already exceeds that size.')
      Object.assign(e,next)
      promote(e)
      break
    }
    case 'status':
      allow(manager)
      check(b.status!=='Draft' || !e.attendees.length,'Cannot hide an event with registrations.')
      detail = e.status = choice(b.status,['Draft','Open','Closed','Finished'])
      break
    case 'invite':
      allow(owner)
      e.invites = e.invites.filter(i=>i.expires>Date.now())
      check(e.invites.length<50,'Revoke an unused invite first.')
      detail = choice(b.role,['Manager','Check-in','Support','Volunteer','Judge'])
      e.invites.unshift({id:key(),code:key(24),role:detail,expires:Date.now()+86400000})
      break
    case 'revoke':
      allow(owner)
      e.invites.splice(e.invites.indexOf(requireItem(e.invites,b.id)),1)
      break
    case 'accept': {
      const invite = e.invites.find(i=>i.code===b.code && i.expires>Date.now())
      check(invite && !role,'Invite is invalid, expired or you are already on staff.')
      check(!me,'Cancel your attendee registration first.')
      e.staff.push({...user,role:invite.role})
      e.invites.splice(e.invites.indexOf(invite),1)
      detail = invite.role
      break
    }
    case 'removeStaff':
      allow(owner && b.id!==uid)
      detail = requireItem(e.staff,b.id).name
      e.staff = e.staff.filter(s=>s.id!==b.id)
      for (const task of e.tasks) if (task.assignee===b.id) task.assignee=''
      if (e.phase!=='Results') for (const t of e.teams) delete t.scores[b.id]
      break
    case 'task':
      allow(manager)
      if (b.assignee) requireItem(e.staff,b.assignee)
      detail = field(b.title,'task',200)
      e.tasks.unshift({id:key(),title:detail,assignee:b.assignee || '',due:b.due ? date(b.due) : '',state:'To do'})
      break
    case 'move': {
      const task = requireItem(e.tasks,b.id)
      allow(manager || task.assignee===uid)
      task.state = choice(b.state,['To do','In progress','Done'])
      detail = task.title+' → '+task.state
      break
    }
    case 'assign':
      allow(manager)
      if (b.assignee) requireItem(e.staff,b.assignee)
      requireItem(e.tasks,b.id).assignee = b.assignee || ''
      break
    case 'notice':
      allow(manager)
      e.notices.unshift({id:key(),text:field(b.text,'announcement',1000),url:link(b.url),at:stamp(),by:user.name})
      break
    case 'floor':
      allow(manager)
      check(e.floors.length<12,'Maximum 12 floors per event.')
      detail = field(b.name,'floor')
      e.floors.push({id:key(),name:detail,image:images.save(b.image),pins:[]})
      break
    case 'pin': {
      allow(manager)
      const floor = requireItem(e.floors,b.floor)
      check(floor.pins.length<80,'Too many markers.')
      floor.pins.push({id:key(),name:field(b.name,'place'),x:number(b.x,0,100),y:number(b.y,0,100),
        note:field(b.note,'instructions',300,true)})
      break
    }
    case 'delete': {
      allow(manager)
      const list = choice(b.list,['tasks','notices','floors','sessions','pins'])
      const items = list==='pins' ? requireItem(e.floors,b.floor).pins : e[list]
      const item = requireItem(items,b.id)
      detail = item.name || item.title || list
      if (item.image) images.remove(item.image)
      items.splice(items.indexOf(item),1)
      break
    }
    case 'import': {
      allow(manager)
      check(e.status!=='Finished','Event has finished.')
      check(Array.isArray(b.rows) && b.rows.length>0 && b.rows.length<=500,'Import 1 to 500 rows at a time.')
      const known = new Set(e.attendees.map(a=>a.contact.toLowerCase()))
      const data = b.rows.map((r,i)=>{
        check(Array.isArray(r) && r.length>=2 && r.length<=4,'Check the columns on row '+(i+1))
        const contact = field(r[1],'email on row '+(i+1),180)
        check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact),'Invalid email on row '+(i+1))
        check(!known.has(contact.toLowerCase()),'Duplicate email on row '+(i+1))
        known.add(contact.toLowerCase())
        return {id:key(),code:key(),claim:key(18),name:field(r[0],'name on row '+(i+1),80),contact,
          organization:field(r[2],'organization',120,true),reference:field(r[3],'reference',60,true),
          at:stamp(),checked:null,status:'Waitlisted'}
      })
      e.attendees.push(...data)
      promote(e)
      detail=data.length+' registrations'
      break
    }
    case 'claim': {
      check(!me && !role && e.status!=='Draft','This account cannot claim a pass.')
      const a=e.attendees.find(a=>a.claim && a.claim===b.claim)
      check(a,'Invalid or already used claim code.')
      for (const s of e.sessions) s.bookings=s.bookings.map(id=>id===a.id?uid:id)
      delete a.claim
      Object.assign(a,{id:uid,handle:user.handle})
      break
    }
    case 'removeImport': {
      allow(manager)
      const a=requireItem(e.attendees,b.id)
      check(a.claim && !a.checked,'Only unclaimed, unused passes can be removed.')
      e.attendees.splice(e.attendees.indexOf(a),1)
      for (const s of e.sessions) s.bookings=s.bookings.filter(id=>id!==a.id)
      promote(e)
      detail=a.name
      break
    }
    case 'register':
      check(e.status==='Open','Registration is closed.')
      check(!me && !role,'Already registered or on staff.')
      const contact = field(b.contact,'email',180)
      check(!e.attendees.some(a=>a.contact.toLowerCase()===contact.toLowerCase()),'Registration unavailable. If you already have a pass, use its claim code.')
      e.attendees.push({...user,name:field(b.name??user.name,'name on pass',80),code:key(),contact,
        organization:field(b.organization,'organisation',120,true),at:stamp(),checked:null,
        status:confirmed(e).length<e.capacity ? 'Confirmed' : 'Waitlisted'})
      check(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.attendees.at(-1).contact),'Enter a valid email.')
      break
    case 'cancel':
      active()
      check(me && !me.checked,'Checked-in registrations cannot be cancelled.')
      removeMember(e,uid)
      e.attendees.splice(e.attendees.indexOf(me),1)
      for (const session of e.sessions) session.bookings = session.bookings.filter(id=>id!==uid)
      promote(e)
      break
    case 'checkin': {
      allow(manager || role==='Check-in')
      active()
      const a = b.code ? e.attendees.find(a=>a.code===b.code) : find(e.attendees,b.id)
      check(a?.status==='Confirmed','No confirmed pass found.')
      check(Boolean(a.checked)===Boolean(b.undo),'Attendance already updated. Refresh the list.')
      a.checked = b.undo ? null : stamp()
      detail = (b.undo?'Reversed · ':'') + a.name
      break
    }
    case 'session':
      allow(manager)
      schedule(e,b)
      detail = b.title
      break
    case 'book': {
      check(e.status!=='Finished','Event has finished.')
      const participant = manager ? b.participant : uid
      allow(find(e.attendees,participant)?.status==='Confirmed')
      const session = requireItem(e.sessions,b.id)
      if (b.release) session.bookings = session.bookings.filter(id=>id!==participant)
      else {
        check(session.bookings.length<session.capacity,'This session is full.')
        check(!e.sessions.some(s=>s.bookings.includes(participant) && overlap(s,session)),'You already have a reservation at that time.')
        session.bookings.push(participant)
      }
      break
    }
    case 'request':
      allow(b.internal ? role : me)
      e.tickets.unshift({id:key(),user:uid,name:user.name,internal:!!b.internal,at:stamp(),
        text:field(b.text,'question',800),reply:'',state:'Open'})
      break
    case 'respond': {
      const t = requireItem(e.tickets,b.id)
      allow(manager || role==='Support')
      t.state = choice(b.state,['Open','In progress','Resolved'])
      t.reply = field(b.reply,'response',800)
      t.by = user.name
      break
    }
    case 'feedback':
      allow(me?.checked)
      e.feedback = e.feedback.filter(f=>f.user!==uid)
      e.feedback.push({user:uid,rating:number(b.rating,1,5),text:field(b.text,'feedback',800,true)})
      break
    case 'team':
      build()
      check(!team,'You already have a team.')
      if (b.code) {
        const target = e.teams.find(t=>t.code===b.code)
        check(target && target.members.length<e.teamSize,'Invalid invite or team full.')
        target.members.push(uid)
      } else {
        const name = field(b.name,'team name',60)
        check(!e.teams.some(t=>t.name.toLowerCase()===name.toLowerCase()),'Team name taken.')
        e.teams.push({id:key(),name,code:key(),members:[uid],scores:{}})
      }
      break
    case 'leave':
      build()
      removeMember(e,uid)
      break
    case 'submit':
      build()
      allow(team)
      team.project = b.withdraw ? null : {title:field(b.title,'project'),url:link(b.url,true),
        description:field(b.description,'pitch',1200),at:stamp()}
      break
    case 'phase':
      allow(manager && e.type==='Hackathon')
      if (b.phase==='Results') {
        const rows = ranking(e)
        check(['Judging','Results'].includes(e.phase) && rows.length && rows.every(r=>r.judges),'Score every submission before publishing.')
      }
      detail = e.phase = choice(b.phase,['Building','Judging','Results'])
      if (e.phase==='Building') for (const t of e.teams) t.scores={}
      if (e.phase==='Judging') {
        for (const t of e.teams) for (const id of Object.keys(t.scores)) {
          if (!find(e.staff,id)) delete t.scores[id]
        }
      }
      break
    case 'score': {
      allow(role==='Judge' || manager)
      const entry = requireItem(e.teams,b.id)
      check(e.phase==='Judging' && entry.project,'Judging is closed or no project submitted.')
      entry.scores[uid] = {impact:number(b.impact,0,10),execution:number(b.execution,0,10),
        originality:number(b.originality,0,10)}
      detail = entry.name
      break
    }
    default: check(false,'Unknown action.')
  }
  e.version++
  if (role || b.action==='accept') {
    e.audit.unshift({by:user.name,action:b.action,detail,at:stamp()})
    e.audit.length = Math.min(e.audit.length,200)
  }
}
