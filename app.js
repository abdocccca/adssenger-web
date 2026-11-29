const BASE='https://adssenger-abdo.de.deplexo.com';
const $=id=>document.getElementById(id);
let token=localStorage.getItem('t'),user=null,ws=null,cur=null,chats=[];
async function api(path,opt={}){
  const r=await fetch(BASE+path,{...opt,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(opt.headers||{})}});
  if(r.status===401){logout();throw new Error('401')}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||r.status);return j;
}
function logout(){localStorage.removeItem('t');token=null;if(ws)ws.close();$('app').hidden=true;$('auth').hidden=false}
$('out').onclick=logout;
$('loginForm').onsubmit=async e=>{e.preventDefault();$('err').textContent='';
  try{const j=await api('/login',{method:'POST',body:JSON.stringify({username:$('u').value,password:$('p').value})});
  token=j.token;user=j.user;localStorage.setItem('t',token);start()}catch(x){$('err').textContent='فشل الدخول: '+x.message}};
function txt(el,s){el.textContent=s;return el}
function render(m){const d=document.createElement('div');d.className='m'+(user&&m.from_id===user.id?' me':'');d.dataset.id=m.id;
  if(m.deleted){d.textContent='تم حذف الرسالة';return d}
  if(m.kind==='image'&&m.media_url){const i=document.createElement('img');i.src=BASE+m.media_url;d.appendChild(i)}
  else if(m.kind&&m.kind!=='text'&&m.media_url){const a=document.createElement('a');a.href=BASE+m.media_url;a.textContent='['+m.kind+']';a.target='_blank';d.appendChild(a)}
  else d.textContent=m.text||'';return d}
function addMsg(m){if(!cur||m.chat_id!==cur||document.querySelector('[data-id="'+m.id+'"]'))return;
  const b=$('msgs');b.appendChild(render(m));b.scrollTop=b.scrollHeight}
async function loadChats(){const j=await api('/chats');chats=Array.isArray(j)?j:[];const ul=$('chats');ul.innerHTML='';
  chats.forEach(c=>{const li=document.createElement('li');const n=c.title||(c.peer&&c.peer.username)||'Chat '+c.id;
    li.appendChild(txt(document.createElement('b'),n));const lm=c.last;
    li.appendChild(txt(document.createElement('small'),(lm&&!lm.deleted&&(lm.text||'['+lm.kind+']'))||(c.unread?c.unread+' جديدة':'')));li.onclick=()=>open(c,n);ul.appendChild(li)})}
async function open(c,n){cur=c.id;$('title').textContent=n;$('sendForm').hidden=false;$('app').classList.add('chat');$('msgs').innerHTML='';
  const j=await api('/chats/'+c.id+'/messages');(j.messages||[]).forEach(addMsg)}
$('sendForm').onsubmit=e=>{e.preventDefault();const t=$('txt').value.trim();if(!t||!cur||!ws||ws.readyState!==1)return;
  ws.send(JSON.stringify({type:'send',chatId:cur,kind:'text',text:t,clientId:'w'+Date.now()}));$('txt').value=''};
function connect(){ws=new WebSocket(BASE.replace('https','wss')+'/ws?token='+encodeURIComponent(token));
  ws.onmessage=ev=>{let d;try{d=JSON.parse(ev.data)}catch{return}
    if(d.type==='message'||d.type==='sent'){addMsg(d.message);loadChats()}else if(d.type==='deleted'||d.type==='edited'){if(cur)open({id:cur},$('title').textContent)}else if(d.type==='error'){console.warn(d.error)}};
  ws.onclose=()=>{if(token)setTimeout(connect,2000)}}
async function start(){try{if(!user)user=await api('/me')}catch{return}
  $('auth').hidden=true;$('app').hidden=false;$('me').textContent=user.username||'';await loadChats();connect()}
if(token)start();
