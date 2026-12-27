import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { app } from '../server.js'
import { act,createEvent,view } from '../events.js'
import { matrix } from '../public/qr.js'

const spec={title:'Sensors',type:'Workshop',venue:'Main lab',capacity:1,timezone:'Asia/Kolkata',
  start:'2027-01-02T09:00',end:'2027-01-02T18:00'}
const owner={id:'o',name:'Organizer',handle:'host'}
const guest={id:'a',name:'A',handle:'guest'}
const other={id:'b',name:'B',handle:'other'}
const judge={id:'j',name:'Judge',handle:'judge'}
const reg={action:'register',contact:'sample@example.org'}
function fixture(opts={}) {
  const e=createEvent({...spec,...opts},owner)
  const send=(user,action,b={})=>act(e,user,{action,...b})
  const manage=(action,b)=>send(owner,action,b)
  function invite(u,role) {
    manage('invite',{role})
    const code=e.invites[0].code
    send(u,'accept',{code})
    return code
  }
  manage('status',{status:'Open'})
  return {e,manage,send,invite}
}

test('invites are single use, scoped, and revocable. Volunteers can only update assigned work',()=>{
  const {e,send,manage,invite}=fixture()
  const code=invite(guest,'Volunteer')
  assert.throws(()=>send(other,'accept',{code}))
  manage('task',{title:'Sound',assignee:guest.id})
  const id=e.tasks[0].id
  send(guest,'move',{id,state:'Done'})
  assert.equal(e.tasks[0].state,'Done')
  assert.throws(()=>send(guest,'invite',{role:'Manager'}))
  assert.throws(()=>send(guest,'checkin',{id:'b'}))
  manage('removeStaff',{id:guest.id})
  assert.throws(()=>send(guest,'move',{id,state:'To do'}))
  assert.equal(view(e,guest.id).tasks,undefined)
  manage('invite',{role:'Judge'})
  e.invites[0].expires=0
  assert.throws(()=>send(other,'accept',{code:e.invites[0].code}))
})

test('workshop capacity, scheduling conflicts, waitlist, release and cancellation',()=>{
  const {e,manage,send}=fixture({capacity:2})
  const slot={title:'Session',room:'A',start:spec.start,end:'2027-01-02T10:00',capacity:1}
  manage('session',slot)
  assert.throws(()=>manage('session',slot),/room/)
  manage('session',{...slot,room:'B'})
  act(e,guest,reg)
  act(e,other,{...reg,contact:'other@example.org'})
  act(e,judge,{...reg,contact:'third@example.org'})
  const id=e.sessions[0].id
  send(guest,'book',{id})
  assert.throws(()=>send(guest,'book',{id:e.sessions[1].id}),/already/)
  assert.throws(()=>send(other,'book',{id}),/full/)
  assert.throws(()=>send(judge,'book',{id:e.sessions[1].id}))
  send(guest,'cancel')
  assert.equal(view(e,judge.id).me.status,'Confirmed')
  send(other,'book',{id})
  assert.equal(view(e,owner.id).sessions[0].roster[0],other.name)
  assert.equal(view(e,judge.id).sessions[0].roster,undefined)
  send(other,'book',{id,release:true})
  assert.equal(view(e,other.id).sessions[0].count,0)
})

test('support queues and feedback are separated from public and check-in views',()=>{
  const {e,manage,send,invite}=fixture()
  act(e,guest,reg)
  invite(other,'Support')
  invite(judge,'Check-in')
  send(guest,'request',{text:'Question'})
  send(other,'request',{text:'Staff matter',internal:true})
  assert.equal(view(e,guest.id).tickets.length,1)
  assert.equal(view(e,judge.id).tickets.length,0)
  assert.equal(view(e,other.id).attendees,undefined)
  assert.equal(view(e,judge.id).attendees[0].code,undefined)
  assert.equal(view(e).tickets,undefined)
  send(other,'respond',{id:e.tickets[1].id,state:'Resolved',reply:'Done'})
  assert.equal(view(e,guest.id).tickets[0].reply,'Done')
  assert.throws(()=>send(guest,'feedback',{rating:5}))
  manage('checkin',{id:guest.id})
  send(guest,'feedback',{rating:5})
  assert.equal(view(e,owner.id).feedback[0].rating,5)
})

