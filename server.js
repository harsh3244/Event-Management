import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, mkdirSync } from 'node:fs'
import { scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { resolve, dirname } from 'node:path'
import { pathToFileURL } from 'node:url'
import { key, check, field, createEvent, act, gatePass, summary, view } from './events.js'
import { seed } from './seed.js'

const hash = v=>createHash('sha256').update(v).digest('hex')
const derive = promisify(scrypt)
const sevenDays = 7*86400
const safeUser = ({id,name,handle})=>({id,name,handle})
const assets = new Map(['index.html','app.js','app.css','qr.js','art.js'].map(name=>[
  name,readFileSync(new URL('./public/'+name,import.meta.url))
]))

async function body(req) {
  check(req.headers['content-type']==='application/json' && req.headers['x-openvenue']==='1','Invalid request.',403)
  const chunks = []
  let size = 0
  for await (const c of req) {
    size += c.length
    check(size<=3000000,'Upload must be under 2 MB.',413)
    chunks.push(c)
  }
  let b
  try { b=JSON.parse(Buffer.concat(chunks)) } catch { check(false,'Invalid JSON.') }
  check(b && typeof b==='object' && !Array.isArray(b),'Object required.')
  return b
}

export function app({file=':memory:',demo=false,organizerCode='',origin=''}={}) {
  if (file!==':memory:') mkdirSync(dirname(file),{recursive:true,mode:0o700})
  const db = new DatabaseSync(file)
  db.exec(`PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY, name TEXT, handle TEXT UNIQUE, salt TEXT, password BLOB, recovery TEXT);
    CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY, uid TEXT REFERENCES users(id), expires INTEGER);
    CREATE TABLE IF NOT EXISTS devices(
      code TEXT PRIMARY KEY, session TEXT UNIQUE REFERENCES sessions(token) ON DELETE CASCADE,
      expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS events(id TEXT PRIMARY KEY, doc TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS images(id TEXT PRIMARY KEY, event TEXT, mime TEXT, bytes BLOB);`)
  const sql = s=>db.prepare(s)
  const save = e=>sql('INSERT OR REPLACE INTO events VALUES(?,?)').run(e.id,JSON.stringify(e))
  if (demo) seed(u=>sql('INSERT INTO users(id,name,handle) VALUES(?,?,?)').run(u.id,u.name,u.handle),save)
  function get(id) {
    const row = sql('SELECT doc FROM events WHERE id=?').get(id)
    check(row,'Event not found.',404)
    return JSON.parse(row.doc)
  }
  function images(event) {
    return {
      save(data) {
        const m = typeof data==='string' && /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(data)
        check(m,'Select a PNG or JPEG map.')
        const bytes = Buffer.from(m[2],'base64')
        check(bytes.length<=2097152 && bytes.subarray(0,m[1]==='png'?8:3).toString('hex')===
          (m[1]==='png'?'89504e470d0a1a0a':'ffd8ff'),'Invalid image or larger than 2 MB.')
        const id = key()
        sql('INSERT INTO images VALUES(?,?,?,?)').run(id,event,'image/'+m[1],bytes)
        return id
      },
      remove(id) { sql('DELETE FROM images WHERE id=? AND event=?').run(id,event) }
    }
  }
  // No awaits inside a transaction. Capacity, invites and check-in share one write lock.
  function transaction(work) {
    db.exec('BEGIN IMMEDIATE')
    try {
      const result = work()
      db.exec('COMMIT')
      return result
    } catch (err) {
      db.exec('ROLLBACK')
      throw err
    }
  }
  const attempts = new Map()
  function limit(req,kind,max) {
    const now = Date.now()
    const bucket = kind+req.socket.remoteAddress
    if (attempts.size>5000) for (const [k,v] of attempts) if (v.until<=now) attempts.delete(k)
    if (!attempts.has(bucket) || attempts.get(bucket).until<=now) attempts.set(bucket,{n:0,until:now+60000})
    check(++attempts.get(bucket).n<=max,'Too many requests. Try again in a minute.',429)
  }
  async function auth(b) {
    if (b.action==='demo' && demo) return safeUser(sql("SELECT * FROM users WHERE handle='organizer'").get())
    if (b.action==='device') {
      const digest=hash(field(b.code,'device code',24))
      return transaction(()=>{
        const now=Date.now()
        const account=sql(`SELECT id,name,handle FROM devices
          JOIN sessions ON devices.session=sessions.token JOIN users ON users.id=sessions.uid
          WHERE devices.code=? AND devices.expires>? AND sessions.expires>?`).get(digest,now,now)
        check(account,'Invalid or expired sign-in code.',401)
        sql('DELETE FROM devices WHERE code=?').run(digest)
        return account
      })
    }
    const handle = field(b.handle,'username',32).toLowerCase()
    check(/^[a-z0-9_-]{3,32}$/.test(handle),'Username needs 3–32 letters, digits, underscores or hyphens.')
    check(typeof b.password==='string' && b.password.length>=10 && b.password.length<=200,'Use 10–200 characters for your password.')
    const row = sql('SELECT * FROM users WHERE handle=?').get(handle)
    const login = b.action==='login'
    const salt = login && row ? row.salt : key(16)
    const password = await derive(b.password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024})
    if (login) {
      check(row?.password && timingSafeEqual(password,row.password) &&
        sql('SELECT 1 FROM users WHERE id=? AND salt=?').get(row.id,salt),'Incorrect username or password.',401)
      return safeUser(row)
    }
    const recovery = key(24)
    if (b.action==='recover') {
      return transaction(()=>{
        check(row && sql('UPDATE users SET salt=?, password=?, recovery=? WHERE id=? AND recovery=?')
          .run(salt,password,hash(recovery),row.id,hash(field(b.recovery,'recovery key'))).changes,
        'Incorrect username or recovery key.',401)
        sql('DELETE FROM sessions WHERE uid=?').run(row.id)
        return {...safeUser(row),recovery}
      })
    }
    check(b.action==='signup','Invalid action.')
    const name = field(b.name,'display name',80)
    const id = key()
    check(sql('INSERT OR IGNORE INTO users VALUES(?,?,?,?,?,?)').run(id,name,handle,salt,password,hash(recovery)).changes,
      'Username already taken.',409)
    return {id,name,handle,recovery}
  }

  const server = createServer(async(req,res)=>{
    res.setHeader('Content-Security-Policy',"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'")
    res.setHeader('X-Content-Type-Options','nosniff')
    res.setHeader('Referrer-Policy','no-referrer')
    res.setHeader('Cache-Control','no-store')
    const send = (data,type='application/json')=>{
      res.setHeader('Content-Type',type)
      res.end(type==='application/json'?JSON.stringify(data):data)
    }
    try {
      const path = req.url.split('?')[0]
      const name = path==='/' ? 'index.html' : path.slice(1)
      if (req.method==='GET' && assets.has(name)) {
        return send(assets.get(name),name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html; charset=utf-8')
      }
      const token = hash(req.headers.cookie?.match(/(?:^|;\s*)ov=([\w-]+)/)?.[1] || '')
      const user = sql('SELECT id,name,handle FROM users JOIN sessions ON users.id=sessions.uid WHERE token=? AND expires>?').get(token,Date.now())
      const uid = user?.id
      if (req.method==='GET' && path.startsWith('/images/')) {
        const row = sql('SELECT * FROM images WHERE id=?').get(path.slice(8))
        check(row,'No such map.',404)
        view(get(row.event),uid)
        return send(row.bytes,row.mime)
      }
      if (req.method==='GET' && path==='/api/home') {
        const events = []
        for (const {doc} of sql('SELECT doc FROM events').iterate()) {
          const e = summary(JSON.parse(doc),uid)
          if (e.status!=='Draft' || e.role) events.push(e)
        }
        return send({demo,user,restricted:!!organizerCode,events:events.sort((a,b)=>a.start.localeCompare(b.start))})
      }
      const match = /^\/api\/events\/([\w-]+)$/.exec(path)
      if (req.method==='GET' && match) return send(view(get(match[1]),uid))
      check(req.method==='POST','Not found.',404)
      const expected = origin || 'http://'+req.headers.host
      check(!req.headers.origin || req.headers.origin===expected,'Origin mismatch. Check PUBLIC_ORIGIN.',403)
      limit(req,'write',600)
      const b = await body(req)
      const cookie = (value,age)=>res.setHeader('Set-Cookie',`ov=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${expected.startsWith('https:')?'; Secure':''}`)
      if (path==='/api/auth') {
        sql('DELETE FROM sessions WHERE expires<=?').run(Date.now())
        if (b.action==='logout') {
          sql('DELETE FROM sessions WHERE token=?').run(token)
          cookie('',0)
          return send({})
        }
        limit(req,'auth',60)
        sql('DELETE FROM devices WHERE expires<=?').run(Date.now())
        if (b.action==='deviceCode') {
          check(user,'Sign in on this device first.',401)
          const code=key(18)
          sql('INSERT OR REPLACE INTO devices VALUES(?,?,?)').run(hash(code),token,Date.now()+300000)
          return send({code})
        }
        const account = await auth(b)
        const sid = key(32)
        sql('DELETE FROM sessions WHERE token=?').run(token)
        sql('INSERT INTO sessions VALUES(?,?,?)').run(hash(sid),account.id,Date.now()+sevenDays*1000)
        cookie(sid,sevenDays)
        return send(account)
      }
      if (match && b.action==='gatePass') {
        limit(req,'pass',60)
        return send(gatePass(get(match[1]),b.code))
      }
      check(user,'Sign in to continue.',401)
      if (path==='/api/events') {
        check(!organizerCode || b.organizerCode===organizerCode,'Organizer code required.',403)
        limit(req,'create',30)
        const event = createEvent(b,user)
        save(event)
        return send({id:event.id})
      }
      check(match,'Not found.',404)
      return send(transaction(()=>{
        const e = get(match[1])
        if (['edit','status','phase','session','delete','respond'].includes(b.action)) {
          check(b.version===e.version,'Event changed. Refresh and try again.',409)
        }
        act(e,user,b,images(e.id))
        save(e)
        return view(e,uid)
      }))
    } catch (err) {
      res.statusCode=err.status || 500
      if (!err.status) console.error(err)
      send({error:err.status ? err.message : 'Could not complete request.'})
    }
  })
  server.on('close',()=>db.close())
  return server
}

if (process.argv[1] && import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
  const demo = process.argv.includes('--demo')
  const port = Number(process.env.PORT || 3000)
  const host = demo ? '127.0.0.1' : process.env.HOST || '127.0.0.1'
  const origin = process.env.PUBLIC_ORIGIN ? new URL(process.env.PUBLIC_ORIGIN).origin : ''
  if (host!=='127.0.0.1' && !origin) throw Error('Set PUBLIC_ORIGIN before binding externally.')
  app({file:demo?':memory:':process.env.DB_PATH || 'data/openvenue.sqlite',demo,
    organizerCode:demo?'':process.env.ORGANIZER_CODE,origin})
    .listen(port,host,()=>console.log(`OpenVenue · ${origin || 'http://'+host+':'+port}${demo?' · temporary demo':''}`))
}
