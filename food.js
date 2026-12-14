// PK Trénink – Jídlo: sběr dat pro agenta (oblíbené, fotky, popisy) + týdenní balík.
// Fotky jsou v IndexedDB v telefonu; záznamy v ST.meals, oblíbené v ST.foods.
'use strict';
const MEALS=['Snídaně','Dopolední svačina','Oběd','Odpolední svačina','Večeře','Po tréninku','Jiné'];
const MEAL_SLUG={'Snídaně':'snidane','Dopolední svačina':'svacina1','Oběd':'obed','Odpolední svačina':'svacina2','Večeře':'vecere','Po tréninku':'po-treninku','Jiné':'jine'};
const WD=['neděle','pondělí','úterý','středa','čtvrtek','pátek','sobota'];
function mealByTime(){const h=new Date().getHours();return h<10?'Snídaně':h<12?'Dopolední svačina':h<15?'Oběd':h<18?'Odpolední svačina':'Večeře';}
function nowTime(){const d=new Date();return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');}
function addDays(iso,n){const [y,m,d]=iso.split('-').map(Number);const x=new Date(y,m-1,d+n);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');}
function weekday(iso){const [y,m,d]=iso.split('-').map(Number);return WD[new Date(y,m-1,d).getDay()];}
function r1(n){return Math.round(n*10)/10;}
function kfmt(n){return n==null?'–':Math.round(n).toLocaleString('cs-CZ');}
let foodDate=null, foodExpMode='unsent', thumbURLs=[];

// ---------- denní konstanty, typ dne, připravená jídla a šablony dnů ----------
const DAILY_NOTE='Každý den navíc, bez zápisu: asi 2 l vody a 5× espresso s 5 ml javorového sirupu (3× u hlavních jídel – je součástí připravených jídel, 2× mimo jídla = asi 38 kcal navíc).';
const PLACES_DAY=['doma','služební cesta','chalupa'];
function dayFlag(d){return (ST.dayFlags&&ST.dayFlags[d])||{};}
function setDayFlag(d,k,v){if(!ST.dayFlags)ST.dayFlags={};const f=ST.dayFlags[d]||(ST.dayFlags[d]={});if(v)f[k]=v;else delete f[k];if(!Object.keys(f).length)delete ST.dayFlags[d];save();}
const SEED_V=2;
// Hodnoty jsou odhad mentora z popisu složení (±20–30 %); ověřený z etikety je jen protein PROM-IN.
const SEED_FOODS=[
 {name:'JOGURT + BANÁN',portion:'1 porce',kcal:444,p:46.9,f:10.4,c:41.1,meal:'Snídaně',desc:'200 g bílý jogurt, lžička medu, 40 g proteinu, 7 g kreatinu, 10 g kolagenu, 1/2 banánu, 15 sušených brusinek, espresso s 5 ml javorového sirupu'},
 {name:'CROISSANT 1 a 1/2',portion:'1 porce',kcal:856,p:54.4,f:41.3,c:66.9,meal:'Snídaně',desc:'1 croissant + 50 ml guacamole + 50 g uzeného lososa + 50 g rukoly, 1/2 croissantu s pomazánkovým máslem, borůvkami a medem, espresso s 5 ml javorového sirupu, 100 ml mléka + 40 g proteinu'},
 {name:'CROISSANT + JOGURT',portion:'1 porce',kcal:556,p:42.2,f:23.1,c:44.1,meal:'Odpolední svačina',desc:'1 croissant, 200 g bílý jogurt, lžička medu, 40 g proteinu'},
 {name:'VITAMÍNY',portion:'ranní dávka',kcal:10,p:0,f:1,c:0,meal:'Snídaně',desc:'vitamin D3 1000 IU, vápník 400 mg + hořčík 155 mg + zinek 5 mg, omega-3 1000 mg rybího oleje, koenzym Q10 100 mg, vitamin C 500 mg, 200 ml vody'},
 {name:'5x STRIPS + RÝŽE',portion:'1 porce',kcal:654,p:41.8,f:25.6,c:62.5,meal:'Oběd',desc:'5 ks kuřecí strips z KFC, 100 g rýže, 100 g zeleniny, espresso s 5 ml javorového sirupu, 200 ml vody'},
 {name:'3x STRIPS + QURITO',portion:'1 porce',kcal:954,p:56.6,f:48,c:75.5,meal:'Oběd',desc:'3 ks kuřecí strips z KFC, Qurito z KFC, espresso s 5 ml javorového sirupu, 200 ml vody'},
 {name:'ŠIROKÉ NUDLE s TOFU',portion:'1 porce',kcal:650,p:28.3,f:31.8,c:62.5,meal:'Večeře',desc:'200 g rýžových nudlí (vařených), 120 g tofu, 1 vejce, 15 g oleje, 100 g zeleniny, espresso s 5 ml javorového sirupu, 200 ml vody'},
 {name:'Proteinový shake 40 g + 2,5 dl mléka',portion:'1 shake',kcal:276,p:37.9,f:6.7,c:15.4,meal:'Odpolední svačina',desc:'40 g proteinu PROM-IN, 250 ml polotučného mléka'},
 {name:'SHAKE',portion:'1 shake',kcal:205,p:32.9,f:4.4,c:8.2,meal:'Odpolední svačina',desc:'100 ml mléka, 40 g proteinového prášku'},
 {name:'Espresso + 5 ml javorového sirupu',portion:'1 šálek',kcal:19,p:0.1,f:0,c:4.5,desc:''},
 {name:'Protein PROM-IN',portion:'1 odměrka 20 g',kcal:79,p:14.8,f:1.4,c:1.7,desc:'hodnoty z etikety'},
 {name:'KFC Strips',portion:'1 ks',kcal:95,p:7.5,f:5,c:5,desc:''},
 {name:'Rýže vařená',portion:'100 g',kcal:130,p:2.7,f:0.3,c:28,desc:''},
 {name:'Croissant',portion:'1 ks 60 g',kcal:245,p:5,f:13,c:26,desc:''}
];
const SEED_DAYS=[
 {name:'Můj běžný den – jogurt, strips s rýží, shake, nudle',old:'Den A – jogurt, strips s rýží, nudle s tofu',items:[
  {name:'VITAMÍNY',meal:'Snídaně',time:'08:00'},{name:'JOGURT + BANÁN',meal:'Snídaně',time:'08:05'},
  {name:'5x STRIPS + RÝŽE',meal:'Oběd',time:'12:30'},{name:'SHAKE',meal:'Odpolední svačina',time:'15:30'},
  {name:'ŠIROKÉ NUDLE s TOFU',meal:'Večeře',time:'19:00'}]},
 {name:'Den B – croissant, strips + Qurito, nudle s tofu',items:[
  {name:'VITAMÍNY',meal:'Snídaně',time:'08:00'},{name:'CROISSANT 1 a 1/2',meal:'Snídaně',time:'08:05'},
  {name:'3x STRIPS + QURITO',meal:'Oběd',time:'12:30'},{name:'ŠIROKÉ NUDLE s TOFU',meal:'Večeře',time:'19:00'}]}
];
function seedFood(){
  if((ST.seedV||0)>=SEED_V)return;
  SEED_FOODS.forEach(x=>{const ex=ST.foods.find(f=>f.name.toLowerCase()===x.name.toLowerCase());if(ex)Object.assign(ex,x);else ST.foods.push(Object.assign({id:uid(),uses:0},x));});
  if(!ST.dayTpl)ST.dayTpl=[];
  SEED_DAYS.forEach(t=>{const items=t.items.map(i=>Object.assign({kind:'fav',qty:1},i)), ex=ST.dayTpl.find(x=>x.name===t.name||(t.old&&x.name===t.old));
    if(ex){ex.name=t.name;ex.items=items;}else ST.dayTpl.push({id:uid(),name:t.name,items});});
  ST.seedV=SEED_V;save();
}
function favByName(n){const q=String(n||'').toLowerCase();return q?ST.foods.find(x=>x.name.toLowerCase()===q):null;}
// záznam jídla ze šablony nebo z kopie; oblíbené bere aktuální hodnoty podle názvu
function mealFromItem(i,date){
  const base={id:uid(),date,time:i.time||'12:00',meal:i.meal||'Jiné',sent:false};
  const f=i.kind!=='text'?favByName(i.name):null;
  if(f){const q=i.qty||1;f.uses=(f.uses||0)+1;return Object.assign(base,{kind:'fav',favId:f.id,name:f.name,portion:f.portion,qty:q},favValues(f,q));}
  if(i.kind==='fav'&&i.kcal!=null)return Object.assign(base,{kind:'fav',name:i.name,portion:i.portion||'porce',qty:i.qty||1,kcal:i.kcal,p:i.p,f:i.f,c:i.c});
  return Object.assign(base,{kind:'text',name:'',note:i.note||i.name||'',kcal:i.kcal==null?null:i.kcal,p:i.p,f:i.f,c:i.c});
}
function itemFromMeal(m){
  return {kind:m.kind==='fav'?'fav':'text',name:m.name||'',portion:m.portion||'',qty:m.qty||1,meal:m.meal,time:m.time,
    note:m.kind==='photo'?([m.name,m.note].filter(Boolean).join(' – ')||'jídlo z fotky'):(m.note||''),kcal:m.kcal==null?null:m.kcal,p:m.p,f:m.f,c:m.c};
}
function tplSum(t){const s={kcal:0,p:0};t.items.forEach(i=>{const f=i.kind!=='text'?favByName(i.name):null;const v=f?favValues(f,i.qty||1):i;s.kcal+=v.kcal||0;s.p+=v.p||0;});return s;}

// ---------- photo storage (IndexedDB) ----------
const PDB={_db:null,
  open(){if(this._db)return Promise.resolve(this._db);
    return new Promise((res,rej)=>{if(!window.indexedDB)return rej(new Error('IndexedDB není k dispozici'));
      const r=indexedDB.open('pk-trenink-foto',1);r.onupgradeneeded=()=>r.result.createObjectStore('p');
      r.onsuccess=()=>{this._db=r.result;res(r.result);};r.onerror=()=>rej(r.error);});},
  async put(id,blob){const db=await this.open();return new Promise((res,rej)=>{const t=db.transaction('p','readwrite');t.objectStore('p').put(blob,id);t.oncomplete=()=>res();t.onerror=()=>rej(t.error);});},
  async get(id){const db=await this.open();return new Promise((res,rej)=>{const q=db.transaction('p').objectStore('p').get(id);q.onsuccess=()=>res(q.result||null);q.onerror=()=>rej(q.error);});},
  async del(id){try{const db=await this.open();return new Promise(res=>{const t=db.transaction('p','readwrite');t.objectStore('p').delete(id);t.oncomplete=()=>res();t.onerror=()=>res();});}catch(e){}}
};
function compress(file,max=1280,q=0.8){
  return new Promise(res=>{const url=URL.createObjectURL(file);const img=new Image();
    img.onload=()=>{let w=img.naturalWidth,h=img.naturalHeight;const s=Math.min(1,max/Math.max(w,h));w=Math.round(w*s);h=Math.round(h*s);
      const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(img,0,0,w,h);URL.revokeObjectURL(url);
      c.toBlob(b=>res(b||file),'image/jpeg',q);};
    img.onerror=()=>{URL.revokeObjectURL(url);res(file);};img.src=url;});
}
function photoName(m,i){return `${m.date}_${(m.time||'0000').replace(':','')}_${MEAL_SLUG[m.meal]||'jidlo'}${i?'_'+i:''}.jpg`;}

// ---------- values ----------
function favValues(f,qty){const v={};['kcal','p','f','c'].forEach(k=>v[k]=f[k]==null?null:r1(f[k]*qty));return v;}
function sumDay(items){const s={kcal:0,p:0,f:0,c:0,known:0,pending:0};
  items.forEach(m=>{if(m.kcal==null){s.pending++;return;}s.known++;['kcal','p','f','c'].forEach(k=>s[k]+=m[k]||0);});return s;}
function valText(m){if(m.kcal==null)return '';return `${kfmt(m.kcal)} kcal · B ${fmtNum(r1(m.p||0))} g · T ${fmtNum(r1(m.f||0))} g · S ${fmtNum(r1(m.c||0))} g`;}

// ---------- main view ----------
function renderFood(){
  thumbURLs.forEach(u=>URL.revokeObjectURL(u));thumbURLs=[];
  const d=foodDate||today(), isToday=d===today();
  const items=ST.meals.filter(m=>m.date===d).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
  const s=sumDay(items), fl=dayFlag(d);
  const unsent=ST.meals.filter(m=>!m.sent), oldest=unsent.reduce((a,m)=>a&&a<m.date?a:m.date,null);
  const stale=oldest&&oldest<=addDays(today(),-7);
  let h=`<h1>Jídlo</h1><p class="lead">Zapisujte, co jíte. Hodnoty z fotek a popisů doplní agent při týdenním vyhodnocení.</p>`;
  if(unsent.length) h+=`<div class="${stale?'note-warn':'note-ok'}" style="margin-bottom:12px">Neodesláno agentovi: <strong>${unsent.length}</strong> záznamů z ${new Set(unsent.map(m=>m.date)).size} dní${stale?' – je čas poslat balík':''}. <a href="#export">Odeslat v Exportu</a></div>`;
  h+=`<div class="daynav"><button class="btn" id="dprev" aria-label="Předchozí den">‹</button>
      <div><strong>${isToday?'Dnes':esc(weekday(d))}</strong><span class="small"> · ${fmtDate(d)}</span></div>
      <button class="btn" id="dnext" aria-label="Další den" ${isToday?'disabled':''}>›</button></div>
    <div class="grid3"><button class="btn primary" id="addFav">★ Oblíbené</button>
      <label class="btn primary" for="fphoto" role="button" tabindex="0">Fotka</label>
      <button class="btn primary" id="addText">Popis</button></div>
    <input type="file" id="fphoto" accept="image/*" hidden>
    <div class="acts" style="margin:0 0 10px"><button class="btn" id="tplBtn">Šablony dnů</button><button class="btn" id="copyBtn">Kopírovat den</button></div>
    <div class="card daysum"><div><strong>${kfmt(s.kcal)} kcal</strong> · B ${fmtNum(r1(s.p))} g · T ${fmtNum(r1(s.f))} g · S ${fmtNum(r1(s.c))} g</div>
      <div class="small">${s.known?'Součet záznamů se známými hodnotami':'Zatím žádné známé hodnoty'}${s.pending?` · <strong>${s.pending}</strong> čeká na odhad agenta`:''}</div>
      <div class="small">Cíl ve fázi objemu: 2 350–2 500 kcal, 150–160 g bílkovin</div>
      <div class="row2" style="margin-top:6px;align-items:center"><label class="small" style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="dinc" ${fl.incomplete?'checked':''}> Neúplný zápis – nepočítat</label>
        <select class="in" id="dplace" aria-label="Kde jsem ten den byl" style="padding:6px 8px">${PLACES_DAY.map(x=>`<option ${x===(fl.place||'doma')?'selected':''}>${x}</option>`).join('')}</select></div>
      <div class="small">${esc(DAILY_NOTE)}</div></div>`;
  if(!items.length) h+=`<p class="empty">Na tento den zatím nic. Přidejte oblíbenou potravinu, vyfoťte talíř nebo obal, nebo jídlo krátce popište.</p>`;
  else{
    h+='<div class="list">';
    items.forEach(m=>{
      h+=`<div class="item food"><div class="frow">${m.photoId?`<img class="thumb" data-photo="${m.photoId}" alt="Fotka: ${esc(m.name||m.meal)}">`:`<button class="thumb ph" data-editmeal="${m.id}" aria-label="Upravit záznam">${m.kind==='fav'?'★':'✎'}</button>`}
        <div class="fbody"><div class="top"><strong>${esc(m.name||(m.kind==='photo'?(m.photoType==='obal'?'Obal – tabulka hodnot':'Jídlo z fotky'):'Popis'))}</strong><span class="meta">${esc(m.time||'')}</span></div>
        <div class="meta">${esc(m.meal)}${m.kind==='fav'?` · ${fmtNum(m.qty)} × ${esc(m.portion||'porce')}`:''}${m.sent?' · odesláno':''}${m.edited?' · opraveno':''}</div>
        ${m.note?`<div>${esc(m.note)}</div>`:''}
        <div class="${m.kcal==null?'small':''}">${m.kcal==null?'Hodnoty doplní agent':esc(valText(m))}</div></div></div>
        <div class="acts"><button class="btn" data-editmeal="${m.id}">Upravit</button><button class="btn warn" data-delmeal="${m.id}">Smazat</button></div></div>`;
    });
    h+='</div>';
  }
  const favs=ST.foods.slice().sort((a,b)=>(b.uses||0)-(a.uses||0)||a.name.localeCompare(b.name,'cs'));
  h+=`<h2>Oblíbené potraviny (${favs.length})</h2><p class="small">Potraviny, které jíte často. Hodnoty jsou na uvedenou porci. Agent vám je může poslat jako kód k vložení.</p>
    <div class="row2" style="margin-bottom:10px"><button class="btn big" id="newFav">+ Nová oblíbená</button><button class="btn big" id="impFav">Vložit od agenta</button></div>`;
  if(favs.length){h+='<div class="list">';favs.forEach(f=>{h+=`<div class="item"><div class="top"><strong>${esc(f.name)}</strong><span class="meta">${esc(f.portion||'')}</span></div>
    <div class="small">${esc(valText(f))}</div>${f.desc?`<div class="small">${esc(f.desc)}</div>`:''}<div class="acts"><button class="btn" data-editfav="${f.id}">Upravit</button><button class="btn warn" data-delfav="${f.id}">Smazat</button></div></div>`;});h+='</div>';}
  $('#view').innerHTML=h;

  $('#dprev').onclick=()=>{foodDate=addDays(d,-1);renderFood();};
  $('#dnext').onclick=()=>{if(!isToday){foodDate=addDays(d,1);renderFood();}};
  $('#addFav').onclick=()=>openFavPick(d);
  $('#addText').onclick=()=>openTextMeal(d);
  $('#fphoto').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)openPhotoMeal(f,d);};
  $('#newFav').onclick=()=>openFavEdit(null);
  $('#impFav').onclick=openFavImport;
  $('#tplBtn').onclick=()=>openTemplates(d);
  $('#copyBtn').onclick=()=>openCopyDay(d);
  $('#dinc').onchange=e=>{setDayFlag(d,'incomplete',e.target.checked);toast(e.target.checked?'Den označen jako neúplný':'Den se počítá');};
  $('#dplace').onchange=e=>setDayFlag(d,'place',e.target.value==='doma'?'':e.target.value);
  document.querySelectorAll('[data-editmeal]').forEach(b=>b.onclick=()=>openMealEdit(ST.meals.find(m=>m.id===b.dataset.editmeal)));
  document.querySelectorAll('img[data-photo]').forEach(async img=>{try{const b=await PDB.get(img.dataset.photo);if(b){const u=URL.createObjectURL(b);thumbURLs.push(u);img.src=u;}}catch(e){}});
  armDelete('[data-delmeal]','delmeal',id=>{const ix=ST.meals.findIndex(m=>m.id===id);if(ix>-1){const m=ST.meals[ix];if(m.photoId)PDB.del(m.photoId);ST.meals.splice(ix,1);}});
  armDelete('[data-delfav]','delfav',id=>{const ix=ST.foods.findIndex(f=>f.id===id);if(ix>-1)ST.foods.splice(ix,1);});
  document.querySelectorAll('[data-editfav]').forEach(b=>b.onclick=()=>openFavEdit(ST.foods.find(f=>f.id===b.dataset.editfav)));
}
function armDelete(sel,key,fn){
  document.querySelectorAll(sel).forEach(b=>b.onclick=()=>{
    if(b.dataset.armed){fn(b.dataset[key]);save();renderFood();toast('Smazáno');}
    else{b.dataset.armed='1';b.textContent='Opravdu smazat?';setTimeout(()=>{if(b.isConnected){delete b.dataset.armed;b.textContent='Smazat';}},3000);}
  });
}