test('hackathon team caps, submission locks, multiple judges and published ranking',()=>{
  const {e,manage,send,invite}=fixture({type:'Hackathon',teamSize:2,capacity:20})
  invite(judge,'Judge')
  act(e,guest,reg)
  act(e,other,{...reg,contact:'other@example.org'})
  send(guest,'team',{name:'Sensors'})
  const {id,code}=e.teams[0]
  send(other,'team',{code})
  const extra={id:'x',name:'X',handle:'extra'}
  act(e,extra,{...reg,contact:'extra@example.org'})
  assert.throws(()=>send(extra,'team',{code}))
  assert.throws(()=>send(guest,'submit',{title:'Demo',url:'javascript:alert(1)',description:'Test'}))
  send(guest,'submit',{title:'Demo',url:'https://example.org/',description:'Test'})
  manage('phase',{phase:'Judging'})
  assert.throws(()=>send(guest,'leave'))
  assert.throws(()=>manage('phase',{phase:'Results'}))
  const score={id,impact:6,execution:7,originality:9}
  assert.throws(()=>send(guest,'score',score))
  send(judge,'score',score)
  manage('score',{...score,impact:10})
  assert.equal(view(e,guest.id).ranking,undefined)
  assert.equal(view(e,judge.id).entries[0].code,undefined)
  manage('phase',{phase:'Results'})
  assert.equal(view(e).ranking[0].average,24)
  assert.throws(()=>send(judge,'score',score))
  manage('phase',{phase:'Building'})
  assert.deepEqual(e.teams[0].scores,{})
})

