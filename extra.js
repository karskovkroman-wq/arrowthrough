(()=>{
// EDIT DATES HERE: [name, start, end, note]. Times are UTC.
const EVENTS={
'Steam sales':[
['Winter Sale','2026-12-17T18:00Z','2027-01-04T18:00Z'],
['Spring Sale','2027-03-18T17:00Z','2027-03-25T17:00Z'],
['Summer Sale','2027-06-24T17:00Z','2027-07-08T17:00Z']],
'Overwatch':[
['Winter Wonderland','2026-12-08T19:00Z','2027-01-04T19:00Z','Time is approximate'],
['Season 6: Chasing Shadows','2026-12-08T19:00Z','2027-02-16T19:00Z','End date not confirmed']]};
const APPS={Instagram:'instagram',Telegram:'telegram',Facebook:'facebook','X (Twitter)':'twitter',WhatsApp:'whatsapp',Messenger:'facebook-messenger',Roblox:'roblox'};
const el=(tag,cls,text,to)=>{const e=document.createElement(tag);e.className=cls||'';e.textContent=text||'';if(to)to.append(e);return e};
const get=k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}};
const left=ms=>{const s=Math.max(0,ms/1000|0);return (s/86400|0)+'d '+(s/3600%24|0)+'h '+(s/60%60|0)+'m '+s%60+'s'};
document.head.insertAdjacentHTML('beforeend','<style>.tabs{z-index:5}body .tabs{bottom:calc(72px + env(safe-area-inset-bottom))}body main,body .page{padding-bottom:170px}.w{width:100%;text-align:left;margin-top:8px}.big{font-size:2.6rem;width:100%;padding:12px;border-radius:8px}.row{display:flex;gap:6px}.row .w{border-radius:8px}.logo{user-select:none;-webkit-tap-highlight-color:transparent}.note{background:var(--card);padding:6px 10px;margin-top:8px;font-size:.85rem}</style>');

// Countdowns and app links, placed under Epic games
window.xToday=to=>{
  for(const [group,list] of Object.entries(EVENTS)){
    el('h2','',group,to);
    const live=list.filter(e=>Date.parse(e[2])>Date.now());
    if(!live.length)el('p','chip','No dates saved yet',to);
    live.forEach(([name,a,b,note])=>{const c=el('div','box note',name+(note?' ('+note+')':''),to),t=el('small','',' ',c);t.style.display='block';t.dataset.a=Date.parse(a);t.dataset.b=Date.parse(b)});
  }
  el('h2','','Check for outages',to);
  for(const [name,slug] of Object.entries(APPS)){const a=el('a','chip w',name+' on Downdetector ↗',to);a.style.display='block';a.href='https://downdetector.com/status/'+slug+'/';a.target='_blank';a.rel='noopener'}
  tick();
};

// Clock
const page=document.getElementById('time');
const local=Intl.DateTimeFormat().resolvedOptions().timeZone;
const popular=['Asia/Manila','Asia/Tokyo','Asia/Seoul','Asia/Singapore','Asia/Dubai','Europe/London','Europe/Paris','America/New_York','America/Los_Angeles','America/Sao_Paulo','Australia/Sydney','UTC'];
const zones=[...new Set([local,...popular,...(Intl.supportedValuesOf?.('timeZone')||[])])];
const valid=z=>zones.includes(z)?z:null;
let zone=valid(get('zone')),star=valid(get('star'));
el('h2','','Date and time',page);
const clock=el('button','chip big','',page),date=el('p','chip','',page),hint=el('p','note','Click the time to change the timezone',page),pinned=el('div','','',page),panel=el('div','','',page);
panel.hidden=true;
const find=el('input','q','',panel);find.placeholder='Search timezone…';find.style.marginTop='8px';
const rows=el('div','','',panel);
const fmt=(z,o)=>new Intl.DateTimeFormat(undefined,{timeZone:z,...o}).format(new Date());
function row(z,to){
  const r=el('div','row','',to),b=el('button','chip w','',r),s=el('button','chip w',z===star?'★':'☆',r);
  b.dataset.z=z;s.style.width='52px';s.setAttribute('aria-label','Star '+z);
  b.onclick=()=>{zone=z;set('zone',z);hint.hidden=true;panel.hidden=true;tick()};
  s.onclick=()=>{star=star===z?null:z;set('star',star);list()};
}
function list(){
  pinned.textContent='';rows.textContent='';
  if(star)row(star,pinned);
  const v=find.value.trim().toLowerCase().replace(/ /g,'_');
  zones.filter(z=>z!==star&&z.toLowerCase().includes(v)).slice(0,v?30:13).forEach(z=>row(z,rows));
  tick();
}
hint.hidden=!!zone;
clock.onclick=()=>{panel.hidden=!panel.hidden};
find.oninput=list;