// ---------- sheets ----------
function whenFields(d){
  return `<div class="row2"><div><label class="l" for="fdate">Datum</label><input class="in" type="date" id="fdate" value="${d}"></div>
    <div><label class="l" for="ftime">Čas</label><input class="in" type="time" id="ftime" value="${d===today()?nowTime():'12:00'}"></div></div>
    <label class="l" for="fmeal">Jídlo dne</label><select class="in" id="fmeal">${MEALS.map(x=>`<option ${x===mealByTime()?'selected':''}>${x}</option>`).join('')}</select>`;
}
function readWhen(){return {date:$('#fdate').value||today(),time:$('#ftime').value||nowTime(),meal:$('#fmeal').value};}
function showSheet(html){$('#sheet').innerHTML='<div class="grab"></div>'+html;$('#sheetbg').hidden=false;}
function afterAdd(date,msg){save();closeSheet();foodDate=date;toast(msg);renderFood();}

function openFavPick(d){
  const favs=ST.foods.slice().sort((a,b)=>(b.uses||0)-(a.uses||0)||a.name.localeCompare(b.name,'cs'));
  if(!favs.length){showSheet(`<h2 id="sheettitle">Oblíbené</h2><p class="empty">Zatím nemáte žádnou oblíbenou potravinu. Přidejte ji ručně, nebo vyfoťte obal a agent vám pošle kód k vložení.</p>
    <div class="row2"><button class="btn big" id="fx">Zavřít</button><button class="btn primary big" id="fn">+ Nová oblíbená</button></div>`);
    $('#fx').onclick=closeSheet;$('#fn').onclick=()=>openFavEdit(null);return;}
  showSheet(`<h2 id="sheettitle">Přidat z oblíbených</h2><input class="in" id="fq" placeholder="Hledat…" autocomplete="off">
    <div class="list" id="fl" style="margin-top:10px"></div><div style="margin-top:12px"><button class="btn big" id="fx">Zavřít</button></div>`);
  const list=()=>{const q=$('#fq').value.trim().toLowerCase();
    $('#fl').innerHTML=favs.filter(f=>!q||f.name.toLowerCase().includes(q)).map(f=>`<button class="item pick" data-f="${f.id}"><strong>${esc(f.name)}</strong><span class="small">${esc(f.portion||'')} · ${kfmt(f.kcal)} kcal · B ${fmtNum(f.p)} g</span></button>`).join('')||'<p class="empty">Nic nenalezeno.</p>';
    document.querySelectorAll('#fl [data-f]').forEach(b=>b.onclick=()=>openFavQty(ST.foods.find(f=>f.id===b.dataset.f),d));};
  $('#fq').oninput=list;list();$('#fx').onclick=closeSheet;
}
function openFavQty(f,d){
  let qty=1;
  showSheet(`<h2 id="sheettitle">${esc(f.name)}</h2><p class="small">Porce: ${esc(f.portion||'1 porce')}${f.desc?' · '+esc(f.desc):''}</p>
    <label class="l">Množství (počet porcí)</label><div class="qty"><button class="btn" id="qm" aria-label="Méně">−</button><output id="qv">1</output><button class="btn" id="qp" aria-label="Více">+</button></div>
    <div class="note-ok" id="qval" style="margin-top:8px"></div>${whenFields(d)}
    <div class="row2" style="margin-top:12px"><button class="btn big" id="fx">Zpět</button><button class="btn primary big" id="fs">Přidat</button></div>`);
  const upd=()=>{$('#qv').textContent=fmtNum(qty);$('#qval').textContent=valText(favValues(f,qty))||'Bez hodnot';};upd();
  if(f.meal&&MEALS.includes(f.meal))$('#fmeal').value=f.meal;
  $('#qm').onclick=()=>{qty=Math.max(0.25,qty>1?qty-0.5:qty-0.25);upd();};$('#qp').onclick=()=>{qty=qty<1?qty+0.25:qty+0.5;upd();};
  $('#fx').onclick=()=>openFavPick(d);
  $('#fs').onclick=()=>{const w=readWhen();f.uses=(f.uses||0)+1;
    ST.meals.push(Object.assign({id:uid(),kind:'fav',favId:f.id,name:f.name,portion:f.portion,qty,sent:false},w,favValues(f,qty)));afterAdd(w.date,'Přidáno');};
}
function openTextMeal(d){
  showSheet(`<h2 id="sheettitle">Popis jídla</h2><label class="l" for="tn">Co jste jedl (a kolik)</label>
    <textarea class="in" id="tn" placeholder="např. 2 rohlíky s máslem a šunkou, kafe s mlékem"></textarea>${whenFields(d)}
    <details style="margin-top:10px"><summary class="small">Znám hodnoty (nepovinné)</summary><div class="row2">${['kcal','p','f','c'].map(k=>`<div><label class="l" for="v_${k}">${{kcal:'kcal',p:'Bílkoviny g',f:'Tuky g',c:'Sacharidy g'}[k]}</label><input class="in" id="v_${k}" inputmode="decimal"></div>`).join('')}</div></details>
    <div class="row2" style="margin-top:12px"><button class="btn big" id="fx">Zrušit</button><button class="btn primary big" id="fs">Uložit</button></div>`);
  $('#fx').onclick=closeSheet;setTimeout(()=>{const t=$('#tn');if(t)t.focus();},50);
  $('#fs').onclick=()=>{const note=$('#tn').value.trim();if(!note){toast('Napište, co jste jedl');return;}
    const w=readWhen(),v={};['kcal','p','f','c'].forEach(k=>v[k]=num($('#v_'+k).value));if(v.kcal==null)['p','f','c'].forEach(k=>{if(v[k]==null)v[k]=null;});
    ST.meals.push(Object.assign({id:uid(),kind:'text',name:'',note,sent:false},w,v.kcal!=null?v:{kcal:null}));afterAdd(w.date,'Uloženo');};
}
async function openPhotoMeal(file,d){
  showSheet(`<h2 id="sheettitle">Fotka jídla</h2><p class="small">Zpracovávám fotku…</p>`);
  let blob;try{blob=await compress(file);}catch(e){blob=file;}
  const url=URL.createObjectURL(blob);
  showSheet(`<h2 id="sheettitle">Fotka jídla</h2><img class="preview" src="${url}" alt="Náhled fotky">
    <label class="l">Co je na fotce</label><div class="seg" role="radiogroup"><button class="btn" data-t="talir" aria-pressed="true">Talíř / jídlo</button><button class="btn" data-t="obal" aria-pressed="false">Obal – tabulka hodnot</button></div>
    <label class="l" for="pn">Název (nepovinné)</label><input class="in" id="pn" placeholder="např. kuře s rýží / Skyr bílý">
    <label class="l" for="pt">Poznámka – hlavně množství</label><input class="in" id="pt" placeholder="např. velký talíř, snědl jsem půlku balení">
    ${whenFields(d)}
    <div class="row2" style="margin-top:12px"><button class="btn big" id="fx">Zrušit</button><button class="btn primary big" id="fs">Uložit</button></div>`);
  let type='talir';
  document.querySelectorAll('.seg [data-t]').forEach(b=>b.onclick=()=>{type=b.dataset.t;document.querySelectorAll('.seg [data-t]').forEach(x=>x.setAttribute('aria-pressed',x===b));
    $('#pt').placeholder=type==='obal'?'např. snědl jsem celé balení 140 g':'např. velký talíř, polovina rýže';});
  $('#fx').onclick=()=>{URL.revokeObjectURL(url);closeSheet();};
  $('#fs').onclick=async()=>{
    const id='p'+uid(),w=readWhen();
    try{await PDB.put(id,blob);}catch(e){toast('Fotku se nepodařilo uložit do telefonu');return;}
    URL.revokeObjectURL(url);
    ST.meals.push(Object.assign({id:uid(),kind:'photo',photoType:type,photoId:id,name:$('#pn').value.trim(),note:$('#pt').value.trim(),kcal:null,sent:false},w));
    afterAdd(w.date,'Fotka uložena');
  };
}
function openFavEdit(f){
  const e=f||{name:'',portion:'',kcal:null,p:null,f:null,c:null};
  showSheet(`<h2 id="sheettitle">${f?'Upravit oblíbenou':'Nová oblíbená potravina'}</h2>
    <label class="l" for="en">Název</label><input class="in" id="en" value="${esc(e.name)}" placeholder="např. Skyr bílý Milko">
    <label class="l" for="ep">Porce</label><input class="in" id="ep" value="${esc(e.portion||'')}" placeholder="např. 1 kelímek 140 g / 100 g / 1 ks">
    <label class="l" for="ed">Složení (nepovinné)</label><textarea class="in" id="ed" placeholder="z čeho se jídlo skládá">${esc(e.desc||'')}</textarea>
    <p class="small">Hodnoty na tuto porci:</p>
    <div class="row2">${[['kcal','kcal'],['p','Bílkoviny g'],['f','Tuky g'],['c','Sacharidy g']].map(([k,n])=>`<div><label class="l" for="e_${k}">${n}</label><input class="in" id="e_${k}" inputmode="decimal" value="${e[k]==null?'':fmtNum(e[k])}"></div>`).join('')}</div>
    <div class="row2" style="margin-top:12px"><button class="btn big" id="fx">Zrušit</button><button class="btn primary big" id="fs">Uložit</button></div>`);
  $('#fx').onclick=closeSheet;
  $('#fs').onclick=()=>{const n=$('#en').value.trim();if(!n){toast('Vyplňte název');return;}
    const v={name:n,portion:$('#ep').value.trim(),desc:$('#ed').value.trim()};['kcal','p','f','c'].forEach(k=>v[k]=num($('#e_'+k).value));
    if(v.kcal==null){toast('Vyplňte aspoň kcal');return;}
    if(f)Object.assign(f,v);else ST.foods.push(Object.assign({id:uid(),uses:0},v));save();closeSheet();toast('Uloženo');renderFood();};
}
function openFavImport(){
  showSheet(`<h2 id="sheettitle">Vložit oblíbené od agenta</h2><p class="small">Agent vám po vyhodnocení pošle kód (začíná znakem [ ). Zkopírujte ho celý a vložte sem.</p>
    <textarea class="in" id="ij" style="min-height:140px" placeholder='[{"name":"Skyr bílý","portion":"1 kelímek 140 g","kcal":88,"p":15.4,"f":0.3,"c":5.6}]'></textarea>
    <div class="row2" style="margin-top:12px"><button class="btn big" id="fx">Zrušit</button><button class="btn primary big" id="fs">Vložit</button></div>`);
  $('#fx').onclick=closeSheet;
  $('#fs').onclick=()=>{const t=$('#ij').value;const a=t.indexOf('['),b=t.lastIndexOf(']');let arr;
    try{arr=JSON.parse(t.slice(a,b+1));if(!Array.isArray(arr))throw 0;}catch(e){toast('Kód se nepodařilo přečíst – zkopírujte ho celý');return;}
    let add=0,upd=0;arr.forEach(x=>{if(!x||!x.name||x.kcal==null)return;const v={name:String(x.name),portion:String(x.portion||''),kcal:+x.kcal,p:x.p==null?null:+x.p,f:x.f==null?null:+x.f,c:x.c==null?null:+x.c};if(x.desc)v.desc=String(x.desc);if(x.meal&&MEALS.includes(x.meal))v.meal=x.meal;
      const ex=ST.foods.find(f=>f.name.toLowerCase()===v.name.toLowerCase());if(ex){Object.assign(ex,v);upd++;}else{ST.foods.push(Object.assign({id:uid(),uses:0},v));add++;}});
    save();closeSheet();toast(`Přidáno ${add}, aktualizováno ${upd}`);renderFood();};
}

