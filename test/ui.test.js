import test from 'node:test'
import assert from 'node:assert/strict'
import { seed } from '../seed.js'
import { summary, view, act } from '../events.js'

const events = new Map()
let owner,user
seed(u=>{owner=u},e=>events.set(e.id,e))
function request(path,b) {
  if (path==='home') return {user,events:[...events.values()].map(e=>summary(e,user?.id))}
  if (path==='auth') {
    user=b.action==='demo'?owner:{id:'attendee',name:'Guest',handle:'guest'}
    return user
  }
  const e=events.get(path.split('/')[1])
  if (b) act(e,user,b)
  return view(e,user?.id)
}
globalThis.fetch=async path=>Response.json(request(path.slice(5)))

// Render the actual modules against the in-memory adapter with a minimal DOM.
// These are template and routing smoke tests, not pixel or browser tests.
test('client renders discovery, organizer panels and attendee pass via API responses',async()=>{
  const root={innerHTML:''}
  const modal={close(){},open:false}
  const callbacks={}
  globalThis.location={hash:'',href:'https://example.org/events/'}
  globalThis.document={
    documentElement:{hasAttribute:()=>true},
    querySelector:s=>s==='#root'?root:s==='#dialog'?modal:{offsetLeft:0},
    addEventListener(){}
  }
  globalThis.window={scrollTo(){},addEventListener:(k,fn)=>{callbacks[k]=fn}}
  await import('../public/app.js')
  const open=async path=>{
    location.hash='#'+path
    callbacks.hashchange()
    await new Promise(resolve=>setImmediate(resolve))
    assert.doesNotMatch(root.innerHTML,/Could not load this page/)
    return root.innerHTML
  }
  assert.match(await open(''),/Circuit Breakers/)
  assert.doesNotMatch(await open(''),/Create event|Plan your next event/)
  assert.match(await open('passes'),/Open with pass code/)
  assert.match(await open('agenda'),/Sign in to find your schedule/)
  assert.match(await open('manage'),/Organizer workspace/)
  const {id}=request('home').events[0]
  request('auth',{action:'demo'})
  for (const [tab,title] of Object.entries({overview:'Open tasks',schedule:'Add session',map:'Add floor',
    staff:'Task board',attendance:'Guest list',help:'Internal team issues',reports:'Recent staff activity',projects:'Change phase'})) {
    assert.ok((await open('event/'+id+'/'+tab)).includes(title),tab)
  }
  request('events/'+id,{action:'notice',text:'<img src=x onerror=alert(1)>'})
  request('auth',{action:'guest'})
  request('events/'+id,{action:'register',contact:'sample@example.org'})
  const html=await open('event/'+id)
  assert.match(html,/Your event pass/)
  assert.match(await open('passes'),/Show QR pass/)
  assert.match(await open('agenda'),/Your itinerary/)
  assert.match(html,/&lt;img/)
  assert.doesNotMatch(html,/Guest list|Open tasks|<img src=x/)
  assert.match(await open('event/'+id+'/projects'),/Create team/)
  assert.match(await open('event/'+id+'/schedule'),/Reserve seat/)
})
