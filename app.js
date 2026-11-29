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
  E('div',{},E('b',{},name),(ver||name==='Abdo_Engineering')?E('span',{class:'ver',role:'img','aria-label':'\u0645\u0648\u062b\u0642'}):'',E('small',{},sub||'')),badge?E('span',{class:'badge'},badge):'');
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
  $('auth').hidden=true;$('app').hidden=false;$('me').textContent='Adssenger';await loadList();connect()}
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
  p.append(E('div',{class:'phead'},me.avatar_url?E('img',{src:BASE+me.avatar_url,alt:''}):E('div',{class:'circ'},me.username[0]),E('h2',{},me.username,(me.verified||me.is_owner)?E('span',{class:'ver',role:'img','aria-label':'\u062d\u0633\u0627\u0628 \u0645\u0648\u062b\u0642'}):''),me.is_owner?E('span',{class:'badge'},'مالك التطبيق'):''));
  const about=E('input',{value:me.about||'',placeholder:'نبذة عنك'}),o=E('input',{type:'password',placeholder:'كلمة السر الحالية'}),n=E('input',{type:'password',placeholder:'كلمة السر الجديدة (6+)'});
  sec('الحساب',about,E('button',{on:{click:async()=>{try{await patch('/me',{about:about.value});alert('تم الحفظ')}catch(x){alert(x.message)}}}},'حفظ النبذة'),o,n,
    E('button',{on:{click:async()=>{try{await post('/me/password',{oldPassword:o.value,newPassword:n.value});alert('تم');o.value=n.value=''}catch(x){alert(x.message)}}}},'تغيير كلمة السر'),
    E('button',{class:'danger',on:{click:logout}},'تسجيل الخروج'));
  const seen=E('select',{},['everyone','friends','nobody'].map(v=>E('option',{value:v,selected:me.seen_vis===v},{everyone:'الكل',friends:'الأصدقاء',nobody:'لا أحد'}[v]))),
    ht=E('input',{type:'checkbox',checked:!!me.hide_typing,style:'width:auto;display:inline'}),bl=E('div',{});
  sec('الخصوصية',E('div',{class:'sec'},'مين يشوف آخر ظهور'),seen,E('label',{},ht,' إخفاء "يكتب الآن"'),
    E('button',{on:{click:async()=>{try{await patch('/me',{seen_vis:seen.value,hide_typing:ht.checked});alert('تم الحفظ')}catch(x){alert(x.message)}}}},'حفظ'),E('div',{class:'sec'},'قائمة الحظر'),bl);
  try{const b=await api('/blocks');(Array.isArray(b)?b:b.blocks||[]).forEach(u=>bl.append(E('div',{class:'card'},u.username||u.id,' ',E('button',{style:'width:auto',on:{click:async()=>{await del('/block/'+u.id);showSettings()}}},'إلغاء الحظر'))))}catch{}
  sec('الأمان',E('p',{class:'sec'},'قفل PIN والجلسات والأجهزة متاحة داخل التطبيق فقط.'));
  sec('النسخ الاحتياطي',E('p',{class:'sec'},'النسخ الاحتياطي والاستعادة متاحة داخل التطبيق فقط.'));
  const seeds=E('div',{class:'seeds'},PRIS.map(c=>E('span',{class:'seed',style:'background:'+c+(localStorage.getItem('seed')===c||(!localStorage.getItem('seed')&&c===PRIS[0])?';outline:3px solid var(--tx)':''),on:{click:()=>{localStorage.setItem('seed',c);applyTheme();showSettings()}}})));
  const fs=E('input',{type:'range',min:'0.8',max:'1.4',step:'0.1',value:localStorage.getItem('fs')||'1',on:{change:e=>{localStorage.setItem('fs',e.target.value);applyTheme()}}});
  sec('المظهر',E('button',{on:{click:()=>{localStorage.setItem('theme',(localStorage.getItem('theme')||'dark')==='dark'?'light':'dark');applyTheme()}}},'الوضع الداكن / الفاتح'),E('div',{class:'sec'},'لون التطبيق'),seeds,E('div',{class:'sec'},'حجم الخط'),fs);
  sec('السيرفر',E('p',{class:'sec'},BASE))};
async function showProfile(){showPanel(true);setTitle('حسابي');const me=await api('/me');const p=$('panel');p.innerHTML='';
  p.append(E('div',{class:'phead'},me.avatar_url?E('img',{src:BASE+me.avatar_url,alt:''}):E('div',{class:'circ'},me.username[0]),E('h2',{},me.username,(me.verified||me.is_owner)?E('span',{class:'ver',role:'img','aria-label':'\u062d\u0633\u0627\u0628 \u0645\u0648\u062b\u0642'}):''),
    me.is_owner?E('span',{class:'badge'},'مالك التطبيق'):'',E('p',{},me.about||''),me.birthdate&&me.birthday_vis!=='nobody'?E('p',{class:'sec'},'\ud83c\udf82 '+me.birthdate):''))}

