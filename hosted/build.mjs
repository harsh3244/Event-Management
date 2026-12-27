import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const assets=Object.fromEntries(['index.html','app.css','app.js','qr.js','art.js'].map(n=>['/'+n,read('../public/'+n)]))
mkdirSync('dist/server',{recursive:true})
mkdirSync('dist/.openai',{recursive:true})
writeFileSync('dist/.openai/hosting.json',JSON.stringify({d1:'DB',r2:'BUCKET'}))
writeFileSync('dist/server/index.js',[
  'const resources='+JSON.stringify(assets),
  read('../events.js').replace(/^export /gm,''),
  read('worker.js').replace(/^import .*$/gm,'')
].join('\n'))
