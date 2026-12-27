// Local-only stand-ins for hosted bindings. Excluded from the Worker.
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
export function local() {
  const db=new DatabaseSync(':memory:')
  db.exec(readFileSync('drizzle/0000_events.sql','utf8'))
  const objects=new Map()
  return {
    DB:{prepare(sql){
      const stmt=db.prepare(sql)
      return {bind(...args){return {
        async first(){return stmt.get(...args)},
        async all(){return {results:stmt.all(...args)}},
        async run(){return {meta:stmt.run(...args)}}
      }}}
    }},
    BUCKET:{
      async put(name,body,meta){objects.set(name,{body,...meta})},
      async get(name){return objects.get(name)},
      async delete(name){objects.delete(name)}
    }
  }
}
