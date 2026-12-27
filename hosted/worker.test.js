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
