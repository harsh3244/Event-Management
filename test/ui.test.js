import test from 'node:test'
import assert from 'node:assert/strict'
import { request } from '../sandbox.js'

// Render the actual modules against the in-memory adapter with a minimal DOM.
// These are template and routing smoke tests, not pixel or browser tests.
test('Pages sandbox renders discovery, organizer panels and attendee pass without a backend',async()=>{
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
  assert.match(html,/&lt;img/)
  assert.doesNotMatch(html,/Guest list|Open tasks|<img src=x/)
  assert.match(await open('event/'+id+'/projects'),/Create team/)
  assert.match(await open('event/'+id+'/schedule'),/Reserve seat/)
})
