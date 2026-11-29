const BASE='https://adssenger-abdo.de.deplexo.com';
const $=id=>document.getElementById(id);
let tab='chats',token=localStorage.getItem('t'),user=null,ws=null,cur=null,chats=[];
async function api(path,opt={}){
  const r=await fetch(BASE+path,{...opt,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(opt.headers||{})}});
  if(r.status===401){logout();throw new Error('401')}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||r.status);return j;
}
function logout(){localStorage.removeItem('t');token=null;if(ws)ws.close();$('app').hidden=true;$('auth').hidden=false}
$('out').onclick=logout;
let reg=false;
$('toggleReg').onclick=e=>{e.preventDefault();reg=!reg;$('regFields').hidden=!reg;$('submitBtn').textContent=reg?'تسجيل':'دخول';$('toggleReg').textContent=reg?'عندي حساب':'مفيش حساب؟ سجّل جديد'};
$('loginForm').onsubmit=async e=>{e.preventDefault();$('err').textContent='';
  try{const body={username:$('u').value,password:$('p').value};if(reg){body.gender=$('g').value;body.birthdate=$('bd').value;if(!body.birthdate)throw new Error('تاريخ الميلاد مطلوب')}
  const j=await api(reg?'/register':'/login',{method:'POST',body:JSON.stringify(body)});
  token=j.token;user=j.user;localStorage.setItem('t',token);if(j.recoveryCode)alert('كود الاستعادة (احفظه): '+j.recoveryCode);start()}catch(x){$('err').textContent='فشل: '+x.message}};
let qt;$('q').oninput=()=>{clearTimeout(qt);const v=$('q').value.trim();if(!v){loadChats();return}
  qt=setTimeout(async()=>{try{const j=await api('/users/search?q='+encodeURIComponent(v));const ul=$('list');ul.innerHTML='';
    (Array.isArray(j)?j:j.users||[]).forEach(u=>ul.appendChild(row(u.avatar_url,u.username,'',''
      ,async()=>{const r=await api('/chats/dm',{method:'POST',body:JSON.stringify({userId:u.id})});$('q').value='';tab='chats';await loadChats();open({id:r.id||r.chatId||(r.chat&&r.chat.id)},u.username)},u.verified)))}catch{}},300)};
function txt(el,s){el.textContent=s;return el}
function render(m){const d=document.createElement('div');d.className='m'+(user&&m.from_id===user.id?' me':'');d.dataset.id=m.id;
  if(m.deleted){d.textContent='تم حذف الرسالة';return d}
  if(m.kind==='image'&&m.media_url){const i=document.createElement('img');i.src=BASE+m.media_url;d.appendChild(i)}
  else if(m.kind&&m.kind!=='text'&&m.media_url){const a=document.createElement('a');a.href=BASE+m.media_url;a.textContent='['+m.kind+']';a.target='_blank';d.appendChild(a)}
  else if(m.kind==='system'){d.className='m st';d.textContent=m.text||''}
  else{const mm=/^\[\[sticker:(.+?)(\|.*)?\]\]$/.exec(m.text||'');
    if(mm){d.classList.add('sticker');if(mm[1].startsWith('/media/')){const i=document.createElement('img');i.src=BASE+mm[1];d.appendChild(i)}else d.textContent=mm[1]}else d.textContent=m.text||''}
  return d}
function addMsg(m){if(!cur||m.chat_id!==cur||document.querySelector('[data-id="'+m.id+'"]'))return;
  const b=$('msgs');b.appendChild(render(m));b.scrollTop=b.scrollHeight}
function row(img,name,sub,badge,fn,ver){const li=document.createElement('li');
  if(img){const i=document.createElement('img');i.src=BASE+img;i.alt='';li.appendChild(i)}
  const d=document.createElement('div');const bn=document.createElement('b');bn.textContent=name;d.appendChild(bn);
  if(ver){const v=document.createElement('span');v.className='ver';v.textContent=' \u2713';d.appendChild(v)}
  const sm=document.createElement('small');sm.textContent=sub||'';d.appendChild(sm);li.appendChild(d);
  if(badge){const b2=document.createElement('span');b2.className='badge';b2.textContent=badge;li.appendChild(b2)}
  if(fn)li.onclick=fn;return li}
async function loadChats(){const ul=$('list');
  if(tab==='chats'){const j=await api('/chats');chats=Array.isArray(j)?j:[];ul.innerHTML='';
    chats.forEach(c=>{const n=c.title||(c.peer&&c.peer.username)||'Chat '+c.id;const lm=c.last;
      ul.appendChild(row(c.avatar_url||(c.peer&&c.peer.avatar_url),n,(lm&&!lm.deleted&&(lm.text||'['+lm.kind+']'))||'',c.unread||'',()=>open(c,n),c.ch_verified||(c.peer&&c.peer.verified)))})}
  else if(tab==='status'){const j=await api('/statuses');ul.innerHTML='';
    (Array.isArray(j)?j:[]).forEach(u=>ul.appendChild(row(u.avatar_url,u.username,(u.items||[]).length+' \u062d\u0627\u0644\u0629',''
      ,()=>{const it=(u.items||[])[0];if(it&&it.media_url)window.open(BASE+it.media_url,'_blank')})))}
  else{const j=await api('/channels');ul.innerHTML='';
    (Array.isArray(j)?j:[]).forEach(c=>ul.appendChild(row(c.avatar_url,c.name,c.followers+' \u0645\u062a\u0627\u0628\u0639','',null,c.verified)))}}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x===b));loadChats()});
$('back').onclick=()=>{$('app').classList.remove('chat');cur=null};
$('file').onchange=async e=>{const f=e.target.files[0];if(!f||!cur)return;if(f.size>10*1024*1024){alert('10MB max');return}
  try{const r=await fetch(BASE+'/upload',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':f.type||'application/octet-stream','X-Filename':encodeURIComponent(f.name)},body:f});
  const j=await r.json();const url=j.url||j.path||j.media_url;if(!url)throw new Error('upload');
  ws.send(JSON.stringify({type:'send',chatId:cur,kind:f.type.startsWith('image/')?'image':'file',text:'',media_url:url,clientId:'w'+Date.now()}))}catch(x){alert('upload failed')}e.target.value=''};
async function open(c,n){cur=c.id;$('ttl').textContent=n;$('sendForm').hidden=false;$('app').classList.add('chat');$('msgs').innerHTML='';
  const j=await api('/chats/'+c.id+'/messages');(j.messages||[]).forEach(addMsg)}
$('sendForm').onsubmit=e=>{e.preventDefault();const t=$('txt').value.trim();if(!t||!cur||!ws||ws.readyState!==1)return;
  ws.send(JSON.stringify({type:'send',chatId:cur,kind:'text',text:t,clientId:'w'+Date.now()}));$('txt').value=''};
function connect(){ws=new WebSocket(BASE.replace('https','wss')+'/ws?token='+encodeURIComponent(token));
  ws.onmessage=ev=>{let d;try{d=JSON.parse(ev.data)}catch{return}
    if(d.type==='message'||d.type==='sent'){addMsg(d.message);loadChats()}else if(d.type==='deleted'||d.type==='edited'){if(cur)open({id:cur},$('ttl').textContent)}else if(d.type==='error'){console.warn(d.error)}};
  ws.onclose=()=>{if(token)setTimeout(connect,2000)}}
async function start(){try{if(!user)user=await api('/me')}catch{return}
  $('auth').hidden=true;$('app').hidden=false;$('me').textContent=user.username||'';await loadChats();connect()}
if(token)start();
