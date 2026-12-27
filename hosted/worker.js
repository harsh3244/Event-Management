import {key,check,act,gatePass,summary,view,createEvent} from '../events.js'

const secure = {
  'Cache-Control':'private, no-store',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'self'"
}
const json=(data,status=200)=>Response.json(data,{status,headers:secure})
const encode=new TextEncoder()

// Identity is supplied by the hosting gateway. Never trust a submitted user ID.
async function identity(headers) {
  const id=headers.get('oai-authenticated-user-id')
  if (!id) return
  const bytes=await crypto.subtle.digest('SHA-256',encode.encode('OpenVenue:'+id))
  const uid=Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('').slice(0,32)
  let name=headers.get('oai-authenticated-user-full-name') || ''
  if(headers.get('oai-authenticated-user-full-name-encoding')==='percent-encoded-utf-8') {
    try {name=decodeURIComponent(name)} catch {name=''}
  }
  const handle='member-'+uid.slice(0,8)
  return {id:uid,name:name.trim().slice(0,80)||handle,handle}
}

async function get(db,id) {
  const row=await db.prepare('SELECT doc FROM events WHERE id=?').bind(id).first()
  check(row,'Event not found.',404)
  return JSON.parse(row.doc)
}

function upload(data) {
  const m=typeof data==='string' && /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(data)
  check(m,'Use a PNG or JPEG.')
  let binary
  try {binary=atob(m[2])} catch {check(false,'Invalid image.')}
  check(binary.length<=2097152 && binary.startsWith(m[1]==='png'?'\x89PNG\r\n\x1a\n':'\xff\xd8\xff'),'Invalid map or file above 2 MB.')
  return {bytes:Uint8Array.from(binary,c=>c.charCodeAt(0)),type:'image/'+m[1]}
}

async function update(env,id,user,b) {
  for (let attempt=0;attempt<4;attempt++) {
    const e=await get(env.DB,id)
    const version=e.version
    if (['edit','status','phase','session','delete','respond'].includes(b.action)) {
      check(b.version===version,'Event changed. Refresh and try again.',409)
    }
    let file,remove
    act(e,user,b,{
      save(data) {
        file={...upload(data),id:key()}
        return file.id
      },
      remove(image) {remove=image}
    })
    const out=view(e,user.id)
    const doc=JSON.stringify(e)
    check(encode.encode(doc).length<1900000,'This event has reached its storage limit.',413)
    if(file) await env.BUCKET.put(id+'/'+file.id,file.bytes,{httpMetadata:{contentType:file.type}})
    // Compare and swap serializes competing registrations, bookings and scans.
    const saved=await env.DB.prepare('UPDATE events SET doc=?, version=? WHERE id=? AND version=?')
      .bind(doc,e.version,id,version).run()
    if (saved.meta.changes===1) {
      if(remove) await env.BUCKET.delete(id+'/'+remove).catch(()=>console.warn('Map cleanup pending'))
      return json(out)
    }
    if(file) await env.BUCKET.delete(id+'/'+file.id)
  }
  return json({error:'Busy event. Please refresh and try again.'},409)
}

async function route(req,env) {
  const url=new URL(req.url)
  const path=url.pathname==='/'?'/index.html':url.pathname
  if (req.method==='GET' && Object.hasOwn(resources,path)) {
    const type=path.endsWith('.js')?'text/javascript':path.endsWith('.css')?'text/css':'text/html'
    return new Response(resources[path],{headers:{...secure,'Content-Type':type+'; charset=utf-8'}})
  }
  const user=await identity(req.headers)
  const uid=user?.id
  const match=path.match(/^\/api\/events\/([\w-]{16})$/)
  if(req.method==='GET') {
    if(path==='/api/home') {
      const events=[]
      let cursor=''
      while(true) {
        const {results}=await env.DB.prepare('SELECT id,doc FROM events WHERE id>? ORDER BY id LIMIT 25').bind(cursor).all()
        for(const row of results) {
          cursor=row.id
          const card=summary(JSON.parse(row.doc),uid)
          if(card.status!=='Draft'||card.role) events.push(card)
        }
        if(results.length<25) break
      }
      return json({user,hosted:true,contact:user?req.headers.get('oai-authenticated-user-email'):undefined,events:events.sort((a,b)=>a.start.localeCompare(b.start))})
    }
    if(match) return json(view(await get(env.DB,match[1]),uid))
    const image=path.match(/^\/images\/([\w-]{16})\/([\w-]{16})$/)
    if(image) {
      const e=view(await get(env.DB,image[1]),uid)
      check(e.floors.some(f=>f.image===image[2]),'Unknown map.',404)
      const obj=await env.BUCKET.get(image[1]+'/'+image[2])
      check(obj,'Map not found.',404)
      return new Response(obj.body,{headers:{...secure,'Content-Type':obj.httpMetadata.contentType}})
    }
  }
  check(req.method==='POST' && (path==='/api/events'||match),'Not found.',404)
  check(req.headers.get('X-OpenVenue')==='1' && req.headers.get('Content-Type')==='application/json' &&
    (!req.headers.has('Origin')||req.headers.get('Origin')===url.origin),'Invalid request.',403)
  check(Number(req.headers.get('Content-Length'))<=3000000,'Upload too large.',413)
  const raw=await req.text()
  check(raw.length<=3000000,'Upload too large.',413)
  let b
  try {b=JSON.parse(raw)} catch {check(false,'Invalid JSON.')}
  check(b && typeof b==='object' && !Array.isArray(b),'Object required.')
  if(match && b.action==='gatePass') return json(gatePass(await get(env.DB,match[1]),b.code))
  check(user,'Sign in to continue.',401)
  if (match) return update(env,match[1],user,b)
  const e=createEvent(b,user)
  await env.DB.prepare('INSERT INTO events(id,version,doc) VALUES(?,?,?)').bind(e.id,e.version,JSON.stringify(e)).run()
  return json({id:e.id})
}

export default {
  async fetch(request,env) {
    try {return await route(request,env)}
    catch(err) {
      if (!err.status) console.error(err.message)
      return json({error:err.status?err.message:'Could not complete request. Please retry.'},err.status||500)
    }
  }
}
