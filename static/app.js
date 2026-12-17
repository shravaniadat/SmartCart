'use strict';
const $ = (s) => document.querySelector(s);
const POLL_MS = 2000;
const money = (n) => '₹' + Number(n || 0).toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const grams = (g) => g === null || g === undefined ? '-' : (Math.abs(g) >= 1000 ? (g/1000).toFixed(2) + ' kg' : Math.round(g) + ' g');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const iconByZone = {entrance:'door',produce:'leaf',dairy:'milk',pantry:'basket',snacks:'cookie',beverages:'cup',care:'sparkle',home:'home',checkout:'card'};
let toastTimer;
function toast(message,isError=false){const el=$('#toast');if(!el)return;el.textContent=message;el.classList.toggle('error',isError);el.classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('visible'),4500);}
async function api(url, options={}){
  const opts={...options,headers:{...(options.headers||{})}};
  if(opts.method==='POST'){opts.headers['X-SmartMart']='1';}
  if(opts.body && typeof opts.body!=='string'){opts.headers['Content-Type']='application/json';opts.body=JSON.stringify(opts.body);}
  const r=await fetch(url,opts);
  const data=await r.json().catch(()=>({error:'Invalid server response'}));
  if(r.status===401){location.href='/login?next='+encodeURIComponent(location.pathname);throw Error('Please sign in again');}
  if(!r.ok)throw Error(data.error || data.message || `Request failed (${r.status})`);
  return data;
}
let writes=0;  // bumped when a change is sent and when it settles, so polls overlapping a change are recognised as stale
function mutate(url, body={}){writes++;return api(url,{method:'POST',body}).finally(()=>{writes++;});}
function setHTML(el,html){if(el && el.dataset.content!==html){el.innerHTML=html;el.dataset.content=html;}}
function live(ok){const d=$('#live-dot'),t=$('#live-text');if(!d)return;d.classList.toggle('offline',!ok);t.textContent=ok?'Live · local network':'Offline · retrying';}
const ico=(name,cls='i')=>`<svg class="${cls}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
// Fetch url every `every` ms and render it. A response is dropped (the next poll brings fresh data) when a newer
// response is already on screen, or when a change was sent or finished after it was requested: such a response can predate
// the change and would reset controls the user just set (reader cart, mute, demo follow).
function poll(url,render,every=POLL_MS){
  let sent=0,shown=0;
  const run=async()=>{
    const id=++sent, w=writes;
    try{const data=await api(url);live(true);if(id<shown||w!==writes)return;shown=id;render(data);}
    catch(e){live(false);console.warn(e.message);}
  };
  run();setInterval(run,every);
}
function timeText(d){if(!d)return '';const parsed=new Date(d);return isNaN(parsed)?d:parsed.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit',second:'2-digit'});}
function dateText(d){if(!d)return '';const parsed=new Date(d);return isNaN(parsed)?d:parsed.toLocaleString([],{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'});}
function drawMap(container,zones,products,carts,selectedCart=null){
  if(!container)return;
  const pByZone={};
  products.forEach(p => { (pByZone[p.zone] ||= []).push(p.name); });
  const html=zones.map(zone=>{
    const here=carts.filter(c=>c.zone===zone.id);
    const active=selectedCart ? here.some(c=>c.id===selectedCart) : here.length>0;
    const labels=(pByZone[zone.id]||[]).slice(0,2).map(esc).join(' · ') || (zone.id==='checkout'?'Pay & exit':zone.id==='entrance'?'Start here':'Browse section');
    const markers=here.filter(c=>!selectedCart || c.id===selectedCart).map(c=>`<span class="map-marker" title="${esc(c.id)}">${ico('cart')}${esc(selectedCart?'YOU':c.id.replace('CART-',''))}</span>`).join('');
    return `<div class="map-zone ${active?'active':''}" data-zone="${esc(zone.id)}">
      <span class="zone-symbol">${ico(iconByZone[zone.id]||'grid')}</span>
      <div class="map-markers">${markers}</div>
      <div><div class="zone-title">${esc(zone.name)}</div><div class="zone-products" title="${esc((pByZone[zone.id]||[]).join(', '))}">${labels}</div></div>
    </div>`;
  }).join('');
  setHTML(container,html);
}
function setSelect(id,options,selected){const e=$(id);if(!e)return;const current=selected ?? e.value;const html=options.map(o=>`<option value="${esc(o.value)}">${esc(o.label)}</option>`).join('');if(e.dataset.html!==html){e.innerHTML=html;e.dataset.html=html;}if(options.some(o=>String(o.value)===String(current)))e.value=current;}
function weightText(w){
  if(!w || w.status==='no_scale')return null;
  const nums=`Measured ${grams(w.measured)} · expected ${grams(w.expected)}`;
  if(w.status==='settling')return {cls:'settling',icon:'scale',title:'Weighing… keep the cart still',detail:nums};
  if(w.status==='mismatch')return {cls:'mismatch',icon:'alert',title:'Weight mismatch – please rescan your items',detail:nums};
  return {cls:'ok',icon:'check-circle',title:'Weight verified',detail:nums};
}

/* ------------------------------------------------------------ customer */
const cartId=document.body.dataset.cart;
let latestCustomer=null, openOrder=null;
const customerUrl=()=>`/api/customer/${encodeURIComponent(cartId)}`;
async function refreshCustomer(){renderCustomer(await api(customerUrl()));}
function renderCustomer(data){
  const c=data.cart;latestCustomer=c;
  $('#your-location').textContent=c.zone_name;
  $('#item-count').textContent=`${c.count} item${c.count===1?'':'s'}`;
  $('#cart-total-top').textContent=money(c.total);
  $('#cart-count-bubble').textContent=c.count;
  $('#subtotal').textContent=money(c.total);
  $('#bill-total').textContent=money(c.total);
  let html;
  if(c.count===0){html=`<div class="empty-state"><div class="empty-icon">${ico('rfid')}</div><strong>Your cart is empty</strong><p>Scan an RFID-tagged product to add it.</p></div>`;}
  else html=c.summary.map(i=>`<div class="cart-item"><span class="product-emoji" aria-hidden="true">${esc(i.emoji)}</span><span class="qty">×${i.qty}</span><div class="cart-info"><div class="cart-name">${esc(i.name)}</div><div class="cart-sub">${money(i.price)} each</div></div><div class="cart-amount">${money(i.qty*i.price)}</div></div>`).join('');
  setHTML($('#cart-items'),html);
  const wb=$('#weight-banner'), wt=weightText(c.weight);
  wb.hidden=!wt; if(wt){wb.className='weight-banner '+wt.cls; setHTML(wb,`<strong>${ico(wt.icon,'i i-sm')}${esc(wt.title)}</strong><span class="wb-detail">${esc(wt.detail)}</span>`);}
  const [rText,rCls]=c.order?['Awaiting payment check','tag-warning']:!data.reader_here?['Reader is on another cart','tag-muted']:data.demo?['Demo reader','tag-info']:data.scanner_ready?['Reader ready','tag-good']:['Waiting for reader','tag-bad'];
  const rc=$('#reader-chip'); rc.textContent=rText; rc.className='tag '+rCls;
  if(c.count===0)$('#checkout-error').hidden=true;
  drawMap($('#customer-map'),data.zones,data.products,[c],c.id);
  $('#checkout-btn').disabled=c.count===0;
  setHTML($('#checkout-btn'),c.order?`${ico('qr')}View payment QR`:`Checkout &amp; pay ${ico('arrow-right')}`);
  $('#cart-status').textContent=c.order?`Order ${c.order.id} awaiting manager payment verification.`:
    (!data.reader_here?'The RFID reader is assigned to another cart right now.':data.demo?'Demo mode: scans are simulated from the Manager portal.':!data.scanner_ready?'Waiting for RFID reader…':'Ready for RFID scanning');
  if(openOrder && !c.order && !$('#checkout-modal').hidden){$('#payment-done').hidden=false;openOrder=null;}
}
function openModal(payment){
  openOrder=payment.order_id;
  $('#payment-qr').src=payment.qr;$('#payment-amount').textContent=money(payment.amount);$('#payment-order').textContent='Order '+payment.order_id;
  $('#payment-message').textContent=payment.message;$('#demo-qr-label').hidden=payment.configured;$('#payment-done').hidden=true;$('#checkout-modal').hidden=false;
}
function initCustomer(){
  const checkoutError=(msg)=>{const el=$('#checkout-error');el.hidden=!msg;el.textContent=msg||'';};
  $('#checkout-btn').addEventListener('click',async()=>{checkoutError('');try{const out=await mutate(`/api/customer/${encodeURIComponent(cartId)}/checkout`);openModal(out.payment);await refreshCustomer();}catch(e){checkoutError(e.message);toast(e.message,true)}});
  $('#clear-btn').addEventListener('click',async()=>{if(!latestCustomer||(!latestCustomer.count&&!latestCustomer.order))return toast('Cart is already empty');
    if(!confirm('Clear this cart? Scanned products will return to available stock and any pending checkout will be cancelled.'))return;
    try{await mutate(`/api/customer/${encodeURIComponent(cartId)}/clear`);$('#checkout-modal').hidden=true;await refreshCustomer();toast('Cart cleared; stock restored.');}catch(e){toast(e.message,true)}});
  const close=()=>{$('#checkout-modal').hidden=true;openOrder=null;};
  $('#close-modal').addEventListener('click',close);
  $('#payment-close').addEventListener('click',close);
  $('#checkout-modal').addEventListener('click',(e)=>{if(e.target===$('#checkout-modal'))close();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close();});
  poll(customerUrl(),renderCustomer);
}

/* ------------------------------------------------------------ shared event feed */
const EVENT_ICON={scan:'rfid',unknown:'help',out_of_stock:'ban',weight_mismatch:'scale',weight_ok:'scale',paid:'check',register:'tag',unregister:'trash',reactivate:'refresh',registration:'tag',blocked:'ban',checkout:'card',clear:'x',location:'pin',reader:'rfid',restock:'plus',product:'box',scale:'scale'};
const ALERT_TYPES=['unknown','out_of_stock','weight_mismatch','blocked'];
const GOOD_TYPES=['paid','register','weight_ok','reactivate'];
function eventHTML(events,max=12){
  return events.slice(0,max).map(ev=>{
    const c=ALERT_TYPES.includes(ev.type)?'alert':GOOD_TYPES.includes(ev.type)?'good':'';
    const reg=`${ico('tag','i i-sm')}Register`;
    const afford=ev.type!=='unknown'||!ev.tag_uid?'':page==='admin'?` <button class="mini-use-tag" data-uid="${esc(ev.tag_uid)}" title="Prefill registration field">${reg}</button>`:` <a class="mini-use-tag" href="/admin?register=${encodeURIComponent(ev.tag_uid)}#tags">${reg}</a>`;
    return `<div class="event-row ${c}"><div class="event-icon ${c}">${ico(EVENT_ICON[ev.type]||'info')}</div><div><div class="event-title">${esc(ev.message)}${afford}</div><div class="event-time">${esc(timeText(ev.created_at))} · ${esc(ev.type.replace(/_/g,' '))}</div></div></div>`;
  }).join('') || '<p class="small-muted">No activity yet. Scans and alerts appear here as they happen.</p>';
}

/* ------------------------------------------------------------ admin */
let adminState=null, regTimer=null;
const synced={};  // last server value per control, so polling never overrides what the user is choosing
function changed(key,value){if(synced[key]===value)return false;synced[key]=value;return true;}
const BADGE={ok:'tag-good',demo:'tag-info',off:'tag-muted',error:'tag-bad'};
const HW_ICON={rfid:'rfid',scale:'scale',lcd:'screen',speaker:'speaker'};
const hwHTML=(hardware)=>Object.entries(hardware).map(([k,h])=>`<div class="hw-item"><span class="hw-icon">${ico(HW_ICON[k]||'box')}</span><div class="hw-body"><div class="hw-top"><strong>${esc(h.name)}</strong><span class="tag ${BADGE[h.state]||'tag-warning'}">${esc(h.state.toUpperCase())}</span></div><small>${esc(h.detail)}</small></div></div>`).join('');
function renderAdmin(data){
  adminState=data;
  $('#admin-carts').textContent=data.carts.length;
  $('#admin-scans').textContent=data.events.filter(e=>e.type==='scan').length;
  $('#admin-pending').textContent=data.carts.filter(c=>c.order).length;
  $('#admin-unknown').textContent=data.events.filter(e=>ALERT_TYPES.includes(e.type)).length;
  drawMap($('#admin-map'),data.zones,data.products,data.carts);
  setHTML($('#hw-grid'),hwHTML(data.hardware));
  if(changed('muted',data.muted))$('#mute-toggle').checked=data.muted;
  const rs=data.hardware.rfid;
  $('#reader-status').textContent=data.demo?'Demo mode':rs.state==='ok'?'RFID online':'RFID offline';
  $('#reader-status').className=`tag ${data.demo?'tag-info':rs.state==='ok'?'tag-good':'tag-bad'}`;
  const cartOptions=data.carts.map(c=>({value:c.id,label:c.id}));
  setSelect('#reader-cart',cartOptions,changed('reader',data.reader_cart)?data.reader_cart:null);
  setSelect('#location-cart',cartOptions,null);
  setSelect('#location-zone',data.zones.map(z=>({value:z.id,label:z.name})),null);
  setSelect('#register-product',data.products.map(p=>({value:p.id,label:`${p.emoji} ${p.name} — ${p.sku}`})),null);
  setHTML($('#cart-rows'),data.carts.map(c=>{
    const st=c.order?`<span class="stock-label low">Awaiting payment</span>`:c.weight_flag?`<span class="stock-label out">Weight mismatch</span>`:c.count?`<span class="stock-label ok">Shopping</span>`:'<span class="small-muted">Empty</span>';
    return `<tr><td><a class="link" href="/customer?cart=${encodeURIComponent(c.id)}" target="_blank" rel="noopener">${esc(c.id)}</a>${c.id===data.reader_cart?' <span class="count-chip">reader</span>':''}</td><td>${esc(c.zone_name)}</td><td class="numeric">${c.count}</td><td class="numeric">${money(c.total)}</td><td>${st}</td></tr>`;}).join(''));
  // demo reader
  $('#demo-scanner').hidden=!data.demo;
  if(data.demo){
    const free=data.tags.filter(t=>t.status==='active'&&!t.in_cart).slice(0,14);
    setHTML($('#demo-chips'),free.map(t=>`<button type="button" class="chip" data-uid="${esc(t.uid)}" title="${esc(t.uid)}"><span class="chip-emoji" aria-hidden="true">${esc(t.emoji)}</span>${esc(t.product_name)}</button>`).join('')+'<button type="button" class="chip chip-warn" data-uid="UNKNOWN-'+Math.floor(Date.now()/60000)%1000+'"><span class="chip-emoji" aria-hidden="true">?</span>Unknown tag</button>');
  }
  // scale
  const w=data.weight, wt=$('#weight-tag');
  const wl={ok:['Weight OK','tag-good'],mismatch:['MISMATCH','tag-bad'],settling:['Settling…','tag-warning'],no_scale:['No scale','tag-muted']}[w.status]||[w.status,'tag-warning'];
  wt.textContent=wl[0];wt.className='tag '+wl[1];
  $('#w-measured').textContent=grams(w.measured);$('#w-expected').textContent=grams(w.expected);$('#w-allowed').textContent=grams(w.allowed);
  $('#demo-scale').hidden=!data.demo;
  if(data.demo && changed('follow',data.scale.demo_follow))$('#demo-follow').checked=data.scale.demo_follow;
  renderTags();
  setHTML($('#admin-events'),eventHTML(data.events,14));
  setHTML($('#pending-orders'),data.carts.filter(c=>c.order).map(c=>`<div class="pending-row ${c.order.weight_flag?'flagged':''}"><div><strong>${esc(c.id)} · ${money(c.order.amount)}</strong><small>${esc(c.order.id)} — ${c.count} item(s) · payment not verified</small>${c.order.weight_flag?'<small class="warn-text">Weight mismatch at checkout – inspect the cart</small>':''}</div><button class="btn btn-primary btn-sm verify-btn" data-order="${esc(c.order.id)}">${ico('check')}Verify payment</button></div>`).join('')||'<p class="small-muted">No payments waiting for verification.</p>');
}
function renderTags(){
  if(!adminState)return;
  const q=$('#tag-search').value.trim().toLowerCase();
  const tags=adminState.tags.filter(t=>!q||[t.uid,t.product_name,t.sku].some(x=>String(x).toLowerCase().includes(q)));
  $('#tag-count').textContent=adminState.tags.length;
  setHTML($('#tag-rows'),tags.map(t=>{
    const status=t.in_cart?`<span class="stock-label low" title="Locked while in a cart">In ${esc(t.in_cart)}</span>`:t.status==='sold'?'<span class="stock-label out">Sold</span>':'<span class="stock-label ok">Active</span>';
    const re=t.status==='sold'?`<button class="btn btn-outline btn-sm" data-act="reactivate" data-uid="${esc(t.uid)}">${ico('refresh')}Re-activate</button>`:'';
    return `<tr><td class="mono">${esc(t.uid)}</td><td>${esc(t.emoji)} ${esc(t.product_name)}</td><td>${esc(t.sku)}</td><td>${status}</td><td>${esc(dateText(t.registered_at))}</td><td class="actions">${re}<button class="btn btn-ghost btn-sm danger" data-act="remove" data-uid="${esc(t.uid)}" title="${t.in_cart?'In a cart right now – remove it from the cart first':'Remove this tag'}">${ico('trash')}Remove</button></td></tr>`;
  }).join('')||`<tr><td colspan="6" class="small-muted">${q?'No tags match your search.':'No RFID tags registered yet.'}</td></tr>`);
}
async function refreshAdmin(){renderAdmin(await api('/api/admin/state'));}
function regStatus(text,cls=''){const el=$('#scan-register-status');el.hidden=!text;el.className='scan-status '+cls;el.textContent=text||'';}
function stopScanRegister(msg,cls){clearInterval(regTimer);regTimer=null;$('#scan-register-btn').textContent='Scan to register';regStatus(msg,cls);}
async function startScanRegister(){
  if(regTimer){await mutate('/api/admin/scan-register/cancel').catch(()=>{});return stopScanRegister('Scan cancelled.');}
  try{await mutate('/api/admin/scan-register/start');}catch(e){return toast(e.message,true);}
  $('#scan-register-btn').textContent='Cancel scan';
  const hint=adminState&&adminState.demo?' (demo: use “Test scan” above to simulate the reader)':'';
  regStatus('Waiting for a tag on the reader… 30 s'+hint,'waiting');
  regTimer=setInterval(async()=>{
    try{const s=await api('/api/admin/scan-register');
      if(s.uid){$('#register-uid').value=s.uid;stopScanRegister(s.registered_to?`Captured ${s.uid} – already registered to ${s.registered_to}. Remove it first to re-assign.`:`Captured ${s.uid}. Choose the product and press Save tag.`,s.registered_to?'warn':'good');$('#register-product').focus();}
      else if(!s.active)stopScanRegister('No tag scanned within 30 s. Try again.','warn');
      else regStatus(`Waiting for a tag on the reader… ${s.remaining} s${hint}`,'waiting');
    }catch(e){stopScanRegister(e.message,'warn');}
  },700);
}
async function demoScan(uid){
  try{const r=await mutate('/api/admin/demo-scan',{uid});toast(r.message,!r.ok||!!r.duplicate);}catch(err){toast(err.message,true)}
  await refreshAdmin().catch(()=>{});
}
function initAdmin(){
  // After a change succeeds, record the user's value as synced so the follow-up refresh does not reset the control.
  $('#reader-form').addEventListener('submit',async e=>{e.preventDefault();const id=$('#reader-cart').value;try{await mutate('/api/admin/reader-cart',{cart_id:id});synced.reader=id;toast('Reader assigned to '+id);await refreshAdmin();}catch(err){toast(err.message,true)}});
  $('#location-form').addEventListener('submit',async e=>{e.preventDefault();try{await mutate('/api/admin/cart-location',{cart_id:$('#location-cart').value,zone:$('#location-zone').value});toast('Reported cart location updated');await refreshAdmin();}catch(err){toast(err.message,true)}});
  $('#register-form').addEventListener('submit',async e=>{e.preventDefault();try{const r=await mutate('/api/admin/register',{uid:$('#register-uid').value.trim(),product_id:Number($('#register-product').value)});$('#register-uid').value='';regStatus('');toast(r.message);await refreshAdmin();}catch(err){toast(err.message,true)}});
  $('#scan-register-btn').addEventListener('click',startScanRegister);
  $('#tag-search').addEventListener('input',renderTags);
  $('#tag-rows').addEventListener('click',async e=>{const b=e.target.closest('button[data-act]');if(!b)return;const uid=b.dataset.uid;
    if(b.dataset.act==='remove'){if(!confirm(`Remove RFID tag ${uid}? It will no longer bill its product.`))return;
      try{const r=await mutate('/api/admin/unregister',{uid});toast(r.message);}catch(err){toast(err.message,true)}}
    else{if(!confirm(`Re-activate tag ${uid}? Only do this after the physical item is back on the shelf (restock it in Inventory too).`))return;
      try{const r=await mutate('/api/admin/reactivate',{uid});toast(r.message);}catch(err){toast(err.message,true)}}
    await refreshAdmin().catch(()=>{});});
  $('#demo-form').addEventListener('submit',e=>{e.preventDefault();demoScan($('#demo-uid').value.trim());});
  $('#demo-chips').addEventListener('click',e=>{const b=e.target.closest('.chip');if(b){$('#demo-uid').value=b.dataset.uid;demoScan(b.dataset.uid);}});
  $('#admin-events').addEventListener('click',e=>{const b=e.target.closest('.mini-use-tag');if(!b)return;$('#register-uid').value=b.dataset.uid;$('#tags').scrollIntoView({behavior:'smooth'});$('#register-product').focus();toast('Unknown UID copied into the registration form');});
  $('#pending-orders').addEventListener('click',async e=>{const b=e.target.closest('.verify-btn');if(!b)return;const id=b.dataset.order;
    if(!confirm(`ONLY mark ${id} paid if you independently confirmed the payment in your actual merchant account or cash receipt. Has payment been verified?`))return;
    try{await mutate('/api/admin/confirm-payment',{order_id:id,verified:true});toast('Payment confirmed; sale completed and stock finalized');await refreshAdmin();}catch(err){toast(err.message,true)}});
  $('#mute-toggle').addEventListener('change',async e=>{try{const r=await mutate('/api/admin/mute',{muted:e.target.checked});synced.muted=r.muted;toast(r.muted?'Speaker muted':'Speaker unmuted');}catch(err){toast(err.message,true)}});
  $('#tare-btn').addEventListener('click',async()=>{if(!confirm('Tare now? The cart/basket must be EMPTY.'))return;try{const r=await mutate('/api/admin/scale/tare');toast(r.message);}catch(err){toast(err.message,true)}});
  $('#calibrate-form').addEventListener('submit',async e=>{e.preventDefault();try{const r=await mutate('/api/admin/scale/calibrate',{known_g:Number($('#cal-grams').value)});toast(r.message);}catch(err){toast(err.message,true)}});
  $('#demo-follow').addEventListener('change',async e=>{try{const r=await mutate('/api/admin/scale/demo',{follow:e.target.checked});synced.follow=r.follow;toast(r.follow?'Fake scale follows expected weight':'Fake scale holds its weight');await refreshAdmin();}catch(err){toast(err.message,true)}});
  $('#demo-weight-form').addEventListener('submit',async e=>{e.preventDefault();try{await mutate('/api/admin/scale/demo',{grams:Number($('#demo-grams').value)});toast('Fake weight set');await refreshAdmin();}catch(err){toast(err.message,true)}});
  $('#demo-mismatch').addEventListener('click',async()=>{const exp=(adminState&&adminState.weight.expected)||0;try{await mutate('/api/admin/scale/demo',{grams:exp+500});toast(`Fake weight set to ${grams(exp+500)} – mismatch in ~2 s`);await refreshAdmin();}catch(err){toast(err.message,true)}});
  const uid=new URLSearchParams(location.search).get('register'); if(uid)$('#register-uid').value=uid;
  poll('/api/admin/state',renderAdmin);
}

/* ------------------------------------------------------------ inventory */
let inventoryState=null;
let restockId=new URLSearchParams(location.search).get('restock');  // from the dashboard's Restock shortcut, used once
function renderInventory(data){
  inventoryState=data;
  const ps=data.products;
  $('#inventory-skus').textContent=ps.length;
  $('#inventory-available').textContent=ps.reduce((s,p)=>s+p.available,0);
  $('#inventory-reserved').textContent=ps.reduce((s,p)=>s+p.reserved,0);
  $('#inventory-low').textContent=ps.filter(p=>p.available<=5).length;
  const filter=$('#inventory-search').value.trim().toLowerCase();
  const showing=ps.filter(p=>[p.name,p.sku,p.category,p.zone].some(x=>String(x).toLowerCase().includes(filter)));
  setHTML($('#inventory-table-body'),showing.map(p=>{
    const s=p.available<=0?'out':p.available<=5?'low':'ok';const label=s==='out'?'Out of stock':s==='low'?'Low stock':'In stock';
    return `<tr class="row-${s}"><td><div class="table-product"><span class="product-emoji">${esc(p.emoji)}</span><div>${esc(p.name)}<small>${esc(p.category)}</small></div></div></td><td>${esc(p.sku)}</td><td>${esc(data.zones.find(z=>z.id===p.zone)?.name||p.zone)}</td><td class="numeric">${money(p.price)}</td><td class="numeric">${p.on_hand}</td><td class="numeric reserved">${p.reserved}</td><td class="numeric positive">${p.available}</td><td class="numeric">${p.active_tags}</td><td class="numeric">${p.weight_g?grams(p.weight_g):'<small>not checked</small>'}</td><td class="numeric">${p.weight_g?'±'+p.tolerance_pct+'%':'<small>—</small>'}</td><td><span class="stock-label ${s}">${label}</span></td><td class="actions"><button class="btn btn-ghost btn-sm edit-btn" data-id="${p.id}">${ico('edit')}Edit</button></td></tr>`;
  }).join('') || '<tr><td colspan="12" class="small-muted">No products match your search.</td></tr>');
  $('#inventory-rowcount').textContent=`Showing ${showing.length} of ${ps.length} products`;
  setSelect('#product-zone',data.zones.map(z=>({value:z.id,label:z.name})),null);
  setSelect('#restock-product',ps.map(p=>({value:p.id,label:`${p.name} (available: ${p.available})`})),restockId);
  const before=$('#edit-product').value;
  setSelect('#edit-product',ps.map(p=>({value:p.id,label:`${p.emoji} ${p.name} — ${p.sku}`})),null);
  if(!before)fillEdit();
  setHTML($('#inventory-events'),eventHTML(data.events.filter(e=>['scan','clear','paid','restock','out_of_stock','unknown','product','checkout'].includes(e.type)),8));
  if(restockId){restockId=null;$('#restock').scrollIntoView({block:'center'});$('#restock-form [name=amount]').focus({preventScroll:true});}
}
function fillEdit(){
  if(!inventoryState)return;const p=inventoryState.products.find(x=>String(x.id)===$('#edit-product').value);if(!p)return;
  $('#edit-price').value=p.price;$('#edit-weight').value=p.weight_g;$('#edit-tol').value=p.tolerance_pct;
}
async function refreshInventory(){renderInventory(await api('/api/inventory/state'));}
function initInventory(){
  $('#inventory-search').addEventListener('input',()=>{if(inventoryState)renderInventory(inventoryState)});
  $('#product-form').addEventListener('submit',async e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target).entries());try{await mutate('/api/inventory/product',data);e.target.reset();toast('Product added to inventory');await refreshInventory();}catch(err){toast(err.message,true)}});
  $('#restock-form').addEventListener('submit',async e=>{e.preventDefault();const f=new FormData(e.target);try{await mutate('/api/inventory/restock',{product_id:Number(f.get('product_id')),amount:Number(f.get('amount'))});toast('New stock received');await refreshInventory();}catch(err){toast(err.message,true)}});
  $('#edit-product').addEventListener('change',fillEdit);
  $('#edit-form').addEventListener('submit',async e=>{e.preventDefault();try{await mutate(`/api/inventory/product/${$('#edit-product').value}`,{price:$('#edit-price').value,weight_g:$('#edit-weight').value,tolerance_pct:$('#edit-tol').value});toast('Product updated');await refreshInventory();}catch(err){toast(err.message,true)}});
  $('#inventory-table-body').addEventListener('click',e=>{const b=e.target.closest('.edit-btn');if(!b)return;$('#edit-product').value=b.dataset.id;fillEdit();$('#edit-panel').scrollIntoView({behavior:'smooth',block:'center'});$('#edit-price').focus({preventScroll:true});});
  poll('/api/inventory/state',renderInventory);
}

/* ------------------------------------------------------------ dashboard */
const dayName=(iso,opts)=>new Date(iso+'T00:00').toLocaleDateString('en-IN',opts);
function drawWeek(el,week){
  if(!week.some(d=>d.revenue))return setHTML(el,'<p class="small-muted">No paid orders in the last 7 days. Verified payments appear here.</p>');
  // Drawn at the container's real width, so the labels stay readable on a phone.
  const W=el.clientWidth, H=220, top=22, base=H-26, step=W/7, bar=Math.min(44,step*.6), max=Math.max(...week.map(d=>d.revenue));
  const short=(n)=>'₹'+n.toLocaleString('en-IN',n>=10000?{notation:'compact',maximumFractionDigits:1}:{maximumFractionDigits:0});
  const bars=week.map((d,i)=>{
    const cx=step*(i+.5), h=d.revenue?Math.max(4,(base-top)*d.revenue/max):0, x=cx-bar/2, y=base-h, r=Math.min(4,h);
    const shape=h?`<path class="bar" d="M${x} ${base}V${y+r}q0-${r} ${r}-${r}H${x+bar-r}q${r} 0 ${r} ${r}V${base}z"/><text class="bar-value" x="${cx}" y="${y-7}">${short(d.revenue)}</text>`:'';
    return `<g><title>${dayName(d.day,{weekday:'long',day:'numeric',month:'short'})}: ${money(d.revenue)} from ${d.orders} order${d.orders===1?'':'s'}</title><rect class="bar-hit" x="${step*i}" y="0" width="${step}" height="${H}"/>${shape}<text class="bar-day" x="${cx}" y="${H-7}">${i===6?'Today':dayName(d.day,{weekday:'short'})}</text></g>`;
  }).join('');
  const label=week.map(d=>`${dayName(d.day,{weekday:'long'})} ${money(d.revenue)}`).join(', ');
  setHTML(el,`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Revenue by day: ${esc(label)}">${bars}<line class="bar-axis" x1="0" x2="${W}" y1="${base}" y2="${base}"/></svg>`);
}
function renderDashboard(data){
  $('#dash-revenue').textContent=money(data.today.revenue);
  $('#dash-orders').textContent=data.today.orders;
  $('#dash-items').textContent=data.today.items;
  $('#dash-carts').textContent=data.active_carts;
  $('#dash-pending').textContent=data.pending_payments;
  $('#dash-week-total').textContent=money(data.week.reduce((s,d)=>s+d.revenue,0))+' in total';
  drawWeek($('#dash-chart'),data.week);
  setHTML($('#dash-top'),data.top_products.length?`<ol class="dash-top">${data.top_products.map(p=>`<li><span>${esc(p.name)}</span><strong>${p.qty}</strong><small>${money(p.revenue)}</small></li>`).join('')}</ol>`:'<p class="small-muted">Nothing sold yet.</p>');
  setHTML($('#dash-low'),data.low_stock.map(p=>`<div class="dash-low-row"><div><strong>${esc(p.name)}</strong><small>${esc(p.sku)}</small></div><span class="stock-label ${p.available<=0?'out':'low'}">${p.available<=0?'Out of stock':p.available+' left'}</span><a class="btn btn-outline btn-sm" href="/inventory?restock=${p.id}#restock" aria-label="Restock ${esc(p.name)}">Restock</a></div>`).join('')||'<p class="small-muted">Every product has more than 5 available.</p>');
  setHTML($('#dash-recent'),data.recent_orders.map(o=>`<tr><td><span class="mono">${esc(o.id)}</span>${o.weight_flag?' <span class="stock-label out">Weight mismatch</span>':''}</td><td>${esc(o.cart_id)}</td><td class="numeric">${money(o.amount)}</td><td>${esc(dateText(o.completed_at))}</td></tr>`).join('')||'<tr><td colspan="4" class="small-muted">No paid orders yet.</td></tr>');
  setHTML($('#dash-alerts'),data.alerts.length?eventHTML(data.alerts,8):'<p class="small-muted">No alerts. Unknown tags, stock problems and weight mismatches appear here.</p>');
  setHTML($('#hw-grid'),hwHTML(data.hardware));
}

const page=document.body.dataset.page;
if(page==='customer')initCustomer();
if(page==='admin')initAdmin();
if(page==='inventory')initInventory();
if(page==='dashboard')poll('/api/dashboard/state',renderDashboard,5000);