// ---- stage 6: polls, ticks, dates, sender names, friend buttons, owner panel ----
let RC={delivered_upto:0,read_upto:0},NM={},lastDay='';
const _api=api;api=async function(p,o){const r=await _api(p,o);if(/^\/chats\/\d+\/messages/.test(p)&&r&&r.receipts)RC=Object.assign({delivered_upto:0,read_upto:0},r.receipts);return r};
function updTicks(){document.querySelectorAll('#msgs .tk').forEach(s=>{const id=+s.dataset.id;s.textContent=id<=RC.read_upto?'\u2713\u2713':(id<=RC.delivered_upto?'\u2713\u2713':'\u2713');s.classList.toggle('rd',id<=RC.read_upto)})}
function pollCard(d,pid){d.classList.add('poll');d.append(E('div',{class:'rp'},'...'));
  const draw=p=>{d.innerHTML='';const tot=p.options.reduce((a,o)=>a+o.votes,0);d.append(E('b',{},'\ud83d\udcca '+p.question));
    p.options.forEach((o,i)=>{const pc=tot?Math.round(o.votes*100/tot):0;const b=E('button',{class:'opt'+(p.mine===i?' sel':''),disabled:!!p.closed,on:{click:async e=>{e.stopPropagation();try{const r=await post('/polls/'+pid+'/vote',{option:i});r.poll.mine=i;draw(r.poll)}catch(x){alert(x.message)}}}},
      E('span',{class:'bar',style:'width:'+pc+'%'}),E('span',{class:'ol'},(p.mine===i?'\u25c9 ':'\u25cb ')+o.text),E('span',{class:'oc'},o.votes+' ('+pc+'%)'));d.append(b)});
    d.append(E('small',{},tot+' \u0635\u0648\u062a'+(p.closed?' \u2022 \u0645\u063a\u0644\u0642':'')));d._p=p};
  d.dataset.poll=pid;api('/polls/'+pid).then(draw).catch(()=>{d.textContent='\ud83d\udcca \u0627\u0633\u062a\u0637\u0644\u0627\u0639'})}
const _render=render;render=function(m){const mine=user&&m.from_id===user.id;
  const pm=!m.deleted&&/^poll:(\d+)$/.exec(m.text||'');let d;
  if(pm){d=E('div',{class:'m'+(mine?' me':'')});d.dataset.id=m.id;pollCard(d,pm[1])}else d=_render(m);
  if(m.deleted||m.kind==='system')return d;
  if(m.kind==='file'&&m.media_url&&/\.(mp4|mov|webm)(\?.*)?$/i.test(m.media_url)){const ln=d.querySelector('.tx a');if(ln)ln.replaceWith(E('video',{src:BASE+m.media_url,controls:true,preload:'metadata',style:'max-width:100%;width:240px;border-radius:12px'}))}
  const au=d.querySelector('audio');if(au){const sp=[1,1.5,2];let i=0;au.after(E('button',{type:'button',class:'spd',on:{click:e=>{e.stopPropagation();i=(i+1)%3;au.playbackRate=sp[i];e.target.textContent=sp[i]+'x'}}},'1x'))}
  if(!mine&&curSel&&curSel.type==='group'&&NM[m.from_id])d.prepend(E('div',{class:'sn'},NM[m.from_id]));
  const t=new Date(+m.created_at).toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'});
  const f=E('div',{class:'ft'},t);if(mine)f.append(' ',E('span',{class:'tk'+(m.id<=RC.read_upto?' rd':'')},m.id<=RC.delivered_upto||m.id<=RC.read_upto?'\u2713\u2713':'\u2713'));
  if(mine)f.lastChild.dataset.id=m.id;d.append(f);return d};
const _addMsg=addMsg;addMsg=function(m){if(!cur||m.chat_id!==cur)return;
  const day=new Date(+m.created_at).toDateString();const b=$('msgs');if(!b.children.length)lastDay='';
  if(day!==lastDay&&!document.querySelector('#msgs [data-id="'+m.id+'"]')){lastDay=day;b.append(E('div',{class:'dsep'},new Date(+m.created_at).toLocaleDateString('ar-EG',{weekday:'long',day:'numeric',month:'long'})))}
  _addMsg(m)};
const _open=open;open=async function(c,n){NM={};lastDay='';
  if(c.type==='group'){try{const i=await _api('/chats/'+c.id+'/info');(i.members||[]).forEach(u=>NM[u.id]=u.username)}catch{}}
  await _open(c,n);updTicks();
  const h=$('ttl');let av=document.getElementById('hav');if(!av){av=E('img',{id:'hav',alt:''});h.before(av)}
  const src=c.avatar_url||(c.peer&&c.peer.avatar_url);av.hidden=!src;if(src)av.src=BASE+src};
const _connect=connect;connect=function(){_connect();const o=ws.onmessage;ws.onmessage=ev=>{try{const d=JSON.parse(ev.data);
  if(d.type==='poll'&&d.poll){const el=document.querySelector('#msgs [data-poll="'+d.poll.id+'"]');if(el&&el._p){d.poll.mine=el._p.mine;pollCard.redraw&&0;api('/polls/'+d.poll.id).then(p=>{const n=document.createElement('div');pollCard(n,d.poll.id);el.replaceWith(n);n.dataset.id=el.dataset.id}).catch(()=>{})}}
  if((d.type==='delivered'||d.type==='read')&&d.chatId===cur){if(d.type==='read')RC.read_upto=Math.max(RC.read_upto,d.upto||0);RC.delivered_upto=Math.max(RC.delivered_upto,d.upto||0);updTicks()}}catch{}o(ev)}};
// poll create in groups
async function newPoll(){if(!cur||!curSel||curSel.type!=='group'){alert('\u0627\u0644\u0627\u0633\u062a\u0637\u0644\u0627\u0639\u0627\u062a \u0644\u0644\u0645\u062c\u0645\u0648\u0639\u0627\u062a \u0641\u0642\u0637');return}
  const q=prompt('\u0627\u0644\u0633\u0624\u0627\u0644');if(!q)return;const o=prompt('\u0627\u0644\u062e\u064a\u0627\u0631\u0627\u062a (2 \u0625\u0644\u0649 8) \u0645\u0641\u0635\u0648\u0644\u0629 \u0628\u0641\u0627\u0635\u0644\u0629');if(!o)return;
  const opts=o.split(/[,\u060c]/).map(s=>s.trim()).filter(Boolean);if(opts.length<2||opts.length>8){alert('2 \u0625\u0644\u0649 8 \u062e\u064a\u0627\u0631\u0627\u062a');return}
  try{await post('/chats/'+cur+'/polls',{question:q.slice(0,200),options:opts.map(s=>s.slice(0,80))})}catch(x){alert(x.message)}}
