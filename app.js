const BASE='https://adssenger-abdo.de.deplexo.com';
const $=id=>document.getElementById(id);
let tab='chats',token=localStorage.getItem('t'),user=null,ws=null,cur=null,chats=[],replyTo=null,curSel=null;
const E=(tag,props={},...kids)=>{const e=document.createElement(tag);for(const k in props){if(k==='on')for(const ev in props.on)e.addEventListener(ev,props.on[ev]);else if(k==='class')e.className=props[k];else e[k]=props[k]}
  kids.flat().forEach(c=>e.append(c&&c.nodeType?c:document.createTextNode(c==null?'':c)));return e};
async function api(path,opt={}){
  const r=await fetch(BASE+path,{...opt,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(opt.headers||{})}});
  if(r.status===401&&token){logout();throw new Error('401')}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||r.status);return j}
const post=(p,b)=>api(p,{method:'POST',body:JSON.stringify(b||{})});
const patch=(p,b)=>api(p,{method:'PATCH',body:JSON.stringify(b||{})});
const del=p=>api(p,{method:'DELETE'});
function logout(){localStorage.removeItem('t');token=null;user=null;if(ws)ws.close();$('app').hidden=true;$('auth').hidden=false}

// auth
let reg=false;
$('toggleReg').onclick=e=>{e.preventDefault();reg=!reg;$('regFields').hidden=!reg;$('submitBtn').textContent=reg?'تسجيل':'دخول';$('toggleReg').textContent=reg?'عندي حساب':'مفيش حساب؟ سجّل جديد'};
$('loginForm').onsubmit=async e=>{e.preventDefault();$('err').textContent='';
  try{const body={username:$('u').value,password:$('p').value};if(reg){body.gender=$('g').value;body.birthdate=$('bd').value;if($('ph').value)body.phone=$('ph').value;if(!body.birthdate)throw new Error('تاريخ الميلاد مطلوب')}
  const j=await post(reg?'/register':'/login',body);token=j.token;user=j.user;localStorage.setItem('t',token);
  if(j.recoveryCode)alert('كود الاستعادة (احفظه): '+j.recoveryCode);start()}catch(x){$('err').textContent='فشل: '+x.message}};
// helpers
const row=(img,name,sub,badge,fn,ver)=>E('li',{on:{click:fn||(()=>{})}},img?E('img',{src:BASE+img,alt:''}):'',
  E('div',{},E('b',{},name),ver?E('span',{class:'ver'},' \u2713'):'',E('small',{},sub||'')),badge?E('span',{class:'badge'},badge):'');
const ago=ms=>new Date(+ms).toLocaleString('ar-EG',{hour:'2-digit',minute:'2-digit',day:'numeric',month:'short'});
function showPanel(on){if(on)$('info').hidden=true;$('panel').hidden=!on;$('msgs').hidden=on;$('sendForm').hidden=on||!cur;$('app').classList.add('chat')}
function setTitle(t){$('ttl').textContent=t}
// messages
function render(m){const mine=user&&m.from_id===user.id;const d=E('div',{class:'m'+(mine?' me':'')});d.dataset.id=m.id;
  if(m.deleted){d.textContent='تم حذف الرسالة';return d}
  if(m.kind==='system'){d.className='m st';d.textContent=m.text||'';return d}
  if(m.reply_to){const o=document.querySelector('[data-id="'+(m.reply_to.id||m.reply_to)+'"] .tx');d.append(E('div',{class:'rp'},o?o.textContent.slice(0,60):'رد'))}
  if(m.forwarded)d.append(E('div',{class:'rp'},'محوّلة'));
  const body=E('div',{class:'tx'});
  if(m.kind==='image'&&m.media_url)body.append(E('img',{src:BASE+m.media_url,alt:''}));
  else if(m.media_url&&m.kind==='voice')body.append(E('audio',{src:BASE+m.media_url,controls:true}));
  else if(m.media_url)body.append(E('a',{href:BASE+m.media_url,target:'_blank',rel:'noopener'},m.media_name||'['+m.kind+']'));
  else{const mm=/^\[\[sticker:(.+?)(\|.*)?\]\]$/.exec(m.text||'');
    if(mm){d.classList.add('sticker');body.append(mm[1].startsWith('/media/')?E('img',{src:BASE+mm[1],alt:''}):mm[1])}else body.textContent=m.text||''}
  d.append(body);if(m.edited)d.append(E('small',{},' (معدّلة)'));
  const rx=(m.reactions||[]).map(r=>r.emoji).join(' ');if(rx)d.append(E('div',{class:'rx'},rx));
  d.onclick=ev=>{if(ev.target.tagName==='A'||ev.target.tagName==='AUDIO')return;toggleActs(d,m,mine)};return d}