// ---------- úprava záznamu, kopírování dne, šablony dnů ----------
function openMealEdit(m){
  if(!m)return;
  const isFav=m.kind==='fav', lab={kcal:'kcal',p:'Bílkoviny g',f:'Tuky g',c:'Sacharidy g'};
  showSheet(`<h2 id="sheettitle">Upravit záznam</h2>`+
    (isFav?`<p><strong>${esc(m.name)}</strong> <span class="small">${esc(m.portion||'porce')}</span></p>
      <label class="l" for="mq">Množství (počet porcí)</label><input class="in" id="mq" inputmode="decimal" value="${fmtNum(m.qty||1)}">`
     :`${m.kind==='photo'?`<label class="l" for="mnm">Název</label><input class="in" id="mnm" value="${esc(m.name||'')}">`:''}
      <label class="l" for="mnt">${m.kind==='photo'?'Poznámka – hlavně množství':'Co jste jedl (a kolik)'}</label><textarea class="in" id="mnt">${esc(m.note||'')}</textarea>`)+
    whenFields(m.date)+
    (isFav?'':`<details style="margin-top:10px" ${m.kcal!=null?'open':''}><summary class="small">Hodnoty (nepovinné)</summary><div class="row2">${['kcal','p','f','c'].map(k=>`<div><label class="l" for="v_${k}">${lab[k]}</label><input class="in" id="v_${k}" inputmode="decimal" value="${m[k]==null?'':fmtNum(m[k])}"></div>`).join('')}</div></details>`)+
    `<div class="row2" style="margin-top:12px"><button class="btn big" id="fx">Zrušit</button><button class="btn primary big" id="fs">Uložit</button></div>`);
  $('#ftime').value=m.time||'12:00';if(MEALS.includes(m.meal))$('#fmeal').value=m.meal;
  $('#fx').onclick=closeSheet;
  $('#fs').onclick=()=>{
    const w=readWhen();
    if(isFav){
      const q=num($('#mq').value);if(!q||q<=0){toast('Zadejte množství');return;}
      const f=ST.foods.find(x=>x.id===m.favId)||favByName(m.name);
      if(f)Object.assign(m,favValues(f,q));else{const k0=m.qty||1;['kcal','p','f','c'].forEach(k=>{if(m[k]!=null)m[k]=r1(m[k]/k0*q);});}
      m.qty=q;
    }else{
      const note=$('#mnt').value.trim();if(m.kind==='text'&&!note){toast('Napište, co jste jedl');return;}
      m.note=note;if(m.kind==='photo')m.name=$('#mnm').value.trim();
      const v={};['kcal','p','f','c'].forEach(k=>v[k]=num($('#v_'+k).value));
      if(v.kcal==null){m.kcal=null;delete m.p;delete m.f;delete m.c;}else Object.assign(m,v);
    }
    Object.assign(m,w);if(m.sent){m.sent=false;m.edited=true;}
    afterAdd(w.date,'Záznam upraven');
  };
}
function openCopyDay(d){
  let dir=d===today()?'from':'to';
  showSheet(`<h2 id="sheettitle">Kopírovat den</h2>
    <div class="seg" role="radiogroup"><button class="btn" data-dir="to">Tento den → jinam</button><button class="btn" data-dir="from">Jiný den → sem</button></div>
    <label class="l" for="cdate" id="clab"></label><input class="in" type="date" id="cdate" value="${d===today()?addDays(d,-1):today()}">
    <p class="small" id="cinfo"></p>
    <div class="row2" style="margin-top:12px"><button class="btn big" id="fx">Zrušit</button><button class="btn primary big" id="fs">Zkopírovat</button></div>`);
  const cnt=x=>ST.meals.filter(m=>m.date===x).length;
  const upd=()=>{const o=$('#cdate').value, src=dir==='to'?d:o, dst=dir==='to'?o:d;
    document.querySelectorAll('.seg [data-dir]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.dir===dir));
    $('#clab').textContent=dir==='to'?'Kam zkopírovat (cílový den)':'Odkud zkopírovat (zdrojový den)';
    $('#cinfo').textContent=o?`Zkopíruje se ${cnt(src)} záznamů z ${fmtDate(src)} do ${fmtDate(dst)}. V cílovém dni už je ${cnt(dst)} záznamů; nic se nepřepíše.`:'Vyberte datum.';};
  document.querySelectorAll('.seg [data-dir]').forEach(b=>b.onclick=()=>{dir=b.dataset.dir;upd();});
  $('#cdate').oninput=upd;upd();
  $('#fx').onclick=closeSheet;
  $('#fs').onclick=()=>{const o=$('#cdate').value;if(!o){toast('Vyberte datum');return;}
    const src=dir==='to'?d:o, dst=dir==='to'?o:d;if(src===dst){toast('Zdroj a cíl jsou stejný den');return;}
    const items=ST.meals.filter(m=>m.date===src).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
    if(!items.length){toast('Zdrojový den je prázdný');return;}
    items.forEach(m=>ST.meals.push(mealFromItem(itemFromMeal(m),dst)));
    afterAdd(dst,`Zkopírováno ${items.length} záznamů`);};
}
function openTemplates(d){
  const tpl=ST.dayTpl||(ST.dayTpl=[]), cnt=ST.meals.filter(m=>m.date===d).length;
  showSheet(`<h2 id="sheettitle">Šablony dnů</h2><p class="small">Šablona vloží do dne ${fmtDate(d)} všechna svá jídla najednou. Jednotlivé záznamy pak jdou upravit nebo smazat.</p>
    <div class="list">${tpl.map(t=>{const s=tplSum(t);return `<div class="item"><div class="top"><strong>${esc(t.name)}</strong><span class="meta">${kfmt(s.kcal)} kcal · B ${Math.round(s.p)} g</span></div>
      <div class="small">${esc(t.items.map(i=>i.name||i.note).join(' · '))}</div>
      <div class="acts"><button class="btn primary" data-usetpl="${t.id}">Vložit do dne</button><button class="btn warn" data-deltpl="${t.id}">Smazat</button></div></div>`;}).join('')||'<p class="empty">Zatím žádná šablona.</p>'}</div>
    <label class="l" for="tname">Uložit zobrazený den jako šablonu (${cnt} záznamů)</label>
    <div class="row2"><input class="in" id="tname" placeholder="např. Den s croissantem"><button class="btn" id="tsave" ${cnt?'':'disabled'}>Uložit šablonu</button></div>
    <div style="margin-top:12px"><button class="btn big" id="fx">Zavřít</button></div>`);
  $('#fx').onclick=closeSheet;
  document.querySelectorAll('[data-usetpl]').forEach(b=>b.onclick=()=>{const t=tpl.find(x=>x.id===b.dataset.usetpl);if(!t)return;
    t.items.forEach(i=>ST.meals.push(mealFromItem(i,d)));afterAdd(d,`Vloženo ${t.items.length} záznamů`);});
  document.querySelectorAll('[data-deltpl]').forEach(b=>b.onclick=()=>{
    if(b.dataset.armed){const ix=tpl.findIndex(x=>x.id===b.dataset.deltpl);if(ix>-1)tpl.splice(ix,1);save();openTemplates(d);toast('Šablona smazána');}
    else{b.dataset.armed='1';b.textContent='Opravdu smazat?';setTimeout(()=>{if(b.isConnected){delete b.dataset.armed;b.textContent='Smazat';}},3000);}});
  $('#tsave').onclick=()=>{const n=$('#tname').value.trim();if(!n){toast('Pojmenujte šablonu');return;}
    const items=ST.meals.filter(m=>m.date===d).sort((a,b)=>(a.time||'').localeCompare(b.time||'')).map(itemFromMeal);
    const ex=tpl.find(x=>x.name.toLowerCase()===n.toLowerCase());if(ex)ex.items=items;else tpl.push({id:uid(),name:n,items});
    save();openTemplates(d);toast('Šablona uložena');};
}

// ---------- export for the agent ----------
function foodSelection(){
  if(foodExpMode==='unsent') return ST.meals.filter(m=>!m.sent);
  const from=addDays(today(),foodExpMode==='7'?-6:-27);return ST.meals.filter(m=>m.date>=from);
}
function foodReport(items){
  const days=[...new Set(items.map(m=>m.date))].sort();const L=[];let pi=0;const names={};
  L.push('# PK jídelníček – balík pro agenta');
  L.push(`Vytvořeno ${fmtDate(today())} ${nowTime()} · ${days.length?`období ${fmtDate(days[0])} – ${fmtDate(days[days.length-1])}`:'bez záznamů'} · záznamů ${items.length} · fotek ${items.filter(m=>m.photoId).length}`);
  L.push('Cíl (fáze objemu): 2 350–2 500 kcal, 150–160 g bílkovin, tuky 65–80 g, sacharidy 260–300 g denně.');
  L.push(DAILY_NOTE);
  L.push('');
  days.forEach(d=>{
    const di=items.filter(m=>m.date===d).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
    const fl=dayFlag(d);
    L.push(`## ${d} (${weekday(d)})${fl.place?' · '+fl.place.toUpperCase():''}${fl.incomplete?' · NEÚPLNÝ ZÁPIS – nepočítat do průměrů':''}`);
    di.forEach(m=>{
      let line=`- ${m.time||'--:--'} · ${m.meal} · `;
      if(m.kind==='fav') line+=`**${m.name}** – ${fmtNum(m.qty)} × (${m.portion||'porce'}) = ${valText(m)} [oblíbené]`;
      else if(m.kind==='photo'){const used=(names[m.date+m.time+m.meal]||0);names[m.date+m.time+m.meal]=used+1;m._file=photoName(m,used);
        line+=`FOTO ${m.photoType==='obal'?'OBAL (tabulka hodnot)':'TALÍŘ'}: ${m._file}${m.name?` · ${m.name}`:''}${m.note?` · „${m.note}“`:''} → ${m.kcal==null?'doplní agent':valText(m)}`;}
      else line+=`POPIS: „${m.note}“ → ${m.kcal==null?'doplní agent':valText(m)}`;
      L.push(line+(m.edited?' [opraveno po odeslání]':''));
    });
    const s=sumDay(di);L.push(`Součet známých hodnot: ${valText(s)||'0 kcal'}${s.pending?` · čeká na odhad: ${s.pending}`:''}`);L.push('');
  });
  if(ST.foods.length){L.push('## Oblíbené potraviny v aplikaci');L.push('| Název | Porce | kcal | B g | T g | S g | Složení |');L.push('| --- | --- | --- | --- | --- | --- | --- |');
    ST.foods.forEach(f=>L.push(`| ${f.name} | ${f.portion||''} | ${fmtNum(f.kcal)} | ${fmtNum(f.p)} | ${fmtNum(f.f)} | ${fmtNum(f.c)} | ${(f.desc||'').replace(/\|/g,'/')} |`));L.push('');}
  L.push('## Pro agenta');
  L.push('1. U FOTO TALÍŘ a POPIS odhadni porci a hodnoty (kcal, B, T, S); u FOTO OBAL přečti tabulku a přepočti na snědené množství.');
  L.push('2. Doplň denní součty, zapiš je do jídelníčku ve složce 04_Vyziva a aktualizuj přehled a grafy.');
  L.push('3. Opakující se potraviny pošli zpět jako kód pro „Vložit od agenta“: [{"name":"…","portion":"…","kcal":0,"p":0,"f":0,"c":0}]');
  L.push('4. Dny označené NEÚPLNÝ ZÁPIS nepočítej do průměrů; dny SLUŽEBNÍ CESTA a CHALUPA vyhodnoť zvlášť.');
  return L.join('\n');
}
function renderFoodExport(el){
  const items=foodSelection().slice().sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  const photos=items.filter(m=>m.photoId).length;
  el.innerHTML=`<h2>Jídlo pro agenta</h2><p class="small">Balík = seznam jídel (text) + fotky. Na iPhonu vyberte <strong>AirDrop</strong> na Mac, nebo rovnou aplikaci Claude.</p>
    <div class="chips" role="group" aria-label="Které záznamy">${[['unsent','Neodeslané'],['7','7 dní'],['28','4 týdny']].map(([k,n])=>`<button class="chip" data-fm="${k}" aria-pressed="${k===foodExpMode}">${n}</button>`).join('')}</div>
    <div class="card"><strong>${items.length}</strong> záznamů · <strong>${photos}</strong> fotek${items.length?` · ${fmtDate(items[0].date)} – ${fmtDate(items[items.length-1].date)}`:''}</div>
    <button class="btn primary big" id="fshare" ${items.length?'':'disabled'}>Sdílet balík jídla</button>
    <p class="small">Po úspěšném odeslání se záznamy označí jako odeslané. Fotky zůstanou v telefonu, dokud záznam nesmažete.</p>`;
  el.querySelectorAll('[data-fm]').forEach(b=>b.onclick=()=>{foodExpMode=b.dataset.fm;renderFoodExport(el);});
  const btn=el.querySelector('#fshare');
  btn.onclick=async()=>{
    btn.disabled=true;btn.textContent='Připravuji balík…';
    try{
      const txt=foodReport(items);const files=[new File([txt],`${today()}_PK_jidlo.md`,{type:'text/markdown'})];
      for(const m of items){if(!m.photoId)continue;const b=await PDB.get(m.photoId);if(b)files.push(new File([b],m._file||photoName(m,0),{type:'image/jpeg'}));}
      if(navigator.canShare&&navigator.canShare({files})){
        await navigator.share({files,title:'PK jídelníček'});
        const sentAt=today();items.forEach(m=>{m.sent=true;m.sentDate=sentAt;delete m.edited;});save();toast('Balík odeslán');
      }else{
        const a=document.createElement('a');a.href=URL.createObjectURL(files[0]);a.download=files[0].name;document.body.appendChild(a);a.click();a.remove();
        toast('Tady lze stáhnout jen text – fotky pošlete z iPhonu');
      }
    }catch(e){if(!(e&&e.name==='AbortError'))toast('Odeslání se nepodařilo');}
    renderFoodExport(el);
  };
}