if(!document.getElementById('pollBtn')){const b=E('button',{id:'pollBtn',type:'button',class:'ic',title:'\u0627\u0633\u062a\u0637\u0644\u0627\u0639',on:{click:newPoll}},'\ud83d\udcca');$('txt').before(b)}
// friends: button on people rows + incoming/outgoing
const _sp=searchPeople;searchPeople=async function(v){await _sp(v);let f={friends:[],incoming:[],outgoing:[]};try{f=await _api('/friends')}catch{}
  const rel=id=>f.friends.some(u=>u.id===id)?'friend':f.incoming.some(u=>u.id===id)?'received':f.outgoing.some(u=>u.id===id)?'sent':'none';
  const j=v?await _api('/users/search?q='+encodeURIComponent(v)):await _api('/people');const arr=Array.isArray(j)?j:j.users||j.people||[];
  [...$('list').children].forEach((li,i)=>{const u=arr[i];if(!u||u.id===(user&&user.id))return;let r=rel(u.id);
    const b=E('button',{class:'fr',on:{click:async e=>{e.stopPropagation();try{if(r==='none'||r==='received'){const x=await post('/friends/request/'+u.id);r=x.relation}else{const x=await del('/friends/'+u.id);r=x.relation}b.textContent=L[r]}catch(x){alert(x.message)}}}});
    const L={none:'\u2795 \u0625\u0636\u0627\u0641\u0629',sent:'\u0645\u064f\u0631\u0633\u0644 (\u0625\u0644\u063a\u0627\u0621)',received:'\u0642\u0628\u0648\u0644',friend:'\u0635\u062f\u064a\u0642 \u2713'};b.textContent=L[r];li.append(b)})};
showFriends=async function(){showPanel(true);setTitle('\u0627\u0644\u0623\u0635\u062f\u0642\u0627\u0621');const p=$('panel');p.innerHTML='';
  try{const f=await api('/friends');const sec=(t,l,btns)=>{if(!l.length)return;p.append(E('div',{class:'sec'},t));l.forEach(u=>p.append(E('div',{class:'card'},u.username,' ',...btns(u))))};
    const B=(t,fn,c)=>E('button',{class:c||'',style:'width:auto',on:{click:async()=>{try{await fn();showFriends()}catch(x){alert(x.message)}}}},t);
    sec('\u0637\u0644\u0628\u0627\u062a \u0648\u0627\u0631\u062f\u0629',f.incoming||[],u=>[B('\u0642\u0628\u0648\u0644',()=>post('/friends/accept/'+u.id)),B('\u0631\u0641\u0636',()=>del('/friends/'+u.id),'danger')]);
    sec('\u0637\u0644\u0628\u0627\u062a \u0645\u0631\u0633\u0644\u0629',f.outgoing||[],u=>[B('\u0625\u0644\u063a\u0627\u0621',()=>del('/friends/'+u.id),'danger')]);
    sec('\u0627\u0644\u0623\u0635\u062f\u0642\u0627\u0621',f.friends||[],u=>[B('\u062d\u0630\u0641',()=>del('/friends/'+u.id),'danger')]);
    if(!(f.friends||[]).length&&!(f.incoming||[]).length&&!(f.outgoing||[]).length)p.append(E('p',{},'\u0645\u0641\u064a\u0634 \u0623\u0635\u062f\u0642\u0627\u0621 \u0628\u0639\u062f'))}catch(x){p.append(E('p',{},x.message))}};
// owner panel (server enforces owner-only)
const _sp2=showProfile;showProfile=async function(){await _sp2();const me=user||await api('/me');
  if(me.is_owner)$('panel').append(E('button',{on:{click:ownerPanel}},'\ud83d\udee1 \u0644\u0648\u062d\u0629 \u0627\u0644\u0645\u0627\u0644\u0643'))};