function toggleActs(d,m,mine){const old=d.querySelector('.acts');if(old){old.remove();return}
  document.querySelectorAll('.acts').forEach(x=>x.remove());
  const a=E('div',{class:'acts'});
  a.append(E('button',{on:{click:e=>{e.stopPropagation();replyTo=m;$('replyTxt').textContent='رد على: '+(m.text||'['+m.kind+']').slice(0,50);$('replyBar').hidden=false;$('txt').focus()}}},'رد'));
  ['\ud83d\udc4d','\u2764\ufe0f','\ud83d\ude02','\ud83d\ude2e'].forEach(em=>a.append(E('button',{on:{click:async e=>{e.stopPropagation();try{await post('/messages/'+m.id+'/react',{emoji:em})}catch(x){alert(x.message)}}}},em)));
  if(mine&&m.kind==='text')a.append(E('button',{on:{click:async e=>{e.stopPropagation();const t=prompt('تعديل الرسالة',m.text);if(t&&t!==m.text)try{await patch('/messages/'+m.id,{text:t})}catch(x){alert(x.message)}}}},'تعديل'));
  a.append(E('button',{on:{click:async e=>{e.stopPropagation();if(confirm('حذف الرسالة للجميع؟'))try{await del('/messages/'+m.id)}catch(x){alert(x.message)}}}},'حذف'));
  a.append(E('button',{on:{click:async e=>{e.stopPropagation();const n=prompt('تحويل لمين؟ (اسم محادثة أو مستخدم)');if(!n)return;const c=chats.find(x=>(x.title||(x.peer&&x.peer.username))===n);if(!c){alert('مش لاقي المحادثة');return}try{await post('/messages/'+m.id+'/forward',{chatIds:[c.id]});alert('تم التحويل')}catch(x){alert(x.message)}}}},'تحويل'));
  a.append(E('button',{on:{click:async e=>{e.stopPropagation();try{await post('/messages/'+m.id+'/star');alert('تم')}catch(x){alert(x.message)}}}},'\u2605'));
  if(curSel&&curSel.type==='group')a.append(E('button',{on:{click:async e=>{e.stopPropagation();try{await post('/chats/'+cur+'/pin-message',{messageId:m.id});alert('تم التثبيت')}catch(x){alert(x.message)}}}},'تثبيت'));
  a.append(E('button',{on:{click:async e=>{e.stopPropagation();try{await post('/report',{userId:m.from_id,chatId:cur,reason:'message'});alert('تم الإبلاغ')}catch(x){alert(x.message)}}}},'إبلاغ'));
  if(!mine)a.append(E('button',{on:{click:async e=>{e.stopPropagation();if(confirm('حظر المستخدم؟'))try{await post('/block/'+m.from_id);alert('تم الحظر')}catch(x){alert(x.message)}}}},'حظر'));
  d.append(a)}
function addMsg(m){if(!cur||m.chat_id!==cur)return;const old=document.querySelector('#msgs [data-id="'+m.id+'"]');const n=render(m);
  if(old){old.replaceWith(n);return}const b=$('msgs');b.append(n);b.scrollTop=b.scrollHeight}
async function open(c,n){cur=c.id;curSel=c;setTitle(n);$('info').hidden=false;showPanel(false);$('msgs').innerHTML='';replyTo=null;$('replyBar').hidden=true;
  const j=await api('/chats/'+c.id+'/messages');(j.messages||[]).forEach(addMsg);if(ws&&ws.readyState===1)ws.send(JSON.stringify({type:'read',chatId:cur}))}
$('replyX').onclick=()=>{replyTo=null;$('replyBar').hidden=true};
$('sendForm').onsubmit=e=>{e.preventDefault();const t=$('txt').value.trim();if(!t||!cur||!ws||ws.readyState!==1)return;
  const p={type:'send',chatId:cur,kind:'text',text:t,clientId:'w'+Date.now()};if(replyTo)p.reply_to=replyTo.id;ws.send(JSON.stringify(p));
  $('txt').value='';replyTo=null;$('replyBar').hidden=true};