async function start(t,options={}) {
  const server=app(options)
  server.listen(0,'127.0.0.1')
  await once(server,'listening')
  const base='http://127.0.0.1:'+server.address().port
  t.after(()=>server.close())
  return function client(initial='') {
    let cookie=initial
    async function request(path,b,status=200) {
      const r=await fetch(base+path,{headers:{cookie,connection:'close','Content-Type':'application/json','X-OpenVenue':'1'},
        ...(b?{method:'POST',body:JSON.stringify(b)}:{})})
      if (r.headers.has('set-cookie')) cookie=r.headers.get('set-cookie').split(';')[0]
      const json=r.headers.get('content-type').includes('application/json')?await r.json():await r.text()
      assert.equal(r.status,status,JSON.stringify(json).slice(0,200))
      return json
    }
    request.cookie=()=>cookie
    request.signup=handle=>request('/api/auth',{action:'signup',name:handle,handle,password:'local-test-pass'})
    return request
  }
}
test('API uses atomic registrations, private tickets, QR codes, stale updates and real SQLite persistence',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ov-test-'))
  const file=join(dir,'db.sqlite')
  t.after(()=>rmSync(dir,{force:true,recursive:true}))
  const client=await start(t,{file,organizerCode:'only-hosts'})
  const host=client(),a=client(),b=client(),publicUser=client()
  await Promise.all([host.signup('host'),a.signup('alice'),b.signup('bob')])
  await a('/api/events',spec,403)
  const {id}=await host('/api/events',{...spec,organizerCode:'only-hosts'})
  const path='/api/events/'+id
  await publicUser(path,null,404)
  assert.equal((await a('/api/home')).events.length,0)
  await a(path,{action:'status',version:1,status:'Open'},403)
  await host(path,{action:'status',version:1,status:'Open'})
  await host(path,{action:'edit',version:1,...spec},409)
  const results=await Promise.all([a(path,reg),b(path,{...reg,contact:"b@example.org"})])
  assert.deepEqual(results.map(d=>d.me.status).sort(),['Confirmed','Waitlisted'])
  const ticket=results.find(r=>r.me.status==='Confirmed').me.code
  assert.equal(ticket.length,16)
  assert.ok(matrix(ticket).flat().every(v=>[0,1].includes(v)))
  const visible=JSON.stringify(await publicUser(path))
  assert.ok(!visible.includes(ticket) && !visible.includes(reg.contact))
  await a(path,{action:'checkin',code:ticket},403)
  await host(path,{action:'checkin',code:ticket})
  await host(path,{action:'checkin',code:ticket},400)
  await host(path,{action:'floor',image:'data:image/svg+xml;base64,AAAA',name:'Lab'},400)
  const updated=await host(path,{action:'floor',image:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFgAI/ScL2AAAAAElFTkSuQmCC',name:'Lab'})
  const floor=updated.floors[0]
  await host(path,{action:'pin',floor:floor.id,x:15,y:50,name:'Door'})
  await publicUser('/images/'+floor.image)
  const again=await start(t,{file})
  const saved=await again(host.cookie())(path)
  assert.equal(saved.floors[0].pins[0].name,'Door')
  assert.equal(saved.attendees.filter(a=>a.checked).length,1)
  await host(path,{action:'delete',list:'floors',id:floor.id,version:saved.version})
  await publicUser('/images/'+floor.image,null,404)
  await publicUser('/server.js',null,404)
  await publicUser('/data/openvenue.sqlite',null,404)
})
test('recovery rotates credentials and invalidates sessions, logout revokes the cookie',async t=>{
  const client=await start(t)
  const a=client(),b=client()
  const {recovery}=await a.signup('member')
  const body={action:'recover',recovery,handle:'member',password:'new-password'}
  await b('/api/auth',body)
  assert.equal((await a('/api/home')).user,undefined)
  await a('/api/auth',body,401)
  await a('/api/auth',{...body,action:'login'})
  const token=a.cookie()
  await a('/api/auth',{action:'logout'})
  assert.equal((await client(token)('/api/home')).user,undefined)
  await a('/api/auth',{action:'demo'},400)
})
test('temporary demo only exposes sample events and all frontend assets resolve',async t=>{
  const client=await start(t,{demo:true})
  const a=client()
  for (const path of ['/','/app.js','/app.css','/art.js','/qr.js']) assert.ok((await a(path)).length)
  await a('/api/auth',{action:'demo'})
  const {events}=await a('/api/home')
  assert.equal(events.length,3)
  assert.ok(events.every(e=>e.role==='Owner'))
})
test('imported rosters preserve slot assignments across one-time claims and hide codes from staff',()=>{
  const {e,manage,send,invite}=fixture()
  invite(judge,'Check-in')
  const row=['Pat','pat@example.org','Campus','E-042']
  assert.throws(()=>manage('import',{rows:[row,row]}))
  assert.equal(e.attendees.length,0)
  manage('import',{rows:[row,['Taylor','taylor@example.org']]})
  manage('session',{title:'Lab',room:'A',start:spec.start,end:spec.end,capacity:1})
  const {id,claim}=view(e,owner.id).attendees[0]
  assert.ok(claim)
  assert.equal(view(e,judge.id).attendees[0].claim,undefined)
  manage('book',{participant:id,id:e.sessions[0].id})
  send(guest,'claim',{claim})
  assert.equal(view(e,guest.id).sessions[0].booked,true)
  assert.throws(()=>send(other,'claim',{claim}))
  assert.throws(()=>manage('removeImport',{id:guest.id}))
  assert.equal(view(e,guest.id).me.reference,'E-042')
})

test('self-hosted device codes are scoped to active sessions, replaceable and single-use',async t=>{
  const client=await start(t)
  const laptop=client(),phone=client()
  const issue={action:'deviceCode'}
  await phone('/api/auth',issue,401)
  const account=await laptop.signup('participant')
  const old=await laptop('/api/auth',issue)
  const current=await laptop('/api/auth',issue)
  await phone('/api/auth',{action:'device',code:old.code},401)
  const login=await phone('/api/auth',{action:'device',code:current.code})
  assert.equal(login.id,account.id)
  await client()('/api/auth',{action:'device',code:current.code},401)
  const pending=await laptop('/api/auth',issue)
  await laptop('/api/auth',{action:'logout'})
  await client()('/api/auth',{action:'device',code:pending.code},401)
  assert.equal((await phone('/api/home')).user.id,account.id)
})
