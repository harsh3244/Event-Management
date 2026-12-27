import test from 'node:test'
import assert from 'node:assert/strict'
import {local} from './local.mjs'
import worker from './dist/server/index.js'
const spec={title:'Robotics',venue:'Lab',capacity:1,timezone:'Asia/Kolkata',type:'Workshop',start:'2027-01-01T10:00',end:'2027-01-01T18:00'}
test('hosted worker enforces identity, persists shared records, manages maps and handles concurrent writes',async()=>{
  const env=local()
  async function req(who,path,b,status=200) {
    const headers={'Content-Type':'application/json','X-OpenVenue':'1'}
    if(who) headers['oai-authenticated-user-id']=who
    const r=await worker.fetch(new Request('https://test.example'+path,{headers,method:b?'POST':'GET',body:JSON.stringify(b)}),env)
    assert.equal(r.status,status)
    return r.headers.get('content-type').includes('json')?r.json():r.text()
  }
  assert.match(await req('', '/'), /app.js/)
  assert.equal((await req('host','/api/home')).events.length,0)
  await req('','/api/events',spec,401)
  const {id}=await req('host','/api/events',spec)
  const path='/api/events/'+id
  await req('guest',path,undefined,404)
  const draft=await req('host',path,{action:'floor',name:'Lab',image:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFgAI/ScL2AAAAAElFTkSuQmCC'})
  const image='/images/'+id+'/'+draft.floors[0].image
  await req('guest',image,undefined,404)
  await req('host',path,{action:'status',status:'Open',version:2})
  await req('guest',image)
  const results=await Promise.all(['a','b'].map(name=>req(name,path,{action:'register',contact:name+'@example.org'})))
  assert.deepEqual(results.map(r=>r.me.status).sort(),['Confirmed','Waitlisted'])
  assert.equal((await req('host',path)).attendees.length,2)
  assert.equal((await req('',path)).attendees,undefined)
  await req('a',path,{action:'notice',text:'unauthorized'},403)
  const code=results.find(x=>x.me.status==='Confirmed').me.code
  await req('host',path,{action:'checkin',code})
  await req('host',path,{action:'checkin',code},400)
  assert.equal((await req('host','/api/home')).events[0].count,1)
})

test('signed-out browsing and pass retrieval reveal no roster, bookings or private contact data',async()=>{
  const env=local()
  async function call(path,user,b,expected=200) {
    const headers={'Content-Type':'application/json','X-OpenVenue':'1'}
    if(user) {
      headers['oai-authenticated-user-id']=user
      headers['oai-authenticated-user-email']=user+'@example.org'
    }
    const r=await worker.fetch(new Request('https://site.example/api/'+path,{headers,method:b?'POST':'GET',body:JSON.stringify(b)}),env)
    assert.equal(r.status,expected)
    return r.json()
  }
  const {id}=await call('events','owner',spec)
  const path='events/'+id
  assert.deepEqual((await call('home')).events,[])
  await call(path,'owner',{action:'status',version:1,status:'Open'})
  const session=(await call(path,'owner',{action:'session',version:2,title:'Lab',room:'A',capacity:1,start:spec.start,end:spec.end})).sessions[0]
  await call(path,null,{action:'register'},401)
  const {me}=await call(path,'first',{action:'register',name:'Nina',contact:'n@example.org'})
  await call(path,'first',{action:'book',id:session.id})
  const queued=await call(path,'next',{action:'register',contact:'two@example.org'})
  assert.equal(queued.position,1)
  const home=await call('home','first')
  assert.equal(home.contact,'first@example.org')
  assert.equal(home.events[0].reservations[0].room,'A')
  const guest=await call('home')
  assert.equal(guest.events.length,1)
  assert.equal(guest.events[0].reservations,undefined)
  assert.equal(guest.contact,undefined)
  const pass=await call(path,null,{action:'gatePass',code:me.code})
  assert.deepEqual(pass.me,{code:me.code,status:'Confirmed',checked:false})
  assert.ok(!JSON.stringify(pass).includes('Nina'))
  await call(path,null,{action:'gatePass',code:queued.me.code},404)
  await call(path,null,{action:'gatePass',code:'invalid'},404)
  await call(path,'first',{action:'cancel'})
  await call(path,null,{action:'gatePass',code:me.code},404)
  assert.equal((await call('home','next')).events[0].registration,'Confirmed')
})