let tt=0;$('txt').oninput=()=>{if(cur&&ws&&ws.readyState===1&&Date.now()-tt>3000){tt=Date.now();ws.send(JSON.stringify({type:'typing',chatId:cur}))}};
$('file').onchange=async e=>{const f=e.target.files[0];if(!f||!cur)return;if(f.size>10*1024*1024){alert('10MB max');return}
  try{const r=await fetch(BASE+'/upload',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':f.type||'application/octet-stream','X-Filename':encodeURIComponent(f.name)},body:f});
  const j=await r.json();const url=j.url||j.path;if(!url)throw 0;
  ws.send(JSON.stringify({type:'send',chatId:cur,kind:f.type.startsWith('image/')?'image':(f.type.startsWith('audio/')?'voice':'file'),text:'',media_url:url,media_name:f.name,clientId:'w'+Date.now()}))}catch(x){alert('فشل الرفع')}e.target.value=''};
$('back').onclick=()=>{$('app').classList.remove('chat');cur=null};
// tabs
async function loadList(){const ul=$('list'),tl=$('tools');tl.innerHTML='';ul.innerHTML='';$('searchBox').hidden=!(tab==='chats'||tab==='people');
  if(tab==='chats'){tl.append(E('button',{on:{click:newGroup}},'+ مجموعة جديدة'));
    const j=await api('/chats');chats=Array.isArray(j)?j:[];
    chats.forEach(c=>{const n=c.title||(c.peer&&c.peer.username)||'Chat '+c.id;const lm=c.last;
      ul.append(row(c.avatar_url||(c.peer&&c.peer.avatar_url),(c.pinned||c.official?'\ud83d\udccc ':'')+n,(lm&&!lm.deleted&&(lm.text||'['+lm.kind+']'))||'',c.unread||'',()=>open(c,n),c.ch_verified||(c.peer&&c.peer.verified)))})}
  else if(tab==='status'){tl.append(E('button',{on:{click:newStatus}},'+ حالة نصية'));
    const j=await api('/statuses');(Array.isArray(j)?j:[]).forEach(u=>ul.append(row(u.avatar_url,u.username,(u.items||[]).length+' حالة','',()=>viewStatus(u))))}
  else if(tab==='channels'){const j=await api('/channels');(Array.isArray(j)?j:[]).forEach(c=>ul.append(row(c.avatar_url,c.name,c.followers+' متابع'+(c.following?' \u2022 متابَع':''),'',async()=>{
      showPanel(true);setTitle(c.name);const p=$('panel');p.innerHTML='';p.append(E('h2',{},c.name),E('p',{},c.description||''),E('p',{},c.followers+' متابع'),
      E('button',{on:{click:async()=>{try{if(c.following){await del('/channels/'+c.id+'/follow')}else{await post('/channels/'+c.id+'/follow')}c.following=!c.following;alert(c.following?'تمت المتابعة':'تم الإلغاء')}catch(x){alert(x.message)}}}},c.following?'إلغاء المتابعة':'متابعة'))},c.verified)))}
  else if(tab==='people'){tl.append(E('button',{on:{click:showFriends}},'الأصدقاء'));await searchPeople('')}
  else if(tab==='market'){await loadMarket()}
  else if(tab==='settings'){showSettings()}}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x===b));$('q').value='';loadList().catch(()=>{})});
async function startDm(u){const r=await post('/chats/dm',{userId:u.id});tab='chats';document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x.dataset.tab==='chats'));await loadList();open({id:r.chatId||r.id},u.username)}
async function searchPeople(v){const ul=$('list');const j=v?await api('/users/search?q='+encodeURIComponent(v)):await api('/people');
  ul.innerHTML='';(Array.isArray(j)?j:j.users||j.people||[]).forEach(u=>ul.append(row(u.avatar_url,u.username,u.about||'','',()=>startDm(u),u.verified)))}
