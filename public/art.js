const paths = {
  compass:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0 M16 8l-2 6-6 2 2-6z',
  calendar:'M3 5h18v16H3z M7 3v4m10-4v4M3 10h18M7 14h2m4 0h2m-8 3h2',
  ticket:'M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4z M15 6v2m0 3v2m0 3v2',
  people:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M8.5 3a4 4 0 1 0 .01 0M16 4a4 4 0 0 1 0 7m1 3q5 1 5 7',
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  pin:'M12 22S4 14 4 10a8 8 0 1 1 16 0c0 4-8 12-8 12M12 7a3 3 0 1 0 .01 0',
  clock:'M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0M12 6v6l4 2',
  plus:'M5 12h14M12 5v14', close:'M6 6l12 12M18 6 6 18', arrow:'M4 12h16m-6-6 6 6-6 6',
  back:'M20 12H4m6-6-6 6 6 6', search:'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0M15 15l6 6',
  grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  chat:'M3 4h18v14H9l-6 4zM7 9h10M7 13h6',menu:'M3 6h18M3 12h18M3 18h18',
  judge:'M8 21h8m-4 0v-6M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 6 4 6M18 5h4q0 6-4 6',
  share:'M9 8h-5v13h16V8h-5M12 14V2m-4 4 4-4 4 4',
  exit:'M10 3H4v18h6m-1-9h13m-5 5 5-5-5-5',
  check:'M4 12l5 5L20 6', refresh:'M20 9a8.5 8.5 0 1 0 0 6M20 3v6h-6',
  bolt:'M13 2 4 14h7l-1 8 10-13h-8z'
}
export const icon = n=>`<svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[n]}"/></svg>`
export const logo=`<svg width="34" height="34" viewBox="0 0 36 36"><rect width="36" height="36" rx="11" fill="#6346ec"/><path d="M6 10h7l5 12 5-12h7l-8 17h-8z" fill="white"/><circle cx="18" cy="10" r="3" fill="#c5ff69"/></svg>`
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
const star=(x,y,size,color)=>`<path transform="translate(${x} ${y}) scale(${size})" fill="${color}" d="M0-10Q1 0 10 0Q0 1 0 10Q-1 0-10 0Q0-1 0-10"/>`

export function art(type) {
  const hack=type==='Hackathon', lab=type==='Workshop'
  const bg=hack?'#24194d':lab?'#a7e5d8':'#ffad88'
  const drawing=hack ? `
    <g fill="none" stroke="#a28aff" stroke-width="1.35">${repeat(21,i=>`<ellipse cx="${170+i*6}" cy="100" rx="160" ry="56" transform="rotate(${i*4-56} ${170+i*6} 100)"/>`)}</g>
    <g transform="translate(206,100) rotate(-12)"><path fill="#ccff6a" d="M2-76l-65 86h48l-10 64L56-14H5l30-62z"/></g>
    ${star(76,45,1.8,'#fff')}${star(338,139,2,'#ceff75')}${star(310,38,1,'white')}`
  :lab?`
    <g stroke="#186964" stroke-width="1.4" fill="none">${repeat(12,i=>`<path d="M0 ${10+i*9}h${50+i*9}l80 80h300"/>`)}</g>
    <g transform="translate(200,101) rotate(16)">
    ${repeat(6,i=>`<rect x="-84" y="${-63+i*5}" width="168" height="104" rx="36" stroke="#0c4140" stroke-width="3" fill="${i===5?'#f8ffe9':'#26988a'}"/>`)}
    <rect x="-65" y="-21" width="130" height="62" rx="29" fill="#133f40"/><g fill="#bfff7f"><rect x="-33" y="-5" width="12" height="29" rx="6"/><rect x="21" y="-5" width="12" height="29" rx="6"/></g>
    <path d="M0-37v-27" stroke="#103934" stroke-width="6"/><circle cy="-66" r="10" fill="#ff754d"/></g>
    ${star(62,150,2,'#f7ffdf')}${star(331,59,2,'#133f40')}`
  :`<g transform="translate(190 100)">${repeat(18,i=>`<ellipse rx="96" ry="26" fill="${i%2?'#ff6846':'#ffdfac'}" stroke="#692449" stroke-width="1.5" transform="rotate(${i*20}) translate(50)"/>`)}
    <circle r="51" fill="#6a284b"/><circle r="38" fill="#ffda68"/>${star(0,0,3,'#6a284b')}</g>${star(45,56,2,'white')}${star(344,140,2,'#70254b')}`
  return `<svg aria-hidden="true" class="art" viewBox="0 0 400 200" preserveAspectRatio="xMidYMid slice" style="background:${bg}">${drawing}</svg>`
}