async function ownerPanel(tabName){showPanel(true);setTitle('\u0644\u0648\u062d\u0629 \u0627\u0644\u0645\u0627\u0644\u0643');const p=$('panel');p.innerHTML='';tabName=typeof tabName==='string'?tabName:'stats';
  const T=[['stats','\u0625\u062d\u0635\u0627\u0626\u064a\u0627\u062a'],['users','\u0627\u0644\u0645\u0633\u062a\u062e\u062f\u0645\u064a\u0646'],['groups','\u0627\u0644\u0645\u062c\u0645\u0648\u0639\u0627\u062a'],['channels','\u0627\u0644\u0642\u0646\u0648\u0627\u062a'],['reports','\u0627\u0644\u0628\u0644\u0627\u063a\u0627\u062a'],['verify','\u0627\u0644\u062a\u0648\u062b\u064a\u0642'],['update','\u062a\u062d\u062f\u064a\u062b \u0627\u0644\u062a\u0637\u0628\u064a\u0642'],['tools','\u0623\u062f\u0648\u0627\u062a']];
  p.append(E('div',{class:'otabs'},T.map(([k,t])=>E('button',{class:k===tabName?'on':'',on:{click:()=>ownerPanel(k)}},t))));const box=E('div');p.append(box);
  const err=x=>box.append(E('p',{},x.message==='owner only'?'\u0644\u0644\u0645\u0627\u0644\u0643 \u0641\u0642\u0637':x.message));
  try{
  if(tabName==='stats'){const s=await api('/admin/stats');const lb={users:'\u0645\u0633\u062a\u062e\u062f\u0645\u064a\u0646',banned:'\u0645\u062d\u0638\u0648\u0631\u064a\u0646',online:'\u0623\u0648\u0646\u0644\u0627\u064a\u0646',new_24h:'\u062c\u062f\u062f 24\u0633',chats:'\u0645\u062d\u0627\u062f\u062b\u0627\u062a',groups:'\u0645\u062c\u0645\u0648\u0639\u0627\u062a',channels:'\u0642\u0646\u0648\u0627\u062a',messages:'\u0631\u0633\u0627\u0626\u0644',messages_24h:'\u0631\u0633\u0627\u0626\u0644 24\u0633',statuses:'\u062d\u0627\u0644\u0627\u062a',reports:'\u0628\u0644\u0627\u063a\u0627\u062a'};
    Object.keys(lb).forEach(k=>box.append(E('div',{class:'card'},lb[k]+': '+s[k])));
    box.append(E('label',{},'\u0627\u0644\u062a\u0633\u062c\u064a\u0644 \u0645\u0641\u062a\u0648\u062d ',E('input',{type:'checkbox',checked:!!s.registration_open,style:'width:auto;display:inline',onchange:async e=>{try{await post('/admin/settings',{registration_open:e.target.checked})}catch(x){alert(x.message)}}})))}
  else if(tabName==='users'){const q=E('input',{placeholder:'\u0628\u062d\u062b'});const l=E('div');const go=async()=>{l.innerHTML='';const us=await api('/admin/users?q='+encodeURIComponent(q.value));us.forEach(u=>{
      const c=E('div',{class:'card'},E('b',{},u.username+(u.online?' \u25cf':'')+(u.banned?' (\u0645\u062d\u0638\u0648\u0631)':'')),E('small',{},' '+(u.phone||'')+' \u2022 '+u.msgs+' \u0631\u0633\u0627\u0644\u0629'));
      const B=(t,fn,cl)=>E('button',{class:cl||'',style:'width:auto',on:{click:async()=>{try{await fn();go()}catch(x){alert(x.message)}}}},t);
      c.append(B(u.banned?'\u0641\u0643 \u0627\u0644\u062d\u0638\u0631':'\u062d\u0638\u0631',()=>confirm(u.banned?'\u0641\u0643 \u0627\u0644\u062d\u0638\u0631\u061f':'\u062d\u0638\u0631 '+u.username+'\u061f')&&post('/admin/users/'+u.id+'/ban',{banned:!u.banned})),
        B('\u0643\u0644\u0645\u0629 \u0633\u0631 \u062c\u062f\u064a\u062f\u0629',async()=>{const n=prompt('\u0643\u0644\u0645\u0629 \u0627\u0644\u0633\u0631 \u0627\u0644\u062c\u062f\u064a\u062f\u0629 (6+)');if(n&&n.length>=6&&confirm('\u062a\u063a\u064a\u064a\u0631 \u0643\u0644\u0645\u0629 \u0633\u0631 '+u.username+'\u061f'))await post('/admin/users/'+u.id+'/reset-password',{newPassword:n})}),
        B('\u062d\u0630\u0641',async()=>{if(confirm('\u062d\u0630\u0641 \u062d\u0633\u0627\u0628 '+u.username+' \u0646\u0647\u0627\u0626\u064a\u0627\u061f')&&confirm('\u0645\u062a\u0623\u0643\u062f\u061f \u0644\u0627 \u064a\u0645\u0643\u0646 \u0627\u0644\u062a\u0631\u0627\u062c\u0639'))await del('/admin/users/'+u.id)},'danger'));l.append(c)})};
    q.oninput=()=>{clearTimeout(q.t);q.t=setTimeout(()=>go().catch(err),300)};box.append(q,l);await go()}
  else if(tabName==='groups'){const cs=await api('/admin/chats');(Array.isArray(cs)?cs:[]).forEach(c=>{const card=E('div',{class:'card'},E('b',{},'#'+c.id+' '+(c.title||c.name||c.type||'')),E('small',{},' '+(c.type||'')+(c.members!=null?' \u2022 '+c.members:'')));
      card.append(E('button',{class:'danger',style:'width:auto',on:{click:async()=>{if(confirm('\u062d\u0630\u0641 \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0629 #'+c.id+'\u061f')&&confirm('\u0644\u0627 \u064a\u0645\u0643\u0646 \u0627\u0644\u062a\u0631\u0627\u062c\u0639'))try{await del('/admin/chats/'+c.id);ownerPanel('groups')}catch(x){alert(x.message)}}}},'\u062d\u0630\u0641'));box.append(card)})}
  else if(tabName==='channels'){const cs=await api('/admin/channels');(Array.isArray(cs)?cs:[]).forEach(c=>{const v=!!(c.ch_verified||c.verified);box.append(E('div',{class:'card'},E('b',{},'#'+c.id+' '+(c.title||c.name||'')+(v?' \u2713':'')),' ',E('button',{style:'width:auto',on:{click:async()=>{try{await post('/admin/channels/'+c.id+'/verify',{approve:!v});ownerPanel('channels')}catch(x){alert(x.message)}}}},v?'\u0625\u0644\u063a\u0627\u0621 \u0627\u0644\u062a\u0648\u062b\u064a\u0642':'\u062a\u0648\u062b\u064a\u0642')))})}
  else if(tabName==='update'){const v=E('input',{type:'number',placeholder:'\u0631\u0642\u0645 \u0627\u0644\u0625\u0635\u062f\u0627\u0631'}),u=E('input',{placeholder:'https://...'}),n=E('textarea',{placeholder:'\u0645\u0644\u0627\u062d\u0638\u0627\u062a'});
    let cur0=null;try{cur0=await api('/app-update')}catch{}if(cur0){box.append(E('div',{class:'card'},'\u0627\u0644\u062d\u0627\u0644\u064a: '+cur0.version+' '+(cur0.url||'')))}
    box.append(v,u,n,E('button',{on:{click:async()=>{if(!/^https:\/\//.test(u.value)||!(+v.value>0)){alert('\u0631\u0642\u0645 \u0648\u0631\u0627\u0628\u0637 https');return}if(!confirm('\u0646\u0634\u0631 \u0627\u0644\u062a\u062d\u062f\u064a\u062b\u061f'))return;try{await post('/admin/update',{version:parseInt(v.value),url:u.value,notes:n.value});alert('\u062a\u0645')}catch(x){alert(x.message)}}}},'\u0646\u0634\u0631'))}
  else if(tabName==='reports'){const rs=await api('/admin/reports');if(!rs.length)box.append(E('p',{},'\u0644\u0627 \u062a\u0648\u062c\u062f \u0628\u0644\u0627\u063a\u0627\u062a'));rs.forEach(r=>{const c=E('div',{class:'card'},E('b',{},(r.reporter_name||'?')+' \u2192 '+(r.reported_name||'?')),E('p',{},r.reason||''),E('small',{},r.status+(r.penalty?' \u2022 '+r.penalty:'')));
      ['warning','mute','temp_ban','ban','none'].forEach(t=>c.append(E('button',{style:'width:auto',on:{click:async()=>{if(!confirm('\u062a\u0637\u0628\u064a\u0642 '+t+'\u061f'))return;try{await post('/admin/reports/'+r.id+'/penalty',{type:t,hours:24});ownerPanel('reports')}catch(x){alert(x.message)}}}},t)));
      c.append(E('button',{class:'danger',style:'width:auto',on:{click:async()=>{try{await del('/admin/reports/'+r.id);ownerPanel('reports')}catch(x){alert(x.message)}}}},'\u062d\u0630\u0641'));box.append(c)})}
  else if(tabName==='verify'){const rs=await api('/admin/verify-requests');if(!rs.length)box.append(E('p',{},'\u0644\u0627 \u062a\u0648\u062c\u062f \u0637\u0644\u0628\u0627\u062a'));rs.forEach(r=>{const c=E('div',{class:'card'},E('b',{},r.username),E('p',{},r.verify_note||''));
      [[true,'\u0645\u0648\u0627\u0641\u0642\u0629'],[false,'\u0631\u0641\u0636']].forEach(([a,t])=>c.append(E('button',{style:'width:auto',on:{click:async()=>{try{await post('/admin/verify/'+r.id,{approve:a});ownerPanel('verify')}catch(x){alert(x.message)}}}},t)));box.append(c)})}
  else{const t=E('textarea',{placeholder:'\u0631\u0633\u0627\u0644\u0629 \u0644\u0644\u062c\u0645\u064a\u0639 (500)',maxLength:500});
    box.append(E('div',{class:'sec'},'\u0628\u062b \u0644\u0644\u0645\u062a\u0635\u0644\u064a\u0646'),t,E('button',{on:{click:async()=>{if(!t.value.trim()||!confirm('\u0625\u0631\u0633\u0627\u0644 \u0644\u0643\u0644 \u0627\u0644\u0645\u062a\u0635\u0644\u064a\u0646\u061f'))return;try{const r=await post('/admin/broadcast',{text:t.value.trim()});alert('\u062a\u0645 ('+r.sent_to_online+')');t.value=''}catch(x){alert(x.message)}}}},'\u0625\u0631\u0633\u0627\u0644'));
    const a=await api('/admin/audit').catch(()=>[]);box.append(E('div',{class:'sec'},'\u0633\u062c\u0644 \u0627\u0644\u0625\u062c\u0631\u0627\u0621\u0627\u062a'));(Array.isArray(a)?a:[]).slice(0,30).forEach(x=>box.append(E('small',{style:'display:block'},JSON.stringify(x))))}
  }catch(x){err(x)}}
// pin / mute from chat rows
const _ll6=loadList;loadList=async function(){await _ll6();if(tab!=='chats'||$('q').value.trim())return;
  [...$('list').children].forEach((li,i)=>{const c=chats[i];if(!c)return;
    const b=E('button',{class:'fr',title:'\u062a\u062b\u0628\u064a\u062a',on:{click:async e=>{e.stopPropagation();try{await post('/chats/'+c.id+'/pin',{pinned:!c.pinned});await loadList()}catch(x){alert(x.message)}}}},c.pinned?'\ud83d\udccc \u0625\u0644\u063a\u0627\u0621 \u0627\u0644\u062a\u062b\u0628\u064a\u062a':'\ud83d\udccc');li.append(b)})};

$('file').onchange=async e=>{const f=e.target.files[0];if(!f||!cur)return;const vid=/^video\/(mp4|quicktime|webm)$/.test(f.type);
  if(f.size>(vid?25:10)*1024*1024){alert((vid?'25':'10')+'MB max');e.target.value='';return}
  try{const r=await fetch(BASE+'/upload',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':f.type||'application/octet-stream','X-Filename':encodeURIComponent(f.name)},body:f});
  const j=await r.json();const url=j.url||j.path;if(!url)throw 0;
  ws.send(JSON.stringify({type:'send',chatId:cur,kind:f.type.startsWith('image/')?'image':(f.type.startsWith('audio/')?'voice':'file'),text:'',media_url:url,media_name:f.name,clientId:'w'+Date.now()}))}catch(x){alert('\u0641\u0634\u0644 \u0627\u0644\u0631\u0641\u0639')}e.target.value=''};

// ---- stage 8: market grid + suggestions, attach menu + voice, group avatar ----
const MC=()=>{try{return JSON.parse(localStorage.getItem('mcats')||'{}')}catch{return{}}};
const _listing=listing;listing=async function(id){await _listing(id);try{const l=await _api('/market/listings/'+id);const c=l.category||l.cat;if(c){const m=MC();m[c]=(m[c]||0)+1;localStorage.setItem('mcats',JSON.stringify(m))}}catch{}};
const mcard=l=>E('div',{class:'mc',on:{click:()=>listing(l.id)}},l.image_url?E('img',{src:BASE+l.image_url,alt:''}):E('div',{class:'noimg'},'\ud83d\udecd'),E('b',{},String(l.price)),E('span',{},l.title),E('small',{},l.area||''));
loadMarket=async function(){const tl=$('tools'),ul=$('list');tl.classList.add('chips');tl.append(E('button',{on:{click:sellForm}},'+ \u0625\u0639\u0644\u0627\u0646 \u062c\u062f\u064a\u062f'),E('button',{on:{click:()=>{mcat='';loadList()}}},'\u0627\u0644\u0643\u0644'));
  try{const cats=await api('/market/categories');(Array.isArray(cats)?cats:[]).forEach(c=>tl.append(E('button',{class:c===mcat?'on':'',on:{click:()=>{mcat=c;loadList()}}},c)))}catch{}
  ul.innerHTML='';ul.classList.add('mkt');
  const sec=(t,l)=>{if(!l.length)return;ul.append(E('div',{class:'sec mfull'},t));l.forEach(x=>ul.append(mcard(x)))};
  if(!mcat){const m=MC(),top=Object.keys(m).sort((a,b)=>m[b]-m[a])[0];if(top){try{const s=await api('/market/listings?cat='+encodeURIComponent(top));sec('\u0645\u0642\u062a\u0631\u062d\u0629 \u0644\u0643',(Array.isArray(s)?s:[]).slice(0,4))}catch{}}}
  const j=await api('/market/listings'+(mcat?'?cat='+encodeURIComponent(mcat):''));const a=Array.isArray(j)?j:[];
  sec(mcat?mcat:'\u0627\u0644\u0643\u0644',a);if(!a.length)ul.append(E('p',{class:'mfull'},'\u0645\u0641\u064a\u0634 \u0625\u0639\u0644\u0627\u0646\u0627\u062a \u0644\u0633\u0647'))};
const _ll8=loadList;loadList=async function(){$('list').classList.remove('mkt');$('tools').classList.remove('chips');await _ll8()};
// attach menu
(function(){const lab=document.querySelector('#sendForm .att');if(!lab)return;const fi=$('file');
  const btn=E('button',{type:'button',class:'att',title:'\u0645\u0631\u0641\u0642\u0627\u062a'},'+');const menu=E('div',{class:'amenu',hidden:true});
  const pick=(acc)=>{fi.accept=acc;fi.click();menu.hidden=true};
  [['\ud83d\uddbc \u0635\u0648\u0631\u0629','image/*'],['\ud83c\udfac \u0641\u064a\u062f\u064a\u0648','video/mp4,video/quicktime,video/webm'],['\ud83d\udcc4 \u0645\u0644\u0641','']].forEach(([t,a])=>menu.append(E('button',{type:'button',on:{click:()=>pick(a)}},t)));
  menu.append(E('button',{type:'button',on:{click:()=>{menu.hidden=true;newPoll()}}},'\ud83d\udcca \u0627\u0633\u062a\u0637\u0644\u0627\u0639'));
  btn.onclick=e=>{e.stopPropagation();menu.hidden=!menu.hidden};document.addEventListener('click',()=>menu.hidden=true);
  const pb=document.getElementById('pollBtn');if(pb)pb.remove();
  lab.before(btn);lab.after(menu);lab.hidden=true;fi.hidden=true;lab.append('');
  // voice recording
  let rec=null,chunks=[];const mic=E('button',{type:'button',class:'att',title:'\u062a\u0633\u062c\u064a\u0644 \u0635\u0648\u062a'},'\ud83c\udfa4');
  mic.onclick=async()=>{if(rec){rec.stop();return}if(!cur||!navigator.mediaDevices){alert('\u063a\u064a\u0631 \u0645\u062a\u0627\u062d');return}
    try{const st=await navigator.mediaDevices.getUserMedia({audio:true});chunks=[];const mt=['audio/mp4','audio/ogg;codecs=opus','audio/webm'].find(x=>window.MediaRecorder&&MediaRecorder.isTypeSupported(x));rec=mt?new MediaRecorder(st,{mimeType:mt}):new MediaRecorder(st);rec.ondataavailable=e=>chunks.push(e.data);
      rec.onstop=async()=>{st.getTracks().forEach(t=>t.stop());mic.textContent='\ud83c\udfa4';mic.classList.remove('rec');const r0=rec;rec=null;const type=r0.mimeType||'audio/webm';const blob=new Blob(chunks,{type});if(blob.size<1000||!cur)return;
        try{const ext=type.includes('mp4')?'m4a':(type.includes('ogg')?'ogg':'webm');const r=await fetch(BASE+'/upload',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':type.split(';')[0],'X-Filename':encodeURIComponent('voice.'+ext)},body:blob});const j=await r.json();const url=j.url||j.path;if(!url)throw 0;
          ws.send(JSON.stringify({type:'send',chatId:cur,kind:'voice',text:'',media_url:url,media_name:'voice.'+ext,clientId:'w'+Date.now()}))}catch{alert('\u0641\u0634\u0644 \u0625\u0631\u0633\u0627\u0644 \u0627\u0644\u0635\u0648\u062a')}};
      rec.start();mic.textContent='\u23f9';mic.classList.add('rec')}catch{alert('\u0644\u0627\u0632\u0645 \u062a\u0633\u0645\u062d \u0628\u0627\u0644\u0645\u0627\u064a\u0643')}};
  $('txt').after(mic)})();
// group avatar edit
const _inf=$('info').onclick;$('info').onclick=async()=>{await _inf();const id=cur;if(!id||!curSel||curSel.type!=='group'||$('panel').hidden)return;
  const f=E('input',{type:'file',accept:'image/*',hidden:true});f.onchange=async()=>{const x=f.files[0];if(!x||x.size>10*1024*1024)return;try{const r=await fetch(BASE+'/upload',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':x.type,'X-Filename':encodeURIComponent(x.name)},body:x});const u=(await r.json()).url;await patch('/chats/'+id,{avatar_url:u});alert('\u062a\u0645');$('info').click()}catch(e){alert(e.message||'\u0644\u0627 \u062a\u0645\u0644\u0643 \u0627\u0644\u0635\u0644\u0627\u062d\u064a\u0629')}};
  $('panel').prepend(E('button',{on:{click:()=>f.click()}},'\ud83d\uddbc \u062a\u063a\u064a\u064a\u0631 \u0635\u0648\u0631\u0629 \u0627\u0644\u0645\u062c\u0645\u0648\u0639\u0629'),f)};

// ---- stage 9: strict design-notes layout ----
const fmtT=ms=>{const d=new Date(+ms),n=new Date();return d.toDateString()===n.toDateString()?d.toLocaleTimeString('ar-EG',{hour:'2-digit',minute:'2-digit'}):d.toLocaleDateString('ar-EG',{day:'numeric',month:'short'})};
const _ll9=loadList;loadList=async function(){await _ll9();if(tab!=='chats'||$('q').value.trim())return;
  [...$('list').children].forEach((li,i)=>{const c=chats[i];if(!li||!c)return;const nm=c.title||(c.peer&&c.peer.username)||'Chat '+c.id,lm=c.last;
    const ver=c.ch_verified||(c.peer&&c.peer.verified),src=c.avatar_url||(c.peer&&c.peer.avatar_url);
    const ic=[c.pinned||c.official?'\ud83d\udccc':'',c.muted?'\ud83d\udd15':'',c.is_channel?'\ud83d\udce2':(c.type==='group'?'\ud83d\udc65':'')].filter(Boolean).join(' ');
    const pin=li.querySelector('button.fr');li.innerHTML='';li.classList.add('crow');
    li.append(src?E('img',{src:BASE+src,alt:''}):E('div',{class:'circ av'},nm[0]),
      E('div',{class:'mid'},E('div',{class:'nm'},E('b',{},nm),ver?E('span',{class:'ver',role:'img','aria-label':'\u0645\u0648\u062b\u0642'}):'',ic?E('span',{class:'ics'},' '+ic):''),E('small',{},(lm&&!lm.deleted&&(lm.text||'['+lm.kind+']'))||'')),
      E('div',{class:'end'},E('small',{},lm?fmtT(lm.created_at):''),c.unread?E('span',{class:'badge'},c.unread>99?'99+':c.unread):''));
    if(pin)li.append(pin)})};

// ---- stage 10: chat AppBar subtitle, people tabs ----
typingIndicator=function(d){if(d.chatId!==cur)return;const t=$('sub');if(!t)return;t.textContent='\u064a\u0643\u062a\u0628...';clearTimeout(typingIndicator.t);typingIndicator.t=setTimeout(()=>{t.textContent=t.dataset.base||''},2500)};
const _open10=open;open=async function(c,n){await _open10(c,n);const t=$('sub');if(t){const b=c.is_channel?(c.followers||0)+' \u0645\u062a\u0627\u0628\u0639':(c.type==='group'?'\u0645\u062c\u0645\u0648\u0639\u0629':'');t.dataset.base=b;t.textContent=b}};
let ptab='friends';
const _ll10=loadList;loadList=async function(){await _ll10();if(tab!=='people')return;const tl=$('tools'),ul=$('list');tl.innerHTML='';tl.classList.add('chips');
  [['friends','\u0627\u0644\u0623\u0635\u062f\u0642\u0627\u0621'],['req','\u0637\u0644\u0628\u0627\u062a \u0627\u0644\u0635\u062f\u0627\u0642\u0629'],['find','\u0628\u062d\u062b']].forEach(([k,t])=>tl.append(E('button',{class:k===ptab?'on':'',on:{click:()=>{ptab=k;loadList()}}},t)));
  $('searchBox').hidden=ptab!=='find';if(ptab==='find')return;
  ul.innerHTML='';let f={friends:[],incoming:[]};try{f=await api('/friends')}catch{}
  if(ptab==='friends'){f.friends.forEach(u=>ul.append(row(u.avatar_url,u.username,u.about||'','',()=>startDm(u))));if(!f.friends.length)ul.append(E('p',{class:'empty'},'\u0645\u0641\u064a\u0634 \u0623\u0635\u062f\u0642\u0627\u0621 \u0628\u0639\u062f'))}
  else{f.incoming.forEach(u=>{const li=row(u.avatar_url,u.username,u.about||'','',()=>{});li.append(E('button',{class:'fr',on:{click:async e=>{e.stopPropagation();try{await post('/friends/accept/'+u.id);loadList()}catch(x){alert(x.message)}}}},'\u2713 \u0642\u0628\u0648\u0644'),E('button',{class:'fr danger',on:{click:async e=>{e.stopPropagation();try{await del('/friends/'+u.id);loadList()}catch(x){alert(x.message)}}}},'\u0631\u0641\u0636'));ul.append(li)});if(!f.incoming.length)ul.append(E('p',{class:'empty'},'\u0645\u0641\u064a\u0634 \u0637\u0644\u0628\u0627\u062a'))}};

// ---- stage 11: archive + saved messages ----
let showArch=false;
const _ll11=loadList;loadList=async function(){await _ll11();if(tab!=='chats'||$('q').value.trim())return;
  let ar=[];try{const a=await api('/archived');ar=Array.isArray(a)?a:[]}catch{}
  [...$('list').children].forEach((li,i)=>{const c=chats[i];if(!c||!li.classList.contains('crow'))return;const isA=ar.includes(c.id);li.hidden=showArch?!isA:isA;
    li.append(E('button',{class:'fr',title:isA?'\u0625\u0644\u063a\u0627\u0621 \u0627\u0644\u0623\u0631\u0634\u0641\u0629':'\u0623\u0631\u0634\u0641\u0629','aria-label':'\u0623\u0631\u0634\u0641\u0629',on:{click:async e=>{e.stopPropagation();try{await post('/chats/'+c.id+'/archive',{archived:!isA});loadList()}catch(x){alert(x.message)}}}},isA?'\u21a9':'\ud83d\uddc4'))});
  const tl=$('tools');tl.append(E('button',{class:'ghost',on:{click:()=>{showArch=!showArch;loadList()}}},showArch?'\u2190 \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0627\u062a':'\ud83d\uddc4 \u0627\u0644\u0645\u0624\u0631\u0634\u0641\u0629 ('+ar.length+')'),
    E('button',{class:'ghost',on:{click:async()=>{try{const r=await post('/chats/saved');showArch=false;await loadList();open({id:r.chatId,type:'dm'},'\u0627\u0644\u0631\u0633\u0627\u0626\u0644 \u0627\u0644\u0645\u062d\u0641\u0648\u0638\u0629')}catch(x){alert(x.message)}}}},'\u2764 \u0627\u0644\u0645\u062d\u0641\u0648\u0638\u0629'))};

// ---- open-in-app banner (fill APP values when the builder sends them) ----
const APP={intent:'',apk:''}; // intent: e.g. intent://open#Intent;scheme=adssenger;package=...;S.browser_fallback_url=...;end   apk: https URL
(function(){const mobile=/Android|iPhone|iPad/i.test(navigator.userAgent);if(!mobile||(!APP.intent&&!APP.apk)||sessionStorage.getItem('nobanner')||localStorage.getItem('nobanner2')===String(Math.floor(Date.now()/864e5)))return;
  const b=E('div',{class:'appbar',role:'region','aria-label':'\u062a\u0637\u0628\u064a\u0642 Adssenger'},E('img',{src:'logo.png',alt:'',width:36,height:36}),E('span',{},'\u0627\u0641\u062a\u062d \u0641\u064a \u062a\u0637\u0628\u064a\u0642 Adssenger'),
    APP.intent?E('a',{href:APP.intent,class:'go'},'\u0627\u0641\u062a\u062d'):'',APP.apk?E('a',{href:APP.apk,class:'dl'},'\u062a\u062d\u0645\u064a\u0644'):'',
    E('button',{type:'button','aria-label':'\u0625\u063a\u0644\u0627\u0642',on:{click:()=>{b.remove();sessionStorage.setItem('nobanner','1')}}},'\u00d7'));
  document.body.prepend(b)})();

// verified badge in chat header
const _open12=open;open=async function(c,n){await _open12(c,n);document.querySelectorAll('#title .ver').forEach(x=>x.remove());
  if(c.ch_verified||(c.peer&&c.peer.verified))$('ttl').after(E('span',{class:'ver',role:'img','aria-label':'\u0645\u0648\u062b\u0642'}))};

// ---- stage 12: mute durations + private chats (client-only lock) ----
let pvOpen=false;
const pvIds=()=>{try{return JSON.parse(localStorage.getItem('pvids')||'[]')}catch{return[]}};
const sha=async t=>{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(t));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')};
const pvHash=async p=>{let s=localStorage.getItem('pvsalt');if(!s){s=crypto.getRandomValues(new Uint32Array(4)).join('-');localStorage.setItem('pvsalt',s)}return sha(s+':'+p)};
$('q').addEventListener('input',async()=>{const v=$('q').value;const h=localStorage.getItem('pvh');if(!h||!v||v.length<4)return;if(await pvHash(v)===h){pvOpen=true;$('q').value='';loadList()}});
const _ll12=loadList;loadList=async function(){if(tab!=='chats')pvOpen=false;await _ll12();if(tab!=='chats'||$('q').value.trim())return;const pv=pvIds();
  [...$('list').children].forEach((li,i)=>{const c=chats[i];if(!c||!li.classList.contains('crow'))return;const isP=pv.includes(c.id);if(isP&&!pvOpen)li.hidden=true;
    if(!li.hidden||isP)li.append(
      E('button',{class:'fr',title:'\u0643\u062a\u0645','aria-label':'\u0643\u062a\u0645',on:{click:async e=>{e.stopPropagation();const a=c.muted?'0':prompt('\u0643\u062a\u0645 \u0644\u0645\u062f\u0629: 1 = \u0633\u0627\u0639\u0629\u060c 2 = 24 \u0633\u0627\u0639\u0629\u060c 3 = \u062f\u0627\u0626\u0645\u0627\u064b');if(a===null)return;const hrs={'0':0,'1':1,'2':24,'3':0}[a.trim()];if(hrs===undefined)return;
        try{await post('/chats/'+c.id+'/mute',a.trim()==='0'?{muted:false}:{muted:true,hours:hrs});loadList()}catch(x){alert(x.message)}}}},c.muted?'\ud83d\udd14':'\ud83d\udd15'),
      E('button',{class:'fr',title:'\u062e\u0627\u0635',on:{click:async e=>{e.stopPropagation();
        if(!isP&&!localStorage.getItem('pvh')){const p=prompt('\u0627\u0636\u0628\u0637 \u0643\u0644\u0645\u0629 \u0633\u0631 \u0644\u0644\u0645\u062d\u0627\u062f\u062b\u0627\u062a \u0627\u0644\u062e\u0627\u0635\u0629 (4 \u0623\u062d\u0631\u0641 \u0639\u0644\u0649 \u0627\u0644\u0623\u0642\u0644). \u0627\u0643\u062a\u0628\u0647\u0627 \u0641\u064a \u0628\u062d\u062b \u0627\u0644\u0645\u062d\u0627\u062f\u062b\u0627\u062a \u0644\u0625\u0638\u0647\u0627\u0631\u0647\u0627.');if(!p||p.length<4)return;localStorage.setItem('pvh',await pvHash(p))}
        const n=isP?pv.filter(x=>x!==c.id):[...pv,c.id];localStorage.setItem('pvids',JSON.stringify(n));try{await post('/me/private-chats',{ids:n})}catch{}loadList()}}},isP?'\ud83d\udd13':'\ud83d\udd12'))})};
// collapse row actions into one menu
const _ll13=loadList;loadList=async function(){await _ll13();if(tab!=='chats')return;
  document.querySelectorAll('#list li.crow').forEach(li=>{const bs=[...li.querySelectorAll(':scope>button.fr')];if(bs.length<2)return;
    const m=E('div',{class:'rowmenu',hidden:true});bs.forEach(b=>{const t=b.title||b.getAttribute('aria-label')||'';b.classList.remove('fr');b.append(' '+t);m.append(b)});
    const k=E('button',{class:'fr more','aria-label':'\u062e\u064a\u0627\u0631\u0627\u062a',on:{click:e=>{e.stopPropagation();document.querySelectorAll('.rowmenu').forEach(x=>{if(x!==m)x.hidden=true});m.hidden=!m.hidden}}},'\u22ee');
    li.style.position='relative';li.append(k,m)})};
document.addEventListener('click',()=>document.querySelectorAll('.rowmenu').forEach(x=>x.hidden=true));