// Weather (Open-Meteo)
el('h2','','Weather',page);
const where=el('input','q','',page);where.placeholder='Type a city, then press Enter';
const found=el('div','','',page),out=el('div','box note','Finding your area…',page);
const src=el('a','chip','Data: Open-Meteo.com',page);src.href='https://open-meteo.com/';src.target='_blank';src.rel='noopener';
const sky=c=>c===0?'Clear':c<4?'Cloudy':c<50?'Fog':c<70?'Rain':c<80?'Snow':c<83?'Rain showers':c<87?'Snow showers':'Thunderstorm';
let spot=get('spot'),asked=0;
async function weather(){
  const n=++asked;
  try{
    if(!spot){const g=await (await fetch('/api/geo')).json();if(g.lat==null)throw 0;spot={name:g.city||'Your area',lat:g.lat,lon:g.lon}}
    const r=await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${spot.lat}&longitude=${spot.lon}&current=temperature_2m,apparent_temperature,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=3`);
    if(!r.ok)throw 0;const d=await r.json();if(n!==asked)return;
    out.textContent='';el('b','',spot.name,out);
    const c=d.current;el('p','',`${Math.round(c.temperature_2m)}°C, ${sky(c.weather_code)} (feels like ${Math.round(c.apparent_temperature)}°C)`,out);
    d.daily.time.forEach((t,i)=>el('small','',`${t}: ${Math.round(d.daily.temperature_2m_min[i])} to ${Math.round(d.daily.temperature_2m_max[i])}°C, rain ${d.daily.precipitation_probability_max[i]??'?'}%`,out).style.display='block');
  }catch(e){if(n===asked)out.textContent='Couldn’t load weather. Search for a city above.'}
}
where.onkeydown=async e=>{
  if(e.key!=='Enter'||!where.value.trim())return;
  found.textContent='Searching…';
  try{const d=await (await fetch('https://geocoding-api.open-meteo.com/v1/search?count=5&name='+encodeURIComponent(where.value.trim()))).json();
    found.textContent=d.results?'':'No place found';
    (d.results||[]).forEach(p=>{const name=[p.name,p.admin1,p.country].filter(Boolean).join(', '),b=el('button','chip w',name,found);
      b.onclick=()=>{spot={name,lat:p.latitude,lon:p.longitude};set('spot',spot);found.textContent='';where.value='';weather()}});
  }catch(x){found.textContent='Search failed. Try again.'}
};

function tick(){
  const z=zone||local,t={hour:'numeric',minute:'2-digit',second:'2-digit'};
  clock.textContent=fmt(z,t);date.textContent=fmt(z,{dateStyle:'full'})+' · '+z.replace(/_/g,' ');
  page.querySelectorAll('[data-z]').forEach(b=>b.textContent=b.dataset.z.replace(/_/g,' ')+' · '+fmt(b.dataset.z,{weekday:'short',hour:'numeric',minute:'2-digit'}));
  document.querySelectorAll('[data-a]').forEach(e=>{const n=Date.now(),a=+e.dataset.a,b=+e.dataset.b;e.textContent=n<a?'Starts in '+left(a-n):n<b?'Ends in '+left(b-n):'Ended'});
}
list();weather();setInterval(tick,1000);setInterval(weather,9e5);
// Speed test (OpenSpeedTest widget), loaded only when asked
el('h2','','Internet speed test',page);
const run=el('button','chip w','Open speed test',page),speed=el('div','',null,page);
run.onclick=()=>{
  if(speed.firstChild){speed.textContent='';run.textContent='Open speed test';return}
  const f=el('iframe','','',speed);f.src='https://openspeedtest.com/speedtest';f.title='OpenSpeedTest';f.style.cssText='height:420px;margin-top:8px';
  const a=el('a','chip','Provided by OpenSpeedTest.com',speed);a.href='https://openspeedtest.com';a.target='_blank';a.rel='noopener';
  run.textContent='Close speed test';
};

// Ban check: the edge function answers 403 to banned visitors
let banned=false;
async function check(){
  if(banned||document.hidden)return;
  try{
    if((await fetch('/api/ping',{cache:'no-store'})).status!==403)return;
    banned=true;
    document.body.textContent='';document.body.style.background='var(--card)';
    const box=el('dialog','','You are banned from this site.',document.body);
    box.oncancel=e=>e.preventDefault();box.onkeydown=e=>{if(e.key==='Escape')e.preventDefault()};box.showModal();
  }catch(e){}
}
setInterval(check,30000);document.addEventListener('visibilitychange',check);

// Admin: click the logo
const dlg=el('dialog','','',document.body),logo=document.querySelector('.logo');
let key='';
async function admin(action='list',target){
  dlg.textContent='';el('button','chip','Close',dlg).onclick=()=>{key='';dlg.close()};
  const input=el('input','q w','',dlg);input.type='password';input.placeholder='Admin key, then press Enter';
  input.onkeydown=e=>{if(e.key==='Enter'){key=input.value;admin()}};
  if(!key)return;
  input.hidden=true;const msg=el('p','','Loading…',dlg);
  try{
    const r=await fetch('/api/admin',{method:'POST',headers:{'x-key':key},body:JSON.stringify({action,target})});
    if(!r.ok)throw r.status;const d=await r.json();
    msg.textContent='Latest visits: '+d.visits.length+' · Banned: '+d.bans.length;
    const button=(id,to)=>{if(id===d.you)return el('small','',' (you)',to);const on=d.bans.includes(id);el('button','chip',on?'Unban':'Ban',to).onclick=()=>admin(on?'unban':'ban',id)};
    d.bans.forEach(id=>button(id,el('p','note','Banned: '+id,dlg)));
    d.visits.forEach(v=>{const c=el('div','box note',`${new Date(v.time).toLocaleString()} · ${v.device} · ${v.place} · From: ${v.from} · ID ${v.id} `,dlg);button(v.id,c)});
  }catch(e){key='';input.hidden=false;msg.textContent=e===401?'Wrong key, or ADMIN_KEY isn’t set.':'Couldn’t load the admin panel.'}
}
let taps=[];
logo.onclick=()=>{const n=Date.now();taps=[...taps.filter(t=>n-t<3000),n];if(taps.length<5)return;taps=[];key='';admin();dlg.showModal()};
})();
