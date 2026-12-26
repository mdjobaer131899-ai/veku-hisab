(function(){
'use strict';
var CFG=window.VEKU_CONFIG||{};
var $=function(s){return document.querySelector(s);};
var VK=['v1','v2'];
var PLATE={v1:'১',v2:'২'};
var BN='০১২৩৪৫৬৭৮৯';
var EXC='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="23" width="17" height="6" rx="3"/><path d="M5 23v-6h9.5l1.5 3v3"/><path d="M6.5 17v-5.5h5l2 5.5"/><path d="M15 19l6-10.5 6.5 6"/><path d="M27.5 14.5l1 5.5h-5l1.5-3.5"/></svg>';

/* ---------- formatting ---------- */
function toEn(s){return String(s==null?'':s).replace(/[০-৯]/g,function(d){return String(BN.indexOf(d));}).replace(/[,\s৳]/g,'');}
function num(s){var v=parseFloat(toEn(s));return isFinite(v)?v:0;}
var LATN=false;try{LATN=localStorage.getItem('veku-digits')==='latn';}catch(e){}
var NF0,NF1,NF2,NFI,DF,DFY;
function mkFmt(){
  var L=LATN?'bn-BD-u-nu-latn':'bn-BD';
  NF0=new Intl.NumberFormat(L,{maximumFractionDigits:0});NF1=new Intl.NumberFormat(L,{maximumFractionDigits:1});
  NF2=new Intl.NumberFormat(L,{maximumFractionDigits:2});NFI=new Intl.NumberFormat(L,{useGrouping:false,maximumFractionDigits:2});
  DF=new Intl.DateTimeFormat(L,{day:'numeric',month:'short'});DFY=new Intl.DateTimeFormat(L,{day:'numeric',month:'short',year:'numeric'});
}
mkFmt();
function DIG(n){return NFI.format(n);}
function tk(n){n=Math.round(+n||0);return (n<0?'−':'')+'৳'+NF0.format(Math.abs(n));}
function amt(n){n=Math.round(+n||0);return (n<0?'−':'')+NF0.format(Math.abs(n));}
function q1(n){return NF1.format(+n||0);}
function tka(n){return tk(Math.abs(+n||0));}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function pad(n){return String(n).padStart(2,'0');}
var MONTHS=[];for(var i=0;i<12;i++){MONTHS.push(new Intl.DateTimeFormat('bn-BD',{month:'long'}).format(new Date(2026,i,1)));}
var WF=new Intl.DateTimeFormat('bn-BD',{weekday:'long'});
function toDate(iso){var p=String(iso||'2000-01-01').slice(0,10).split('-').map(Number);return new Date(p[0],p[1]-1,p[2]);}
function todayISO(){var d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function clone(o){return JSON.parse(JSON.stringify(o));}
function shown(n){return +n?NFI.format(+n):'';}
function sum(arr,f){return arr.reduce(function(a,x){return a+(+f(x)||0);},0);}
function dY(r){return +String(r.date).slice(0,4);}
function dM(r){return +String(r.date).slice(5,7);}
var now=new Date();
function sdate(iso){var d=toDate(iso);return d.getFullYear()===now.getFullYear()?DF.format(d):DFY.format(d);}
function fullDate(iso){return DF.format(toDate(iso))+', '+WF.format(toDate(iso));}
var PAYL={cash:'নগদ',due:'বাকি'};
function normPhone(p){var s=toEn(p).replace(/\D/g,'');if(s.indexOf('880')===0)s=s.slice(2);if(s.length===10&&s.charAt(0)==='1')s='0'+s;return /^01\d{9}$/.test(s)?s:null;}
function phoneEmail(p){return p+'@'+(CFG.emailDomain||'phone.veku-hisab.app');}
function bnPhone(p){return LATN?String(p||''):String(p||'').replace(/\d/g,function(d){return BN.charAt(+d);});}
function setDigits(latn){LATN=!!latn;try{localStorage.setItem('veku-digits',LATN?'latn':'beng');}catch(e){}mkFmt();setupPeriod();render();}
function digitsHTML(){return '<div class="seg2" role="group" aria-label="সংখ্যা দেখানো"><button type="button" data-digits="beng" aria-pressed="'+(!LATN)+'">বাংলা ১২৩</button><button type="button" data-digits="latn" aria-pressed="'+LATN+'">English 123</button></div>';}

/* ---------- settings ---------- */
function normVekus(v){v=v||{};return {v1:{name:(v.v1&&v.v1.name)||'ভেকু ১'},v2:{name:(v.v2&&v.v2.name)||'ভেকু ২'}};}
function normShops(a){return Array.isArray(a)?a.map(function(x){return String(x||'').trim();}).filter(Boolean):[];}
function uid(){try{return crypto.randomUUID();}catch(e){return 'o'+Date.now().toString(36)+Math.random().toString(36).slice(2,8);}}
function defaultOwners(){return [1,2,3,4,5].map(function(i){return {id:uid(),name:'মালিক '+DIG(i),s1:20,s2:20};});}
function normSettings(s){
  s=s||{};
  return {vekus:normVekus(s.vekus),
    owners:(Array.isArray(s.owners)&&s.owners.length)?s.owners.map(function(o){return {id:o.id||'',name:String(o.name||''),s1:+o.s1||0,s2:+o.s2||0};}):defaultOwners(),
    diesel_rate:+s.diesel_rate||0,shops:normShops(s.shops),season_start:s.season_start||null};
}

/* ---------- supabase ---------- */
var sb=null;
try{if(window.supabase&&CFG.url&&CFG.key)sb=window.supabase.createClient(CFG.url,CFG.key,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'veku-hisab-auth',lock:function(name,timeout,fn){return fn();}}});}catch(e){sb=null;}
function withTimeout(p,ms){return Promise.race([p,new Promise(function(_,rej){setTimeout(function(){var e=new Error('timeout');e.code='timeout';rej(e);},ms||20000);})]);}
async function q(p){var r=await withTimeout(p,25000);if(r&&r.error)throw r.error;return r?r.data:null;}
async function fetchAll(make){var out=[],from=0;for(;;){var d=await q(make().range(from,from+999));d=d||[];out=out.concat(d);if(d.length<1000)break;from+=1000;}return out;}
function errText(e){
  var m=String((e&&(e.message||e.error_description||e.msg))||e||'');
  if(e&&e.code==='timeout')return 'সার্ভার সাড়া দিচ্ছে না। ইন্টারনেট দেখে আবার চেষ্টা করুন।';
  if(/Failed to fetch|NetworkError|network|Load failed|fetch/i.test(m))return 'ইন্টারনেট সংযোগ নেই। সংযোগ দেখে আবার চেষ্টা করুন।';
  if(/JWT|expired|refresh token/i.test(m))return 'লগইনের মেয়াদ শেষ। বের হয়ে আবার লগইন করুন।';
  if((e&&e.code==='42501')||/row-level security|not allowed|permission/i.test(m))return 'এই কাজের অনুমতি নেই।';
  return 'কাজটি হয়নি। আবার চেষ্টা করুন।';
}
var FNERR={bad_code:'চালু করার কোড ঠিক নেই।',owner_exists:'মালিকের অ্যাকাউন্ট আগেই খোলা হয়েছে। লগইন করুন।',bad_phone:'মোবাইল নম্বর ঠিক নেই। ১১ সংখ্যার নম্বর দিন, যেমন ০১৭১২৩৪৫৬৭৮।',
  short_password:'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',phone_taken:'এই মোবাইল নম্বরে আগেই একটি লগইন আছে।',not_owner:'এই কাজের অনুমতি শুধু মালিকের।',has_login:'এই ড্রাইভারের লগইন আগেই আছে।',no_login:'এই ড্রাইভারের কোনো লগইন নেই।'};
async function fn(body){
  var r=await withTimeout(sb.functions.invoke('users',{body:body}),30000);
  if(r.error){
    var info=null;try{info=await r.error.context.json();}catch(e){}
    var err=new Error((info&&(info.message||info.error))||r.error.message||'error');err.code=(info&&info.error)||'';throw err;
  }
  return r.data;
}
function fnErrText(e){return FNERR[e&&e.code]||errText(e);}

/* ---------- state ---------- */
var S={phase:'boot',role:null,user:null,needSetup:false,tab:'home',bookSite:{},repAll:false,sub:{book:'daily',acc:'sites',own:'sum'},brk:null,siteExtra:{},veku:'v1',fy:'',
  settings:normSettings(null),drivers:[],entries:[],repairs:[],pending:[],dbal:{},dpaid:{},dpays:[],spaid:{},sbal:[],sites:[],ssum:{},sitePays:[],ownerTx:[],cash:null,season:null,seasonFrom:'',seasonTo:'',
  openDriver:null,openShop:null,openSite:null,stmt:{},dbSite:{},dbAll:{},shopStmt:{},siteStmt:{},
  acct:null,pub:{vekus:normVekus(),shops:[],sites:[]},mine:[],apDep:{},apDrv:{},apFuel:{},apVeku:null,
  loadErr:'',ownersDraft:null,ownersDirty:false,shown:''};
function resetData(){
  S.settings=normSettings(null);S.drivers=[];S.entries=[];S.repairs=[];S.pending=[];S.dbal={};S.dpaid={};S.spaid={};S.sbal=[];S.stmt={};S.shopStmt={};
  S.sites=[];S.ssum={};S.siteStmt={};S.openSite=null;S.sitePays=[];S.ownerTx=[];S.cash=null;S.season=null;S.seasonFrom='';S.seasonTo='';S.apDep={};S.apDrv={};S.apFuel={};S.apVeku=null;
  S.acct=null;S.mine=[];S.ownersDraft=null;S.ownersDirty=false;S.tab='home';S.brk=null;S.siteExtra={};S.openDriver=null;S.openShop=null;
}

/* ---------- loading ---------- */
function fyRange(y){y=+y;return [y+'-07-01',(y+1)+'-06-30'];}
function fyOf(iso){var y=+String(iso).slice(0,4),m=+String(iso).slice(5,7);return m>=7?y:y-1;}
function fyName(y){y=+y;return DIG(y)+'-'+DIG(String((y+1)%100).padStart(2,'0'))+' অর্থবছর';}
function fyList(){
  var seen={},L=[];[S.entries,S.repairs,S.sitePays].forEach(function(a){(a||[]).forEach(function(r){if(r&&r.date)seen[fyOf(r.date)]=1;});});
  seen[fyOf(todayISO())]=1;Object.keys(seen).sort().forEach(function(k){L.push(+k);});return L;
}
function setDbal(rows){var m={};(rows||[]).forEach(function(r){m[r.driver_id]={earned:+r.earned||0,paid:+r.paid||0};});S.dbal=m;}
function qEntries(){return fetchAll(function(){return sb.from('entries').select('*').order('date').order('created_at');});}
function qRepairs(){return fetchAll(function(){return sb.from('repairs').select('*').order('date').order('created_at');});}
function qPending(){return q(sb.from('submissions').select('*').eq('status','pending').order('date').order('created_at'));}
function qDrivers(){return q(sb.from('drivers').select('*').order('created_at'));}
function qSettings(){return q(sb.from('settings').select('*').eq('id',1).maybeSingle());}
function qSites(){return q(sb.from('sites').select('*').order('created_at'));}
function qWork(){return q(sb.rpc('driver_work')).catch(function(){return null;});}
function setDwork(rows){
  if(!rows){S.dwork=null;return;}
  var m={};rows.forEach(function(r){(m[r.driver_id]=m[r.driver_id]||[]).push({ph:r.per_hour==null?null:+r.per_hour,hours:+r.hours||0,amount:+r.amount||0,n:+r.n||0});});S.dwork=m;
}
function qBrk(){return q(sb.rpc('site_breakdown')).catch(function(){return null;});}
function setBrk(rows){
  if(!rows){S.brk=null;return;}
  var b={work:{},drvWork:{},extra:{},drvPaidBy:{},shopPaidBy:{}};
  rows.forEach(function(r){
    var a=+r.amount||0,h=+r.hours||0;
    if(r.kind==='work'){
      (b.work[r.site_id]=b.work[r.site_id]||[]).push({driver_id:r.ref,hours:h,amount:a});
      (b.drvWork[r.ref]=b.drvWork[r.ref]||[]).push({site_id:r.site_id,hours:h,amount:a});
      return;
    }
    var x=b.extra[r.site_id]||(b.extra[r.site_id]={repair:0,driver:0,shop:0,total:0});x[r.kind]+=a;x.total+=a;
    if(r.kind==='driver'){var m=b.drvPaidBy[r.ref]||(b.drvPaidBy[r.ref]={});m[r.site_id]=(m[r.site_id]||0)+a;}
    if(r.kind==='shop'){var n=b.shopPaidBy[r.ref]||(b.shopPaidBy[r.ref]={});n[r.site_id]=(n[r.site_id]||0)+a;}
  });
  S.brk=b;
}
/* what each driver has taken, by the site whose account it was booked to ('' = no site chosen) */
function qDpaid(){return fetchAll(function(){return sb.from('driver_payments').select('id,driver_id,site_id,amount,date,note,paid_site_id').order('date').order('created_at');}).catch(function(){return null;});}
function setDpaid(rows){S.dpays=rows||[];var m={};(rows||[]).forEach(function(r){var x=m[r.driver_id]||(m[r.driver_id]={});var k=r.site_id||'';x[k]=(x[k]||0)+(+r.amount||0);});S.dpaid=m;}
function qSpaid(){return fetchAll(function(){return sb.from('shop_payments').select('shop,for_site_id,amount').order('date').order('created_at');}).catch(function(){return null;});}
function setSpaid(rows){var m={};(rows||[]).forEach(function(r){var x=m[r.shop]||(m[r.shop]={});var k=r.for_site_id||'';x[k]=(x[k]||0)+(+r.amount||0);});S.spaid=m;}
function setSsum(rows){var m={};(rows||[]).forEach(function(r){m[r.site_id]=r;});S.ssum=m;}
async function loadOwner(){
  var r=await Promise.all([qSettings(),qDrivers(),qEntries(),qRepairs(),qPending(),q(sb.rpc('driver_balances')),q(sb.rpc('shop_balances')),qSites(),q(sb.rpc('site_totals')),qSitePays(),qOwnerTx(),qWork(),qBrk(),qDpaid(),qSpaid()]);
  S.settings=normSettings(r[0]);S.drivers=r[1]||[];S.entries=r[2];S.repairs=r[3];S.pending=r[4]||[];setDbal(r[5]);S.sbal=r[6]||[];S.sites=r[7]||[];setSsum(r[8]);S.sitePays=r[9]||[];S.ownerTx=r[10]||[];setDwork(r[11]);setBrk(r[12]);setDpaid(r[13]);setSpaid(r[14]);
  if(S.settings.owners.some(function(o){return !o.id;})){var st=clone(S.settings);st.owners.forEach(function(o){if(!o.id)o.id=uid();});saveSettings(st).catch(function(){});}
}
function qSitePays(){return fetchAll(function(){return sb.from('site_payments').select('*').order('date').order('created_at');});}
function qOwnerTx(){return fetchAll(function(){return sb.from('owner_tx').select('*').order('date').order('created_at');});}
async function reloadSitePays(){S.sitePays=await qSitePays();S.cash=null;}
async function reloadOwnerTx(){S.ownerTx=await qOwnerTx();S.cash=null;}
async function reloadYear(){var r=await Promise.all([qEntries(),qRepairs()]);S.entries=r[0];S.repairs=r[1];S.cash=null;}
async function reloadBal(){var r=await Promise.all([q(sb.rpc('driver_balances')),q(sb.rpc('shop_balances')),q(sb.rpc('site_totals')),qWork(),qBrk(),qDpaid(),qSpaid()]);setDbal(r[0]);S.sbal=r[1]||[];setSsum(r[2]);setDwork(r[3]);setBrk(r[4]);setDpaid(r[5]);setSpaid(r[6]);S.stmt={};S.shopStmt={};S.siteStmt={};S.siteExtra={};S.cash=null;}
async function reloadSites(){S.sites=await qSites()||[];}
async function reloadDrivers(){S.drivers=await qDrivers()||[];}
async function reloadSettings(){S.settings=normSettings(await qSettings());}
async function loadDriver(){
  var r=await Promise.all([q(sb.rpc('my_account')),q(sb.rpc('pub_info')),q(sb.from('submissions').select('*').order('created_at',{ascending:false}).limit(40)),qWork()]);
  S.acct=r[0];setDwork(r[3]);S.pub={vekus:normVekus(r[1]&&r[1].vekus),shops:normShops(r[1]&&r[1].shops),diesel_rate:+(r[1]&&r[1].diesel_rate)||0,sites:(r[1]&&Array.isArray(r[1].sites))?r[1].sites:[]};S.mine=r[2]||[];
}

/* ---------- boot & auth ---------- */
async function boot(){
  setupPeriod();
  if(!sb){S.phase='nolib';render();return;}
  sb.auth.onAuthStateChange(function(ev,session){
    setTimeout(function(){
      if(ev==='SIGNED_OUT'&&S.phase!=='login'){location.replace(location.pathname);}
      else if(ev==='SIGNED_IN'&&S.user&&session&&session.user&&session.user.id!==S.user.id){location.replace(location.pathname);}
    },0);
  });
  var session=null;
  try{var r=await withTimeout(sb.auth.getSession(),15000);session=r&&r.data&&r.data.session;}catch(e){}
  if(session){S.user=session.user;await enter();}
  else{S.phase='login';render();checkSetup();}
}
async function checkSetup(){
  try{var has=await q(sb.rpc('has_owner'));S.needSetup=has===false;}catch(e){S.needSetup=false;}
  if(S.phase==='login')render();
}
async function enter(){
  S.phase='loading';render();
  try{
    var w=await q(sb.rpc('whoami'));
    if(w&&w.owner){S.role='owner';await loadOwner();S.phase='app';startPoll();}
    else if(w&&w.driver){S.role='driver';await loadDriver();S.phase=S.acct?'app':'norole';}
    else{S.role='none';S.phase='norole';}
  }catch(e){S.phase='error';S.loadErr=errText(e);}
  render();
}
async function logout(){
  clearInterval(pollT);S.phase='login';
  try{await withTimeout(sb.auth.signOut({scope:'local'}),8000);}catch(e){}
  try{localStorage.removeItem('veku-hisab-auth');}catch(e){}
  location.replace(location.pathname);
}
var pollT=null;
function startPoll(){clearInterval(pollT);pollT=setInterval(function(){if(document.visibilityState==='visible'&&S.role==='owner'&&S.phase==='app')refreshPending();},60000);}
async function refreshPending(){try{var n=S.pending.length;S.pending=await qPending()||[];if(S.pending.length!==n&&!sheetOpen())render();else renderCab();}catch(e){}}
function sheetOpen(){return $('#sheet').open||$('#mini').open;}
document.addEventListener('visibilitychange',function(){
  if(document.visibilityState!=='visible'||S.phase!=='app')return;
  if(S.role==='owner')refreshPending();
  else if(S.role==='driver')loadDriver().then(render).catch(function(){});
});

/* ---------- derived ---------- */
function inPeriod(r){if(!S.fy)return true;var x=fyRange(S.fy);return r.date>=x[0]&&r.date<=x[1];}
function byDate(a,b){return a.date<b.date?-1:a.date>b.date?1:(a.created_at<b.created_at?-1:a.created_at>b.created_at?1:0);}
function rowsE(v,m){return S.entries.filter(function(r){return r.veku===v&&inPeriod(r,m);}).sort(byDate);}
function rowsR(v,m){return S.repairs.filter(function(r){return r.veku===v&&inPeriod(r,m);}).sort(byDate);}
function totals(v,m){
  var e=rowsE(v,m),r=rowsR(v,m),t={hours:0,litres:0,fuel:0,deposit:0,driver:0,repair:0,days:0,n:e.length+r.length},days={};
  t.income=0;t.unratedHours=0;
  e.forEach(function(x){t.hours+=+x.hours||0;t.litres+=+x.litres||0;t.fuel+=+x.fuel_cost||0;t.deposit+=+x.deposit||0;t.driver+=+x.driver_wage||0;if((+x.hours||0)>0)days[x.date]=1;
    t.income+=entryIncome(x);if(+x.hours>0&&!sitePriced(x.site_id?siteBy(x.site_id):null))t.unratedHours+=+x.hours;});
  S.sitePays.forEach(function(p){if(inPeriod(p,m))t.income+=unpricedPayShare(p,v);});
  r.forEach(function(x){t.repair+=+x.amount||0;});
  t.days=Object.keys(days).length;t.cost=t.fuel+t.driver+t.repair;t.net=t.income-t.cost;t.lph=t.hours?t.litres/t.hours:0;
  return t;
}
function siteRate(id){var x=id?siteBy(id):null;return x?(+x.rate||0):0;}
function sitesDueTotal(){var d=0;S.sites.forEach(function(x){if(sitePriced(x)){var v=siteDue(x);if(v>0)d+=v;}});return d;}
function periodLabel(){return S.fy?fyName(S.fy):'শুরু থেকে এখন পর্যন্ত';}
function pIn(){return S.fy?fyName(S.fy)+'ে':'';}
function pOf(){return S.fy?fyName(S.fy)+'ের':'শুরু থেকে এখন পর্যন্ত';}
function vName(v){var src=S.role==='driver'?S.pub.vekus:S.settings.vekus;return (src[v]&&src[v].name)||('ভেকু '+PLATE[v]);}
function plate(v){return '<span class="plate '+v+'" aria-hidden="true">'+PLATE[v]+'</span>';}
function siteBy(id){if(!id)return null;var list=S.role==='driver'?S.pub.sites:S.sites;return list.filter(function(s){return s.id===id;})[0]||null;}
function siteName(r){var s=siteBy(r.site_id);return s?s.name:(r.site||r.site_name||'');}
function activeSites(){return S.sites.filter(function(s){return s.status!=='done';});}
function siteByName(name){var k=String(name||'').trim().toLowerCase();return S.sites.filter(function(s){return s.name.trim().toLowerCase()===k;})[0]||null;}
function lastSiteId(v){var all=S.entries.filter(function(r){return r.veku===v&&r.site_id;}).sort(byDate);var id=all.length?all[all.length-1].site_id:'';var s=siteBy(id);return s&&s.status!=='done'?id:'';}
function siteSum(id){var r=S.ssum[id]||{};var h1=+r.hours_v1||0,h2=+r.hours_v2||0;return {h1:h1,h2:h2,hours:h1+h2,deposit:+r.deposit||0,paid:+r.paid||0,billed:+r.billed||0,days:+r.days||0,first:r.first_date||null,last:r.last_date||null,n:+r.n||0};}
function siteGross(s){return s.bill_type==='contract'?(+s.contract_amount||0):siteSum(s.id).billed;}
function sitePriced(s){return !!s&&(s.bill_type==='contract'?+s.contract_amount>0:(+s.rate>0||siteSum(s.id).billed>0));}
function siteNetBill(s){return Math.max(0,siteGross(s)-(+s.discount||0));}
function siteReceived(s){var a=siteSum(s.id);return a.deposit+a.paid;}
function siteDue(s){return siteNetBill(s)-siteReceived(s);}
function entryRate(e,s){return +e.rate>0?+e.rate:(+(s&&s.rate)||0);}
function entryIncome(e){
  var s=e.site_id?siteBy(e.site_id):null;
  if(!sitePriced(s))return +e.deposit||0;
  var gross=siteGross(s),f=gross>0?siteNetBill(s)/gross:1,base;
  if(s.bill_type==='contract'){var H=siteSum(s.id).hours;base=H>0?(+e.hours||0)*gross/H:0;}
  else base=(+e.hours||0)*entryRate(e,s);
  return base*f;
}
function unpricedPayShare(p,v){
  var s=siteBy(p.site_id);if(!s||sitePriced(s))return 0;
  var a=siteSum(p.site_id),H=a.h1+a.h2,sh=H>0?(v==='v1'?a.h1:a.h2)/H:0.5;return (+p.amount||0)*sh;
}
function lastDriverFor(v){var all=S.entries.filter(function(r){return r.veku===v&&r.driver_id;}).sort(byDate);return all.length?all[all.length-1].driver_id:'';}
function driverBy(id){return S.drivers.filter(function(d){return d.id===id;})[0]||null;}
function driverName(id){var d=driverBy(id);return d?(d.name||'ড্রাইভার'):'ড্রাইভার';}
function activeDrivers(){return S.drivers.filter(function(d){return d.active!==false;});}
function dBal(id){var b=S.dbal[id]||{earned:0,paid:0};return {earned:b.earned,paid:b.paid,bal:b.earned-b.paid};}
function shopNames(){
  var s={};
  (S.role==='driver'?S.pub.shops:S.settings.shops).forEach(function(x){s[x]=1;});
  if(S.role==='owner')S.sbal.forEach(function(x){if(x.shop)s[x.shop]=1;});
  return Object.keys(s);
}
function shopBal(name){var r=S.sbal.filter(function(x){return x.shop===name;})[0]||{due:0,paid:0};return {due:+r.due||0,paid:+r.paid||0,bal:(+r.due||0)-(+r.paid||0)};}
function wageFor(id,hours){
  var d=driverBy(id);if(!d||!(+d.rate>0))return null;
  if(d.rate_type==='hour')return Math.round((+hours||0)*d.rate);
  if(d.rate_type==='day')return (+hours||0)>0?+d.rate:0;
  return null;
}
function wageText(d){
  if(!d)return '';
  if(d.rate_type==='hour'&&+d.rate)return 'প্রতি ঘণ্টা '+tk(d.rate);
  if(d.rate_type==='day'&&+d.rate)return 'প্রতি দিন '+tk(d.rate);
  return 'মজুরি প্রতিবার লেখা হয়';
}

/* ---------- render ---------- */
function setupPeriod(){$('#selMonth').hidden=true;fillPeriod();}
function fillPeriod(){
  var ys=$('#selYear'),html='<option value="">শুরু থেকে সব</option>'+fyList().map(function(y){return '<option value="'+y+'">'+fyName(y)+'</option>';}).join('');
  if(ys.innerHTML!==html)ys.innerHTML=html;ys.value=String(S.fy);
}
function isOwnerApp(){return S.phase==='app'&&S.role==='owner';}
var GROUPS={home:['home'],book:['daily','repair'],acc:['sites','drivers','diesel'],own:['sum','cash','owners']};
function groupOf(t){for(var g in GROUPS){if(GROUPS[g].indexOf(t)>=0)return g;}return 'home';}
function goTab(t){if(t==='approve'||!t)t='home';if(GROUPS[groupOf(t)].indexOf(t)<0)t='home';S.tab=t;var g=groupOf(t);if(g!=='home')S.sub[g]=t;if(t==='home')refreshPending();}
var PERIOD_TABS=['sum','cash'];
function renderCab(){
  var oc=isOwnerApp();
  $('#period').hidden=!oc||PERIOD_TABS.indexOf(S.tab)<0;$('#tabs').hidden=!oc;$('#cabInner').classList.toggle('solo',!oc);
  $('#drvLogout').hidden=!((S.phase==='app'&&S.role==='driver')||S.phase==='norole'||S.phase==='error');
  if(oc)fillPeriod();
  var gr=groupOf(S.tab);document.querySelectorAll('#tabs button').forEach(function(b){b.setAttribute('aria-selected',String(b.dataset.group===gr));});
  var n=S.pending.length,bd=$('#pendBadge');bd.hidden=!n;bd.textContent=DIG(n);
  var sub='';
  if(oc)sub=DIG(2)+'টি ভেকু · '+DIG(S.settings.owners.length)+' জন মালিক';
  else if(S.phase==='app'&&S.role==='driver')sub=(S.acct&&S.acct.driver&&S.acct.driver.name?S.acct.driver.name+' · ':'')+'ড্রাইভারের পাতা';
  $('#brandSub').textContent=sub;
  var dl=$('#shopList'),sh=shopNames();
  if(dl.dataset.k!==sh.join('|')){dl.dataset.k=sh.join('|');dl.innerHTML=sh.map(function(s){return '<option value="'+esc(s)+'"></option>';}).join('');}
}
function bannerHTML(){
  if(isOwnerApp()&&S.pending.length&&S.tab!=='home')return '<div class="banner wait"><p><b>ড্রাইভারের পাঠানো '+DIG(S.pending.length)+'টি হিসাব কনফার্মের অপেক্ষায়।</b></p><button type="button" class="btn small" data-go="home">দেখুন</button></div>';
  return '';
}
var D={id:null,veku:'v1',pay:'',delArmed:false,init:false,min:0,fuel:false,shop:''};
function render(){
  renderCab();
  $('#banner').innerHTML=bannerHTML();
  var main=$('#main'),top=$('#top'),auth=$('#auth');
  auth.hidden=S.phase!=='login';
  if(S.phase==='login'){
    $('#loginForm').hidden=S.needSetup;$('#setupForm').hidden=!S.needSetup;
    top.innerHTML='';main.innerHTML='';$('#drv').hidden=true;$('#fab').hidden=true;return;
  }
  var drvApp=S.phase==='app'&&S.role==='driver';
  $('#drv').hidden=true;
  if(drvApp){
    var a=S.acct,active=a&&a.driver&&a.driver.active!==false;
    $('#drv').hidden=!active;
    if(active){if(!D.init){D.init=true;resetDrv(null);}else drvVekuSeg();}
    top.innerHTML='';main.innerHTML=driverTopHTML()+driverListHTML();S.shown='drv';
  }else if(isOwnerApp()){
    top.innerHTML='';
    if(!(S.tab==='owners'&&S.ownersDirty&&S.shown==='owners')){
      var pg=({home:homeHTML,sum:sumHTML,daily:ledgerHTML,repair:repairHTML,sites:sitesHTML,drivers:driversHTML,diesel:dieselHTML,cash:cashHTML,owners:ownersHTML})[S.tab]||homeHTML;
      main.innerHTML=subnavHTML()+pg();S.shown=S.tab;
    }
  }else{
    top.innerHTML='';
    if(S.phase==='nolib')main.innerHTML=msgHTML('পাতাটি পুরোপুরি খোলেনি','ইন্টারনেট সংযোগ দেখে পাতাটি আবার খুলুন।','<button type="button" class="btn primary" data-act="reload">আবার খুলুন</button>');
    else if(S.phase==='norole')main.innerHTML=msgHTML('আপনার অ্যাকাউন্ট চালু নেই','এই মোবাইল নম্বর দিয়ে কোনো ড্রাইভার বা মালিক যুক্ত নেই। মালিকের সঙ্গে কথা বলুন।','<button type="button" class="btn" data-act="logout">বের হন</button>');
    else if(S.phase==='error')main.innerHTML=msgHTML('খাতা খোলা যায়নি',S.loadErr,'<button type="button" class="btn primary" data-act="retry">আবার চেষ্টা করুন</button><button type="button" class="btn ghost" data-act="logout">বের হয়ে আবার লগইন করুন</button>');
    else{main.innerHTML=loadingHTML();}
    S.shown='';
  }
  var fab=$('#fab');
  fab.hidden=!isOwnerApp()||['daily','repair'].indexOf(S.tab)<0;
  $('#fabLabel').textContent=S.tab==='repair'?'খরচ লিখুন':'দৈনিক কাজ লিখুন';
  setTimeout(ensureStmts,0);
}
var stmtLoading={};
function ensureStmts(){
  if(!isOwnerApp())return;
  function go(key,fnc){if(stmtLoading[key])return;stmtLoading[key]=1;fnc().then(function(){delete stmtLoading[key];},function(){delete stmtLoading[key];});}
  var d=S.openDriver,sh=S.openShop,si=S.openSite;
  if(S.tab==='drivers'&&d&&!S.stmt[d])go('d'+d,function(){return loadDriverStmt(d);});
  if(S.tab==='diesel'&&sh&&!S.shopStmt[sh])go('s'+sh,function(){return loadShopStmt(sh);});
  if(S.tab==='sites'&&si&&!S.siteStmt[si])go('t'+si,function(){return loadSiteStmt(si);});
  if(S.tab==='cash'&&(!S.cash||S.cash.key!==cashKey()))go('c'+cashKey(),loadCash);
  if(S.tab==='home'&&!S.cash)go('c'+cashKey(),loadCash);
}
function loadingHTML(){return '<div class="loading">'+EXC+'<p>খাতা খোলা হচ্ছে…</p></div>';}
function msgHTML(h,p,act){return '<section class="empty">'+EXC+'<h2>'+esc(h)+'</h2><p>'+esc(p)+'</p><div class="actions">'+(act||'')+'</div></section>';}

/* ----- owner: summary ----- */
function emptyHTML(what){
  return '<section class="empty">'+EXC+'<h2>'+(pIn()?pIn()+' ':'')+what+'</h2>'+
    '<p>প্রতিদিনের ঘণ্টা, ডিজেল, জমা আর ড্রাইভারের মজুরি লিখুন। নিজে লিখতে পারেন, অথবা ড্রাইভারের পাঠানো হিসাব অনুমোদন করতে পারেন। মেরামত বা যন্ত্রাংশের খরচ আলাদা লিখুন। লাভ আর মালিকদের ভাগ এখানে নিজে থেকেই হিসাব হবে।</p>'+
    '<div class="actions"><button type="button" class="btn primary" data-add="entry">দৈনিক হিসাব লিখুন</button><button type="button" class="btn" data-add="repair">মেরামত খরচ লিখুন</button></div></section>';
}
function netWord(n){return n<0?'লোকসান':'লাভ';}
function barHTML(t){
  var tot=Math.max(t.income,t.cost);
  if(!tot)return '<div class="bar" aria-hidden="true"></div>';
  function seg(val,cls){return val>0?'<span class="seg '+cls+'" style="width:'+(val/tot*100).toFixed(2)+'%"></span>':'';}
  return '<div class="bar" role="img" aria-label="আয় '+tk(t.income)+'; ডিজেল '+tk(t.fuel)+', ড্রাইভার '+tk(t.driver)+', মেরামত '+tk(t.repair)+'">'+
    seg(t.fuel,'fuel')+seg(t.driver,'driver')+seg(t.repair,'repair')+(t.net>0?seg(t.net,'profit'):'')+
    (t.net<0&&t.income>0?'<span class="mark" style="left:calc('+(t.income/tot*100).toFixed(2)+'% - 1px)"></span>':'')+'</div>';
}
var LEGEND='<ul class="legend"><li><i style="background:var(--seg-fuel)"></i>ডিজেল</li><li><i style="background:var(--seg-driver)"></i>ড্রাইভার</li><li><i style="background:var(--seg-repair)"></i>মেরামত</li><li><i style="background:var(--seg-profit)"></i>লাভ</li></ul>';
function vcardHTML(v,t){
  return '<article class="vcard">'+
    '<div class="vhead">'+plate(v)+'<h3>'+esc(vName(v))+'</h3><span class="days">'+DIG(t.days)+' দিন কাজ</span></div>'+
    '<div class="kv3"><div><span>কাজের আয়</span><b>'+tk(t.income)+'</b></div><div><span>মোট খরচ</span><b>'+tk(t.cost)+'</b></div><div><span>'+netWord(t.net)+'</span><b class="'+(t.net<0?'neg':t.net>0?'pos':'')+'">'+tka(t.net)+'</b></div></div>'+
    '<div class="barbox">'+barHTML(t)+LEGEND+(t.net<0&&t.income>0?'<p class="hint">কালো দাগ পর্যন্ত আয়। খরচ আয়ের চেয়ে '+tka(t.net)+' বেশি।</p>':'')+'</div>'+
    '<dl class="facts">'+
      '<div><dt>ভেকু চলেছে</dt><dd>'+q1(t.hours)+' ঘণ্টা</dd></div>'+
      '<div><dt>ডিজেল নেওয়া হয়েছে</dt><dd>'+q1(t.litres)+' লিটার</dd></div>'+
      '<div><dt>গড়ে প্রতি ঘণ্টায় ডিজেল</dt><dd>'+(t.hours&&t.litres?NF1.format(t.lph)+' লিটার':'—')+'</dd></div>'+
      '<div><dt>ডিজেলের খরচ</dt><dd>'+tk(t.fuel)+'</dd></div>'+
      '<div><dt>ড্রাইভারের মজুরি</dt><dd>'+tk(t.driver)+'</dd></div>'+
      '<div><dt>মেরামত ও অন্যান্য</dt><dd>'+tk(t.repair)+'</dd></div>'+
    '</dl>'+
    '<button type="button" class="linkbtn" data-go="daily" data-veku="'+v+'">'+esc(vName(v))+'-এর দৈনিক খাতা দেখুন →</button>'+
  '</article>';
}
function ownersShareHTML(t){
  var own=S.settings.owners,s1=0,s2=0;
  own.forEach(function(o){s1+=o.s1;s2+=o.s2;});
  var h='<section class="panel"><div class="panel-head"><h2>মালিকদের ভাগ</h2><p class="hint">'+pOf()+' লাভ (কাজের আয় থেকে খরচ বাদ দিয়ে), প্রত্যেকের অংশ অনুযায়ী</p></div><ul class="olist">';
  own.forEach(function(o,i){
    var a1=t.v1.net*o.s1/100,a2=t.v2.net*o.s2/100,tot=a1+a2;
    h+='<li><span class="oname">'+esc(o.name||('মালিক '+DIG(i+1)))+'</span><span class="oamt '+(tot<0?'neg':'')+'">'+(tot<0?'লোকসান ':'')+tka(tot)+'</span>'+
      '<span class="odetail">'+esc(vName('v1'))+': '+(a1<0?'লোকসান ':'')+tka(a1)+' ('+DIG(o.s1)+'%) · '+esc(vName('v2'))+': '+(a2<0?'লোকসান ':'')+tka(a2)+' ('+DIG(o.s2)+'%)</span></li>';
  });
  h+='</ul>';
  var w=[];
  if(Math.abs(s1-100)>0.01)w.push(esc(vName('v1'))+'-এর মোট অংশ '+DIG(s1)+'%');
  if(Math.abs(s2-100)>0.01)w.push(esc(vName('v2'))+'-এর মোট অংশ '+DIG(s2)+'%');
  if(w.length)h+='<p class="warn">'+w.join(', ')+'। মোট ১০০% হওয়া দরকার। "সেটিংস" পাতায় ঠিক করুন।</p>';
  return h+'</section>';
}
function sumHTML(){
  var t={v1:totals('v1'),v2:totals('v2')};
  var inc=t.v1.income+t.v2.income,dep=t.v1.deposit+t.v2.deposit+sum(S.sitePays.filter(function(p){return inPeriod(p);}),function(p){return p.amount;}),cost=t.v1.cost+t.v2.cost,net=inc-cost,un=t.v1.unratedHours+t.v2.unratedHours,due=sitesDueTotal();
  var h='<section class="hero"><p class="eyebrow">'+periodLabel()+' · দুই ভেকু মিলে নিট '+netWord(net)+'</p>'+
    '<p class="big '+(net<0?'neg':net>0?'pos':'zero')+'">'+tka(net)+'</p>'+
    '<p class="hero-sub"><span>কাজের আয় <b>'+tk(inc)+'</b></span><span>মোট খরচ <b>'+tk(cost)+'</b></span></p>'+
    '<p class="hero-sub2"><span>'+(S.fy?'এই অর্থবছরে':'মোট')+' জমা পেয়েছেন <b>'+tk(dep)+'</b></span><span class="due">সাইটগুলোর কাছে মোট বাকি <b>'+tk(due)+'</b></span></p>'+
    (un>0?'<p class="hint" style="margin-top:6px">'+q1(un)+' ঘণ্টার কাজ এমন সাইটে, যার ঘণ্টার রেট বা চুক্তির টাকা দেওয়া নেই। সেখানে শুধু পাওয়া টাকাকে আয় ধরা হয়েছে। "সাইট" পাতায় রেট দিন।</p>':'')+
    '</section>';
  if(!(t.v1.n+t.v2.n))h+=emptyHTML('এখনও কোনো হিসাব খাতায় ওঠেনি');
  h+='<div class="vgrid">'+vcardHTML('v1',t.v1)+vcardHTML('v2',t.v2)+'</div>';
  h+=ownersShareHTML(t);
  return h;
}

/* ----- owner: navigation inside a main tab ----- */
var SUBL={daily:'দৈনিক কাজ',repair:'খরচ',sites:'সাইট',drivers:'ড্রাইভার',diesel:'ডিজেলের দোকান',sum:'লাভ-ক্ষতি',cash:'ক্যাশ ও ভাগ',owners:'সেটিংস'};
function duesNow(){
  var dr=0,sh=0;
  activeDrivers().forEach(function(d){var b=dBal(d.id).bal;if(b>0)dr+=b;});
  shopNames().forEach(function(n){var b=shopBal(n).bal;if(b>0)sh+=b;});
  return {site:sitesDueTotal(),drv:dr,shop:sh};
}
function subnavHTML(){
  var g=groupOf(S.tab);if(g==='home')return '';
  var sub={};
  if(g==='acc'){var d=duesNow();sub.sites='পাওনা '+tk(d.site);sub.drivers='দিতে হবে '+tk(d.drv);sub.diesel='বাকি '+tk(d.shop);}
  return '<nav class="subnav" role="tablist" aria-label="পাতা">'+GROUPS[g].map(function(t){return '<button type="button" role="tab" data-sub="'+t+'" aria-selected="'+(t===S.tab)+'">'+SUBL[t]+(sub[t]?'<small>'+sub[t]+'</small>':'')+'</button>';}).join('')+'</nav>';
}

/* ----- owner: home ----- */
var QI={
  inn:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v11"/><path d="M7 9l5 5 5-5"/><path d="M4 16v4h16v-4"/></svg>',
  tool:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 6.5a4 4 0 0 0-5.3 5.3L3.5 17.5v3h3l5.7-5.7a4 4 0 0 0 5.3-5.3l-2.4 2.4-2.6-.6-.6-2.6z"/></svg>',
  man:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/></svg>',
  day:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/></svg>',
  fuel:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16"/><path d="M3 21h12"/><path d="M7 8h4"/><path d="M14 10h2a2 2 0 0 1 2 2v4.5a1.5 1.5 0 0 0 3 0V9l-3-3"/></svg>'
};
function qbtn(k,icon,label,sub,cls){return '<button type="button" class="qbtn'+(cls?' '+cls:'')+'" data-quick="'+k+'">'+icon+'<span>'+label+'</span>'+(sub?'<small>'+sub+'</small>':'')+'</button>';}
function tile(go,label,val,cls,sub){return '<button type="button" class="tile" data-go="'+go+'"><span>'+label+'</span><b class="'+(cls||'')+'">'+val+'</b>'+(sub?'<small>'+sub+'</small>':'')+'</button>';}
function topList(items,n){items=items.filter(function(x){return Math.round(x[1])>0;}).sort(function(a,b){return b[1]-a[1];});return items.slice(0,n||3).map(function(x){return esc(x[0])+' '+tk(x[1]);}).join(' · ');}
function homeHTML(){
  var list=S.pending.slice().sort(byDate);
  var byV={v1:[],v2:[]};list.forEach(function(p){(byV[p.veku]||(byV[p.veku]=[])).push(p);});
  if(S.apVeku&&!(byV[S.apVeku]||[]).length)S.apVeku=null;
  if(S.apVeku)return confirmPageHTML(S.apVeku,byV);
  var h='';
  /* 1. waiting for confirmation: one small box per excavator */
  if(list.length){
    h+='<section class="panel cbox"><div class="cbox-head"><h2>কনফার্ম বাকি</h2><span class="cnt">'+DIG(list.length)+'টি</span></div><div class="cgrid">'+
      VK.map(function(v){var L=byV[v]||[],n=L.length;
        var span=n?(sdate(L[0].date)+(L[n-1].date!==L[0].date?' – '+sdate(L[n-1].date):'')):'';
        return '<button type="button" class="cv '+v+(n?'':' done')+'" '+(n?'data-apveku="'+v+'"':'disabled')+'>'+plate(v)+'<span class="cvn">'+esc(vName(v))+'</span>'+
          (n?'<b>'+DIG(n)+'টি</b><small>'+span+'</small>':'<small>সব কনফার্ম ✓</small>')+'</button>';}).join('')+
      '</div></section>';
  }
  /* 2. what to write: one compact row */
  h+='<section class="qrow" aria-label="কী লিখবেন">'+
    qbtn('entry',QI.day,'দৈনিক কাজ','','main')+qbtn('site-in',QI.inn,'সাইট থেকে পেলাম','')+qbtn('expense',QI.tool,'ভেকুর খরচ','')+
    qbtn('pay-driver',QI.man,'ড্রাইভারকে দিলাম','')+qbtn('pay-shop',QI.fuel,'ডিজেলের দোকানে দিলাম','')+'</section>';
  /* 3. at a glance */
  var d=duesNow(),c=S.cash&&S.cash.all?cashIn(S.cash.all)-cashOut(S.cash.all):null;
  var t1=totals('v1'),t2=totals('v2'),net=t1.net+t2.net;
  var siteL=topList(S.sites.filter(sitePriced).map(function(x){return [x.name,siteDue(x)];}),2);
  var shopL=topList(shopNames().map(function(n){return [n,shopBal(n).bal];}),2);
  var drvL=topList(activeDrivers().map(function(x){return [x.name,dBal(x.id).bal];}),2);
  h+='<section class="panel glance"><button type="button" class="cash" data-go="cash"><span>'+(c!=null&&c<0?'হাতের টাকার চেয়ে বেশি খরচ':'হাতে থাকার কথা')+'</span><b>'+(c==null?'…':tka(c))+'</b><small>ক্যাশ গুনে মিলিয়ে নিন →</small></button>'+
    '<div class="tiles">'+
    tile('sites','সাইটের কাছে পাওনা',tk(d.site),d.site>0?'due':'',siteL)+
    tile('drivers','ড্রাইভারদের দিতে হবে',tk(d.drv),d.drv>0?'due':'',drvL)+
    tile('diesel','ডিজেলের দোকানে বাকি',tk(d.shop),d.shop>0?'due':'',shopL||(d.shop>0?'':'কোনো বাকি নেই'))+
    tile('sum','নিট '+netWord(net),tka(net),net>0?'pos':'',periodLabel())+
    '</div></section>';
  /* 4. each excavator */
  h+='<div class="vmini">'+vminiHTML('v1',t1)+vminiHTML('v2',t2)+'</div>';
  return h;
}
function vminiHTML(v,t){
  var mon=todayISO().slice(0,7),E=S.entries.filter(function(e){return e.veku===v&&+e.hours>0;});
  var mh=sum(E.filter(function(e){return e.date.slice(0,7)===mon;}),function(e){return e.hours;});
  var last=E.length?E.reduce(function(a,b){return byDate(a,b)>=0?a:b;}):null;
  var lastDay=last?E.filter(function(e){return e.date===last.date;}):[];
  return '<button type="button" class="vm '+v+'" data-go="daily" data-veku="'+v+'"><span class="vmh">'+plate(v)+'<b>'+esc(vName(v))+'</b></span>'+
    '<span class="vmk"><small>এই মাসে</small><b>'+q1(mh)+' ঘণ্টা</b></span>'+
    (last?'<span class="vmk"><small>শেষ কাজ · '+sdate(last.date)+'</small><b class="sm">'+esc(siteName(last)||'—')+' · '+q1(sum(lastDay,function(e){return e.hours;}))+' ঘণ্টা</b></span>':'<span class="vmk"><small>এখনও কাজ লেখা নেই</small></span>')+
    '<span class="vmk"><small>নিট '+netWord(t.net)+'</small><b class="sm '+(t.net>0?'pos':'')+'">'+tka(t.net)+'</b></span></button>';
}
function confirmPageHTML(v,byV){
  var L=byV[v],o=v==='v1'?'v2':'v1',on=(byV[o]||[]).length;
  return '<div class="cpage"><button type="button" class="backbtn" data-apback="1">← হোমে ফিরুন</button>'+
    '<div class="cpage-head">'+plate(v)+'<h2>'+esc(vName(v))+' · কনফার্ম করুন</h2><span class="cnt">'+DIG(L.length)+'টি</span></div>'+
    '<p class="hint">দেখে মিলিয়ে "কনফার্ম" চাপুন। সেদিন সাইট থেকে টাকা পেলে বা ড্রাইভারকে দিলে সাথে লিখে দিন।</p>'+
    approveCardsHTML(L)+
    (on?'<button type="button" class="btn wide" data-apveku="'+o+'">'+plate(o)+' '+esc(vName(o))+'-এর '+DIG(on)+'টি কনফার্ম বাকি →</button>':'')+
  '</div>';
}
function quick(k){
  if(k==='entry')openSheet('entry',null,null,{lockType:true});
  else if(k==='site-in')openMini('site-pay',{});
  else if(k==='expense')openSheet('repair',null,null,{lockType:true});
  else if(k==='pay-driver')openMini('pay-driver',{});
  else if(k==='pay-shop')openMini('pay-shop',{});
}

/* ----- who paid: the owner from cash in hand, or a site straight from what it owes ----- */
function payerDefault(kind){var v='';try{v=localStorage.getItem('veku-payer-'+kind)||'';}catch(e){}var x=v?siteBy(v):null;return x&&x.status!=='done'?v:'';}
/* repairs and other excavator costs are paid by সি.ডি.বি ব্রিকস */
function repairSiteDefault(){var x=S.sites.filter(function(s){return s.status!=='done'&&/সি\.?ডি\.?বি/.test(s.name);})[0];return x?x.id:'';}
function payerRemember(kind,v){try{localStorage.setItem('veku-payer-'+kind,v||'');}catch(e){}}
function payerHint(id){var x=id?siteBy(id):null;return x?('টাকাটা '+esc(x.name)+'-এর কাছে পাওনা থেকে কাটা যাবে। আপনার হাতের ক্যাশে লাগবে না।'):'আপনার হাতের ক্যাশ থেকে গেছে ধরা হবে।';}
function payerHTML(cur,attr,siteOnly){
  var list=activeSites().slice(),c=cur?siteBy(cur):null;if(c&&list.indexOf(c)<0)list.push(c);
  return '<label class="field"><span>টাকা কে দিল</span><select '+attr+'="1">'+(siteOnly?'<option value="">— সাইট বাছুন —</option>':'<option value="">আমি দিলাম (হাতের টাকা থেকে)</option>')+
    list.map(function(x){return '<option value="'+esc(x.id)+'"'+(x.id===cur?' selected':'')+'>'+esc(x.name)+' দিল (পাওনা থেকে কাটবে)</option>';}).join('')+
    '</select><p class="hint payhint">'+(siteOnly&&!cur?'যে সাইটের ডিজেল, সেই সাইটের পাওনা থেকে কাটা যাবে।':payerHint(cur))+'</p></label>';
}
function payerPick(root,attr,v){var hn=root.querySelector('.payhint');if(hn)hn.innerHTML=payerHint(v);}
/* which site's account a driver payment goes to */
function drvLastSite(id){var e=S.entries.filter(function(x){return x.driver_id===id&&x.site_id;});return e.length?e[e.length-1].site_id:'';}
function acctSiteHTML(cur,drv){
  var mine=drv&&S.brk&&S.brk.drvWork[drv]?S.brk.drvWork[drv].map(function(x){return x.site_id;}):[];
  var list=S.sites.filter(function(s){return s.status!=='done'||mine.indexOf(s.id)>=0||s.id===cur;});
  list.sort(function(a,b){return (mine.indexOf(b.id)>=0?1:0)-(mine.indexOf(a.id)>=0?1:0);});
  return '<label class="field"><span>কোন সাইটের কাজের মজুরি</span><select id="mSite"><option value="">— সাইট বাছুন —</option>'+
    list.map(function(s){return '<option value="'+esc(s.id)+'"'+(s.id===cur?' selected':'')+'>'+esc(s.name)+'</option>';}).join('')+
    '<option value="none"'+(cur==='none'?' selected':'')+'>কোনো সাইটের নয় (অগ্রিম)</option></select></label>';
}
function pickHTML(label,opts){return '<label class="field"><span>'+label+'</span><select id="mPick"><option value="">— বাছুন —</option>'+opts.map(function(o){return '<option value="'+esc(o[0])+'">'+esc(o[1])+'</option>';}).join('')+'</select></label>';}

/* ----- owner: approvals ----- */
function apEntry(p){
  var w=wageFor(p.driver_id,p.hours),cost=+p.fuel_cost||0;
  return {veku:p.veku,date:p.date,site_id:p.site_id||null,site:siteName(p),rate:siteRate(p.site_id),hours:+p.hours||0,litres:+p.litres||0,fuel_cost:cost,fuel_src:p.fuel_src||'',
    fuel_pay:cost>0?(S.apFuel[p.id]==='due'&&p.fuel_src?'due':'cash'):'',deposit:0,driver_wage:w==null?0:w,driver_id:p.driver_id||null,remarks:p.remarks||''};
}
function approveCardsHTML(list){
  return '<div class="aplist">'+list.map(function(p){
    var e=apEntry(p),d=driverBy(p.driver_id),manual=wageFor(p.driver_id,p.hours)==null;
    var newSite=!p.site_id&&p.site_name&&!siteByName(p.site_name);
    var bits=['<span><b>'+q1(p.hours)+'</b> ঘণ্টা</span>'];
    if(!manual)bits.push('<span>মজুরি <b>'+tk(e.driver_wage)+'</b></span>');
    if(e.litres>0||e.fuel_cost>0)bits.push('<span>ডিজেল <b>'+q1(e.litres)+' লি.</b>'+(e.fuel_cost?' = '+tk(e.fuel_cost):'')+(e.fuel_src?' <em>('+esc(e.fuel_src)+')</em>':'')+'</span>');
    return '<article class="apc">'+
      '<div class="apc-top"><b>'+fullDate(p.date)+'</b><span class="muted">'+esc(driverName(p.driver_id))+'</span></div>'+
      (siteName(p)?'<p class="apc-site">'+esc(siteName(p))+(newSite?' <span class="st pending">নতুন সাইট</span>':'')+'</p>':'<p class="warn">কোনো সাইট বাছাই করা নেই। "বদলে কনফার্ম" চেপে সাইট দিন।</p>')+
      '<div class="apc-nums">'+bits.join('')+'</div>'+
      (manual?'<p class="warn">'+esc(driverName(p.driver_id))+'-এর মজুরি প্রতিবার লেখা হয়। "বদলে কনফার্ম" চেপে মজুরি লিখুন।</p>':'')+
      (p.remarks?'<p class="hint">মন্তব্য: '+esc(p.remarks)+'</p>':'')+
      (e.fuel_cost>0&&e.fuel_src?'<div class="fpay"><span>ডিজেলের টাকা</span><div class="seg2">'+
        '<button type="button" data-apfuel="'+esc(p.id)+'|cash" aria-pressed="'+(e.fuel_pay!=='due')+'">আজই দেওয়া</button>'+
        '<button type="button" data-apfuel="'+esc(p.id)+'|due" aria-pressed="'+(e.fuel_pay==='due')+'">বাকি রাখলাম</button></div>'+
        (e.fuel_pay==='due'?'<small>'+esc(e.fuel_src)+'-এর নামে '+tk(e.fuel_cost)+' বাকি উঠবে</small>':'')+'</div>':'')+
      '<div class="grid2">'+
      '<label class="field"><span>সাইট থেকে পেলাম (৳)</span><input type="text" class="num" inputmode="decimal" autocomplete="off" placeholder="০" id="apd-'+esc(p.id)+'" data-apdep="'+esc(p.id)+'" value="'+esc(S.apDep[p.id]||'')+'"></label>'+
      '<label class="field"><span>ড্রাইভারকে দিলাম (৳)</span><input type="text" class="num" inputmode="decimal" autocomplete="off" placeholder="০" data-apdrv="'+esc(p.id)+'" value="'+esc(S.apDrv[p.id]||'')+'"></label>'+
      '</div>'+
      '<div class="apc-act"><button type="button" class="btn primary" data-apgo="'+esc(p.id)+'">কনফার্ম</button><button type="button" class="btn ghost small" data-approve="'+esc(p.id)+'">বদলে কনফার্ম</button></div>'+
    '</article>';
  }).join('')+'</div>';
}
async function quickApprove(id,btn){
  var p=S.pending.filter(function(x){return x.id===id;})[0];if(!p)return;
  var e=apEntry(p);
  if(wageFor(p.driver_id,p.hours)==null){openSheet('entry',null,p);return;}
  if(!e.site_id&&!p.site_name){openSheet('entry',null,p);return;}
  e.deposit=num(S.apDep[id]||'');
  var paidDrv=num(S.apDrv[id]||'');
  if(paidDrv>0&&!p.driver_id){toast('কোন ড্রাইভারকে দিলেন, জানা নেই। "বদলে কনফার্ম" চাপুন।');return;}
  btn.disabled=true;btn.textContent='কনফার্ম হচ্ছে…';
  try{
    var created=false;
    if(!e.site_id&&p.site_name){var ex=siteByName(p.site_name);if(ex){e.site_id=ex.id;e.site=ex.name;e.rate=siteRate(ex.id);}else{var ns=await q(sb.from('sites').insert({name:p.site_name.trim()}).select('id').single());e.site_id=ns.id;e.site=p.site_name.trim();created=true;}}
    await q(sb.rpc('approve_submission',{p_id:id,p_entry:e}));
    if(paidDrv>0)await q(sb.from('driver_payments').insert({driver_id:p.driver_id,date:p.date,amount:paidDrv,note:'',paid_site_id:null,site_id:e.site_id||null}));
    delete S.apDep[id];delete S.apDrv[id];delete S.apFuel[id];
    toast('কনফার্ম হয়েছে'+(paidDrv>0?' · ড্রাইভারকে '+tk(paidDrv)+' দেওয়া লেখা হয়েছে':'')+(e.fuel_pay==='due'?' · '+e.fuel_src+'-এর বাকিতে '+tk(e.fuel_cost)+' উঠেছে':''));
    await addShopIfNew(e.fuel_src);
    var jobs=[reloadYear(),reloadBal(),qPending().then(function(r){S.pending=r||[];})];if(created)jobs.push(reloadSites());
    await Promise.all(jobs);
    render();
  }catch(err){btn.disabled=false;btn.textContent='কনফার্ম';toast(errText(err));}
}

/* ----- owner: ledgers ----- */
function vswitchHTML(){
  return '<div class="vswitch" role="tablist" aria-label="ভেকু বাছুন">'+VK.map(function(v){
    return '<button type="button" role="tab" class="'+v+'" data-veku="'+v+'" aria-selected="'+(S.veku===v)+'">'+plate(v)+'<span>'+esc(vName(v))+'</span></button>';
  }).join('')+'</div>';
}
function csvBtn(col){return '<button type="button" class="btn small" data-csv="'+col+'">Excel-এর জন্য ফাইল নামান (CSV)</button>';}
function bookSites(v){
  var m={};
  S.entries.forEach(function(e){if(e.veku!==v)return;var k=e.site_id||'';var x=m[k]||(m[k]={id:k,hours:0,n:0,last:''});x.hours+=+e.hours||0;x.n++;if(e.date>x.last)x.last=e.date;});
  return Object.keys(m).map(function(k){return m[k];}).sort(function(a,b){return a.last<b.last?1:a.last>b.last?-1:0;});
}
function curBookSite(){
  var list=bookSites(S.veku),want=S.bookSite[S.veku];
  if(want!=null&&list.some(function(x){return x.id===want;}))return want;
  return list.length?list[0].id:null;
}
function bookRows(){var v=S.veku,sid=curBookSite();if(sid==null)return [];return S.entries.filter(function(e){return e.veku===v&&(e.site_id||'')===sid;}).sort(byDate);}
function ledgerHTML(){
  var v=S.veku,sites=bookSites(v),sid=curBookSite();
  var h=vswitchHTML();
  if(!sites.length)return h+'<section class="empty">'+EXC+'<h2>'+esc(vName(v))+'-এর কোনো দৈনিক হিসাব নেই</h2><p>নিজে লিখুন, অথবা ড্রাইভারের পাঠানো হিসাব কনফার্ম করলে এখানে উঠবে।</p><div class="actions"><button type="button" class="btn primary" data-add="entry">দৈনিক কাজ লিখুন</button></div></section>';
  h+='<div class="field"><span>'+esc(vName(v))+' কোন সাইটে কাজ করেছে</span><div class="chips" role="tablist">'+sites.map(function(x){
    var st=x.id?siteBy(x.id):null,nm=x.id?(st?st.name:'সাইট'):'সাইট বাছাই করা নেই';
    return '<button type="button" role="tab" data-bsite="'+esc(x.id)+'" aria-selected="'+(x.id===sid)+'">'+esc(nm)+'<small>'+q1(x.hours)+' ঘণ্টা'+(st&&st.status==='done'?' · শেষ':'')+'</small></button>';
  }).join('')+'</div></div>';
  /* the page mirrors the paper ledger: the driver column is the money handed to the driver that day, not his wage */
  var ents=bookRows(),site=sid?siteBy(sid):null,t={hours:0,litres:0,fuel:0,deposit:0,driver:0},drivers={};
  ents.forEach(function(r){if(r.driver_id)drivers[r.driver_id]=1;});
  var pays=sid?(S.dpays||[]).filter(function(p){return p.site_id===sid&&drivers[p.driver_id];}):[];
  var byDay={};pays.forEach(function(p){(byDay[p.date]=byDay[p.date]||[]).push(p);});
  var rows=ents.map(function(e){return {e:e,date:e.date};});
  var seen={};rows.forEach(function(r){if(byDay[r.date]&&!seen[r.date]){r.pays=byDay[r.date];seen[r.date]=1;}});
  Object.keys(byDay).forEach(function(d){if(!seen[d])rows.push({date:d,pays:byDay[d]});});
  rows.sort(function(a,b){return a.date<b.date?-1:a.date>b.date?1:0;});
  var body=rows.map(function(x,i){
    var r=x.e||{},paid=sum(x.pays||[],function(p){return p.amount;});
    t.hours+=+r.hours||0;t.litres+=+r.litres||0;t.fuel+=+r.fuel_cost||0;t.deposit+=+r.deposit||0;t.driver+=paid;
    var ck=x.e?' class="click" tabindex="0" data-col="entries" data-id="'+esc(r.id)+'"':'';
    return '<tr'+ck+'><td class="c1"><span class="sl">'+DIG(i+1)+'</span>'+sdate(x.date)+(r.remarks?'<span class="dnote">'+esc(r.remarks)+'</span>':'')+'</td>'+
      '<td class="n">'+(+r.hours?q1(r.hours):'—')+'</td>'+
      '<td class="n">'+(+r.fuel_cost?amt(r.fuel_cost)+'<span class="nsub">'+q1(r.litres)+' লি.</span>':'—')+'</td>'+
      '<td class="n">'+(+r.deposit?amt(r.deposit):'—')+'</td>'+
      '<td class="n">'+(paid?amt(paid):'—')+'</td></tr>';
  }).join('');
  var first=rows.length?rows[0].date:null,last=rows.length?rows[rows.length-1].date:null;
  h+='<div class="ledger-head"><div><p class="eyebrow">ভেকুর দৈনিক হিসাব খাতা · '+esc(vName(v))+'</p><h2>'+esc(site?site.name:'সাইট বাছাই করা নেই')+'</h2></div>'+
    '<dl class="meta">'+(first?'<div><dt>সময়</dt><dd>'+sdate(first)+(last!==first?' থেকে '+sdate(last):'')+'</dd></div>':'')+'<div><dt>কাজের দিন</dt><dd>'+DIG(Object.keys(ents.reduce(function(a,r){if(+r.hours>0)a[r.date]=1;return a;},{})).length)+' দিন</dd></div></dl></div>';
  h+='<div class="tbl-wrap"><table class="khata fit"><thead><tr><th class="c1">তারিখ</th><th class="n">ঘণ্টা</th><th class="n">ডিজেল ৳</th><th class="n">জমা ৳</th><th class="n">ড্রাইভার ৳</th></tr></thead><tbody>'+body+'</tbody>'+
    '<tfoot><tr><td class="c1">মোট</td><td class="n">'+q1(t.hours)+'</td><td class="n">'+amt(t.fuel)+'<span class="nsub">'+q1(t.litres)+' লি.</span></td><td class="n">'+amt(t.deposit)+'</td><td class="n">'+amt(t.driver)+'</td></tr></tfoot></table></div>';
  if(site)h+='<button type="button" class="linkbtn" data-siteview="'+esc(site.id)+'">এই সাইটের পাওনার হিসাব দেখুন</button>';
  return h+'<div class="below"><p class="hint">কোনো সারিতে চাপ দিলে সেটি বদলানো বা মুছে ফেলা যাবে।</p>'+csvBtn('entries')+'</div>';
}
function repRows(){
  var v=S.veku,ss=S.settings.season_start;
  return S.repairs.filter(function(r){return r.veku===v&&(S.repAll||!ss||r.date>=ss);}).sort(byDate);
}
function repairHTML(){
  var v=S.veku,rows=repRows(),tot=0,ss=S.settings.season_start;
  var older=ss&&!S.repAll?S.repairs.filter(function(r){return r.veku===v&&r.date<ss;}).length:0;
  var h=vswitchHTML()+'<div class="ledger-head"><div><p class="eyebrow">অন্যান্য ও মেরামত খরচ</p><h2>'+esc(vName(v))+'</h2></div>'+
    (ss?'<dl class="meta"><div><dt>সময়</dt><dd>'+(S.repAll?'সব সিজন':sdate(ss)+' থেকে (এই সিজন)')+'</dd></div></dl>':'')+'</div>';
  if(!rows.length)h+='<section class="empty">'+EXC+'<h2>'+esc(vName(v))+'-এর কোনো খরচ লেখা নেই</h2><p>মেরামত, যন্ত্রাংশ, মবিল-ফিল্টার বা অন্য যেকোনো খরচ লিখুন। এগুলো লাভ থেকে বাদ যাবে।</p><div class="actions"><button type="button" class="btn primary" data-add="repair">খরচ লিখুন</button></div></section>';
  else{
    var body=rows.map(function(r,i){
      tot+=+r.amount||0;
      return '<tr class="click" tabindex="0" data-col="repairs" data-id="'+esc(r.id)+'"><td class="c1"><span class="sl">'+DIG(i+1)+'</span>'+sdate(r.date)+'</td>'+
        '<td><span class="chip">'+esc(r.kind||'অন্যান্য')+'</span>'+esc(r.description||'')+(r.remarks?'<span class="dnote">'+esc(r.remarks)+'</span>':'')+(r.paid_site_id?'<span class="by paidby">'+esc((siteBy(r.paid_site_id)||{name:'সাইট'}).name)+' দিয়েছে</span>':'')+'</td><td class="n">'+amt(r.amount)+'</td></tr>';
    }).join('');
    h+='<div class="tbl-wrap"><table class="khata fit"><thead><tr><th class="c1">তারিখ</th><th>খরচের বিবরণ</th><th class="n">টাকা ৳</th></tr></thead><tbody>'+body+
      '</tbody><tfoot><tr><td class="c1">মোট</td><td></td><td class="n">'+amt(tot)+'</td></tr></tfoot></table></div>';
  }
  if(older)h+='<button type="button" class="linkbtn" data-repall="1">আগের সিজনের '+DIG(older)+'টি খরচও দেখুন</button>';
  else if(S.repAll&&ss)h+='<button type="button" class="linkbtn" data-repall="0">শুধু এই সিজনের খরচ দেখুন</button>';
  return h+(rows.length?'<div class="below"><p class="hint">কোনো সারিতে চাপ দিলে সেটি বদলানো বা মুছে ফেলা যাবে।</p>'+csvBtn('repairs')+'</div>':'');
}

/* ----- statements ----- */
function stmtTable(rows,heads,clickAttr){
  if(!rows)return '<p class="muted">লোড হচ্ছে…</p>';
  if(!rows.length)return '<p class="muted">এখনও কোনো লেনদেন নেই।</p>';
  return '<div class="tbl-wrap"><table class="khata stmt"><thead><tr><th>তারিখ</th><th>বিবরণ</th><th class="n">'+heads[0]+'</th><th class="n">'+heads[1]+'</th></tr></thead><tbody>'+
    rows.map(function(r){var ck=clickAttr&&r.kind==='paid';
      return '<tr'+(ck?' class="click" tabindex="0" '+clickAttr+'="'+esc(r.id)+'"':'')+'><td class="sd">'+sdate(r.date)+'</td><td>'+r.text+'</td><td class="n">'+(r.kind!=='paid'?amt(r.amount):'')+'</td><td class="n">'+(r.kind==='paid'?amt(r.amount):'')+'</td></tr>';}).join('')+
    '</tbody></table></div>'+(rows.length>=300?'<p class="hint">শেষ ৩০০টি লেনদেন দেখানো হচ্ছে।</p>':'');
}
function shopStmtRows(list){
  if(!list)return null;
  return list.map(function(r){return {kind:r.kind,id:r.id,date:r.date,amount:+r.amount||0,
    text:r.kind==='paid'?((r.site?esc(r.site)+'-এর ডিজেলের টাকা শোধ':'টাকা দিয়েছি')+(r.note?' · '+esc(r.note):'')):(esc(vName(r.veku))+(r.site?' · '+esc(r.site):'')+' · '+q1(r.litres)+' লিটার')};});
}
async function loadDriverStmt(id){try{S.stmt[id]=await q(sb.rpc('driver_statement',{p_driver:id}))||[];}catch(e){S.stmt[id]=[];toast(errText(e));}render();}
async function loadShopStmt(name){try{S.shopStmt[name]=await q(sb.rpc('shop_statement',{p_shop:name}))||[];}catch(e){S.shopStmt[name]=[];toast(errText(e));}render();}

/* ----- driver pay summary: hours → wage → taken → left ----- */
function rateTk(n){return '৳'+NF2.format(+n||0);}
function workCalc(groups,d){
  if(!groups||!d||d.rate_type!=='hour')return '';
  var hr=groups.filter(function(g){return g.ph>0&&g.hours>0;}).sort(function(a,b){return b.hours-a.hours;}),L=[];
  if(hr.length===1)L.push(q1(hr[0].hours)+' ঘণ্টা × '+rateTk(hr[0].ph));
  else hr.forEach(function(g){L.push(q1(g.hours)+' ঘণ্টা × '+rateTk(g.ph)+' = '+tk(g.amount));});
  groups.forEach(function(g){
    if(g.ph===0&&g.hours>0)L.push(q1(g.hours)+' ঘণ্টার মজুরি ধরা হয়নি');
    else if(g.ph==null&&g.amount)L.push('ঘণ্টা ছাড়া '+tk(g.amount));
  });
  return L.map(function(l){return '<small>'+l+'</small>';}).join('');
}
function payReceipt(o){
  var bal=o.earned-o.paid,you=o.you;
  var last=bal<0?(you?'বেশি নিয়েছেন':'বেশি নিয়েছে'):bal>0?(you?'বাকি পাবেন':'বাকি পাবে'):'সব শোধ হয়েছে';
  return '<div class="rcpt'+(o.sm?' sm':'')+'">'+
    '<div><span class="rl">মোট কাজ</span><b>'+q1(o.hours)+' ঘণ্টা</b></div>'+
    '<div><span class="rl">মোট মজুরি'+workCalc(o.groups,o.d)+'</span><b>'+tk(o.earned)+'</b></div>'+
    '<div><span class="rl">'+(you?'নিয়েছেন':'নিয়েছে')+(o.paidLines||[]).map(function(l){return '<small class="by">'+l+'</small>';}).join('')+'</span><b>'+tk(o.paid)+'</b></div>'+
    '<div class="rtot"><span class="rl">'+last+'</span><b class="'+(bal<0?'neg':bal>0?'pos':'')+'">'+tk(Math.abs(bal))+'</b></div>'+
  '</div>';
}
function workHours(groups,fallback){return groups?sum(groups,function(g){return g.hours;}):(+fallback||0);}

function wtableHTML(title,head,rows,foot){
  if(!rows.length)return '';
  return '<div class="wbox"><h4>'+title+'</h4><table class="wtable"><thead><tr>'+head.map(function(x,i){return '<th'+(i?' class="n"':'')+'>'+x+'</th>';}).join('')+'</tr></thead><tbody>'+
    rows.map(function(r){return '<tr>'+r.map(function(c,i){return '<td'+(i?' class="n"':'')+'>'+c+'</td>';}).join('')+'</tr>';}).join('')+'</tbody>'+
    (foot?'<tfoot><tr>'+foot.map(function(c,i){return '<td'+(i?' class="n"':'')+'>'+c+'</td>';}).join('')+'</tr></tfoot>':'')+'</table></div>';
}
function leftCell(n){n=Math.round(+n||0);return n>0?'<span class="pos">'+tk(n)+'</span>':n<0?'<span class="neg">বেশি '+tka(n)+'</span>':'শোধ';}

/* ----- driver account like the paper khata: one line a day — hours, wage, money given ----- */
function drvRowsOwner(id){
  var r=[];
  S.entries.forEach(function(e){if(e.driver_id===id&&(+e.hours||+e.driver_wage))r.push({kind:'earn',id:e.id,date:e.date,hours:+e.hours||0,amount:+e.driver_wage||0,site_id:e.site_id||'',site:''});});
  (S.dpays||[]).forEach(function(p){if(p.driver_id===id)r.push({kind:'paid',id:p.id,date:p.date,hours:0,amount:+p.amount||0,site_id:p.site_id||'',site:''});});
  return r;
}
function drvRowsStmt(list){return (list||[]).map(function(x){return {kind:x.kind==='paid'?'paid':'earn',id:x.id,date:x.date,hours:+x.hours||0,amount:+x.amount||0,site_id:x.site_id||'',site:x.site||''};});}
function dbSiteName(id,fallback){if(!id)return 'সাইট ছাড়া';var x=S.role==='owner'?siteBy(id):null;return x?x.name:(fallback||'সাইট');}
function dayBookHTML(o){
  var rows=o.rows||[],key=o.key,sites={},order=[];
  rows.forEach(function(r){var k=r.site_id;if(!sites[k]){sites[k]={id:k,name:'',hours:0,earned:0,paid:0,last:''};order.push(k);}var x=sites[k];if(!x.name&&r.site)x.name=r.site;
    if(r.kind==='earn'){x.hours+=r.hours;x.earned+=r.amount;}else x.paid+=r.amount;if(r.date>x.last)x.last=r.date;});
  if(!rows.length)return '<p class="muted">এখনও কোনো কাজ বা টাকা দেওয়া লেখা হয়নি।</p>';
  var L=order.map(function(k){return sites[k];}).sort(function(a,b){return a.last<b.last?1:a.last>b.last?-1:0;});
  var sel=S.dbSite[key];if(sel==null||!sites[sel])sel=null;
  var h='';
  if(L.length>1){
    h+='<div class="dchips" role="tablist" aria-label="সাইট বাছুন">'+
      (function(){var al=Math.round(sum(L,function(x){return x.earned-x.paid;}));return '<button type="button" role="tab" data-dbsite="'+esc(key)+'|*" aria-selected="'+(sel===null)+'"><b>সব সাইট</b><small>'+(al>0?'বাকি '+tk(al):al<0?'বেশি '+tka(al):'শোধ')+'</small></button>';})()+
      L.map(function(x){var left=Math.round(x.earned-x.paid);
        return '<button type="button" role="tab" data-dbsite="'+esc(key)+'|'+esc(x.id)+'" aria-selected="'+(sel===x.id)+'"><b>'+esc(dbSiteName(x.id,x.name))+'</b><small>'+(left>0?'বাকি '+tk(left):left<0?'বেশি '+tka(left):'শোধ')+'</small></button>';}).join('')+'</div>';
  }
  var R=sel===null?rows:rows.filter(function(r){return r.site_id===sel;});
  var days={},dl=[];
  R.forEach(function(r){var d=days[r.date];if(!d){d=days[r.date]={date:r.date,hours:0,wage:0,pays:[],sites:[]};dl.push(d);}
    if(r.kind==='earn'){d.hours+=r.hours;d.wage+=r.amount;}else d.pays.push(r);
    if(r.site_id&&d.sites.indexOf(r.site_id)<0&&r.kind==='earn')d.sites.push(r.site_id);});
  dl.sort(function(a,b){return a.date<b.date?1:a.date>b.date?-1:0;});
  var th=sum(R,function(r){return r.kind==='earn'?r.hours:0;}),tw=sum(R,function(r){return r.kind==='earn'?r.amount:0;}),tp=sum(R,function(r){return r.kind==='paid'?r.amount:0;});
  var showSite=sel===null&&L.length>1,all=!!S.dbAll[key],lim=all?dl.length:Math.min(dl.length,10);
  var names={};rows.forEach(function(r){if(r.site&&!names[r.site_id])names[r.site_id]=r.site;});
  var body=dl.slice(0,lim).map(function(d){
    var sub=showSite&&d.sites.length?'<small>'+d.sites.map(function(k){return esc(dbSiteName(k,names[k]));}).join(', ')+'</small>':'';
    var pc=d.pays.map(function(p){return o.owner?'<button type="button" class="pamt" data-dpay="'+esc(o.drv)+'|'+esc(p.id)+'">'+amt(p.amount)+'</button>':'<span>'+amt(p.amount)+'</span>';}).join('');
    var add=o.owner?' class="click" data-dpadd="'+esc(o.drv)+'|'+esc(d.date)+'|'+esc(sel!==null?sel:(d.sites[0]||''))+'"':'';
    return '<tr'+add+'><td class="sd">'+sdate(d.date)+sub+'</td><td class="n">'+(d.hours?q1(d.hours):'')+'</td><td class="n">'+(d.wage?amt(d.wage):'')+'</td><td class="n pc">'+pc+'</td></tr>';
  }).join('');
  var left=Math.round(tw-tp),you=o.you;
  var lastL=left>0?(you?'বাকি পাবেন':'বাকি পাবে'):left<0?(you?'বেশি নিয়েছেন':'বেশি নিয়েছে'):'সব শোধ';
  h+='<table class="daybook"><thead><tr><th>তারিখ</th><th class="n">ঘণ্টা</th><th class="n">মজুরি</th><th class="n">'+(o.owner?'দিলাম':'নিয়েছেন')+'</th></tr></thead><tbody>'+body+'</tbody>'+
    '<tfoot><tr><td>মোট'+(sel!==null?'<small>'+esc(dbSiteName(sel,names[sel]))+'</small>':'')+'</td><td class="n">'+q1(th)+'</td><td class="n">'+amt(tw)+'</td><td class="n">'+amt(tp)+'</td></tr>'+
    '<tr class="left"><td colspan="3">'+lastL+'</td><td class="n '+(left<0?'neg':left>0?'pos':'')+'">'+(left?tka(left):'')+'</td></tr></tfoot></table>';
  if(dl.length>10)h+='<button type="button" class="linkbtn" data-dball="'+esc(key)+'">'+(all?'শুধু শেষ ১০ দিন দেখুন':'আগের সব দিন দেখুন ('+DIG(dl.length)+' দিন)')+'</button>';
  if(o.owner)h+='<p class="hint">কোনো দিনের সারিতে চাপ দিলে সেই দিনে টাকা দেওয়া লেখা যাবে। দেওয়া টাকার অঙ্কে চাপ দিলে বদলানো বা মুছে ফেলা যাবে।</p>';
  return '<div class="dbook">'+h+'</div>';
}

/* ----- owner: drivers ----- */
function driversHTML(){
  var h='';
  var list=activeDrivers();
  if(!list.length){
    h+='<section class="empty">'+EXC+'<h2>এখনও কোনো ড্রাইভার যোগ করা হয়নি</h2><p>ড্রাইভারের নাম, মোবাইল আর মজুরির হার দিন। চাইলে তাকে লগইন দিন, তাহলে সে নিজের ফোন থেকে কাজের হিসাব পাঠাতে আর নিজের টাকার হিসাব দেখতে পারবে।</p><div class="actions"><button type="button" class="btn primary" data-act="add-driver">ড্রাইভার যোগ করুন</button></div></section>';
  }else{
    h+='<div class="plist">'+list.map(function(d){
      var b=dBal(d.id);
      var bl=Math.round(b.bal);
      return '<article class="pcard wide"><div class="phead"><b>'+esc(d.name)+'</b><span class="st '+(d.user_id?'on':'plain')+'">'+(d.user_id?'লগইন আছে':'লগইন নেই')+'</span>'+(d.phone?'<span class="muted">'+esc(bnPhone(d.phone))+'</span>':'')+'</div>'+
        '<div class="dhead"><span class="hint">'+wageText(d)+'</span><span class="dbal"><small>'+(bl>0?'বাকি পাবে':bl<0?'বেশি নিয়েছে':'সব শোধ')+'</small><b class="'+(bl>0?'pos':bl<0?'neg':'')+'">'+(bl?tka(bl):'')+'</b></span></div>'+
        '<div class="actions"><button type="button" class="btn primary small" data-dpaynew="'+esc(d.id)+'">টাকা দিলাম</button><button type="button" class="btn ghost small" data-dedit="'+esc(d.id)+'">বদলান / লগইন</button></div>'+
        dayBookHTML({rows:drvRowsOwner(d.id),key:d.id,owner:true,drv:d.id})+
      '</article>';
    }).join('')+'</div><div class="actions"><button type="button" class="btn" data-act="add-driver">+ ড্রাইভার যোগ করুন</button></div>';
  }
  var gone=S.drivers.filter(function(d){return d.active===false;});
  if(gone.length)h+='<section class="panel"><div class="panel-head"><h2>সরানো ড্রাইভার</h2></div><ul class="dlist">'+gone.map(function(d){var b=dBal(d.id);return '<li class="ditem"><span></span><div><div class="dd">'+esc(d.name)+'</div><div class="df">বাকি: '+tk(b.bal)+'</div></div><button type="button" class="btn small" data-drestore="'+esc(d.id)+'">ফিরিয়ে আনুন</button></li>';}).join('')+'</ul></section>';
  h+='<details class="howto"><summary>ড্রাইভার কীভাবে লগইন করবে</summary><ol class="steps">'+
    '<li>ড্রাইভারের কার্ডে "বদলান / লগইন" চাপুন, তারপর "লগইন দিন"। তার মোবাইল নম্বর আর একটি পাসওয়ার্ড দিন।</li>'+
    '<li>ড্রাইভারকে এই সাইটের লিংক, তার মোবাইল নম্বর আর পাসওয়ার্ড জানান।</li>'+
    '<li>সে ফোনে লিংক খুলে লগইন করবে। শুধু নিজের টাকার হিসাব আর হিসাব পাঠানোর ঘর দেখবে, অন্য কিছু দেখবে না।</li></ol>'+
    '<div class="cred"><span>সাইটের লিংক</span><b id="siteLink">'+esc(siteUrl())+'</b></div><div class="actions"><button type="button" class="btn small" data-copy="siteLink">লিংক কপি করুন</button></div></details>';
  return h;
}
function siteUrl(){return location.origin+location.pathname.replace(/index\.html$/,'');}

/* ----- owner: diesel shops ----- */
/* per site: diesel taken on credit there, paid off from that site's money, left */
function shopSiteAcct(shop){
  var m={},order=[];function g(k){if(!m[k]){m[k]={site_id:k,due:0,paid:0};order.push(k);}return m[k];}
  S.entries.forEach(function(e){if(e.fuel_pay==='due'&&e.fuel_src===shop)g(e.site_id||'').due+=+e.fuel_cost||0;});
  var p=S.spaid[shop]||{};Object.keys(p).forEach(function(k){g(k).paid+=p[k];});
  return order.map(function(k){return m[k];}).sort(function(a,b){return (a.site_id?0:1)-(b.site_id?0:1)||(b.due-b.paid)-(a.due-a.paid);});
}
function shopSitesHTML(shop){
  var L=shopSiteAcct(shop);if(!L.length)return '';
  var rows=L.map(function(r){var st=r.site_id?siteBy(r.site_id):null,left=r.due-r.paid;
    return [r.site_id?esc(st?st.name:'সাইট'):'সাইট বাছা নেই',r.due?tk(r.due):'—',r.paid?tk(r.paid):'—',Math.abs(left)<0.5?'শোধ':left>0?'<span class="neg">'+tk(left)+'</span>':'বেশি '+tka(left)];});
  return wtableHTML('সাইটভিত্তিক হিসাব',['সাইট','বাকিতে নেওয়া','শোধ','বাকি'],rows,null);
}
function shopTopSite(shop){var L=shopSiteAcct(shop).filter(function(r){return r.site_id&&r.due-r.paid>0.5;});return L.length?L[0].site_id:'';}
function shopSiteHTML(cur,shop){
  var used=shopSiteAcct(shop).map(function(r){return r.site_id;});
  var list=S.sites.filter(function(x){return x.status!=='done'||used.indexOf(x.id)>=0||x.id===cur;});
  return '<label class="field"><span>কোন সাইটের ডিজেলের টাকা</span><select id="mShopSite"><option value="">— সাইট বাছুন —</option>'+
    list.map(function(x){var r=shopSiteAcct(shop).filter(function(a){return a.site_id===x.id;})[0],left=r?r.due-r.paid:0;
      return '<option value="'+esc(x.id)+'"'+(x.id===cur?' selected':'')+'>'+esc(x.name)+(left>0.5?' · বাকি '+tk(left):'')+'</option>';}).join('')+
    '</select><p class="hint">সাইট যে জমা দিয়েছে, সেখান থেকেই এই টাকা গেছে। তাই সাইটের পাওনায় কোনো যোগ-বিয়োগ হবে না।</p></label>';
}
function dieselHTML(){
  var shops=shopNames().map(function(s){return {name:s,b:shopBal(s)};}).sort(function(a,b){return b.b.bal-a.b.bal;});
  var total=sum(shops,function(s){return s.b.bal>0?s.b.bal:0;});
  var h='<section class="hero"><p class="eyebrow">ডিজেলের দোকান ও পাম্প · আজ পর্যন্ত</p><p class="big '+(total>0?'neg':'zero')+'">'+tk(total)+'</p><p class="hero-sub"><span>দোকানগুলোতে মোট বাকি। ডিজেল "বাকি রাখলাম" দিলে এখানে যোগ হয়, টাকা দিলে কমে।</span></p></section>';
  if(!shops.length)return h+'<section class="empty">'+EXC+'<h2>এখনও কোনো দোকান বা পাম্প নেই</h2><p>যেসব দোকান বা পাম্প থেকে ডিজেল আনা হয়, সেগুলোর নাম যোগ করুন। ড্রাইভার আর আপনি হিসাব লেখার সময় তালিকা থেকে বাছতে পারবেন।</p><div class="actions"><button type="button" class="btn primary" data-act="add-shop">দোকান বা পাম্প যোগ করুন</button></div></section>';
  h+='<div class="plist">'+shops.map(function(s){
    var open=S.openShop===s.name,inList=S.settings.shops.indexOf(s.name)>=0;
    return '<article class="pcard'+(open?' wide':'')+'"><div class="phead"><b>'+esc(s.name)+'</b></div>'+
      '<div class="kv3"><div><span>বাকিতে নেওয়া</span><b>'+tk(s.b.due)+'</b></div><div><span>শোধ হয়েছে</span><b>'+tk(s.b.paid)+'</b></div><div><span>'+(s.b.bal<0?'বেশি দিয়েছেন':'বাকি আছে')+'</span><b class="'+(s.b.bal>0?'neg':'')+'">'+tka(s.b.bal)+'</b></div></div>'+
      (Math.abs(s.b.bal)>=1?shopSitesHTML(s.name):'')+
      '<div class="actions"><button type="button" class="btn primary small" data-spaynew="'+esc(s.name)+'">টাকা দিলাম লিখুন</button><button type="button" class="btn small" data-sopen="'+esc(s.name)+'">'+(open?'হিসাব লুকান':'হিসাব দেখুন')+'</button>'+
      (inList&&Math.abs(s.b.bal)<1&&!s.b.due&&!s.b.paid?'<button type="button" class="btn ghost small" data-sremove="'+esc(s.name)+'">তালিকা থেকে সরান</button>':'')+'</div>'+
      (open?stmtTable(shopStmtRows(S.shopStmt[s.name]),['ডিজেল নেওয়া (৳)','টাকা দিয়েছি (৳)'],'data-spay'):'')+'</article>';
  }).join('')+'</div>';
  return h+'<div class="actions"><button type="button" class="btn" data-act="add-shop">+ দোকান বা পাম্প যোগ করুন</button></div>';
}

/* ----- owner: sites ----- */
function periodBySite(){
  var m={};
  function g(k){return m[k]||(m[k]={h1:0,h2:0,deposit:0});}
  S.entries.forEach(function(e){if(!inPeriod(e))return;var x=g(e.site_id||'');if(e.veku==='v1')x.h1+=+e.hours||0;else x.h2+=+e.hours||0;x.deposit+=+e.deposit||0;});
  S.sitePays.forEach(function(p){if(!inPeriod(p))return;g(p.site_id).deposit+=+p.amount||0;});
  return m;
}
function pShort(){return S.fy?fyName(S.fy)+'ে':'';}
function siteBasis(s){
  if(s.bill_type==='contract')return +s.contract_amount>0?'চুক্তি '+tk(s.contract_amount):'চুক্তির টাকা দেওয়া নেই';
  return +s.rate>0?'প্রতি ঘণ্টা '+tk(s.rate):'ঘণ্টার রেট দেওয়া নেই';
}
function siteCardHTML(s,pm){
  var a=siteSum(s.id),p=pm[s.id]||{h1:0,h2:0},open=S.openSite===s.id,done=s.status==='done',priced=sitePriced(s);
  var info=[siteBasis(s),s.client,s.phone?bnPhone(s.phone):'',s.address].filter(Boolean).map(esc).join(' · ');
  var rec=siteReceived(s),due=siteDue(s),hand=a.deposit+sitePaysSum(s.id),extra=rec-hand,ex=S.brk&&S.brk.extra[s.id];
  var span=a.first?(sdate(a.first)+(a.last&&a.last!==a.first?' থেকে '+sdate(a.last):'')):'';
  var money=priced?'<dl class="facts">'+
      '<div><dt>'+(s.bill_type==='contract'?'চুক্তির টাকা':'বিল ('+q1(a.hours)+' ঘণ্টা)')+'</dt><dd>'+tk(siteGross(s))+'</dd></div>'+
      (+s.discount>0?'<div><dt>ছাড় দিয়েছেন</dt><dd>'+tk(s.discount)+'</dd></div>':'')+
      (extra>0.5?'<div><dt>হাতে পেয়েছেন</dt><dd>'+tk(hand)+'</dd></div>'+
        '<div><dt>ভেকুর খরচ দিয়েছে'+(ex?'<span class="by">'+[ex.repair?'মেরামত ও অন্যান্য '+tk(ex.repair):'',ex.driver?'ড্রাইভার '+tk(ex.driver):'',ex.shop?'ডিজেলের দোকান '+tk(ex.shop):''].filter(Boolean).join(' · ')+'</span>':'')+'</dt><dd>'+tk(extra)+'</dd></div>':
        '<div><dt>পেয়েছেন</dt><dd>'+tk(rec)+'</dd></div>')+'</dl>':
    '<p class="note">ঘণ্টার রেট বা চুক্তির টাকা দেওয়া নেই, তাই বিল আর বাকি হিসাব হচ্ছে না। এ পর্যন্ত পেয়েছেন '+tk(rec)+'। "বদলান" চেপে রেট দিন।</p>';
  var vh=[a.h1?esc(vName('v1'))+' '+q1(a.h1)+' ঘণ্টা':'',a.h2?esc(vName('v2'))+' '+q1(a.h2)+' ঘণ্টা':''].filter(Boolean).join(' · ');
  var work=[a.days?DIG(a.days)+' দিন কাজ':'',vh,span].filter(Boolean).join(' · ');
  var dr=Math.round(due);
  return '<article class="pcard'+(open?' wide':'')+'"><div class="phead"><b>'+esc(s.name)+'</b><span class="st '+(done?'plain':'on')+'">'+(done?'শেষ':'চলমান')+'</span></div>'+
    '<div class="dhead"><span class="hint">'+[info,work].filter(Boolean).join('<br>')+'</span>'+
      (priced?'<span class="dbal"><small>'+(dr>0?'বাকি':dr<0?'বেশি পেয়েছেন':'সব পেয়েছেন')+'</small><b class="'+(dr>0?'neg':dr<0?'pos':'')+'">'+(dr?tka(dr):'')+'</b></span>':'')+'</div>'+
    money+siteDriversHTML(s.id)+
    '<div class="actions"><button type="button" class="btn primary small" data-sitepay="'+esc(s.id)+'">টাকা পেলাম</button>'+
      '<button type="button" class="btn small" data-siteopen="'+esc(s.id)+'">'+(open?'হিসাব লুকান':'সব হিসাব দেখুন')+'</button><button type="button" class="btn ghost small" data-siteedit="'+esc(s.id)+'">বদলান</button></div>'+
    (open?siteStmtHTML(s):'')+
  '</article>';
}
function sitePaysSum(id){return sum(S.sitePays.filter(function(p){return p.site_id===id;}),function(p){return p.amount;});}
function siteDriversHTML(id){
  var w=(S.brk&&S.brk.work[id])||[],m={},order=[];
  function g(k){if(!m[k]){m[k]={driver_id:k,hours:0,bill:0,paid:0};order.push(k);}return m[k];}
  w.forEach(function(x){var r=g(x.driver_id);r.hours+=x.hours;r.bill+=x.amount;});
  Object.keys(S.dpaid).forEach(function(d){var a=S.dpaid[d][id];if(a)g(d).paid+=a;});
  if(!order.length)return '';
  var L=order.map(function(k){return m[k];}).sort(function(a,b){return b.hours-a.hours;});
  var rows=L.map(function(r){return [esc(driverName(r.driver_id))+(r.hours?'<small class="wsub">'+q1(r.hours)+' ঘণ্টা</small>':''),r.bill?tk(r.bill):'—',r.paid?tk(r.paid):'—',leftCell(r.bill-r.paid)];});
  var tb=sum(L,function(r){return r.bill;}),tp=sum(L,function(r){return r.paid;});
  return wtableHTML('এই সাইটে ড্রাইভারের হিসাব',['ড্রাইভার','বিল','নিয়েছে','বাকি'],rows,L.length>1?['মোট',tk(tb),tk(tp),leftCell(tb-tp)]:null);
}
var XLABEL={repair:function(r){return 'ভেকুর খরচ: '+esc(r.description||'')+' ('+esc(vName(r.veku))+')';},driver:function(r){return esc(driverName(r.driver_id))+'-কে টাকা দিয়েছে';},shop:function(r){return esc(r.shop)+'-কে ডিজেলের টাকা দিয়েছে';}};
function siteRows(s){
  var rows=S.siteStmt[s.id];if(!rows)return null;
  return rows.map(function(r){return {k:'e',r:r,date:r.date,created_at:r.created_at};})
    .concat(S.sitePays.filter(function(p){return p.site_id===s.id;}).map(function(p){return {k:'p',r:p,date:p.date,created_at:p.created_at};}))
    .concat((S.siteExtra[s.id]||[]).map(function(x){return {k:'x',t:x.t,r:x.r,date:x.r.date,created_at:x.r.created_at};}))
    .sort(byDate);
}
function siteStmtHTML(s){
  var all=siteRows(s);
  if(!all)return '<p class="muted">লোড হচ্ছে…</p>';
  if(!all.length)return '<p class="muted">এই সাইটে এখনও কোনো হিসাব লেখা হয়নি।</p>';
  var T={h:0,d:0};
  var body=all.map(function(x){var r=x.r;
    if(x.k==='p'){T.d+=+r.amount||0;return '<tr class="click" tabindex="0" data-spx="'+esc(r.id)+'"><td class="sd">'+sdate(r.date)+'</td><td colspan="2">টাকা পেলাম'+(r.note?' · '+esc(r.note):'')+'</td><td class="n">'+amt(r.amount)+'</td></tr>';}
    if(x.k==='x'){T.d+=+r.amount||0;return '<tr class="click" tabindex="0" data-sx="'+x.t+'|'+esc(r.id)+'"><td class="sd">'+sdate(r.date)+'</td><td colspan="2"><span class="paidby">'+XLABEL[x.t](r)+'</span></td><td class="n">'+amt(r.amount)+'</td></tr>';}
    T.h+=+r.hours||0;T.d+=+r.deposit||0;
    return '<tr class="click" tabindex="0" data-sentry="'+esc(r.id)+'"><td class="sd">'+sdate(r.date)+'</td><td>'+plate(r.veku)+(r.driver_id?' '+esc(driverName(r.driver_id)):'')+'</td><td class="n">'+(+r.hours?q1(r.hours):'—')+'</td><td class="n">'+(+r.deposit?amt(r.deposit):'—')+'</td></tr>';}).join('');
  return '<div class="tbl-wrap"><table class="khata stmt"><thead><tr><th>তারিখ</th><th>ভেকু · ড্রাইভার</th><th class="n">ঘণ্টা</th><th class="n">পেয়েছেন (৳)</th></tr></thead><tbody>'+body+
    '</tbody><tfoot><tr><td>মোট</td><td></td><td class="n">'+q1(T.h)+'</td><td class="n">'+amt(T.d)+'</td></tr></tfoot></table></div>'+
    '<div class="below"><p class="hint">কোনো সারিতে চাপ দিলে সেটি বদলানো যাবে।</p><button type="button" class="btn small" data-sitecsv="'+esc(s.id)+'">Excel-এর জন্য ফাইল নামান (CSV)</button></div>';
}
async function loadSiteStmt(id){
  try{
    var r=await Promise.all([fetchAll(function(){return sb.from('entries').select('*').eq('site_id',id).order('date').order('created_at');}),
      q(sb.from('repairs').select('*').eq('paid_site_id',id)),q(sb.from('driver_payments').select('*').eq('paid_site_id',id)),q(sb.from('shop_payments').select('*').eq('paid_site_id',id))]);
    S.siteExtra[id]=[].concat((r[1]||[]).map(function(x){return {t:'repair',r:x};}),(r[2]||[]).map(function(x){return {t:'driver',r:x};}),(r[3]||[]).map(function(x){return {t:'shop',r:x};}));
    S.siteStmt[id]=r[0];
  }catch(e){S.siteStmt[id]=[];S.siteExtra[id]=[];toast(errText(e));}
  render();
}
function sitesHTML(){
  var pm=periodBySite();
  var h='';
  var un=pm['']||null;
  if(un&&(un.h1+un.h2)>0)h+='<p class="note">'+(pShort()?pShort()+' ':'')+q1(un.h1+un.h2)+' ঘণ্টার কাজে কোনো সাইট বাছাই করা নেই। দৈনিক খাতায় সেই সারিতে চাপ দিয়ে সাইট বেছে দিন।</p>';
  var act=S.sites.filter(function(s){return s.status!=='done';}).sort(function(a,b){var x=siteSum(a.id).last||a.created_at,y=siteSum(b.id).last||b.created_at;return x<y?1:x>y?-1:0;});
  if(!S.sites.length){
    return h+'<section class="empty">'+EXC+'<h2>এখনও কোনো সাইট যোগ করা হয়নি</h2><p>যেখানে ভেকু কাজ করছে, সেই সাইটের নাম যোগ করুন। ঘণ্টা হিসাবে হলে রেট, চুক্তিতে হলে চুক্তির টাকা দিন।</p><div class="actions"><button type="button" class="btn primary" data-act="add-site">সাইট যোগ করুন</button></div></section>';
  }
  h+=act.length?'<div class="plist">'+act.map(function(s){return siteCardHTML(s,pm);}).join('')+'</div>':'<p class="muted">এখন কোনো চলমান সাইট নেই।</p>';
  h+='<div class="actions"><button type="button" class="btn" data-act="add-site">+ নতুন সাইট যোগ করুন</button></div>';
  var done=S.sites.filter(function(s){return s.status==='done';});
  if(done.length)h+='<section class="panel"><div class="panel-head"><h2>শেষ হওয়া সাইট</h2></div><div class="plist">'+done.map(function(s){return siteCardHTML(s,pm);}).join('')+'</div></section>';
  return h;
}
function downloadSiteCSV(id){
  var s=siteBy(id),all=siteRows(s||{id:id})||[];if(!s)return;
  function qq(x){return '"'+String(x==null?'':x).replace(/"/g,'""')+'"';}
  var L=[[qq(s.name),qq(s.client||''),qq(s.phone||''),qq(siteBasis(s))],['তারিখ','বিবরণ','ঘণ্টা','রেট (৳)','পেয়েছেন (৳)','মন্তব্য'].map(qq)];
  var h=0,d=0;
  all.forEach(function(x){var r=x.r;
    if(x.k==='p'){d+=+r.amount||0;L.push([r.date,qq('টাকা পেলাম'),'','',+r.amount||0,qq(r.note)]);return;}
    if(x.k==='x'){d+=+r.amount||0;L.push([r.date,qq(XLABEL[x.t](r).replace(/&amp;/g,'&')),'','',+r.amount||0,qq(r.note||r.remarks||'')]);return;}
    h+=+r.hours||0;d+=+r.deposit||0;L.push([r.date,qq(vName(r.veku)+(r.driver_id?' · '+driverName(r.driver_id):'')),+r.hours||0,s.bill_type==='contract'?'':entryRate(r,s),+r.deposit||0,qq(r.remarks)]);});
  L.push([qq('মোট'),'',h,'',d,'']);
  if(sitePriced(s)){
    L.push([qq(s.bill_type==='contract'?'চুক্তির টাকা':'বিল'),'','','',siteGross(s),'']);
    if(+s.discount>0)L.push([qq('ছাড়'),'','','',+s.discount,'']);
    L.push([qq('বাকি'),'','','',siteDue(s),'']);
  }
  saveFile('site-'+s.name.replace(/[^\wঀ-৿]+/g,'-')+'.csv','﻿'+L.map(function(l){return l.join(',');}).join('\r\n'));
}

/* ----- owner: cash & owners ----- */
function periodRange(){return S.fy?fyRange(S.fy):[null,null];}
function cashKey(){return S.fy?periodRange().join('_'):'all';}
function cashIn(c){return (+c.site_in||0)+(+c.owner_give||0);}
function cashOut(c){return (+c.diesel_cash||0)+(+c.shop_paid||0)+(+c.driver_paid||0)+(+c.repairs||0)+(+c.owner_take||0);}
async function loadCash(){
  var key=cashKey(),r=periodRange();
  try{var d=await q(sb.rpc('cash_book',{p_from:r[0],p_to:r[1]}));S.cash={key:key,all:d.all,period:d.period};}
  catch(e){S.cash={key:key,err:errText(e)};}
  render();
}
function ownerName(id){var o=S.settings.owners.filter(function(x){return x.id===id;})[0];return o?(o.name||'মালিক'):'মালিক';}
function ownerTxSum(id,from,to){var t=0,g=0;S.ownerTx.forEach(function(x){if(x.owner_id!==id)return;if(from&&x.date<from)return;if(to&&x.date>to)return;if(x.kind==='take')t+=+x.amount||0;else g+=+x.amount||0;});return {take:t,give:g};}
function fact(label,v,cls){return '<div><dt>'+label+'</dt><dd'+(cls?' class="'+cls+'"':'')+'>'+tk(v)+'</dd></div>';}
function cashHTML(){
  var c=S.cash&&S.cash.key===cashKey()?S.cash:null;
  var h='';
  if(!c)return h+'<p class="muted">লোড হচ্ছে…</p>';
  if(c.err)return h+'<p class="warn">'+esc(c.err)+'</p>';
  var bal=cashIn(c.all)-cashOut(c.all),p=c.period;
  h+='<section class="hero"><p class="eyebrow">'+(bal<0?'আজ পর্যন্ত সাইট থেকে পাওয়া টাকার চেয়ে বেশি খরচ হয়েছে':'আজ পর্যন্ত আপনার হাতে থাকার কথা')+'</p><p class="big '+(bal<0?'neg':'pos')+'">'+tka(bal)+'</p>'+
    (bal<0?'<p class="hint">খরচ আর মালিকদের নেওয়া টাকা সাইট থেকে পাওয়া টাকার চেয়ে '+tka(bal)+' বেশি। এই টাকা কেউ নিজের পকেট থেকে দিয়েছেন। সেটা নিচে "টাকা দিলেন" হিসেবে লিখে রাখুন।</p>':
      '<p class="hint">হাতের টাকা গুনে এর সঙ্গে মিলিয়ে দেখুন। না মিললে কোনো খরচ বা টাকা পাওয়া লেখা বাকি আছে।</p>')+'</section>';
  h+='<section class="panel"><div class="panel-head"><h2>'+pOf()+' টাকা আসা-যাওয়া</h2></div>'+
    '<dl class="facts">'+fact('সাইট থেকে পেয়েছেন',p.site_in,'pos')+fact('মালিকরা ব্যবসায় দিয়েছেন',p.owner_give,'pos')+'</dl>'+
    '<dl class="facts">'+fact('ডিজেল নগদে কেনা',p.diesel_cash)+fact('ডিজেলের দোকানে দিয়েছেন',p.shop_paid)+fact('ড্রাইভারকে দিয়েছেন',p.driver_paid)+fact('মেরামত ও অন্যান্য',p.repairs)+fact('মালিকরা নিয়েছেন',p.owner_take)+'</dl>'+
    '<dl class="facts"><div><dt><b>মোট এসেছে</b></dt><dd class="pos">'+tk(cashIn(p))+'</dd></div><div><dt><b>মোট গেছে</b></dt><dd>'+tk(cashOut(p))+'</dd></div></dl>'+
    (+p.site_direct>0?'<p class="hint paidby">এর বাইরে সাইট নিজে ভেকুর খরচ দিয়েছে '+tk(p.site_direct)+'। সেটা আপনার হাত দিয়ে যায়নি, তাই ক্যাশে ধরা হয়নি। সাইটের পাওনা থেকে কাটা হয়েছে।</p>':'')+'</section>';
  h+=ownersMoneyHTML()+seasonHTML(bal);
  return h;
}
function ownersMoneyHTML(){
  var h='<section class="panel"><div class="panel-head"><h2>মালিকদের নেওয়া-দেওয়া</h2><p class="hint">কোনো মালিক ব্যবসা থেকে টাকা নিলে বা ব্যবসায় টাকা দিলে এখানে লিখুন। আজ পর্যন্ত সব মিলিয়ে।</p></div><ul class="olist">';
  S.settings.owners.forEach(function(o){
    var x=ownerTxSum(o.id);
    h+='<li><span class="oname">'+esc(o.name||'মালিক')+'</span><span class="oamt">'+tk(x.take)+'</span>'+
      '<span class="odetail">নিয়েছেন '+tk(x.take)+(x.give?' · দিয়েছেন '+tk(x.give):'')+'</span>'+
      '<span class="odetail actions" style="margin-top:6px"><button type="button" class="btn small" data-otx="'+esc(o.id)+'" data-kind="take">টাকা নিলেন / দিলেন লিখুন</button></span></li>';
  });
  h+='</ul>';
  var recent=S.ownerTx.slice().sort(function(a,b){return -byDate(a,b);}).slice(0,15);
  if(recent.length)h+='<div class="tbl-wrap"><table class="khata stmt"><thead><tr><th>তারিখ</th><th>মালিক</th><th class="n">নিলেন (৳)</th><th class="n">দিলেন (৳)</th></tr></thead><tbody>'+
    recent.map(function(x){return '<tr class="click" tabindex="0" data-otxe="'+esc(x.id)+'"><td class="sd">'+sdate(x.date)+'</td><td>'+esc(ownerName(x.owner_id))+(x.note?'<span class="by">'+esc(x.note)+'</span>':'')+'</td><td class="n">'+(x.kind==='take'?amt(x.amount):'')+'</td><td class="n">'+(x.kind==='give'?amt(x.amount):'')+'</td></tr>';}).join('')+
    '</tbody></table></div><p class="hint">কোনো সারিতে চাপ দিলে বদলানো বা মুছে ফেলা যাবে।</p>';
  return h+'</section>';
}
function addDays(iso,n){var d=toDate(iso);d.setDate(d.getDate()+n);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());}
function seasonDefaults(){
  var from=S.settings.season_start;
  if(!from){var first=S.entries.slice().sort(byDate)[0];from=first?first.date:todayISO();}
  return [S.seasonFrom||from,S.seasonTo||todayISO()];
}
async function calcSeason(){
  var r=seasonDefaults(),from=r[0],to=r[1];
  if(from>to){toast('শুরুর তারিখ শেষের তারিখের আগে হতে হবে');return;}
  S.season={from:from,to:to,loading:true};render();
  try{
    var res=await Promise.all([
      fetchAll(function(){return sb.from('entries').select('*').gte('date',from).lte('date',to).order('date');}),
      fetchAll(function(){return sb.from('repairs').select('*').gte('date',from).lte('date',to).order('date');})]);
    var t={};VK.forEach(function(v){t[v]={income:0,fuel:0,driver:0,repair:0,hours:0};});
    res[0].forEach(function(e){var x=t[e.veku];if(!x)return;x.income+=entryIncome(e);x.fuel+=+e.fuel_cost||0;x.driver+=+e.driver_wage||0;x.hours+=+e.hours||0;});
    S.sitePays.forEach(function(p){if(p.date<from||p.date>to)return;VK.forEach(function(v){t[v].income+=unpricedPayShare(p,v);});});
    res[1].forEach(function(x){if(t[x.veku])t[x.veku].repair+=+x.amount||0;});
    VK.forEach(function(v){var x=t[v];x.cost=x.fuel+x.driver+x.repair;x.net=x.income-x.cost;});
    S.season={from:from,to:to,t:t};
  }catch(e){S.season=null;toast(errText(e));}
  render();
}
function seasonHTML(cashBal){
  var r=seasonDefaults();
  var h='<section class="panel"><div class="panel-head"><h2>সিজনের হিসাব ও মালিকদের ভাগ</h2><p class="hint">কাজ বা সিজন শেষে কে কত পাবেন। তারিখ বেছে "হিসাব করুন" চাপুন।</p></div>'+
    '<div class="grid2"><label class="field"><span>শুরু</span><input type="date" id="seaFrom" data-sea="from" value="'+esc(r[0])+'"></label><label class="field"><span>শেষ</span><input type="date" id="seaTo" data-sea="to" value="'+esc(r[1])+'"></label></div>'+
    '<div class="actions"><button type="button" class="btn primary" data-act="season-calc">হিসাব করুন</button></div>';
  var s=S.season;
  if(s&&s.loading)return h+'<p class="muted">হিসাব হচ্ছে…</p></section>';
  if(!s||!s.t||s.from!==r[0]||s.to!==r[1])return h+'</section>';
  var t=s.t,net=t.v1.net+t.v2.net;
  h+='<p class="eyebrow">'+DFY.format(toDate(s.from))+' থেকে '+DFY.format(toDate(s.to))+'</p>'+
    '<dl class="facts">'+VK.map(function(v){return '<div><dt>'+esc(vName(v))+' · আয় '+tk(t[v].income)+', খরচ '+tk(t[v].cost)+'</dt><dd class="'+(t[v].net<0?'neg':'pos')+'">'+(t[v].net<0?'লোকসান ':'লাভ ')+tka(t[v].net)+'</dd></div>';}).join('')+
    '<div><dt><b>মোট '+netWord(net)+'</b></dt><dd class="'+(net<0?'neg':'pos')+'"><b>'+tka(net)+'</b></dd></div></dl>';
  var rows='',totRemain=0;
  S.settings.owners.forEach(function(o){
    var share=t.v1.net*o.s1/100+t.v2.net*o.s2/100,x=ownerTxSum(o.id,s.from,s.to),taken=x.take-x.give,remain=share-taken;totRemain+=remain;
    rows+='<tr><td>'+esc(o.name||'মালিক')+'<span class="by">'+DIG(o.s1)+'% · '+DIG(o.s2)+'%</span></td><td class="n '+(share<0?'neg':'')+'">'+amt(Math.abs(share))+'</td><td class="n">'+amt(taken)+'</td><td class="n '+(remain<0?'neg':'pos')+'"><b>'+amt(Math.abs(remain))+'</b>'+(remain<0?'<span class="by">বেশি নিয়েছেন</span>':'')+'</td>'+
      '<td>'+(remain>0?'<button type="button" class="btn small" data-seapay="'+esc(o.id)+'" data-amt="'+Math.round(remain)+'">দিলাম</button>':'')+'</td></tr>';
  });
  h+='<div class="tbl-wrap"><table class="khata stmt"><thead><tr><th>মালিক</th><th class="n">ভাগ (৳)</th><th class="n">নিয়েছেন (৳)</th><th class="n">বাকি পাবেন (৳)</th><th></th></tr></thead><tbody>'+rows+'</tbody></table></div>'+
    '<p class="hint">"নিয়েছেন" মানে এই তারিখের মধ্যে লেখা "টাকা নিলেন" থেকে "টাকা দিলেন" বাদ দিয়ে। "দিলাম" চাপলে সেই মালিকের নামে টাকা নেওয়া লেখা হবে।</p>';
  var siteDueAll=sitesDueTotal(),shopDue=0,drvDue=0;
  shopNames().forEach(function(n){var b=shopBal(n).bal;if(b>0)shopDue+=b;});
  activeDrivers().forEach(function(d){var b=dBal(d.id).bal;if(b>0)drvDue+=b;});
  var after=cashBal+siteDueAll-shopDue-drvDue;
  h+='<dl class="facts">'+fact('এখন হাতে আছে',cashBal)+fact('সাইটগুলো থেকে আরও পাবেন',siteDueAll,'pos')+fact('দোকানে শোধ করতে হবে',shopDue)+fact('ড্রাইভারদের দিতে হবে',drvDue)+
    '<div><dt><b>সব আদায় আর শোধের পর হাতে থাকবে</b></dt><dd class="'+(after<0?'neg':'pos')+'"><b>'+tka(after)+'</b></dd></div>'+
    '<div><dt>মালিকদের মোট বাকি ভাগ</dt><dd>'+tka(totRemain)+'</dd></div></dl>'+
    '<p class="hint">মালিকদের ভাগ দেওয়ার আগে সাইটের বাকি টাকা আদায় হয়েছে কি না দেখে নিন। হাতে না থাকলে আদায় হওয়ার পর দিন।</p>'+
    '<div class="actions"><button type="button" class="btn ghost" data-act="season-close" id="seaClose">এই সিজন শেষ, পরের সিজন '+DFY.format(toDate(addDays(s.to,1)))+' থেকে</button></div>';
  return h+'</section>';
}

/* ----- owner: owners & settings ----- */
function ownersHTML(){
  if(!S.ownersDraft)S.ownersDraft=clone(S.settings);
  var d=S.ownersDraft;
  var h='<section class="panel"><div class="panel-head"><h2>ভেকুর নাম</h2><p class="hint">রেজিস্ট্রেশন নম্বর বা মডেল দিয়ে চিনতে চাইলে এখানে লিখুন। ড্রাইভাররাও এই নাম দেখবে।</p></div><div class="grid2">'+
    VK.map(function(v){return '<label class="field"><span>'+plate(v)+' নম্বর ভেকু</span><input type="text" id="vn-'+v+'" data-vn="'+v+'" value="'+esc(d.vekus[v].name)+'"></label>';}).join('')+'</div></section>';
  h+='<section class="panel"><div class="panel-head"><h2>মালিক ও অংশ</h2><p class="hint">প্রতিটি ভেকুতে কার কত শতাংশ অংশ। কেউ কোনো ভেকুর মালিক না হলে সেখানে ০ লিখুন।</p></div><div class="orows">'+
    d.owners.map(function(o,i){
      return '<div class="orow"><label class="field o-name"><span>মালিক '+DIG(i+1)+'-এর নাম</span><input type="text" id="o-name-'+i+'" data-i="'+i+'" data-k="name" value="'+esc(o.name)+'"></label>'+
        '<label class="field"><span>'+plate('v1')+' অংশ %</span><input type="text" class="num" inputmode="decimal" id="o-s1-'+i+'" data-i="'+i+'" data-k="s1" value="'+DIG(o.s1)+'"></label>'+
        '<label class="field"><span>'+plate('v2')+' অংশ %</span><input type="text" class="num" inputmode="decimal" id="o-s2-'+i+'" data-i="'+i+'" data-k="s2" value="'+DIG(o.s2)+'"></label>'+
        (d.owners.length>1?'<button type="button" class="icon-btn" data-rm="'+i+'" aria-label="'+esc(o.name||'এই মালিক')+' বাদ দিন">✕</button>':'<span></span>')+'</div>';
    }).join('')+'</div><div class="osum" id="osum">'+osumHTML()+'</div><div class="actions"><button type="button" class="btn small" data-act="add-owner">+ মালিক যোগ করুন</button></div></section>';
  h+='<section class="panel"><div class="panel-head"><h2>ডিজেলের দাম</h2><p class="hint">মেমোর টাকা না লেখা থাকলে লিটার অনুযায়ী এই দাম ধরে খরচ বসে যাবে। দাম বদলালে এখানে বদলে দিন।</p></div>'+
    '<label class="field" style="max-width:240px"><span>প্রতি লিটার (৳)</span><input type="text" class="num" inputmode="decimal" id="dieselRate" data-rate="1" value="'+(d.diesel_rate?DIG(d.diesel_rate):'')+'" placeholder="যেমন ১০৫"></label></section>';
  h+='<div class="actions"><button type="button" class="btn primary" data-act="save-owners" id="ownSave"'+(S.ownersDirty?'':' disabled')+'>সংরক্ষণ করুন</button><button type="button" class="btn ghost" data-act="reset-owners" id="ownReset"'+(S.ownersDirty?'':' disabled')+'>বাতিল</button></div>';
  var ph=S.user&&S.user.email?S.user.email.split('@')[0]:'';
  h+='<section class="panel"><div class="panel-head"><h2>আপনার অ্যাকাউন্ট</h2><p class="hint">লগইনের মোবাইল নম্বর: '+esc(bnPhone(ph))+'</p></div>'+
    '<div class="field"><span>সংখ্যা কীভাবে দেখাবে <em>শুধু এই ফোনে</em></span>'+digitsHTML()+'</div>'+(isStandalone()?'':'<p class="hint">ফোনে অ্যাপ হিসেবে রাখতে Chrome-এর মেনু (⋮) থেকে "Install app" বা "Add to Home screen" চাপুন।</p>')+'<div class="actions"><button type="button" class="btn" data-act="my-password">পাসওয়ার্ড বদলান</button><button type="button" class="btn ghost" data-act="logout">বের হন</button></div></section>';
  return h;
}
function osumHTML(){
  var d=S.ownersDraft||S.settings,s1=0,s2=0;d.owners.forEach(function(o){s1+=+o.s1||0;s2+=+o.s2||0;});
  function part(v,s){var ok=Math.abs(s-100)<0.01;return '<span>'+esc(d.vekus[v].name||vName(v))+': মোট <span class="'+(ok?'ok':'bad')+'">'+DIG(s)+'%'+(ok?' ✓':' (১০০% হওয়া দরকার)')+'</span></span>';}
  return part('v1',s1)+part('v2',s2);
}
function renderOwnersPanel(){$('#main').innerHTML=subnavHTML()+ownersHTML();S.shown='owners';}
function markOwnersDirty(){
  S.ownersDirty=true;
  var a=$('#ownSave'),b=$('#ownReset');if(a)a.disabled=false;if(b)b.disabled=false;
  var o=$('#osum');if(o)o.innerHTML=osumHTML();
}
async function saveSettings(s){
  var body={vekus:s.vekus,owners:s.owners,diesel_rate:+s.diesel_rate||0,shops:s.shops};
  await q(sb.from('settings').update(body).eq('id',1));
  body.season_start=S.settings.season_start;S.settings=normSettings(body);
}

/* ----- driver side ----- */
var STL={pending:'অপেক্ষায়',approved:'অনুমোদিত ✓',rejected:'নাকচ হয়েছে'};
function driverTopHTML(){
  var a=S.acct;if(!a)return '';
  var d=a.driver||{},earned=+a.earned||0,paid=+a.paid||0;
  var g=S.dwork?(S.dwork[d.id]||[]):null;
  return '<section class="panel"><div class="panel-head"><p class="dname">'+esc(d.name||'')+'</p><p class="eyebrow">আপনার টাকার হিসাব · আজ পর্যন্ত সব মিলিয়ে</p></div>'+
    payReceipt({hours:workHours(g,a.hours),groups:g,d:d,earned:earned,paid:paid,you:true})+
    dayBookHTML({rows:drvRowsStmt(a.statement),key:'me',you:true})+
    '<div class="field"><span>সংখ্যা কীভাবে দেখাবে</span>'+digitsHTML()+'</div>'+
    (d.active===false?'<p class="note">মালিক আপনাকে ড্রাইভারের তালিকা থেকে সরিয়েছেন, তাই নতুন হিসাব পাঠানো যাবে না।</p>':'')+
  '</section>';
}
function driverListHTML(){
  var a=S.acct;if(!a)return '';
  var h='<section class="panel"><div class="panel-head"><h2>আপনার পাঠানো হিসাব</h2><p class="hint">"অপেক্ষায়" থাকা হিসাবে চাপ দিলে বদলানো বা মুছে ফেলা যাবে। অনুমোদন হয়ে গেলে আর বদলানো যাবে না।</p></div>';
  if(!S.mine.length)h+='<p class="muted">এখনও কোনো হিসাব পাঠাননি। ওপরের ঘরগুলো পূরণ করে "পাঠিয়ে দিন" চাপুন।</p>';
  else h+='<ul class="dlist">'+S.mine.map(function(r){
    var st=r.status||'pending',ck=st==='pending'&&a.driver&&a.driver.active!==false;
    return '<li class="ditem'+(ck?' click':'')+'"'+(ck?' tabindex="0" data-mine="'+esc(r.id)+'"':'')+'>'+plate(r.veku)+
      '<div><div class="dd">'+fullDate(r.date)+'</div><div class="df">'+(siteName(r)?esc(siteName(r))+' · ':'')+q1(r.hours)+' ঘণ্টা'+(+r.litres>0?' · ডিজেল '+q1(r.litres)+' লিটার'+(+r.fuel_cost?' = '+tk(r.fuel_cost):'')+(r.fuel_src?' ('+esc(r.fuel_src)+')':''):'')+(r.remarks?' · '+esc(r.remarks):'')+'</div></div>'+
      '<span class="st '+st+'">'+(STL[st]||st)+'</span></li>';
  }).join('')+'</ul>';
  return h+'<button type="button" class="linkbtn" data-act="refresh">নতুন করে দেখুন</button></section>';
}
function drvVekuSeg(){
  $('#dVekuSeg').innerHTML=VK.map(function(x){return '<button type="button" class="'+x+'" data-dv="'+x+'" aria-pressed="'+(x===D.veku)+'">'+plate(x)+'<span>'+esc(vName(x))+'</span></button>';}).join('');
}
function dFuelCalc(){
  var l=num($('#dLitres').value),r=num($('#dRate').value),t=l>0&&r>0?Math.round(l*r):0;
  $('#dFuelAmt').value=t?String(t):'';
  $('#dFuelFx').textContent=l>0?(q1(l)+' লিটার × '+rateTk(r)):'লিটার লিখলে মোট টাকা নিজে বসে যাবে';
  $('#dFuelTotal').textContent=t?tk(t):'';
}
var MINS=[0,15,30,45];
function drvMinSeg(){$('#dMinSeg').innerHTML=MINS.map(function(m){return '<button type="button" data-min="'+m+'" aria-pressed="'+(m===D.min)+'">'+DIG(m)+'</button>';}).join('');drvHrSum();}
function drvHrSum(){
  var h=num($('#dHr').value),t=(h>0?h:0)+D.min/60;
  $('#dHrSum').innerHTML=t>0?'মোট <b>'+q1(t)+' ঘণ্টা</b>'+(D.min?' ('+DIG(Math.floor(h>0?h:0))+' ঘণ্টা '+DIG(D.min)+' মিনিট)':''):'';
}
function drvShopNames(){var L=(S.pub.shops||[]).slice();if(D.shop&&D.shop!=='__other'&&L.indexOf(D.shop)<0)L.push(D.shop);return L;}
function drvShopSeg(){
  $('#dShopSeg').innerHTML=drvShopNames().map(function(n){return '<button type="button" data-shop="'+esc(n)+'" aria-pressed="'+(n===D.shop)+'">'+esc(n)+'</button>';}).join('')+
    '<button type="button" data-shop="__other" aria-pressed="'+(D.shop==='__other')+'">অন্য দোকান</button>';
  $('#dSrcWrap').hidden=D.shop!=='__other';
}
function drvFuelUI(){
  document.querySelectorAll('#dFuelSeg [data-fuel]').forEach(function(b){b.setAttribute('aria-pressed',String((b.dataset.fuel==='1')===D.fuel));});
  $('#dFuelBox').hidden=!D.fuel;drvShopSeg();dFuelCalc();
}
function drvDayChips(){
  var v=$('#dDate').value,t=todayISO(),y=isoAdd(t,-1);
  document.querySelectorAll('#dDayChips [data-day]').forEach(function(b){b.setAttribute('aria-pressed',String(v===(b.dataset.day==='1'?y:t)));});
}
function isoAdd(iso,days){var d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+days);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
/* when he has sent nothing yet, start from the excavator and site of his last approved day */
function drvLastWork(){var st=(S.acct&&S.acct.statement)||[];for(var i=0;i<st.length;i++){if(st[i].kind==='earn')return st[i];}return null;}
function drvLastShop(){for(var i=0;i<S.mine.length;i++){if(S.mine[i].fuel_src)return S.mine[i].fuel_src;}return (S.pub.shops||[])[0]||'';}
function lastDRate(){
  for(var i=0;i<S.mine.length;i++){var m=S.mine[i];if(+m.litres>0&&+m.fuel_cost>0)return Math.round(m.fuel_cost/m.litres*100)/100;}
  return +S.pub.diesel_rate||0;
}
function resetDrv(rec){
  D.id=rec?rec.id:null;D.delArmed=false;
  var lw=drvLastWork();
  D.veku=rec?rec.veku:((S.mine[0]&&S.mine[0].veku)||(lw&&lw.veku)||D.veku||'v1');
  drvVekuSeg();
  var lastSid=rec?(rec.site_id||''):((S.mine[0]&&S.mine[0].site_id)||(lw&&lw.site_id)||'');
  fillDSite(lastSid&&siteBy(lastSid)?lastSid:'',rec&&!rec.site_id?(rec.site_name||''):'');
  $('#dDate').value=rec?rec.date:todayISO();drvDayChips();
  var hrs=rec?(+rec.hours||0):0,whole=Math.floor(hrs+1e-9),mins=Math.round((hrs-whole)*60/15)*15;
  if(mins===60){whole+=1;mins=0;}
  $('#dHr').value=rec&&hrs>0?shown(whole):'';D.min=mins;drvMinSeg();
  D.fuel=!!(rec&&+rec.litres>0);
  D.shop=rec&&rec.fuel_src?rec.fuel_src:drvLastShop();
  $('#dSrc').value=rec&&D.shop&&(S.pub.shops||[]).indexOf(D.shop)<0?D.shop:'';
  if(rec&&rec.fuel_src&&(S.pub.shops||[]).indexOf(rec.fuel_src)<0)D.shop='__other';
  $('#dLitres').value=rec&&+rec.litres>0?shown(rec.litres):'';
  var rr=rec&&+rec.litres>0&&+rec.fuel_cost>0?Math.round(rec.fuel_cost/rec.litres*100)/100:lastDRate();
  $('#dRate').value=rr?shown(rr):'';$('#dRateWrap').hidden=true;
  drvFuelUI();
  $('#dRemarks').value=rec?(rec.remarks||''):'';
  $('#drvTitle').textContent=rec?'পাঠানো হিসাব বদলান':'আজকের কাজ লিখুন';
  $('#dSave').textContent=rec?'বদলে পাঠান':'পাঠিয়ে দিন';
  var del=$('#dDel');del.hidden=!rec;del.textContent='মুছে ফেলুন';del.classList.remove('armed');
  $('#dCancel').hidden=!rec;$('#dEditActs').hidden=!rec;$('#dErr').hidden=true;
}
function fillDSite(sel,newName){
  var el=$('#dSiteSel');
  el.innerHTML='<option value="">— সাইট বাছুন —</option>'+S.pub.sites.map(function(x){return '<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>';}).join('')+'<option value="__new">তালিকায় নেই, নাম লিখব</option>';
  el.value=newName?'__new':(sel||'');
  $('#dSiteNew').value=newName||'';$('#dSiteNewWrap').hidden=el.value!=='__new';
}
function dErr(m){var e=$('#dErr');e.textContent=m;e.hidden=false;}
async function submitDrv(ev){
  ev.preventDefault();
  var date=$('#dDate').value;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return dErr('তারিখ দিন।');
  var hh=num($('#dHr').value),hours=Math.round(((hh>0?hh:0)+D.min/60)*100)/100;
  var litres=D.fuel?num($('#dLitres').value):0,fuel=0,src=D.shop==='__other'?$('#dSrc').value.trim():(D.shop||'');
  if(D.fuel&&!(litres>0))return dErr('কত লিটার ডিজেল নিয়েছেন লিখুন। ডিজেল না নিলে "না" চাপুন।');
  if(!(hours>0)&&!(litres>0))return dErr('কত ঘণ্টা চালিয়েছেন লিখুন।');
  if(litres>0&&!src)return dErr('কোন দোকান বা পাম্প থেকে ডিজেল নিয়েছেন বাছুন।');
  fuel=litres>0?num($('#dFuelAmt').value):0;
  if(litres>0&&!(fuel>0)){$('#dRateWrap').hidden=false;return dErr('ডিজেলের দর দিন, তাহলে মোট টাকা বসে যাবে।');}
  var dsel=$('#dSiteSel').value,dnew=$('#dSiteNew').value.trim();
  if(dsel==='__new'&&!dnew)return dErr('সাইটের নাম লিখুন।');
  if(hours>0&&!dsel)return dErr('কোন সাইটে কাজ করেছেন বাছুন। তালিকায় না থাকলে "তালিকায় নেই" বেছে নাম লিখুন।');
  var data={veku:D.veku,date:date,site_id:dsel&&dsel!=='__new'?dsel:null,site_name:dsel==='__new'?dnew:'',hours:hours,litres:litres,fuel_cost:fuel,fuel_src:litres>0?src:'',fuel_pay:'',remarks:$('#dRemarks').value.trim()};
  var b=$('#dSave'),wasEdit=!!D.id;b.disabled=true;b.textContent='পাঠানো হচ্ছে…';
  try{
    if(D.id){
      var rows=await q(sb.from('submissions').update(data).eq('id',D.id).select('id'));
      if(!rows||!rows.length){resetDrv(null);await loadDriver();render();return dErr('এই হিসাব মালিক এরই মধ্যে দেখে ফেলেছেন, তাই আর বদলানো যাবে না।');}
    }else{
      await q(sb.from('submissions').insert(data));
    }
    resetDrv(null);
    toast(wasEdit?'বদলানো হিসাব পাঠানো হয়েছে':'হিসাব পাঠানো হয়েছে। মালিক দেখে অনুমোদন করবেন।');
    await loadDriver();render();
  }catch(e){dErr(errText(e));}
  finally{b.disabled=false;b.textContent=D.id?'বদলে পাঠান':'পাঠিয়ে দিন';}
}

/* ---------- toast ---------- */
var toastT=null;
function toast(msg){var t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(function(){t.hidden=true;},2800);}

/* ---------- owner entry sheet ---------- */
var F={type:'entry',id:null,veku:'v1',kind:'মেরামত',pay:'',fuelTouched:false,wageTouched:false,delArmed:false,siteLock:false,siteTouched:false,approve:null};
var sheet=$('#sheet');
function setType(t){
  F.type=t;
  document.querySelectorAll('#typeSeg button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.type===t));});
  document.querySelectorAll('#sheetForm [data-group]').forEach(function(el){el.hidden=el.dataset.group!==t;});
}
function setVeku(v){
  F.veku=v;
  $('#vekuSeg').innerHTML=VK.map(function(x){return '<button type="button" class="'+x+'" data-sv="'+x+'" aria-pressed="'+(x===v)+'">'+plate(x)+'<span>'+esc(vName(x))+'</span></button>';}).join('');
  if(!F.siteLock&&!F.siteTouched)fillSiteSel(lastSiteId(v),'');
}
function fillSiteSel(sel,newName){
  var el=$('#fSiteSel'),list=activeSites().slice().sort(function(a,b){return a.name.localeCompare(b.name,'bn');}),cur=sel?siteBy(sel):null;
  el.innerHTML='<option value="">— সাইট বাছুন —</option>'+list.map(function(x){return '<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>';}).join('')+
    (cur&&cur.status==='done'?'<option value="'+esc(cur.id)+'">'+esc(cur.name)+' (শেষ)</option>':'')+'<option value="__new">+ নতুন সাইট</option>';
  el.value=newName?'__new':(cur?cur.id:'');
  $('#fSiteNew').value=newName||'';$('#fSiteNewWrap').hidden=el.value!=='__new';
}
/* guess the kind of an excavator cost from what was written */
function guessKind(t){
  t=String(t||'');if(!t.trim())return '';
  if(/মেরামত|বানানো|মিস্ত্রি|মিস্ত্রী|ওয়েল্ডিং|ঝালাই/.test(t))return 'মেরামত';
  if(/মবিল|মোবিল|ফিল্টার|গিরিজ|গ্রিজ|গ্রীজ|হাইড্র|তেল|পার্টস|বেয়ারিং|বিয়ারিং|ব্যাটারি|টার্মিনাল|বোল্ট|পাইপ|হোস|বেল্ট|জুট|কালা|দাঁত|যন্ত্রাংশ/.test(t))return 'যন্ত্রাংশ';
  if(/হেলপার|সার্ভিস|সেলফ|পাম্প/.test(t))return 'মেরামত';
  if(/ভাড়া|অটো|ডকেট|খাবার|নাস্তা|ব্রাশ|ফাউন্ডার/.test(t))return 'অন্যান্য';
  return '';
}
function setKind(k){F.kind=k;document.querySelectorAll('#kindSeg button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.kind===k));});}
function setFPay(p){F.pay=p;document.querySelectorAll('#fPaySeg button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.pay===p));});}
function autoFuel(){var r=S.settings.diesel_rate;if(r&&!F.fuelTouched){var l=num($('#fLitres').value);$('#fFuel').value=l?shown(Math.round(l*r)):'';}}
function autoWage(){
  var id=$('#fDrvSel').value,d=driverBy(id);
  $('#wageHint').textContent=d?wageText(d):'';
  if(F.wagePH!=null&&d&&d.rate_type==='hour'&&Math.round(F.wagePH)!==Math.round(+d.rate))$('#wageHint').textContent='এই দিনের হার ঘণ্টায় '+tk(Math.round(F.wagePH))+' (এখনকার হার '+tk(d.rate)+')';
  if(F.wageTouched)return;
  var h=num($('#fHours').value);
  var w=F.wagePH!=null?Math.round(h*F.wagePH):wageFor(id,h);
  if(w!=null)$('#fDriver').value=shown(w);
}
function fuelHint(){var r=S.settings.diesel_rate;$('#fuelHint').textContent=r?('মেমোর টাকা না থাকলে লিটার × ৳'+NF2.format(r)+' ধরা হবে'):'মেমোর টাকা লিখুন';}
function fillDrvSel(sel){
  var list=activeDrivers(),d=sel?driverBy(sel):null;
  var opts='<option value="">— বাছুন —</option>'+list.map(function(x){return '<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>';}).join('');
  if(d&&d.active===false)opts+='<option value="'+esc(d.id)+'">'+esc(d.name)+' (সরানো)</option>';
  $('#fDrvSel').innerHTML=opts;$('#fDrvSel').value=d?d.id:'';
}
function defaultDate(){return todayISO();}
function openSheet(type,rec,ap,opts){
  opts=opts||{};
  F.approve=ap||null;F.rec=rec||null;
  if(ap){type='entry';rec=null;}
  F.id=rec?rec.id:null;F.delArmed=false;
  setType(type);
  $('#typeSeg').hidden=!!(rec||ap||opts.lockType);
  $('#sheetTitle').textContent=ap?'দেখে কনফার্ম করুন':rec?(type==='entry'?'দৈনিক হিসাব বদলান':'খরচ বদলান'):(opts.lockType||S.tab==='repair'?(type==='repair'?'ভেকুর খরচ লিখুন':'দৈনিক কাজ লিখুন'):'নতুন হিসাব লিখুন');
  var fl=$('#fromLine');fl.hidden=!ap;fl.textContent=ap?('পাঠিয়েছেন: '+driverName(ap.driver_id)+(ap.remarks?' · "'+ap.remarks+'"':'')):'';
  var src=ap||rec;
  F.siteLock=!!(rec||ap||opts.siteId);F.siteTouched=false;
  setVeku(src?src.veku:S.veku);
  $('#fDate').value=src?src.date:defaultDate();
  if(rec)fillSiteSel(rec.site_id||'',rec.site_id?'':(rec.site||''));
  else if(ap){var mt=ap.site_id?null:siteByName(ap.site_name);fillSiteSel(ap.site_id||(mt?mt.id:''),ap.site_id||mt?'':(ap.site_name||''));}
  else if(opts.siteId)fillSiteSel(opts.siteId,'');
  else fillSiteSel(lastSiteId(F.veku),'');
  var isE=type==='entry';
  $('#fHours').value=src&&isE?shown(src.hours):'';
  $('#fLitres').value=src&&isE?shown(src.litres):'';
  $('#fFuel').value=src&&isE?shown(src.fuel_cost):'';
  $('#fSrc').value=src&&isE?(src.fuel_src||''):'';
  setFPay(rec&&isE&&rec.fuel_pay?rec.fuel_pay:'cash');
  $('#fDrvPaid').value='';$('#fDrvPaidWrap').hidden=!!rec;
  $('#fDeposit').value=rec&&isE?shown(rec.deposit):'';
  $('#fDeposit').classList.toggle('key',!!ap);
  fillDrvSel(ap?ap.driver_id:rec?(rec.driver_id||''):lastDriverFor(F.veku));
  $('#fDriver').value=rec&&isE?shown(rec.driver_wage):'';
  F.fuelTouched=!!rec||!!(ap&&+ap.fuel_cost>0);
  var rd=rec&&isE&&rec.driver_id?driverBy(rec.driver_id):null;
  F.wagePH=rd&&rd.rate_type==='hour'&&+rec.hours>0&&+rec.driver_wage>0?(+rec.driver_wage)/(+rec.hours):null;
  F.wageTouched=!!rec&&F.wagePH==null;
  $('#fDesc').value=rec&&!isE?(rec.description||''):'';
  $('#fAmount').value=rec&&!isE?shown(rec.amount):'';
  setKind(rec&&!isE?(rec.kind||'অন্যান্য'):'মেরামত');F.kindTouched=!!rec;
  F.payer=rec&&!isE?(rec.paid_site_id||''):(payerDefault('repair')||repairSiteDefault());
  $('#fPayerWrap').innerHTML=payerHTML(F.payer,'data-fpayer');
  $('#fRemarks').value=src?(src.remarks||''):'';
  fuelHint();autoFuel();autoWage();
  var del=$('#delBtn');del.hidden=!(rec||ap);del.textContent=ap?'নাকচ করুন':'মুছে ফেলুন';del.classList.remove('armed');
  $('#formErr').hidden=true;
  var sb_=$('#saveBtn');sb_.disabled=false;sb_.textContent=ap?'কনফার্ম':'সংরক্ষণ করুন';
  try{sheet.showModal();}catch(e){sheet.setAttribute('open','');}
  if(ap)setTimeout(function(){try{$('#fDeposit').focus();}catch(e){}},60);
}
function closeSheet(){try{sheet.close();}catch(e){sheet.removeAttribute('open');}}
function showErr(m){var e=$('#formErr');e.textContent=m;e.hidden=false;}
async function addShopIfNew(name){
  if(!name||S.settings.shops.indexOf(name)>=0)return;
  var s=clone(S.settings);s.shops.push(name);try{await saveSettings(s);}catch(e){}
}
async function submitSheet(ev){
  ev.preventDefault();
  var date=$('#fDate').value;
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return showErr('তারিখ দিন।');
  var data,col,ap=F.approve,drvPaid=0,onlyPay=false;
  if(F.type==='entry'){
    data={veku:F.veku,date:date,site:'',site_id:null,hours:num($('#fHours').value),litres:num($('#fLitres').value),fuel_cost:num($('#fFuel').value),fuel_src:$('#fSrc').value.trim(),fuel_pay:F.pay,
      deposit:num($('#fDeposit').value),driver_wage:num($('#fDriver').value),driver_id:$('#fDrvSel').value||null,remarks:$('#fRemarks').value.trim()};
    drvPaid=F.id?0:num($('#fDrvPaid').value);
    if(drvPaid>0&&!data.driver_id)return showErr('কোন ড্রাইভারকে টাকা দিলেন, বেছে নিন।');
    onlyPay=!ap&&drvPaid>0&&!(data.hours||data.litres||data.fuel_cost||data.deposit||data.driver_wage);
    if(!onlyPay&&!(data.hours||data.litres||data.fuel_cost||data.deposit||data.driver_wage))return showErr('অন্তত একটি ঘর পূরণ করুন: ঘণ্টা, ডিজেল, সাইট থেকে পাওয়া টাকা বা ড্রাইভারকে দেওয়া টাকা।');
    if(!(data.fuel_cost>0)&&!(data.litres>0))data.fuel_pay='';else if(!data.fuel_pay)data.fuel_pay='cash';
    if(data.fuel_pay==='due'&&!data.fuel_src)return showErr('কোন দোকান থেকে বাকিতে ডিজেল নেওয়া হয়েছে লিখুন।');
    if(data.fuel_pay==='due'&&!(data.fuel_cost>0))return showErr('বাকিতে নেওয়া ডিজেলের টাকা লিখুন, তা না হলে দোকানের বাকি হিসাব হবে না।');
    if(data.driver_wage>0&&!data.driver_id)return showErr('মজুরি কোন ড্রাইভারের, বেছে নিন। তালিকায় না থাকলে "ড্রাইভার" পাতায় আগে যোগ করুন।');
    var siteSel=$('#fSiteSel').value,newSite='';
    if(siteSel==='__new'){newSite=$('#fSiteNew').value.trim();if(!newSite)return showErr('নতুন সাইটের নাম লিখুন, অথবা তালিকা থেকে সাইট বাছুন।');var ex=siteByName(newSite);if(ex){data.site_id=ex.id;data.site=ex.name;newSite='';}else data.site=newSite;}
    else if(siteSel){data.site_id=siteSel;data.site=(siteBy(siteSel)||{}).name||'';}
    col='entries';
  }else{
    data={veku:F.veku,date:date,kind:F.kind,description:$('#fDesc').value.trim(),amount:num($('#fAmount').value),remarks:$('#fRemarks').value.trim(),paid_site_id:F.payer||null};
    if(!data.description)return showErr('খরচের বিবরণ লিখুন, যেমন: হাইড্রোলিক পাইপ বদল।');
    if(!(data.amount>0))return showErr('কত টাকা খরচ হয়েছে লিখুন।');
    col='repairs';
  }
  var btn=$('#saveBtn'),label=btn.textContent;btn.disabled=true;btn.textContent='সংরক্ষণ হচ্ছে…';
  try{
    var created=false;
    if(col==='entries'&&newSite){var ns=await q(sb.from('sites').insert({name:newSite}).select('id').single());data.site_id=ns.id;created=true;}
    if(col==='entries'){var rs=data.site_id?siteBy(data.site_id):null,orec=F.rec;data.rate=(orec&&orec.site_id===data.site_id&&+orec.rate>0)?+orec.rate:(rs&&rs.bill_type!=='contract'?(+rs.rate||0):0);}
    if(ap)await q(sb.rpc('approve_submission',{p_id:ap.id,p_entry:data}));
    else if(onlyPay){}
    else if(F.id)await q(sb.from(col).update(data).eq('id',F.id));
    else await q(sb.from(col).insert(data));
    if(drvPaid>0)await q(sb.from('driver_payments').insert({driver_id:data.driver_id,date:date,amount:drvPaid,note:'',paid_site_id:null,site_id:data.site_id||null}));
    closeSheet();
    var y=+date.slice(0,4),m=+date.slice(5,7);
    S.veku=F.veku;
    if(col==='entries')S.bookSite[F.veku]=data.site_id||'';
    if(S.tab==='daily'&&col==='repairs')goTab('repair');
    if(S.tab==='repair'&&col==='entries')goTab('daily');
    toast(onlyPay?'ড্রাইভারকে '+tk(drvPaid)+' দেওয়া লেখা হয়েছে':(ap?'কনফার্ম হয়েছে, খাতায় উঠেছে':F.id?'হিসাব বদলানো হয়েছে':'হিসাব সংরক্ষিত হয়েছে')+(drvPaid>0&&!onlyPay?' · ড্রাইভারকে '+tk(drvPaid)+' দেওয়া লেখা হয়েছে':''));
    if(col==='entries')await addShopIfNew(data.fuel_src);
    if(col==='repairs'&&!F.id)payerRemember('repair',F.payer);
    var jobs=[reloadYear(),reloadBal()];if(created)jobs.push(reloadSites());if(ap)jobs.push(qPending().then(function(r){S.pending=r||[];}));
    await Promise.all(jobs);
    render();
  }catch(e){showErr(errText(e));}
  finally{btn.disabled=false;btn.textContent=label;}
}

/* ---------- mini sheet ---------- */
var M={mode:'',id:'',shop:'',wage:'hour',login:false,delArmed:false,delText:''};
var mini=$('#mini');
function wageSeg(w){
  return '<fieldset class="field"><legend>মজুরি কীভাবে</legend><div class="seg2" id="mWageSeg">'+
    [['hour','ঘণ্টা প্রতি'],['day','দিন প্রতি'],['manual','প্রতিবার লিখব']].map(function(x){return '<button type="button" data-w="'+x[0]+'" aria-pressed="'+(w===x[0])+'">'+x[1]+'</button>';}).join('')+'</div></fieldset>'+
    '<label class="field" id="mRateWrap"'+(w==='manual'?' hidden':'')+'><span id="mRateLbl">'+(w==='day'?'প্রতি দিন কত টাকা':'প্রতি ঘণ্টা কত টাকা')+'</span><input type="text" class="num" id="mRate" inputmode="decimal" autocomplete="off" placeholder="৳"></label>';
}
function pwField(id,label){return '<label class="field"><span>'+label+' <em>কমপক্ষে ৬ অক্ষর</em></span><span class="pw"><input type="text" id="'+id+'" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" data-genpw="'+id+'">বানিয়ে দিন</button></span></label>';}
function genPw(){var c='abcdefghjkmnpqrstuvwxyz23456789',s='';var a=new Uint32Array(8);try{crypto.getRandomValues(a);}catch(e){for(var i=0;i<8;i++)a[i]=Math.floor(Math.random()*1e9);}for(var j=0;j<8;j++)s+=c.charAt(a[j]%c.length);return s;}
function payFields(rec,date){
  return '<div class="grid2"><label class="field"><span>তারিখ</span><input type="date" id="mDate" value="'+esc(rec?rec.date:(date||todayISO()))+'"></label><label class="field"><span>কত টাকা</span><input type="text" class="num" id="mAmount" inputmode="decimal" autocomplete="off" placeholder="৳" value="'+esc(rec?shown(rec.amount):'')+'"></label></div>'+
    '<label class="field"><span>নোট <em>ইচ্ছা হলে</em></span><input type="text" id="mNote" autocomplete="off" value="'+esc(rec?rec.note||'':'')+'"></label>';
}
function openMini(mode,o){
  o=o||{};M={mode:mode,id:o.id||'',shop:o.shop||'',wage:'hour',login:false,delArmed:false,delText:''};
  var title='',body='',save='সংরক্ষণ করুন',del='';
  var d=o.driver||null;
  if(mode==='driver-new'){
    title='ড্রাইভার যোগ করুন';
    body='<label class="field"><span>নাম</span><input type="text" id="mName" autocomplete="off"></label>'+
      '<label class="field"><span>মোবাইল নম্বর</span><input type="tel" id="mPhone" inputmode="tel" autocomplete="off" placeholder="০১XXXXXXXXX"></label>'+
      wageSeg('hour')+
      '<label class="check"><input type="checkbox" id="mLogin"> <span>লগইন দিন: ড্রাইভার নিজের ফোন থেকে কাজের হিসাব পাঠাবে আর নিজের টাকার হিসাব দেখবে</span></label>'+
      '<div id="mPwWrap" hidden>'+pwField('mPass','পাসওয়ার্ড')+'</div>';
  }else if(mode==='driver-edit'){
    title='ড্রাইভারের তথ্য বদলান';M.wage=d.rate_type||'hour';
    body='<label class="field"><span>নাম</span><input type="text" id="mName" autocomplete="off" value="'+esc(d.name)+'"></label>'+
      '<label class="field"><span>মোবাইল নম্বর'+(d.user_id?' <em>লগইনের নম্বর, বদলানো যাবে না</em>':'')+'</span><input type="tel" id="mPhone" inputmode="tel" autocomplete="off" value="'+esc(d.phone||'')+'"'+(d.user_id?' disabled':'')+'></label>'+
      wageSeg(M.wage)+
      '<fieldset class="field sub"><legend>লগইন</legend>'+(d.user_id?
        '<p class="hint">এই ড্রাইভার '+esc(bnPhone(d.phone))+' নম্বর দিয়ে লগইন করে।</p><div class="actions"><button type="button" class="btn small" data-mgo="login-reset">নতুন পাসওয়ার্ড দিন</button><button type="button" class="btn ghost small" data-mgo="login-remove">লগইন বন্ধ করুন</button></div>':
        '<p class="hint">এখন লগইন নেই। লগইন দিলে ড্রাইভার নিজের ফোন থেকে হিসাব পাঠাতে পারবে।</p><div class="actions"><button type="button" class="btn small" data-mgo="login-give">লগইন দিন</button></div>')+'</fieldset>';
    del='তালিকা থেকে সরান';
  }else if(mode==='login-give'){
    title=d.name+'-কে লগইন দিন';save='লগইন দিন';
    body='<label class="field"><span>মোবাইল নম্বর</span><input type="tel" id="mPhone" inputmode="tel" autocomplete="off" value="'+esc(d.phone||'')+'"></label>'+pwField('mPass','পাসওয়ার্ড');
  }else if(mode==='login-reset'){
    title=d.name+'-এর নতুন পাসওয়ার্ড';save='পাসওয়ার্ড বদলান';
    body='<p class="from">মোবাইল: '+esc(bnPhone(d.phone))+'</p>'+pwField('mPass','নতুন পাসওয়ার্ড');
  }else if(mode==='login-remove'){
    title=d.name+'-এর লগইন বন্ধ করবেন?';save='লগইন বন্ধ করুন';
    body='<p>এরপর এই ড্রাইভার আর লগইন করতে পারবে না। তার আগের হিসাব আর টাকার হিসাব যেমন আছে তেমনই থাকবে। পরে আবার লগইন দেওয়া যাবে।</p>';
  }else if(mode==='login-done'){
    title='লগইন তৈরি হয়েছে';save='ঠিক আছে';
    body='<p>ড্রাইভারকে এই তিনটি জিনিস জানান:</p><div class="cred" id="credBox"><span>সাইট</span><b>'+esc(siteUrl())+'</b><span>মোবাইল নম্বর</span><b>'+esc(o.phone)+'</b><span>পাসওয়ার্ড</span><b>'+esc(o.password)+'</b></div>'+
      '<div class="actions"><button type="button" class="btn small" data-copycred="1">সব কপি করুন</button></div><p class="hint">পাসওয়ার্ডটি এখনই লিখে রাখুন বা পাঠিয়ে দিন। পরে আর দেখা যাবে না, তবে নতুন পাসওয়ার্ড দেওয়া যাবে।</p>';
    M.cred='সাইট: '+siteUrl()+'\nমোবাইল: '+o.phone+'\nপাসওয়ার্ড: '+o.password;
  }else if(mode==='pay-driver'){
    M.rec=o.rec||null;M.pick=!M.id;M.payer='';
    title=M.pick?'ড্রাইভারকে টাকা দিলাম':driverName(M.id)+'-কে টাকা দিলেন';
    body=(M.pick?pickHTML('কোন ড্রাইভারকে',activeDrivers().map(function(x){var b=dBal(x.id).bal;return [x.id,x.name+(b>0?' · পাবে '+tk(b):b<0?' · বেশি নিয়েছে '+tka(b):'')];})):
      '<p class="from">'+(dBal(M.id).bal<0?'এখন বেশি নিয়েছে: ':'এখন বাকি পাবে: ')+tka(dBal(M.id).bal)+'</p>')+payFields(o.rec,o.date)+
      acctSiteHTML(o.rec?(o.rec.site_id||''):(o.siteId||(M.pick?'':drvLastSite(M.id))),M.id)+'<p class="hint">এটা শুধু ড্রাইভারের হিসাবে সাইট আলাদা দেখানোর জন্য, খাতায় সাইটের পাতায় লেখার মতো। সাইটের পাওনা এতে কমে না। সাইট টাকা দিলে সেটা "সাইট থেকে পেলাম"-এ লিখুন।</p>';
    if(o.rec)del='মুছে ফেলুন';
  }else if(mode==='pay-shop'){
    M.rec=o.rec||null;M.pick=!M.shop;M.payer='';
    title=M.pick?'ডিজেলের দোকানে টাকা দিলাম':M.shop+'-কে টাকা দিলাম';
    body=(M.pick?pickHTML('কোন দোকান বা পাম্পে',shopNames().map(function(n){var b=shopBal(n).bal;return [n,n+(b>0?' · বাকি '+tk(b):'')];})):
      '<p class="from">এখন বাকি আছে: '+tk(shopBal(M.shop).bal)+'</p>')+payFields(o.rec)+(M.pick?'<div id="mShopSiteWrap"></div>':shopSiteHTML(o.rec?(o.rec.for_site_id||''):shopTopSite(M.shop),M.shop));
    if(o.rec)del='মুছে ফেলুন';
  }else if(mode==='shop-new'){
    title='দোকান বা পাম্প যোগ করুন';
    body='<label class="field"><span>দোকান বা পাম্পের নাম</span><input type="text" id="mName" autocomplete="off"></label>';
  }else if(mode==='site-new'||mode==='site-edit'){
    var st=o.site||{};M.site=o.site||null;M.sstatus=st.status||'active';M.btype=st.bill_type||'hour';
    title=mode==='site-new'?'নতুন সাইট যোগ করুন':'সাইটের তথ্য বদলান';
    body='<label class="field"><span>সাইটের নাম</span><input type="text" id="mName" autocomplete="off" placeholder="যেমন: রহমানের পুকুর খনন" value="'+esc(st.name||'')+'"></label>'+
      '<div class="grid2"><label class="field"><span>মালিকপক্ষ <em>ইচ্ছা হলে</em></span><input type="text" id="mClient" autocomplete="off" value="'+esc(st.client||'')+'"></label>'+
      '<label class="field"><span>ফোন <em>ইচ্ছা হলে</em></span><input type="tel" id="mPhone" inputmode="tel" autocomplete="off" value="'+esc(st.phone||'')+'"></label></div>'+
      '<label class="field"><span>ঠিকানা বা জায়গা <em>ইচ্ছা হলে</em></span><input type="text" id="mAddr" autocomplete="off" value="'+esc(st.address||'')+'"></label>'+
      '<fieldset class="field"><legend>কাজের হিসাব কীভাবে</legend><div class="seg2" id="mBillSeg"><button type="button" data-bt="hour" aria-pressed="'+(M.btype!=='contract')+'">ঘণ্টা হিসাবে</button><button type="button" data-bt="contract" aria-pressed="'+(M.btype==='contract')+'">চুক্তিতে (মোট টাকা)</button></div></fieldset>'+
      '<div id="mHourWrap"'+(M.btype==='contract'?' hidden':'')+' class="grp"><label class="field"><span>প্রতি ঘণ্টার রেট (৳)</span><input type="text" class="num" id="mRate" inputmode="decimal" autocomplete="off" placeholder="যেমন ১৬০০" value="'+esc(st.rate?shown(st.rate):'')+'"></label>'+
        (mode==='site-edit'&&+st.rate>0?'<label class="check"><input type="checkbox" id="mApplyOld"> <span>রেট বদলালে আগের কাজেও নতুন রেট ধরুন। টিক না দিলে আগের কাজ আগের রেটেই থাকবে।</span></label>':'')+'</div>'+
      '<label class="field" id="mContractWrap"'+(M.btype==='contract'?'':' hidden')+'><span>চুক্তির মোট টাকা (৳)</span><input type="text" class="num" id="mContract" inputmode="decimal" autocomplete="off" value="'+esc(st.contract_amount?shown(st.contract_amount):'')+'"></label>'+
      (mode==='site-edit'?'<label class="field"><span>ছাড় দিয়েছেন (৳) <em>শেষে কম নিলে</em></span><input type="text" class="num" id="mDisc" inputmode="decimal" autocomplete="off" value="'+esc(st.discount?shown(st.discount):'')+'"></label>'+
        '<fieldset class="field"><legend>কাজের অবস্থা</legend><div class="seg2" id="mStSeg"><button type="button" data-sst="active" aria-pressed="'+(M.sstatus!=='done')+'">চলমান</button><button type="button" data-sst="done" aria-pressed="'+(M.sstatus==='done')+'">শেষ হয়েছে</button></div><p class="hint">শেষ হওয়া সাইট হিসাব লেখার তালিকায় আর আসবে না, তবে তার হিসাব থেকে যাবে।</p></fieldset>':'')+
      '<label class="field"><span>নোট <em>ইচ্ছা হলে</em></span><input type="text" id="mNote" autocomplete="off" value="'+esc(st.notes||'')+'"></label>';
    if(mode==='site-edit'&&!siteSum(st.id).n)del='সাইট মুছে ফেলুন';
  }else if(mode==='site-pay'){
    var sp=o.site||null;M.site=sp;M.rec=o.rec||null;M.pick=!sp;
    title=sp?sp.name+' থেকে টাকা পেলাম':'সাইট থেকে টাকা পেলাম';
    body=(sp?(sitePriced(sp)?'<p class="from">এখন বাকি: '+tka(siteDue(sp))+'</p>':''):pickHTML('কোন সাইট থেকে',activeSites().map(function(x){return [x.id,x.name+(sitePriced(x)&&siteDue(x)>0?' · বাকি '+tk(siteDue(x)):'')];})))+
      payFields(o.rec)+'<p class="hint">টাকাটা আপনার হাতের ক্যাশে যোগ হবে, আর সাইটের বাকি কমবে।</p>';
    if(o.rec)del='মুছে ফেলুন';
  }else if(mode==='site-settle'){
    var ss=o.site;M.site=ss;var dd=siteDue(ss);
    title=ss.name+'-এর হিসাব মেটান';save='হিসাব মেটান';
    body='<dl class="facts">'+fact(ss.bill_type==='contract'?'চুক্তির টাকা':'বিল',siteGross(ss))+(+ss.discount>0?fact('আগে ছাড়',+ss.discount):'')+fact('পেয়েছেন',siteReceived(ss))+fact('বাকি',dd,'neg')+'</dl>'+
      '<label class="field"><span>কত টাকা ছাড় দিলেন (৳)</span><input type="text" class="num key" id="mAmount" inputmode="decimal" autocomplete="off" value="'+esc(shown(Math.round(dd)))+'"></label>'+
      '<label class="check"><input type="checkbox" id="mDone" checked> <span>সাইটের কাজ শেষ, তালিকা থেকে সরিয়ে রাখুন</span></label>'+
      '<p class="hint">বাকি টাকা আর পাবেন না, এমন হলে এখানে ছাড় লিখুন। ছাড় লাভ থেকে বাদ যাবে, আর সাইটের বাকি শূন্য হবে।</p>';
  }else if(mode==='owner-tx'){
    var ox=o.rec||null;M.rec=ox;M.okind=ox?ox.kind:(o.kind||'take');M.oid=ox?ox.owner_id:o.ownerId;
    title=ownerName(M.oid)+(ox?' · লেনদেন বদলান':'');
    body='<fieldset class="field"><legend>কী হলো</legend><div class="seg2" id="mOkSeg"><button type="button" data-okind="take" aria-pressed="'+(M.okind==='take')+'">ব্যবসা থেকে টাকা নিলেন</button><button type="button" data-okind="give" aria-pressed="'+(M.okind==='give')+'">ব্যবসায় টাকা দিলেন</button></div></fieldset>'+
      '<div class="grid2"><label class="field"><span>তারিখ</span><input type="date" id="mDate" value="'+esc(ox?ox.date:todayISO())+'"></label><label class="field"><span>কত টাকা</span><input type="text" class="num key" id="mAmount" inputmode="decimal" autocomplete="off" placeholder="৳" value="'+esc(ox?shown(ox.amount):(o.amount?shown(o.amount):''))+'"></label></div>'+
      '<label class="field"><span>নোট <em>ইচ্ছা হলে</em></span><input type="text" id="mNote" autocomplete="off" value="'+esc(ox?ox.note||'':(o.note||''))+'"></label>';
    if(ox)del='মুছে ফেলুন';
  }else if(mode==='my-password'){
    title='আপনার পাসওয়ার্ড বদলান';save='বদলান';
    body='<label class="field"><span>নতুন পাসওয়ার্ড <em>কমপক্ষে ৬ অক্ষর</em></span><span class="pw"><input type="password" id="mPass" autocomplete="new-password"><button type="button" data-pw="mPass">দেখুন</button></span></label>';
  }
  M.driver=d;
  $('#miniTitle').textContent=title;$('#miniBody').innerHTML=body;
  if(d&&$('#mRate'))$('#mRate').value=d.rate?shown(d.rate):'';
  var db_=$('#mDel');db_.hidden=!del;db_.textContent=del;db_.classList.remove('armed');M.delText=del;
  $('#mCancel').hidden=mode==='login-done';
  $('#mErr').hidden=true;var s=$('#mSave');s.disabled=false;s.textContent=save;
  if(!mini.open){try{mini.showModal();}catch(e){mini.setAttribute('open','');}}
}
function closeMini(){try{mini.close();}catch(e){mini.removeAttribute('open');}}
function mErr(t){var e=$('#mErr');e.textContent=t;e.hidden=false;}
function readWage(){
  var rate=num(($('#mRate')||{}).value);
  if(M.wage!=='manual'&&!(rate>0))return {err:M.wage==='hour'?'প্রতি ঘণ্টা কত টাকা মজুরি, লিখুন।':'প্রতি দিন কত টাকা মজুরি, লিখুন।'};
  return {rate_type:M.wage,rate:M.wage==='manual'?0:rate};
}
async function submitMini(ev){
  ev.preventDefault();
  var b=$('#mSave'),label=b.textContent,mode=M.mode;
  function busy(){b.disabled=true;b.textContent='অপেক্ষা করুন…';}
  try{
    if(mode==='login-done'){closeMini();return;}
    if(mode==='driver-new'||mode==='driver-edit'){
      var name=$('#mName').value.trim();if(!name)return mErr('ড্রাইভারের নাম লিখুন।');
      var w=readWage();if(w.err)return mErr(w.err);
      var phRaw=$('#mPhone').value.trim(),ph=normPhone(phRaw);
      if(mode==='driver-new'){
        var login=$('#mLogin').checked;
        if(login){
          if(!ph)return mErr('লগইনের জন্য ঠিক মোবাইল নম্বর দিন, যেমন ০১৭১২৩৪৫৬৭৮।');
          var pw=$('#mPass').value.trim();if(pw.length<6)return mErr('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।');
          busy();
          await fn({action:'create_login',name:name,phone:ph,password:pw,rate_type:w.rate_type,rate:w.rate});
          await reloadDrivers();render();
          openMini('login-done',{phone:bnPhone(ph),password:pw});return;
        }
        busy();
        await q(sb.from('drivers').insert({name:name,phone:ph||phRaw,rate_type:w.rate_type,rate:w.rate}));
        toast('ড্রাইভার যোগ হয়েছে');
      }else{
        busy();
        var upd={name:name,rate_type:w.rate_type,rate:w.rate};if(!M.driver.user_id)upd.phone=ph||phRaw;
        await q(sb.from('drivers').update(upd).eq('id',M.driver.id));
        toast('ড্রাইভারের তথ্য বদলানো হয়েছে');
      }
      await reloadDrivers();
    }else if(mode==='login-give'){
      var ph2=normPhone($('#mPhone').value);if(!ph2)return mErr('ঠিক মোবাইল নম্বর দিন, যেমন ০১৭১২৩৪৫৬৭৮।');
      var pw2=$('#mPass').value.trim();if(pw2.length<6)return mErr('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।');
      busy();
      await fn({action:'create_login',driver_id:M.driver.id,phone:ph2,password:pw2});
      await reloadDrivers();render();
      openMini('login-done',{phone:bnPhone(ph2),password:pw2});return;
    }else if(mode==='login-reset'){
      var pw3=$('#mPass').value.trim();if(pw3.length<6)return mErr('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।');
      busy();
      await fn({action:'set_password',driver_id:M.driver.id,password:pw3});
      openMini('login-done',{phone:bnPhone(M.driver.phone),password:pw3});return;
    }else if(mode==='login-remove'){
      busy();await fn({action:'remove_login',driver_id:M.driver.id});await reloadDrivers();toast('লগইন বন্ধ করা হয়েছে');
    }else if(mode==='pay-driver'||mode==='pay-shop'){
      var pk=M.pick?$('#mPick').value:'';
      if(M.pick&&!pk)return mErr(mode==='pay-driver'?'কোন ড্রাইভারকে দিলেন, বাছুন।':'কোন দোকান বা পাম্পে দিলেন, বাছুন।');
      var date=$('#mDate').value,amount=num($('#mAmount').value);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return mErr('তারিখ দিন।');
      if(!(amount>0))return mErr('কত টাকা, লিখুন।');
      var rec={date:date,amount:amount,note:$('#mNote').value.trim(),paid_site_id:null};
      if(mode==='pay-driver'){var sv=$('#mSite').value;if(!sv)return mErr('কোন সাইটের হিসাবে দিলেন, বাছুন।');rec.site_id=sv==='none'?null:sv;}
      if(mode==='pay-shop'){var fs=$('#mShopSite')&&$('#mShopSite').value;if(!fs)return mErr('কোন সাইটের ডিজেলের টাকা, বাছুন।');rec.for_site_id=fs;rec.paid_site_id=null;}
      busy();
      var table=mode==='pay-driver'?'driver_payments':'shop_payments';
      if(M.rec)await q(sb.from(table).update(rec).eq('id',M.rec.id));
      else{if(mode==='pay-driver')rec.driver_id=M.pick?pk:M.id;else rec.shop=M.pick?pk:M.shop;await q(sb.from(table).insert(rec));}
      await reloadBal();
      toast('সংরক্ষিত হয়েছে');
    }else if(mode==='shop-new'){
      var nm=$('#mName').value.trim();if(!nm)return mErr('দোকান বা পাম্পের নাম লিখুন।');
      if(shopNames().indexOf(nm)>=0)return mErr('এই নাম আগেই তালিকায় আছে।');
      busy();var s=clone(S.settings);s.shops.push(nm);await saveSettings(s);toast('তালিকায় যোগ হয়েছে');
    }else if(mode==='site-new'||mode==='site-edit'){
      var sn=$('#mName').value.trim();if(!sn)return mErr('সাইটের নাম লিখুন।');
      var dup=siteByName(sn);if(dup&&(!M.site||dup.id!==M.site.id))return mErr('এই নামে আগেই একটি সাইট আছে।');
      var old=M.site||{},bt=M.btype;
      var rec2={name:sn,client:$('#mClient').value.trim(),phone:$('#mPhone').value.trim(),address:$('#mAddr').value.trim(),notes:$('#mNote').value.trim(),bill_type:bt,
        rate:bt==='hour'?num($('#mRate').value):(+old.rate||0),contract_amount:bt==='contract'?num($('#mContract').value):(+old.contract_amount||0)};
      if(bt==='contract'&&!(rec2.contract_amount>0))return mErr('চুক্তির মোট টাকা লিখুন।');
      if(mode==='site-edit'){rec2.status=M.sstatus;rec2.discount=num($('#mDisc').value);}
      busy();
      if(mode==='site-new')await q(sb.from('sites').insert(rec2));
      else{
        var oldRate=+old.rate||0;
        if(bt==='hour'&&rec2.rate!==oldRate){
          var ap=$('#mApplyOld');
          if(ap&&ap.checked)await q(sb.from('entries').update({rate:rec2.rate}).eq('site_id',old.id));
          else if(oldRate>0)await q(sb.from('entries').update({rate:oldRate}).eq('site_id',old.id).eq('rate',0));
        }
        await q(sb.from('sites').update(rec2).eq('id',old.id));
      }
      await Promise.all([reloadSites(),reloadBal(),reloadYear()]);toast(mode==='site-new'?'সাইট যোগ হয়েছে':'সাইটের তথ্য বদলানো হয়েছে');
    }else if(mode==='site-pay'){
      if(M.pick){var psid=$('#mPick').value;if(!psid)return mErr('কোন সাইট থেকে পেলেন, বাছুন।');M.site=siteBy(psid);}
      var pd=$('#mDate').value,pa=num($('#mAmount').value);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(pd))return mErr('তারিখ দিন।');
      if(!(pa>0))return mErr('কত টাকা পেলেন, লিখুন।');
      busy();
      var pr={date:pd,amount:pa,note:$('#mNote').value.trim()};
      if(M.rec)await q(sb.from('site_payments').update(pr).eq('id',M.rec.id));else{pr.site_id=M.site.id;await q(sb.from('site_payments').insert(pr));}
      await Promise.all([reloadSitePays(),reloadBal()]);toast('টাকা পাওয়া লেখা হয়েছে');
    }else if(mode==='site-settle'){
      var da=num($('#mAmount').value);if(da<0)return mErr('ছাড়ের টাকা ঠিক নেই।');
      busy();
      var up={discount:(+M.site.discount||0)+da};if($('#mDone').checked)up.status='done';
      await q(sb.from('sites').update(up).eq('id',M.site.id));
      await Promise.all([reloadSites(),reloadBal()]);toast('হিসাব মেটানো হয়েছে');
    }else if(mode==='owner-tx'){
      var od=$('#mDate').value,oa=num($('#mAmount').value);
      if(!/^\d{4}-\d{2}-\d{2}$/.test(od))return mErr('তারিখ দিন।');
      if(!(oa>0))return mErr('কত টাকা, লিখুন।');
      busy();
      var orc={date:od,amount:oa,kind:M.okind,note:$('#mNote').value.trim()};
      if(M.rec)await q(sb.from('owner_tx').update(orc).eq('id',M.rec.id));else{orc.owner_id=M.oid;await q(sb.from('owner_tx').insert(orc));}
      await reloadOwnerTx();toast(M.okind==='take'?'টাকা নেওয়া লেখা হয়েছে':'টাকা দেওয়া লেখা হয়েছে');
    }else if(mode==='my-password'){
      var pw4=$('#mPass').value;if(pw4.length<6)return mErr('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।');
      busy();var r=await sb.auth.updateUser({password:pw4});if(r.error)throw r.error;toast('পাসওয়ার্ড বদলানো হয়েছে');
    }
    closeMini();render();
  }catch(e){mErr(e&&e.code&&FNERR[e.code]?FNERR[e.code]:(mode.indexOf('login')===0||mode==='driver-new'?fnErrText(e):errText(e)));}
  finally{b.disabled=false;if(M.mode===mode)b.textContent=label;}
}
async function delMini(){
  var b=$('#mDel');
  if(!M.delArmed){M.delArmed=true;b.textContent='নিশ্চিত? '+M.delText;b.classList.add('armed');setTimeout(function(){if(M.delArmed){M.delArmed=false;b.textContent=M.delText;b.classList.remove('armed');}},4000);return;}
  b.disabled=true;
  try{
    if(M.mode==='site-pay'){await q(sb.from('site_payments').delete().eq('id',M.rec.id));await Promise.all([reloadSitePays(),reloadBal()]);toast('মুছে ফেলা হয়েছে');}
    else if(M.mode==='owner-tx'){await q(sb.from('owner_tx').delete().eq('id',M.rec.id));await reloadOwnerTx();toast('মুছে ফেলা হয়েছে');}
    else if(M.mode==='site-edit'){await q(sb.from('sites').delete().eq('id',M.site.id));await reloadSites();if(S.openSite===M.site.id)S.openSite=null;toast('সাইট মুছে ফেলা হয়েছে');}
    else if(M.mode==='driver-edit'){await q(sb.from('drivers').update({active:false}).eq('id',M.driver.id));await reloadDrivers();toast('তালিকা থেকে সরানো হয়েছে');}
    else if(M.mode==='pay-driver'){await q(sb.from('driver_payments').delete().eq('id',M.rec.id));await reloadBal();toast('মুছে ফেলা হয়েছে');}
    else if(M.mode==='pay-shop'){await q(sb.from('shop_payments').delete().eq('id',M.rec.id));await reloadBal();toast('মুছে ফেলা হয়েছে');}
    closeMini();render();
  }catch(e){mErr(errText(e));}
  finally{b.disabled=false;}
}

/* ---------- CSV ---------- */
function downloadCSV(col){
  var v=S.veku,rows=col==='entries'?bookRows():repRows(),bs=col==='entries'?curBookSite():null,bsite=bs?siteBy(bs):null;
  function qq(s){return '"'+String(s==null?'':s).replace(/"/g,'""')+'"';}
  var L=[[qq(vName(v)),qq(col==='entries'?'ভেকুর দৈনিক হিসাব':'অন্যান্য ও মেরামত খরচ'),qq(col==='entries'?(bsite?bsite.name:'সাইট বাছাই করা নেই'):'')]];
  if(col==='entries'){
    L.push(['ক্রমিক নং','তারিখ','সাইট','সময় (ঘণ্টা)','ডিজেল (লিটার)','ডিজেলের খরচ (৳)','ডিজেল কোথা থেকে','নগদ/বাকি','জমার পরিমাণ (৳)','ভেকুর ড্রাইভার (৳)','ড্রাইভার','মন্তব্য'].map(qq));
    var t=[0,0,0,0,0];
    rows.forEach(function(r,i){L.push([i+1,r.date,qq(siteName(r)),+r.hours||0,+r.litres||0,+r.fuel_cost||0,qq(r.fuel_src),qq(PAYL[r.fuel_pay]||''),+r.deposit||0,+r.driver_wage||0,qq(r.driver_id?driverName(r.driver_id):''),qq(r.remarks)]);
      t[0]+=+r.hours||0;t[1]+=+r.litres||0;t[2]+=+r.fuel_cost||0;t[3]+=+r.deposit||0;t[4]+=+r.driver_wage||0;});
    L.push(['',qq('মোট'),'',t[0],t[1],t[2],'','',t[3],t[4],'','']);
  }else{
    L.push(['ক্রমিক নং','তারিখ','ধরন','খরচের বিবরণ','টাকা (৳)','কে দিল','মন্তব্য'].map(qq));
    var tot=0;rows.forEach(function(r,i){tot+=+r.amount||0;L.push([i+1,r.date,qq(r.kind),qq(r.description),+r.amount||0,qq(r.paid_site_id?((siteBy(r.paid_site_id)||{name:''}).name):'নিজে'),qq(r.remarks)]);});
    L.push(['',qq('মোট'),'','',tot,'','']);
  }
  var text='﻿'+L.map(function(l){return l.join(',');}).join('\r\n');
  saveFile((col==='entries'?'daily':'repair')+'-veku'+(v==='v1'?'1':'2')+(bsite?'-'+bsite.name.replace(/[^\wঀ-৿]+/g,'-'):'')+'.csv',text);
}
function saveFile(fname,text){
  try{
    var url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));
    var a=document.createElement('a');a.href=url;a.download=fname;document.body.appendChild(a);a.click();
    setTimeout(function(){URL.revokeObjectURL(url);a.remove();},1000);
  }catch(e){toast('ফাইল নামানো যায়নি');}
}

/* ---------- copy ---------- */
function copyText(txt,el){
  function sel(){if(!el)return;try{var r=document.createRange();r.selectNodeContents(el);var s=window.getSelection();s.removeAllRanges();s.addRange(r);toast('বেছে নেওয়া হয়েছে, কপি করুন');}catch(e){}}
  try{navigator.clipboard.writeText(txt).then(function(){toast('কপি হয়েছে');},sel);}catch(e){sel();}
}

/* ---------- events: auth ---------- */
document.addEventListener('click',function(e){var b=e.target.closest('[data-pw]');if(!b)return;var i=document.getElementById(b.dataset.pw);if(!i)return;var show=i.type==='password';i.type=show?'text':'password';b.textContent=show?'লুকান':'দেখুন';});
$('#loginForm').addEventListener('submit',async function(ev){
  ev.preventDefault();
  var err=$('#lErr');err.hidden=true;
  var ph=normPhone($('#lPhone').value),pw=$('#lPass').value;
  if(!ph){err.textContent='ঠিক মোবাইল নম্বর দিন, যেমন ০১৭১২৩৪৫৬৭৮।';err.hidden=false;return;}
  if(!pw){err.textContent='পাসওয়ার্ড দিন।';err.hidden=false;return;}
  var b=$('#lBtn');b.disabled=true;b.textContent='লগইন হচ্ছে…';
  try{
    var r=await withTimeout(sb.auth.signInWithPassword({email:phoneEmail(ph),password:pw}),20000);
    if(r.error){var m=String(r.error.message||'');err.textContent=/invalid|credentials/i.test(m)?'মোবাইল নম্বর বা পাসওয়ার্ড ভুল।':errText(r.error);err.hidden=false;return;}
    S.user=r.data.user;$('#lPass').value='';await enter();
  }catch(e2){err.textContent=errText(e2);err.hidden=false;}
  finally{b.disabled=false;b.textContent='লগইন';}
});
$('#setupForm').addEventListener('submit',async function(ev){
  ev.preventDefault();
  var err=$('#sErr');err.hidden=true;
  var name=$('#sName').value.trim(),ph=normPhone($('#sPhone').value),pw=$('#sPass').value,code=$('#sCode').value.trim();
  function bad(m){err.textContent=m;err.hidden=false;}
  if(!name)return bad('আপনার নাম লিখুন।');
  if(!ph)return bad('ঠিক মোবাইল নম্বর দিন, যেমন ০১৭১২৩৪৫৬৭৮।');
  if(pw.length<6)return bad('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।');
  if(!code)return bad('চালু করার কোড দিন।');
  var b=$('#sBtn');b.disabled=true;b.textContent='অপেক্ষা করুন…';
  try{
    await fn({action:'setup',name:name,phone:ph,password:pw,code:code});
    var r=await sb.auth.signInWithPassword({email:phoneEmail(ph),password:pw});
    if(r.error)throw r.error;
    S.user=r.data.user;S.needSetup=false;await enter();
    if(S.role==='owner'){goTab('owners');render();toast('অ্যাকাউন্ট খোলা হয়েছে। প্রথমে মালিকদের নাম আর অংশ ঠিক করুন।');}
  }catch(e2){if(e2&&e2.code==='owner_exists'){S.needSetup=false;render();}bad(fnErrText(e2));}
  finally{b.disabled=false;b.textContent='অ্যাকাউন্ট খুলুন';}
});
$('#drvLogout').addEventListener('click',logout);

/* ---------- events: owner ---------- */
$('#selYear').addEventListener('change',function(e){S.fy=e.target.value?+e.target.value:'';S.cash=null;render();});
$('#tabs').addEventListener('click',function(e){
  var b=e.target.closest('button[data-group]');if(!b)return;
  var g=b.dataset.group,t=g==='home'?'home':S.sub[g];
  switchTab(t);
  try{b.scrollIntoView({inline:'nearest',block:'nearest'});}catch(err){}
});
function switchTab(t){
  S.apVeku=null;
  if(S.tab==='owners'&&S.ownersDirty&&t!=='owners')toast('সেটিংস এখনও সংরক্ষণ হয়নি');
  goTab(t);if(S.tab==='owners'&&!S.ownersDirty)S.ownersDraft=null;
  render();window.scrollTo(0,0);
}
$('#fab').addEventListener('click',function(){var bs=S.tab==='daily'?curBookSite():null;openSheet(S.tab==='repair'?'repair':'entry',null,null,bs?{siteId:bs}:{});});
function rowOpen(tr){var col=tr.dataset.col,id=tr.dataset.id;var rec=S[col].filter(function(x){return x.id===id;})[0];if(rec)openSheet(col==='entries'?'entry':'repair',rec);}
function siteGo(id){goTab('sites');S.openSite=id;render();window.scrollTo(0,0);}
function sxOpen(tr){
  var p=tr.dataset.sx.split('|'),it=(S.siteExtra[S.openSite]||[]).filter(function(y){return y.t===p[0]&&y.r.id===p[1];})[0];if(!it)return;
  if(it.t==='repair')openSheet('repair',it.r);else if(it.t==='driver')openMini('pay-driver',{id:it.r.driver_id,rec:it.r});else openMini('pay-shop',{shop:it.r.shop,rec:it.r});
}
function sentryOpen(tr){var rec=(S.siteStmt[S.openSite]||[]).filter(function(r){return r.id===tr.dataset.sentry;})[0];if(rec)openSheet('entry',rec);}
function mineOpen(li){var rec=S.mine.filter(function(x){return x.id===li.dataset.mine;})[0];if(rec&&(rec.status||'pending')==='pending'){resetDrv(rec);window.scrollTo(0,0);$('#dHr').focus();}}
function spayOpen(el){var nm=S.openShop,rec=(S.shopStmt[nm]||[]).filter(function(x){return x.id===el.dataset.spay&&x.kind==='paid';})[0];if(rec)openMini('pay-shop',{shop:nm,rec:rec});}
document.addEventListener('click',function(e){
  var t=e.target,x;
  if(t.closest('#sheet'))return;
  if((x=t.closest('#mini [data-w]'))){M.wage=x.dataset.w;document.querySelectorAll('#mWageSeg button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.w===M.wage));});var rw=$('#mRateWrap');if(rw){rw.hidden=M.wage==='manual';$('#mRateLbl').textContent=M.wage==='day'?'প্রতি দিন কত টাকা':'প্রতি ঘণ্টা কত টাকা';}return;}
  if((x=t.closest('#mini [data-bt]'))){M.btype=x.dataset.bt;document.querySelectorAll('#mBillSeg button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.bt===M.btype));});$('#mHourWrap').hidden=M.btype==='contract';$('#mContractWrap').hidden=M.btype!=='contract';return;}
  if((x=t.closest('#mini [data-okind]'))){M.okind=x.dataset.okind;document.querySelectorAll('#mOkSeg button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.okind===M.okind));});return;}
  if((x=t.closest('#mini [data-sst]'))){M.sstatus=x.dataset.sst;document.querySelectorAll('#mStSeg button').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.sst===M.sstatus));});return;}
  if((x=t.closest('#mini [data-genpw]'))){var inp=document.getElementById(x.dataset.genpw);if(inp)inp.value=genPw();return;}
  if((x=t.closest('#mini [data-mgo]'))){openMini(x.dataset.mgo,{driver:M.driver});return;}
  if((x=t.closest('#mini [data-copycred]'))){copyText(M.cred,$('#credBox'));return;}
  if(t.closest('#mini'))return;
  var a=t.closest('[data-act]');
  if(a){
    var act=a.dataset.act;
    if(act==='logout')logout();
    else if(act==='reload')location.reload();
    else if(act==='retry')enter();
    else if(act==='refresh'){if(S.role==='owner')refreshPending().then(render);else loadDriver().then(render).catch(function(err){toast(errText(err));});}
    else if(act==='add-owner'){S.ownersDraft.owners.push({id:uid(),name:'',s1:0,s2:0});S.ownersDirty=true;renderOwnersPanel();var n=$('#o-name-'+(S.ownersDraft.owners.length-1));if(n)n.focus();}
    else if(act==='reset-owners'){S.ownersDraft=null;S.ownersDirty=false;render();}
    else if(act==='save-owners')saveOwners(a);
    else if(act==='add-driver')openMini('driver-new',{});
    else if(act==='add-shop')openMini('shop-new',{});
    else if(act==='add-site')openMini('site-new',{});
    else if(act==='season-calc')calcSeason();
    else if(act==='season-close')closeSeason(a);
    else if(act==='my-password')openMini('my-password',{});
    return;
  }
  if((x=t.closest('[data-apveku]'))){S.apVeku=x.dataset.apveku;render();window.scrollTo(0,0);return;}
  if((x=t.closest('[data-apback]'))){S.apVeku=null;render();window.scrollTo(0,0);return;}
  if((x=t.closest('[data-apfuel]'))){var fz=x.dataset.apfuel.split('|');if(fz[1]==='due')S.apFuel[fz[0]]='due';else delete S.apFuel[fz[0]];render();return;}
  if((x=t.closest('[data-dbsite]'))){var pz=x.dataset.dbsite.split('|');S.dbSite[pz[0]]=pz[1]==='*'?null:pz[1];render();return;}
  if((x=t.closest('[data-dball]'))){var kz=x.dataset.dball;S.dbAll[kz]=!S.dbAll[kz];render();return;}
  if((x=t.closest('[data-dpay]'))){var pq=x.dataset.dpay.split('|'),pr=(S.dpays||[]).filter(function(y){return y.id===pq[1];})[0];if(pr)openMini('pay-driver',{id:pq[0],rec:pr});return;}
  if((x=t.closest('[data-dpadd]'))){var pa=x.dataset.dpadd.split('|');openMini('pay-driver',{id:pa[0],date:pa[1],siteId:pa[2]||''});return;}
  if((x=t.closest('[data-sitepay]'))){openMini('site-pay',{site:siteBy(x.dataset.sitepay)});return;}
  if((x=t.closest('[data-sitesettle]'))){openMini('site-settle',{site:siteBy(x.dataset.sitesettle)});return;}
  if((x=t.closest('tr[data-spx]'))){var spr=S.sitePays.filter(function(y){return y.id===x.dataset.spx;})[0];if(spr)openMini('site-pay',{site:siteBy(spr.site_id),rec:spr});return;}
  if((x=t.closest('[data-otx]'))){openMini('owner-tx',{ownerId:x.dataset.otx,kind:x.dataset.kind});return;}
  if((x=t.closest('tr[data-otxe]'))){var otr=S.ownerTx.filter(function(y){return y.id===x.dataset.otxe;})[0];if(otr)openMini('owner-tx',{rec:otr});return;}
  if((x=t.closest('[data-seapay]'))){openMini('owner-tx',{ownerId:x.dataset.seapay,kind:'take',amount:+x.dataset.amt,note:'সিজনের ভাগ'});return;}
  if((x=t.closest('[data-siteopen]'))){var sid=x.dataset.siteopen;S.openSite=S.openSite===sid?null:sid;render();return;}
  if((x=t.closest('[data-siteadd]'))){openSheet('entry',null,null,{siteId:x.dataset.siteadd});return;}
  if((x=t.closest('[data-siteedit]'))){openMini('site-edit',{site:siteBy(x.dataset.siteedit)});return;}
  if((x=t.closest('[data-sitecsv]'))){downloadSiteCSV(x.dataset.sitecsv);return;}
  if((x=t.closest('tr[data-sitego]'))){siteGo(x.dataset.sitego);return;}
  if((x=t.closest('tr[data-sentry]'))){sentryOpen(x);return;}
  if((x=t.closest('tr[data-sx]'))){sxOpen(x);return;}
  if((x=t.closest('[data-digits]'))){setDigits(x.dataset.digits==='latn');return;}
  if((x=t.closest('[data-copy]'))){var el=document.getElementById(x.dataset.copy);if(el)copyText(el.textContent,el);return;}
  if((x=t.closest('[data-rm]'))){S.ownersDraft.owners.splice(+x.dataset.rm,1);S.ownersDirty=true;renderOwnersPanel();return;}
  if((x=t.closest('[data-apgo]'))){quickApprove(x.dataset.apgo,x);return;}
  if((x=t.closest('[data-approve]'))){var pr=S.pending.filter(function(y){return y.id===x.dataset.approve;})[0];if(pr)openSheet('entry',null,pr);return;}
  if((x=t.closest('[data-add]'))){openSheet(x.dataset.add,null);return;}
  if((x=t.closest('[data-go]'))){if(x.dataset.veku)S.veku=x.dataset.veku;switchTab(x.dataset.go);return;}
  if((x=t.closest('[data-sub]'))){switchTab(x.dataset.sub);return;}
  if((x=t.closest('[data-bsite]'))){S.bookSite[S.veku]=x.dataset.bsite;render();return;}
  if((x=t.closest('[data-siteview]'))){siteGo(x.dataset.siteview);return;}
  if((x=t.closest('[data-repall]'))){S.repAll=x.dataset.repall==='1';render();return;}
  if((x=t.closest('[data-quick]'))){quick(x.dataset.quick);return;}
  if((x=t.closest('.vswitch [data-veku]'))){S.veku=x.dataset.veku;render();return;}
  if((x=t.closest('[data-csv]'))){downloadCSV(x.dataset.csv);return;}
  if((x=t.closest('[data-dpaynew]'))){openMini('pay-driver',{id:x.dataset.dpaynew});return;}
  if((x=t.closest('[data-dopen]'))){var did=x.dataset.dopen;S.openDriver=S.openDriver===did?null:did;render();return;}
  if((x=t.closest('[data-dedit]'))){openMini('driver-edit',{driver:driverBy(x.dataset.dedit)});return;}
  if((x=t.closest('[data-drestore]'))){q(sb.from('drivers').update({active:true}).eq('id',x.dataset.drestore)).then(reloadDrivers).then(function(){toast('ফিরিয়ে আনা হয়েছে');render();},function(err){toast(errText(err));});return;}
  if((x=t.closest('[data-spaynew]'))){openMini('pay-shop',{shop:x.dataset.spaynew});return;}
  if((x=t.closest('[data-sopen]'))){var sn=x.dataset.sopen;S.openShop=S.openShop===sn?null:sn;render();return;}
  if((x=t.closest('[data-sremove]'))){var s=clone(S.settings),nm=x.dataset.sremove;s.shops=s.shops.filter(function(z){return z!==nm;});saveSettings(s).then(function(){toast('তালিকা থেকে সরানো হয়েছে');render();},function(err){toast(errText(err));});return;}
  if((x=t.closest('tr[data-id]'))){rowOpen(x);return;}
  if((x=t.closest('tr[data-spay]'))){spayOpen(x);return;}
  if((x=t.closest('[data-mine]'))){mineOpen(x);return;}
});
document.addEventListener('change',function(e){if(e.target&&e.target.id==='mPick'&&M&&M.mode==='pay-shop'){var w=$('#mShopSiteWrap');if(w)w.innerHTML=e.target.value?shopSiteHTML(shopTopSite(e.target.value),e.target.value):'';return;}if(e.target&&e.target.id==='mPick'&&M&&M.mode==='pay-driver'){var ms=$('#mSite');if(ms&&!ms.value){var ls=drvLastSite(e.target.value);if(ls)ms.value=ls;}return;}if(e.target&&e.target.id==='mLogin'){$('#mPwWrap').hidden=!e.target.checked;if(e.target.checked&&!$('#mPass').value)$('#mPass').value=genPw();}});
document.addEventListener('keydown',function(e){
  if(e.key==='Enter'&&e.target&&e.target.dataset&&e.target.dataset.apdrv){e.preventDefault();var bq=document.querySelector('[data-apgo="'+e.target.dataset.apdrv+'"]');if(bq)quickApprove(e.target.dataset.apdrv,bq);return;}
  if(e.key==='Enter'&&e.target&&e.target.dataset&&e.target.dataset.apdep){e.preventDefault();var bt=document.querySelector('[data-apgo="'+e.target.dataset.apdep+'"]');if(bt)quickApprove(e.target.dataset.apdep,bt);return;}
  if(!(e.key==='Enter'||e.key===' ')||!e.target.matches)return;
  var t=e.target;
  if(t.matches('tr[data-id]')){e.preventDefault();rowOpen(t);}
  else if(t.matches('[data-mine]')){e.preventDefault();mineOpen(t);}
  else if(t.matches('tr[data-spay]')){e.preventDefault();spayOpen(t);}
  else if(t.matches('tr[data-sitego]')){e.preventDefault();siteGo(t.dataset.sitego);}
  else if(t.matches('tr[data-sentry]')){e.preventDefault();sentryOpen(t);}
  else if(t.matches('tr[data-spx],tr[data-otxe],tr[data-sx]')){e.preventDefault();t.click();}
});
$('#main').addEventListener('input',function(e){var ds=e.target&&e.target.dataset;if(!ds)return;if(ds.apdep)S.apDep[ds.apdep]=e.target.value;if(ds.apdrv)S.apDrv[ds.apdrv]=e.target.value;});
$('#main').addEventListener('change',function(e){var d=e.target&&e.target.dataset&&e.target.dataset.sea;if(d==='from')S.seasonFrom=e.target.value;else if(d==='to')S.seasonTo=e.target.value;});
$('#main').addEventListener('input',function(e){
  var el=e.target,d=S.ownersDraft;if(!d||S.tab!=='owners')return;
  if(el.dataset.k){var o=d.owners[+el.dataset.i];if(!o)return;o[el.dataset.k]=el.dataset.k==='name'?el.value:num(el.value);markOwnersDirty();}
  else if(el.dataset.vn){d.vekus[el.dataset.vn].name=el.value;markOwnersDirty();}
  else if(el.dataset.rate){d.diesel_rate=num(el.value);markOwnersDirty();}
});
async function closeSeason(btn){
  if(!S.season||!S.season.to)return;
  if(!btn.classList.contains('armed')){btn.classList.add('armed');btn.dataset.t=btn.textContent;btn.textContent='নিশ্চিত? সিজন শেষ করুন';setTimeout(function(){if(btn.isConnected){btn.classList.remove('armed');btn.textContent=btn.dataset.t;}},4000);return;}
  var next=addDays(S.season.to,1);btn.disabled=true;
  try{await q(sb.from('settings').update({season_start:next}).eq('id',1));S.settings.season_start=next;S.seasonFrom='';S.seasonTo='';S.season=null;toast('নতুন সিজন '+DFY.format(toDate(next))+' থেকে শুরু');render();}
  catch(e){btn.disabled=false;toast(errText(e));}
}
async function saveOwners(btn){
  var d=clone(S.ownersDraft);
  d.owners=d.owners.map(function(o,i){return {id:o.id||uid(),name:(o.name||'').trim()||('মালিক '+DIG(i+1)),s1:+o.s1||0,s2:+o.s2||0};});
  VK.forEach(function(v){d.vekus[v].name=(d.vekus[v].name||'').trim()||('ভেকু '+PLATE[v]);});
  d.shops=S.settings.shops.slice();
  btn.disabled=true;btn.textContent='সংরক্ষণ হচ্ছে…';
  try{await saveSettings(d);S.ownersDirty=false;S.ownersDraft=null;toast('সংরক্ষিত হয়েছে');render();}
  catch(e){btn.disabled=false;btn.textContent='সংরক্ষণ করুন';toast(errText(e));}
}

/* sheet events */
$('#typeSeg').addEventListener('click',function(e){var b=e.target.closest('[data-type]');if(b)setType(b.dataset.type);});
$('#vekuSeg').addEventListener('click',function(e){var b=e.target.closest('[data-sv]');if(b)setVeku(b.dataset.sv);});
$('#kindSeg').addEventListener('click',function(e){var b=e.target.closest('[data-kind]');if(b){setKind(b.dataset.kind);F.kindTouched=true;}});
$('#fDesc').addEventListener('input',function(){if(F.kindTouched)return;var k=guessKind($('#fDesc').value);if(k)setKind(k);});
$('#fPaySeg').addEventListener('click',function(e){var b=e.target.closest('[data-pay]');if(b)setFPay(F.pay===b.dataset.pay?'':b.dataset.pay);});
$('#fSiteSel').addEventListener('change',function(){F.siteTouched=true;var isNew=this.value==='__new';$('#fSiteNewWrap').hidden=!isNew;if(isNew)setTimeout(function(){$('#fSiteNew').focus();},30);});
$('#fPayerWrap').addEventListener('change',function(e){var b=e.target.closest('[data-fpayer]');if(!b)return;F.payer=b.value;payerPick($('#fPayerWrap'),'data-fpayer',F.payer);});
$('#fLitres').addEventListener('input',autoFuel);
$('#fFuel').addEventListener('input',function(){F.fuelTouched=$('#fFuel').value.trim()!=='';});
$('#fHours').addEventListener('input',autoWage);
$('#fDrvSel').addEventListener('change',function(){F.wageTouched=false;F.wagePH=null;autoWage();});
$('#fDriver').addEventListener('input',function(){F.wageTouched=$('#fDriver').value.trim()!=='';});
$('#sheetForm').addEventListener('submit',submitSheet);
$('#sheetClose').addEventListener('click',closeSheet);
$('#cancelBtn').addEventListener('click',closeSheet);
$('#delBtn').addEventListener('click',async function(){
  var b=$('#delBtn'),ap=F.approve;
  if(!F.delArmed){F.delArmed=true;b.textContent=ap?'নিশ্চিত? নাকচ করুন':'নিশ্চিত? মুছে ফেলুন';b.classList.add('armed');setTimeout(function(){if(F.delArmed){F.delArmed=false;b.textContent=ap?'নাকচ করুন':'মুছে ফেলুন';b.classList.remove('armed');}},4000);return;}
  b.disabled=true;
  try{
    if(ap){
      await q(sb.from('submissions').update({status:'rejected',decided_at:new Date().toISOString()}).eq('id',ap.id));
      S.pending=await qPending()||[];closeSheet();toast('হিসাবটি নাকচ করা হয়েছে');
    }else{
      var col=F.type==='entry'?'entries':'repairs';
      await q(sb.from(col).delete().eq('id',F.id));
      closeSheet();toast('হিসাব মুছে ফেলা হয়েছে');
      await Promise.all([reloadYear(),reloadBal()]);
    }
    render();
  }catch(e){showErr(errText(e));}
  finally{b.disabled=false;}
});
$('#miniForm').addEventListener('submit',submitMini);
$('#miniClose').addEventListener('click',closeMini);
$('#mCancel').addEventListener('click',closeMini);
$('#mDel').addEventListener('click',delMini);

/* driver form events */
$('#dSiteSel').addEventListener('change',function(){var isNew=this.value==='__new';$('#dSiteNewWrap').hidden=!isNew;if(isNew)setTimeout(function(){$('#dSiteNew').focus();},30);});
$('#dVekuSeg').addEventListener('click',function(e){var b=e.target.closest('[data-dv]');if(b){D.veku=b.dataset.dv;drvVekuSeg();}});
$('#dLitres').addEventListener('input',dFuelCalc);
$('#dHr').addEventListener('input',drvHrSum);
$('#dDate').addEventListener('change',drvDayChips);
$('#dDayChips').addEventListener('click',function(e){var b=e.target.closest('[data-day]');if(!b)return;var t=todayISO();$('#dDate').value=b.dataset.day==='1'?isoAdd(t,-1):t;drvDayChips();});
$('#dMinSeg').addEventListener('click',function(e){var b=e.target.closest('[data-min]');if(!b)return;D.min=+b.dataset.min;drvMinSeg();});
$('#dFuelSeg').addEventListener('click',function(e){var b=e.target.closest('[data-fuel]');if(!b)return;D.fuel=b.dataset.fuel==='1';drvFuelUI();if(D.fuel&&!$('#dLitres').value)setTimeout(function(){$('#dLitres').focus();},30);});
$('#dShopSeg').addEventListener('click',function(e){var b=e.target.closest('[data-shop]');if(!b)return;D.shop=b.dataset.shop;drvShopSeg();if(D.shop==='__other')setTimeout(function(){$('#dSrc').focus();},30);});
$('#dRateBtn').addEventListener('click',function(){var w=$('#dRateWrap');w.hidden=!w.hidden;if(!w.hidden)$('#dRate').focus();});
$('#dRate').addEventListener('input',dFuelCalc);
$('#drvForm').addEventListener('submit',submitDrv);
$('#dCancel').addEventListener('click',function(){resetDrv(null);});
$('#dDel').addEventListener('click',async function(){
  var b=$('#dDel');
  if(!D.delArmed){D.delArmed=true;b.textContent='নিশ্চিত? মুছে ফেলুন';b.classList.add('armed');setTimeout(function(){if(D.delArmed){D.delArmed=false;b.textContent='মুছে ফেলুন';b.classList.remove('armed');}},4000);return;}
  b.disabled=true;
  try{
    var rows=await q(sb.from('submissions').delete().eq('id',D.id).select('id'));
    resetDrv(null);await loadDriver();render();
    toast(rows&&rows.length?'হিসাব মুছে ফেলা হয়েছে':'মালিক এরই মধ্যে দেখে ফেলেছেন, তাই মোছা যায়নি');
  }catch(e){dErr(errText(e));}
  finally{b.disabled=false;}
});

/* ---------- install as an app ---------- */
var installEvt=null;
function isStandalone(){try{return window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;}catch(e){return false;}}
function installDismissed(){try{return localStorage.getItem('veku-install-hide')==='1';}catch(e){return false;}}
function renderInstall(){
  var bar=$('#installBar');if(!bar)return;
  if(isStandalone()||installDismissed()){bar.hidden=true;return;}
  var ios=/iphone|ipad|ipod/i.test(navigator.userAgent);
  if(installEvt){bar.innerHTML='<div class="banner"><p><b>ফোনে অ্যাপ হিসেবে রাখুন।</b> হোম স্ক্রিনে আইকন থাকবে, পুরো স্ক্রিনে খুলবে।</p><div class="actions"><button type="button" class="btn primary small" data-act="install">ইনস্টল করুন</button><button type="button" class="btn ghost small" data-act="install-hide">পরে</button></div></div>';bar.hidden=false;}
  else if(ios){bar.innerHTML='<div class="banner"><p><b>iPhone-এ অ্যাপ হিসেবে রাখতে:</b> Safari-র নিচের শেয়ার বোতাম চেপে "Add to Home Screen" বাছুন।</p><div class="actions"><button type="button" class="btn ghost small" data-act="install-hide">ঠিক আছে</button></div></div>';bar.hidden=false;}
  else bar.hidden=true;
}
window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();installEvt=e;renderInstall();});
window.addEventListener('appinstalled',function(){installEvt=null;renderInstall();toast('অ্যাপ ইনস্টল হয়েছে, হোম স্ক্রিনে আইকন দেখুন');});
document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('[data-act="install"],[data-act="install-hide"]');if(!b)return;
  if(b.dataset.act==='install-hide'){try{localStorage.setItem('veku-install-hide','1');}catch(err){}renderInstall();return;}
  if(installEvt){installEvt.prompt();installEvt.userChoice.then(function(){installEvt=null;renderInstall();},function(){});}
});
if('serviceWorker' in navigator&&location.protocol==='https:'){window.addEventListener('load',function(){navigator.serviceWorker.register('/sw.js').catch(function(){});});}
renderInstall();

boot();
})();
