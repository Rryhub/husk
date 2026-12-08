const SB_URL='https://ezeituptndnjhrddmxpl.supabase.co';
const SB_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImV6ZWl0dXB0bmRuamhyZGRteHBsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY2Mjg5NDEsImV4cCI6MjExMjIwNDk0MX0.CZaIkIB0ZNqqghbNNlTMw3qIrSkLhGhHAih9zGhaxIo';
const sb=supabase.createClient(SB_URL,SB_KEY);
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(n,d=2)=>Number(n).toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d});
const when=t=>new Date(t).toLocaleString([], {month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const left=t=>{const s=(new Date(t)-Date.now())/1000;if(s<=0)return'closed';const d=Math.floor(s/86400),h=Math.floor(s%86400/3600),m=Math.floor(s%3600/60);return d?`${d}d ${h}h left`:h?`${h}h ${m}m left`:`${m}m left`};
const S={user:null,profile:null,markets:[],pos:{},ticks:{},trades:[],tab:'markets',sel:null,side:'YES',act:'buy',ack:false,busy:false};
const yesP=m=>+m.no_pool/(+m.yes_pool+ +m.no_pool);
const RULES={touch_above:['Touches or goes above','YES if any recorded Pyth price in the window reaches the price.'],touch_below:['Touches or drops below','YES if any recorded Pyth price in the window reaches the price.'],close_above:['Is above at the deadline','YES only if the last Pyth price before the deadline is above the price. Earlier touches do not count.'],close_below:['Is below at the deadline','YES only if the last Pyth price before the deadline is below the price. Earlier touches do not count.']};

function toast(msg,err){const t=$('#toast');t.textContent=msg;t.className='toast'+(err?' err':'');t.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>t.hidden=true,3600)}

async function load(){
  const [m,t,tr]=await Promise.all([
    sb.from('markets').select('*').order('created_at',{ascending:false}),
    sb.from('price_ticks').select('asset,price,pyth_publish_time').order('pyth_publish_time',{ascending:false}).limit(12),
    sb.from('trades').select('*').order('id',{ascending:false}).limit(40)]);
  S.markets=m.data||[];S.trades=tr.data||[];S.ticks={};
  (t.data||[]).forEach(x=>{if(!S.ticks[x.asset])S.ticks[x.asset]=x});
  const {data:{session}}=await sb.auth.getSession();S.user=session?.user||null;
  if(S.user){
    const [p,po]=await Promise.all([sb.from('profiles').select('*').eq('id',S.user.id).maybeSingle(),sb.from('positions').select('*').eq('user_id',S.user.id)]);
    S.profile=p.data;S.pos={};(po.data||[]).forEach(x=>S.pos[x.market_id]=x);
  }else{S.profile=null;S.pos={}}
  render();
  if(S.markets.some(x=>x.status==='open'&&new Date(x.closes_at)<Date.now())) fetch(SB_URL+'/functions/v1/resolve').catch(()=>{});
}

function render(){
  $('#ticker').innerHTML=['BTC','ETH','SOL'].map(a=>{const t=S.ticks[a];return t?`<span>${a} <b>$${fmt(t.price,a==='SOL'?2:0)}</b></span>`:`<span>${a} <b>waiting for Pyth</b></span>`}).join('');
  $('#acct').innerHTML=S.user?`<span><b>${esc(S.profile?.username||'You')}</b> ${fmt(S.profile?.balance??0)} pts</span><button class="btn" data-act="out">Sign out</button>`:`<button class="btn pri" data-act="auth">Sign in</button>`;
  document.querySelectorAll('#tabs [data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===S.tab));
  const v=$('#view');
  if(S.tab==='markets') v.innerHTML=S.markets.length?`<div class="grid">${S.markets.map(card).join('')}</div>`:`<div class="empty">No markets yet. Create the first one, or wait a minute for the app to open fresh Pyth-priced markets.</div>`;
  else if(S.tab==='mine') v.innerHTML=mine();
  else v.innerHTML=S.trades.length?`<div class="list">${S.trades.map(t=>{const m=S.markets.find(x=>x.id===t.market_id);return `<div class="row"><span><b>${esc(t.username||'Someone')}</b> ${t.action==='buy'?'bought':'sold'} ${fmt(t.shares,1)} <span class="${t.side==='YES'?'win':'lose'}">${t.side}</span> for ${fmt(t.amount)} pts</span><span class="hint">${esc(m?.title||'')} - ${when(t.created_at)}</span></div>`}).join('')}</div>`:`<div class="empty">No trades yet. Be the first.</div>`;
  if(S.sel&&!($('#amt')&&$('#amt').value))renderModal();
}

function card(m){const p=Math.round(yesP(m)*100);const open=m.status==='open';
  const pill=m.status==='resolved'?`<span class="pill ${m.outcome==='YES'?'y':'n'}">Resolved ${m.outcome}</span>`:`<span class="pill">${left(m.closes_at)}</span>`;
  return `<button class="card" data-m="${m.id}"><div class="meta"><span>${esc(m.asset)}/USD</span>${pill}</div><h3>${esc(m.title)}</h3><div class="bar"><span class="y" style="width:${p}%">YES ${p}%</span><span class="n" style="width:${100-p}%">NO ${100-p}%</span></div></button>`}

function mine(){
  if(!S.user)return `<div class="empty">Sign in to see your bets.</div>`;
  const rows=S.markets.filter(m=>{const p=S.pos[m.id];return p&&(p.yes_shares>0.0001||p.no_shares>0.0001)});
  if(!rows.length)return `<div class="empty">You have no positions yet. Open a market and place your first prediction.</div>`;
  return `<div class="list">${rows.map(m=>{const p=S.pos[m.id],y=yesP(m);let note;
    if(m.status==='resolved'){const won=m.outcome==='YES'?+p.yes_shares:+p.no_shares;note=won>0?`<span class="win">Won ${fmt(won)} pts</span>`:`<span class="lose">Lost</span>`}
    else note=`Worth about ${fmt(p.yes_shares*y+p.no_shares*(1-y))} pts now`;
    return `<button class="row card" data-m="${m.id}" style="flex-direction:row"><span><b>${esc(m.title)}</b><br><span class="hint">YES ${fmt(p.yes_shares,1)} - NO ${fmt(p.no_shares,1)}</span></span><span>${note}</span></button>`}).join('')}</div>`}

function quote(m,side,act,x){const Y=+m.yes_pool,N=+m.no_pool,k=Y*N;
  if(act==='buy')return{sh:side==='YES'?Y+x-k/(N+x):N+x-k/(Y+x),amt:x};
  const A=side==='YES'?Y:N,B=side==='YES'?N:Y,t=A+x+B;return{sh:x,amt:(t-Math.sqrt(t*t-4*((A+x)*B-k)))/2}}

function renderModal(){
  const m=S.markets.find(x=>x.id===S.sel),M=$('#modal');
  if(!m){M.hidden=true;return}
  const p=Math.round(yesP(m)*100),pos=S.pos[m.id]||{yes_shares:0,no_shares:0};
  const tradable=m.status==='open'&&new Date(m.closes_at)>Date.now();
  let body='';
  if(m.status==='resolved'){const e=m.evidence||{};
    body=`<div class="ev"><div><b>Result</b><b class="${m.outcome==='YES'?'win':'lose'}">${m.outcome}</b></div><div><span>Source</span><span>${esc(e.source||'Pyth Network')}</span></div><div><span>Rule threshold</span><span>$${fmt(e.threshold??m.threshold)}</span></div><div><span>Highest price</span><span>$${fmt(e.high)} (${when(e.high_time)})</span></div><div><span>Lowest price</span><span>$${fmt(e.low)} (${when(e.low_time)})</span></div><div><span>Final price</span><span>$${fmt(e.final_price)} (${when(e.final_time)})</span></div><div><span>Pyth updates checked</span><span>${esc(e.updates_recorded)}</span></div></div><p class="hint">Winners were paid 1 point per share automatically.</p>`}
  else if(!tradable) body=`<div class="empty">Trading is closed. Waiting for Pyth data to settle this market.</div>`;
  else body=`<label class="ack"><input type="checkbox" id="ack" ${S.ack?'checked':''}><span>I have read the rules above and understand exactly how this market is decided.</span></label>
    <div class="seg"><button data-side="YES" class="${S.side==='YES'?'on yes':''}">YES ${p}%</button><button data-side="NO" class="${S.side==='NO'?'on no':''}">NO ${100-p}%</button></div>
    <div class="seg"><button data-actn="buy" class="${S.act==='buy'?'on neutral':''}">Buy</button><button data-actn="sell" class="${S.act==='sell'?'on neutral':''}">Sell</button></div>
    <label class="field">${S.act==='buy'?'Points to spend':'Shares to sell'}<input id="amt" type="number" inputmode="decimal" min="0" step="any" placeholder="0"></label>
    <p class="hint" id="est">Enter an amount to see your estimate.</p>
    <button class="btn pri" id="go" data-act="trade" ${S.ack&&S.user?'':'disabled'}>${S.user?(S.ack?`${S.act==='buy'?'Buy':'Sell'} ${S.side}`:'Accept the rules to trade'):'Sign in to trade'}</button>
    ${S.user?'':'<button class="btn" data-act="auth">Sign in</button>'}`;
  M.innerHTML=`<div class="sheet" role="dialog" aria-modal="true"><button class="x" data-act="close" aria-label="Close">&times;</button><div class="meta"><span>${esc(m.asset)}/USD</span><span class="pill">${m.status==='resolved'?'Resolved':left(m.closes_at)}</span></div><h2>${esc(m.title)}</h2><div class="rules"><b>How this market is decided</b><br>${esc(m.rules_text)}</div>${body}<p class="hint">Your position: ${fmt(pos.yes_shares,2)} YES, ${fmt(pos.no_shares,2)} NO. Closes ${when(m.closes_at)}.</p></div>`;
  M.hidden=false;
}

function updEst(){const m=S.markets.find(x=>x.id===S.sel),a=$('#amt'),e=$('#est');if(!m||!a||!e)return;const x=parseFloat(a.value);
  if(!(x>0)){e.textContent='Enter an amount to see your estimate.';return}
  const q=quote(m,S.side,S.act,x);
  e.textContent=S.act==='buy'?`You get about ${fmt(q.sh,2)} ${S.side} shares. Each pays 1 point if ${S.side} wins, so a win returns about ${fmt(q.sh)} pts.`:`You receive about ${fmt(q.amt)} pts now.`}

async function trade(){
  if(S.busy)return;const a=parseFloat($('#amt').value);if(!(a>0)){toast('Enter an amount first',1);return}
  S.busy=true;const {data,error}=await sb.rpc('trade',{p_market:S.sel,p_side:S.side,p_action:S.act,p_amount:a,p_ack:S.ack});S.busy=false;
  if(error){toast(error.message,1);return}
  toast(S.act==='buy'?`Bought ${fmt(data.shares,2)} ${S.side} shares`:`Sold for ${fmt(data.amount)} pts`);await load()}

function authModal(){
  $('#modal').innerHTML=`<div class="sheet"><button class="x" data-act="close" aria-label="Close">&times;</button><h2>Join Gloam</h2><p class="hint">New accounts start with 1,000 practice points. No real money.</p>
  <label class="field">Username (new accounts)<input id="un" autocomplete="username"></label><label class="field">Email<input id="em" type="email" autocomplete="email"></label><label class="field">Password (6+ characters)<input id="pw" type="password" autocomplete="current-password"></label>
  <button class="btn pri" data-act="signin">Sign in</button><button class="btn" data-act="signup">Create account</button></div>`;$('#modal').hidden=false;S.sel=null}

async function auth(kind){
  const email=$('#em').value.trim(),password=$('#pw').value;if(!email||password.length<6){toast('Enter an email and a 6+ character password',1);return}
  if(kind==='signup'){const {data,error}=await sb.auth.signUp({email,password,options:{data:{username:$('#un').value.trim()}}});
    if(error){toast(error.message,1);return}
    if(!data.session){toast('Check your email to confirm, then sign in');return}}
  else{const {error}=await sb.auth.signInWithPassword({email,password});if(error){toast(error.message,1);return}}
  $('#modal').hidden=true;toast('Welcome to Gloam');load()}

function newModal(){
  if(!S.user){authModal();return}
  $('#modal').innerHTML=`<div class="sheet"><button class="x" data-act="close" aria-label="Close">&times;</button><h2>New market</h2>
  <label class="field">Question<input id="nt" maxlength="120" placeholder="Will ETH touch $5,000 this week?"></label>
  <label class="field">Asset<select id="na"><option>BTC</option><option>ETH</option><option>SOL</option></select></label>
  <label class="field">Win condition<select id="nr">${Object.entries(RULES).map(([k,v])=>`<option value="${k}">${v[0]}</option>`).join('')}</select></label>
  <p class="hint" id="nh">${RULES.touch_above[1]}</p>
  <label class="field">Price in USD<input id="np" type="number" inputmode="decimal" min="0" step="any"></label>
  <label class="field">Closes in<select id="nc"><option value="1">1 hour</option><option value="6">6 hours</option><option value="24" selected>1 day</option><option value="72">3 days</option><option value="168">7 days</option></select></label>
  <button class="btn pri" data-act="create">Create market</button></div>`;$('#modal').hidden=false;S.sel=null}

async function createMarket(){
  const th=parseFloat($('#np').value);if(!(th>0)){toast('Enter a price above 0',1);return}
  const {error}=await sb.rpc('create_market',{p_title:$('#nt').value,p_asset:$('#na').value,p_rule:$('#nr').value,p_threshold:th,p_closes:new Date(Date.now()+$('#nc').value*3600e3).toISOString()});
  if(error){toast(error.message,1);return}
  $('#modal').hidden=true;toast('Market created');S.tab='markets';load()}

document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-m],[data-tab],[data-act],[data-side],[data-actn]');
  if(e.target.id==='modal'){S.sel=null;$('#modal').hidden=true;return}
  if(!t)return;const d=t.dataset;
  if(d.m){S.sel=d.m;S.side='YES';S.act='buy';S.ack=false;renderModal()}
  else if(d.tab){S.tab=d.tab;render()}
  else if(d.side){S.side=d.side;renderModal()}
  else if(d.actn){S.act=d.actn;renderModal()}
  else if(d.act==='close'){S.sel=null;$('#modal').hidden=true}
  else if(d.act==='auth')authModal();
  else if(d.act==='signin')auth('signin');
  else if(d.act==='signup')auth('signup');
  else if(d.act==='out'){await sb.auth.signOut();load()}
  else if(d.act==='new')newModal();
  else if(d.act==='create')createMarket();
  else if(d.act==='trade')trade()});
document.addEventListener('input',e=>{if(e.target.id==='amt')updEst()});
document.addEventListener('change',e=>{
  if(e.target.id==='ack'){S.ack=e.target.checked;const a=$('#amt')?.value;renderModal();if(a){$('#amt').value=a;updEst()}}
  if(e.target.id==='nr')$('#nh').textContent=RULES[e.target.value][1]});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){S.sel=null;$('#modal').hidden=true}});
sb.auth.onAuthStateChange(()=>{});
load();setInterval(load,20000);
