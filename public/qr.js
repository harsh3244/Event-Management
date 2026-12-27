// Version 1-L, byte mode, fixed mask 0. Passes contain 16 ASCII characters.
export function matrix(code) {
  const bits = '0100'+'00010000'+Array.from(code,c=>c.charCodeAt(0).toString(2).padStart(8,'0')).join('')+'0000'
  const bytes = bits.match(/.{8}/g).map(s=>parseInt(s,2)).concat(236)
  const multiply = (a,b)=>{
    let out=0
    while (b) {
      if (b&1) out ^= a
      b >>= 1
      a = (a<<1) ^ (a&128 ? 0x11d : 0)
    }
    return out
  }
  const ecc = Array(7).fill(0)
  for (const byte of bytes) {
    const factor = byte ^ ecc.shift()
    ecc.push(0)
    ;[127,122,154,164,11,68,117].forEach((g,i)=>ecc[i]^=multiply(g,factor))
  }
  const modules = Array.from({length:21},()=>Array(21).fill(null))
  for (let i=0;i<21;i++) modules[i][6]=modules[6][i]=1-i%2
  for (const [cx,cy] of [[3,3],[17,3],[3,17]]) {
    for (let y=-4;y<=4;y++) for (let x=-4;x<=4;x++) {
      const r = Math.max(Math.abs(x),Math.abs(y))
      if (modules[cy+y]?.[cx+x]!==undefined) modules[cy+y][cx+x]=Number(r!==2 && r!==4)
    }
  }
  const bit=i=>(0x77c4>>i)&1
  for (let i=0;i<15;i++) {
    if (i<8) modules[i<6?i:i+1][8]=bit(i)
    else modules[8][i===8?7:14-i]=bit(i)
    if (i<8) modules[8][20-i]=bit(i)
    else modules[6+i][8]=bit(i)
  }
  modules[13][8]=1
  const stream = bytes.concat(ecc).map(n=>n.toString(2).padStart(8,'0')).join('')
  let pos=0,up=true
  for (let col=20;col>0;col-=2) {
    if (col===6) col--
    for (let row=0;row<21;row++) {
      const y=up?20-row:row
      for (const x of [col,col-1]) if (modules[y][x]===null) {
        modules[y][x]=Number(stream[pos++]) ^ (1-(x+y)%2)
      }
    }
    up=!up
  }
  return modules
}

export function qr(code) {
  const path = matrix(code).map((row,y)=>row.map((v,x)=>v?`M${x} ${y}h1v1h-1z`:'').join('')).join('')
  return `<svg class="qr" role="img" aria-label="Check-in QR code" viewBox="-4 -4 29 29" shape-rendering="crispEdges"><rect x="-4" y="-4" width="29" height="29" fill="white"/><path d="${path}"/></svg>`
}