let qt;$('q').oninput=()=>{clearTimeout(qt);const v=$('q').value.trim();qt=setTimeout(()=>{if(!v&&tab==='chats'){loadList();return}if(tab==='chats'||tab==='people')searchPeople(v).catch(()=>{})},300)};
async function newGroup(){const name=prompt('اسم المجموعة');if(!name)return;const names=prompt('أسماء الأعضاء (يوزرنيم مفصولة بفاصلة)');if(!names)return;
  try{const ids=[];for(const n of names.split(',').map(s=>s.trim()).filter(Boolean)){const j=await api('/users/search?q='+encodeURIComponent(n));const l=Array.isArray(j)?j:j.users||[];const u=l.find(x=>x.username===n);if(!u)throw new Error('مش لاقي '+n);ids.push(u.id)}
    const r=await post('/chats/group',{name,memberIds:ids});await loadList();open({id:r.chatId},name)}catch(x){alert(x.message)}}
var newStatus=async function(){const text=prompt('نص الحالة');if(!text)return;try{await post('/statuses',{kind:'text',text,bg:'#075E54'});loadList()}catch(x){alert(x.message)}}
function viewStatus(u){showPanel(true);setTitle(u.username);const p=$('panel');p.innerHTML='';
  (u.items||[]).forEach(it=>{const c=E('div',{class:'card',style:it.kind==='text'?'background:'+(it.bg||'#075E54')+';color:#fff':''});
    if(it.kind==='image'&&it.media_url)c.append(E('img',{src:BASE+it.media_url,alt:''}));if(it.text)c.append(E('p',{},it.text));
    c.append(E('small',{},ago(it.created_at)));p.append(c);post('/statuses/'+it.id+'/view').catch(()=>{})})}
// market
let mcat='';
async function loadMarket(){const tl=$('tools'),ul=$('list');tl.append(E('button',{on:{click:sellForm}},'+ إعلان جديد'),E('button',{on:{click:()=>{mcat='';loadList()}}},'الكل'));
  try{const cats=await api('/market/categories');(Array.isArray(cats)?cats:[]).forEach(c=>tl.append(E('button',{on:{click:()=>{mcat=c;loadList()}}},c)))}catch{}
  const j=await api('/market/listings'+(mcat?'?cat='+encodeURIComponent(mcat):''));(Array.isArray(j)?j:[]).forEach(l=>ul.append(row(l.image_url,l.title,l.price+' \u2022 '+(l.area||''),'',()=>listing(l.id),false)))}
async function listing(id){showPanel(true);const l=await api('/market/listings/'+id);setTitle(l.title);const p=$('panel');p.innerHTML='';
  (l.images&&l.images.length?l.images:(l.image_url?[l.image_url]:[])).forEach(i=>p.append(E('img',{src:BASE+i,alt:'',style:'max-width:100%;border-radius:12px;margin:4px 0'})));
  p.append(E('h2',{},l.title),E('b',{},String(l.price)),E('p',{},l.description||''),E('p',{class:'sec'},'المنطقة: '+(l.area||'غير محددة')),E('p',{class:'sec'},'البائع: '+(l.seller&&l.seller.username)));
  p.append(E('div',{class:'card'},'تنبيه أمان: لا تحوّل فلوس قبل ما تشوف المنتج وتتأكد من البائع. ده تنبيه للسلامة فقط. ابلغ عن أي إعلان أو بائع مشبوه.'));
  if(!l.mine){p.append(E('button',{on:{click:async()=>{try{const r=await post('/market/listings/'+id+'/chat');tab='chats';await loadList();open({id:r.chatId},l.title)}catch(x){alert(x.message)}}}},'كلّم البائع'),
    E('button',{class:'danger',on:{click:async()=>{try{await post('/market/listings/'+id+'/report');alert('تم الإبلاغ عن الإعلان')}catch(x){alert(x.message)}}}},'إبلاغ عن الإعلان'),
    E('button',{class:'danger',on:{click:async()=>{if(confirm('حظر البائع؟'))try{await post('/block/'+l.seller.id);alert('تم الحظر')}catch(x){alert(x.message)}}}},'حظر البائع'))}
  else{p.append(E('button',{on:{click:async()=>{try{await post('/market/listings/'+id+'/sold');alert('تم')}catch(x){alert(x.message)}}}},'تم البيع'),E('button',{class:'danger',on:{click:async()=>{if(confirm('حذف الإعلان؟'))try{await del('/market/listings/'+id);loadList()}catch(x){alert(x.message)}}}},'حذف الإعلان'))}}
