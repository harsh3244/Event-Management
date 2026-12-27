// GitHub Pages entry only. The server never serves this adapter or its imports.
import { act, check, createEvent, key, summary, view } from './events.js'
import { seed } from './seed.js'

const events = new Map()
const files = new Map()
let organizer, user
const guest = {name:'Taylor Morgan',handle:'guest',id:key()}
seed(u=>{organizer=u},e=>events.set(e.id,e))
export const image = id=>files.get(id)

export function request(path,b) {
  if (path==='home') return {demo:true,user,events:[...events.values()]
    .map(e=>summary(e,user?.id)).filter(c=>c.role || c.status!=='Draft')}
  if (path==='auth') {
    user = b.action==='demo'?organizer:b.action==='guest'?guest:undefined
    return user || {}
  }
  if (path==='events') {
    const e = createEvent(b,user)
    events.set(e.id,e)
    return {id:e.id}
  }
  const id=path.split('/')[1]
  const e=structuredClone(events.get(id))
  check(e,'This demo resets on reload. Pick an event from Discover.')
  if (b) {
    act(e,user,b,{
      save(data) {
        check(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/.test(data),'Upload a PNG or JPEG.')
        const id=key()
        files.set(id,data)
        return id
      },
      remove(id) { files.delete(id) }
    })
    events.set(id,e)
  }
  return view(e,user?.id)
}
