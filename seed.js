import { createEvent, key } from './events.js'

// Fictional records for demo sessions only.
export function seed(addUser,save) {
  const owner = {name:'Alex Rivera',handle:'organizer',id:key()}
  addUser(owner)
  const date = n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10)
  const examples = [
    ['Hackathon','Circuit Breakers','Innovation Hall, Mumbai',8,120,46,'Build a prototype that makes city life easier. Meet mentors, find teammates and present a working demo to the jury.'],
    ['Workshop','Robotics Lab','Engineering Block, Pune',15,40,32,'Assemble, program and test your own line-following robot. Kits are provided. Bring a laptop.'],
    ['Event','Design Assembly','Campus Auditorium, Mumbai',24,200,76,'A day of creative talks, portfolio reviews and conversations with local designers.']
  ]
  for (const [type,title,venue,n,capacity,count,description] of examples) {
    const time = hour=>date(n)+'T'+hour+':00'
    const e = createEvent({title,type,description,venue,start:time('09'),end:time('18'),timezone:'Asia/Kolkata',teamSize:4,capacity},owner)
    e.status='Open'
    e.staff.push({name:'Sam Lee',handle:'sam',role:'Volunteer',id:key()})
    e.attendees = Array.from({length:count},(_,i)=>({id:key(),name:'Guest '+(i+1),handle:'guest'+(i+1),
      code:key(),contact:'guest'+i+'@example.org',organization:'City College',at:new Date().toISOString(),status:'Confirmed',checked:null}))
    e.tasks = ['Confirm room allocations','Prepare welcome desk','Check projector and audio'].map((title,i)=>({
      id:key(),title,assignee:e.staff[i%2].id,due:time('09'),state:['Done','In progress','To do'][i]}))
    e.sessions = ['Doors open & check-in',type==='Workshop'?'Build your first circuit':'Opening keynote','Showcase & wrap-up'].map((title,i)=>({
      id:key(),title,start:time(['09','10','16'][i]),end:time(['10','12','17'][i]),room:i?'Main hall':'Lobby',speaker:owner.name,capacity,bookings:[]}))
    e.notices=[{id:key(),by:owner.name,at:new Date().toISOString(),text:'Please enter through Gate 2 and keep your event pass handy.'}]
    save(e)
  }
}