async function sellForm(){showPanel(true);setTitle('إعلان جديد');const p=$('panel');p.innerHTML='';let cats=[];try{cats=await api('/market/categories')}catch{}
  const t=E('input',{placeholder:'العنوان'}),pr=E('input',{placeholder:'السعر',type:'number'}),c=E('select',{},cats.map(x=>E('option',{value:x},x))),
    d=E('textarea',{placeholder:'الوصف',rows:4}),a=E('input',{placeholder:'المنطقة (مدينة أو حي، اكتبها بنفسك)'}),im=E('input',{type:'file',accept:'image/*'});
  p.append(E('h2',{},'إعلان جديد'),t,pr,c,d,a,im,E('p',{class:'sec'},'الموقع الدقيق مش بيتخزن. اكتب اسم المنطقة بس.'),E('button',{on:{click:async()=>{
    try{let image_url;if(im.files[0]){const f=im.files[0];const r=await fetch(BASE+'/upload',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':f.type,'X-Filename':encodeURIComponent(f.name)},body:f});image_url=(await r.json()).url}
      const r=await post('/market/listings',{title:t.value,price:parseInt(pr.value||'0',10),category:c.value,description:d.value,area:a.value,image_url});loadList();listing(r.id||r.listing&&r.listing.id)}catch(x){alert(x.message)}}}},'نشر'))}
// settings
async function showSettings(){showPanel(true);setTitle('الإعدادات');const me=await api('/me');const p=$('panel');p.innerHTML='';
  const about=E('input',{value:me.about||'',placeholder:'نبذة عنك'}),seen=E('select',{},['everyone','friends','nobody'].map(v=>E('option',{value:v,selected:me.seen_vis===v},{everyone:'الكل',friends:'الأصدقاء',nobody:'لا أحد'}[v]))),
    ht=E('input',{type:'checkbox',checked:!!me.hide_typing,style:'width:auto;display:inline'});
  p.append(E('h2',{},me.username),E('div',{class:'sec'},'نبذة'),about,E('div',{class:'sec'},'مين يشوف آخر ظهور'),seen,E('label',{},ht,' إخفاء "يكتب الآن"'),
    E('button',{on:{click:async()=>{try{await patch('/me',{about:about.value,seen_vis:seen.value,hide_typing:ht.checked});alert('تم الحفظ')}catch(x){alert(x.message)}}}},'حفظ'));
  const o=E('input',{type:'password',placeholder:'كلمة السر الحالية'}),n=E('input',{type:'password',placeholder:'كلمة السر الجديدة (6+)'});
  p.append(E('div',{class:'sec'},'تغيير كلمة السر'),o,n,E('button',{on:{click:async()=>{try{await post('/me/password',{oldPassword:o.value,newPassword:n.value});alert('تم');o.value=n.value=''}catch(x){alert(x.message)}}}},'تغيير'),
    E('div',{class:'sec'},'المحظورين'));
  try{const b=await api('/blocks');(Array.isArray(b)?b:b.blocks||[]).forEach(u=>p.append(E('div',{class:'card'},u.username||u.id,' ',E('button',{style:'width:auto',on:{click:async()=>{await del('/block/'+u.id);showSettings()}}},'إلغاء الحظر'))))}catch{}}
// live
function typingIndicator(d){if(d.chatId!==cur)return;const t=$('ttl');const base=t.dataset.base||t.textContent;t.dataset.base=base;t.textContent=base+' (يكتب...)';clearTimeout(typingIndicator.t);typingIndicator.t=setTimeout(()=>{t.textContent=base;delete t.dataset.base},2500)}
function connect(){ws=new WebSocket(BASE.replace('https','wss')+'/ws?token='+encodeURIComponent(token));
  ws.onmessage=ev=>{let d;try{d=JSON.parse(ev.data)}catch{return}
    if(d.type==='message'||d.type==='sent'){addMsg(d.message);if(d.type==='message'&&d.message.chat_id===cur&&ws.readyState===1)ws.send(JSON.stringify({type:'read',chatId:cur}));if(tab==='chats')loadList().catch(()=>{})}
    else if(d.type==='edited'||d.type==='deleted'||d.type==='reactions'){if(cur&&!$('msgs').hidden){const id=cur;api('/chats/'+id+'/messages').then(j=>{if(cur===id){$('msgs').innerHTML='';(j.messages||[]).forEach(addMsg)}}).catch(()=>{})}}
    else if(d.type==='typing')typingIndicator(d);
    else if(d.type==='error')console.warn(d.error)};
  ws.onclose=()=>{if(token)setTimeout(connect,2000)}}
async function start(){try{if(!user)user=await api('/me')}catch{return}
  $('auth').hidden=true;$('app').hidden=false;$('me').textContent=user.username||'';await loadList();connect()}
if(token)start();

// chat info, polls, pinned, friends
$('info').onclick=async()=>{if(!cur)return;const id=cur,name=$('ttl').textContent;let c;try{c=await api('/chats/'+id+'/info')}catch(x){alert(x.message);return}
  showPanel(true);setTitle(name);const p=$('panel');p.innerHTML='';
  p.append(E('h2',{},c.title||name),E('div',{class:'sec'},(c.type==='group'?'مجموعة':'محادثة')+(c.is_channel&&c.followers!=null?' \u2022 '+c.followers+' متابع':'')));
  const mine=(c.members||[]).find(m=>user&&m.id===user.id);const admin=(mine&&mine.role==='admin')||c.role==='admin';
  p.append(E('button',{on:{click:async()=>{try{await post('/chats/'+id+'/mute',{muted:!c.muted});c.muted=!c.muted;alert(c.muted?'تم الكتم':'تم إلغاء الكتم')}catch(x){alert(x.message)}}}},'كتم / إلغاء الكتم'),
    E('button',{on:{click:async()=>{try{await post('/chats/'+id+'/pin',{pinned:!c.pinned});c.pinned=!c.pinned;alert('تم')}catch(x){alert(x.message)}}}},'تثبيت المحادثة / إلغاء'),
    E('button',{on:{click:async()=>{const v=prompt('الرسائل المختفية: 0 إيقاف، 3600 ساعة، 86400 يوم، 604800 أسبوع','0');if(v===null)return;try{await post('/chats/'+id+'/ttl',{seconds:parseInt(v,10)});alert('تم')}catch(x){alert(x.message)}}}},'رسائل مختفية'),
    E('button',{on:{click:async()=>{const q=prompt('ابحث في المحادثة (حرفين+)');if(!q)return;try{const r=await api('/chats/'+id+'/search?q='+encodeURIComponent(q));const l=r.messages||r;alert((Array.isArray(l)?l:[]).slice(0,10).map(m=>m.text).join('\n')||'مفيش نتائج')}catch(x){alert(x.message)}}}},'بحث'));
  if(c.type==='group'){
    p.append(E('div',{class:'sec'},'الأعضاء'));(c.members||[]).forEach(m=>p.append(E('div',{class:'card'},m.username+' ('+m.role+') ',
      admin&&user&&m.id!==user.id?E('button',{class:'danger',style:'width:auto',on:{click:async()=>{if(confirm('إزالة؟'))try{await del('/chats/'+id+'/members/'+m.id);$('info').click()}catch(x){alert(x.message)}}}},'إزالة'):'')));
    if(admin)p.append(E('button',{on:{click:async()=>{const n=prompt('يوزرنيم العضو');if(!n)return;try{const j=await api('/users/search?q='+encodeURIComponent(n));const u=(Array.isArray(j)?j:j.users||[]).find(x=>x.username===n);if(!u)throw new Error('مش لاقيه');await post('/chats/'+id+'/members',{userId:u.id});$('info').click()}catch(x){alert(x.message)}}}},'إضافة عضو'),
      E('button',{on:{click:async()=>{const n=prompt('اسم جديد',c.title);if(n)try{await patch('/chats/'+id,{name:n});alert('تم')}catch(x){alert(x.message)}}}},'تغيير الاسم'));
    p.append(E('button',{on:{click:async()=>{const q=prompt('سؤال الاستطلاع');if(!q)return;const o=prompt('الاختيارات مفصولة بفاصلة (2 إلى 8)');if(!o)return;try{await post('/chats/'+id+'/polls',{question:q,options:o.split(',').map(x=>x.trim()).filter(Boolean)});alert('تم')}catch(x){alert(x.message)}}}},'استطلاع جديد'),
      E('button',{on:{click:async()=>{try{const r=await api('/chats/'+id+'/pinned');const l=r.messages||r;alert((Array.isArray(l)?l:[]).map(m=>m.text).join('\n')||'مفيش رسائل مثبتة')}catch(x){alert(x.message)}}}},'الرسائل المثبتة'));}
  p.append(E('button',{class:'danger',on:{click:async()=>{if(confirm('خروج من المحادثة؟'))try{await del('/chats/'+id+'/members/'+user.id);cur=null;loadList()}catch(x){alert(x.message)}}}},'خروج'))};

async function showFriends(){showPanel(true);setTitle('الأصدقاء');const p=$('panel');p.innerHTML='';
  try{const f=await api('/friends');const l=Array.isArray(f)?f:(f.friends||[]);const req=f.requests||f.incoming||[];
    p.append(E('h2',{},'الأصدقاء'));l.forEach(u=>p.append(E('div',{class:'card'},u.username,' ',E('button',{class:'danger',style:'width:auto',on:{click:async()=>{await del('/friends/'+u.id);showFriends()}}},'حذف'))));
    if(req.length)p.append(E('div',{class:'sec'},'طلبات'));req.forEach(u=>p.append(E('div',{class:'card'},u.username,' ',E('button',{style:'width:auto',on:{click:async()=>{await post('/friends/accept/'+u.id);showFriends()}}},'قبول'))))}catch(x){p.append(E('p',{},x.message))}}
// status with image

newStatus=async function(){const pick=document.createElement('input');pick.type='file';pick.accept='image/*';
  const t=prompt('نص الحالة (اتركه فاضي لو هترفع صورة)');if(t===null)return;
  if(t){try{await post('/statuses',{kind:'text',text:t,bg:'#075E54'});loadList()}catch(x){alert(x.message)}return}
  pick.onchange=async()=>{const f=pick.files[0];if(!f)return;try{const r=await fetch(BASE+'/upload',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':f.type,'X-Filename':encodeURIComponent(f.name)},body:f});const u=(await r.json()).url;await post('/statuses',{kind:'image',text:'',bg:'#075E54',media_url:u});loadList()}catch(x){alert(x.message)}};pick.click()};

// ---- app-style shell, theme, settings, profile ----
const PRIS=['#0A84FF','#30D158','#BF5AF2','#FF375F','#FF9F0A','#00897B'];
function applyTheme(){const t=localStorage.getItem('theme')||'dark',p=localStorage.getItem('seed')||PRIS[0],f=localStorage.getItem('fs')||'1';
  document.documentElement.dataset.theme=t;document.documentElement.style.setProperty('--pri',p);document.documentElement.style.fontSize=(16*f)+'px'}
applyTheme();
const PARENT={market:'chats',channels:'chats',status:'chats'};
function setNav(){const p=PARENT[tab]||tab;document.querySelectorAll('nav button').forEach(x=>x.classList.toggle('on',x.dataset.tab===p))}
const _ll=loadList;
loadList=async function(){const tl=$('tools');
  if(tab==='profile'){tl.innerHTML='';$('list').innerHTML='';$('searchBox').hidden=true;setNav();await showProfile();return}
  await _ll();setNav();
  if(tab==='chats'){const first=tl.firstChild;
    const bar=E('div',{class:'quick'},E('button',{on:{click:()=>{tab='market';loadList()}}},'السوق'),E('button',{on:{click:()=>{tab='channels';loadList()}}},'القنوات'),E('button',{on:{click:()=>{tab='status';loadList()}}},'الحالة'));
    tl.prepend(bar);
    try{const st=await api('/statuses');const strip=E('div',{class:'strip'});strip.append(E('div',{class:'circ add',on:{click:newStatus}},'+'));
      (Array.isArray(st)?st:[]).forEach(u=>strip.append(E('div',{class:'circ',title:u.username,on:{click:()=>{tab='status';loadList().then(()=>viewStatus(u))}}},u.avatar_url?E('img',{src:BASE+u.avatar_url,alt:''}):u.username[0])));
      tl.prepend(strip)}catch{}}
  else if(PARENT[tab]){tl.prepend(E('button',{on:{click:()=>{tab='chats';loadList()}}},'\u2192 رجوع'))}};
showSettings=async function(){showPanel(true);setTitle('الإعدادات');const me=await api('/me');const p=$('panel');p.innerHTML='';
  const sec=(t,...k)=>{const d=E('details',{class:'set'},E('summary',{},t),E('div',{class:'body'},k));p.append(d);return d};
  p.append(E('div',{class:'phead'},me.avatar_url?E('img',{src:BASE+me.avatar_url,alt:''}):E('div',{class:'circ'},me.username[0]),E('h2',{},me.username+(me.verified?' \u2713':'')),me.is_owner?E('span',{class:'badge'},'مالك التطبيق'):''));
  const about=E('input',{value:me.about||'',placeholder:'نبذة عنك'}),o=E('input',{type:'password',placeholder:'كلمة السر الحالية'}),n=E('input',{type:'password',placeholder:'كلمة السر الجديدة (6+)'});
  sec('الحساب',about,E('button',{on:{click:async()=>{try{await patch('/me',{about:about.value});alert('تم الحفظ')}catch(x){alert(x.message)}}}},'حفظ النبذة'),o,n,
    E('button',{on:{click:async()=>{try{await post('/me/password',{oldPassword:o.value,newPassword:n.value});alert('تم');o.value=n.value=''}catch(x){alert(x.message)}}}},'تغيير كلمة السر'),
    E('button',{class:'danger',on:{click:logout}},'تسجيل الخروج'));
  const seen=E('select',{},['everyone','friends','nobody'].map(v=>E('option',{value:v,selected:me.seen_vis===v},{everyone:'الكل',friends:'الأصدقاء',nobody:'لا أحد'}[v]))),
    ht=E('input',{type:'checkbox',checked:!!me.hide_typing,style:'width:auto;display:inline'}),bl=E('div',{});
  sec('الخصوصية',E('div',{class:'sec'},'مين يشوف آخر ظهور'),seen,E('label',{},ht,' إخفاء "يكتب الآن"'),
    E('button',{on:{click:async()=>{try{await patch('/me',{seen_vis:seen.value,hide_typing:ht.checked});alert('تم الحفظ')}catch(x){alert(x.message)}}}},'حفظ'),E('div',{class:'sec'},'قائمة الحظر'),bl);
  try{const b=await api('/blocks');(Array.isArray(b)?b:b.blocks||[]).forEach(u=>bl.append(E('div',{class:'card'},u.username||u.id,' ',E('button',{style:'width:auto',on:{click:async()=>{await del('/block/'+u.id);showSettings()}}},'إلغاء الحظر'))))}catch{}
  const seeds=E('div',{class:'seeds'},PRIS.map(c=>E('span',{class:'seed',style:'background:'+c+(localStorage.getItem('seed')===c||(!localStorage.getItem('seed')&&c===PRIS[0])?';outline:3px solid var(--tx)':''),on:{click:()=>{localStorage.setItem('seed',c);applyTheme();showSettings()}}})));
  const fs=E('input',{type:'range',min:'0.8',max:'1.4',step:'0.1',value:localStorage.getItem('fs')||'1',on:{change:e=>{localStorage.setItem('fs',e.target.value);applyTheme()}}});
  sec('المظهر',E('button',{on:{click:()=>{localStorage.setItem('theme',(localStorage.getItem('theme')||'dark')==='dark'?'light':'dark');applyTheme()}}},'الوضع الداكن / الفاتح'),E('div',{class:'sec'},'لون التطبيق'),seeds,E('div',{class:'sec'},'حجم الخط'),fs);
  sec('الأمان والنسخ الاحتياطي',E('p',{class:'sec'},'قفل PIN والجلسات والنسخ الاحتياطي متاحة داخل التطبيق فقط.'));
  sec('السيرفر',E('p',{class:'sec'},BASE))};
async function showProfile(){showPanel(true);setTitle('حسابي');const me=await api('/me');const p=$('panel');p.innerHTML='';
  p.append(E('div',{class:'phead'},me.avatar_url?E('img',{src:BASE+me.avatar_url,alt:''}):E('div',{class:'circ'},me.username[0]),E('h2',{},me.username+(me.verified?' \u2713':'')),
    me.is_owner?E('span',{class:'badge'},'مالك التطبيق'):'',E('p',{},me.about||''),me.birthdate&&me.birthday_vis!=='nobody'?E('p',{class:'sec'},'\ud83c\udf82 '+me.birthdate):''))}
