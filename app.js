const $=id=>document.getElementById(id);
const KEY='em_buleg_v5_local';
const defaultState={
  adminPin:'1111',
  accounts:[],
  records:[]
};
let state=loadState();
let session={role:null, phone:null};
let currentRecordId=null;

function loadState(){try{return Object.assign({},defaultState,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch{return structuredClone(defaultState)}}
function saveState(){localStorage.setItem(KEY,JSON.stringify(state))}
function structuredClone(obj){return JSON.parse(JSON.stringify(obj))}
function notice(msg,type='notice'){const n=$('topNotice');n.className=type;n.textContent=msg}
function sanitizeRd(v=''){return v.trim().toUpperCase().replace(/\s+/g,'')}
function validPhone(v=''){return /^\d{8}$/.test(v.trim())}
function validPin(v=''){return /^\d{4}$/.test(v.trim())}
function validRd(v=''){return /^[A-ZА-ЯЁӨҮ]{2}\d{8}$/iu.test(sanitizeRd(v))}
function ageBand(age){age=Number(age)||0;return age<5?'0–4':age<15?'5–14':age<25?'15–24':age<45?'25–44':age<65?'45–64':'65+'}
function personTitle(r){return r.mode==='child' ? `${r.childSurname||''} ${r.childGiven||''}`.trim() : `${r.surname||''} ${r.given||''}`.trim()}
function personRd(r){return r.mode==='child' ? sanitizeRd(r.childRd) : sanitizeRd(r.rd)}
function personPhone(r){return r.mode==='child' ? (r.parentPhone||r.phone||'') : (r.phone||'')}
function personAge(r){return Number(r.mode==='child' ? r.childAge : r.age)||0}
function personSex(r){return r.mode==='child' ? (r.childSex||'') : (r.sex||'')}
function personArea(r){return [r.province,r.district,r.area].filter(Boolean).join(' / ')}
function personEmployment(r){return r.mode==='child' ? (r.childStatus||'Хүүхэд') : (r.employment||'')}
function groupOf(r){return Number(r.group)||0}
function groupLabel(g){return g ? `${roman[g]} бүлэг · ${names[g]}` : 'Тодорхойлоогүй'}
function byCount(arr, keyFn){const m=new Map();arr.forEach(x=>{const k=keyFn(x)||'Тодорхойгүй';m.set(k,(m.get(k)||0)+1)});return [...m.entries()].sort((a,b)=>String(a[0]).localeCompare(String(b[0]),'mn'))}
function cell(v){let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}
function showView(name){
  const map={home:'homeView',register:'registerView',citizen:'citizenView',admin:'adminView'};
  Object.entries(map).forEach(([k,id])=>$(id).hidden=k!==name);
  document.querySelectorAll('.navBtn').forEach(b=>b.classList.toggle('alt',b.dataset.view!==name));
}

function updateModeBlocks(){
  const mode=document.querySelector('input[name="profileMode"]:checked')?.value || 'adult';
  $('adultBlock').hidden=mode!=='adult';
  $('childBlock').hidden=mode!=='child';
}
function updateAccountMode(){
  // reserved for later; currently account mode does not alter fields
}

function makeQuestions(root){
  const m={};
  qs.forEach(([id,title,opts])=>{
    const wrap=document.createElement('div');
    const l=document.createElement('label'); l.textContent=title;
    const s=document.createElement('select'); s.append(new Option('Сонгох / тодорхойгүй',''));
    opts.forEach((v,i)=>s.append(new Option(v,String(i))));
    wrap.append(l,s); root.append(wrap); m[id]={wrap,s}; s.onchange=show;
  });
  function show(){
    const c=m.chronic.s.value, n=m.normal.s.value, co=m.course.s.value;
    const vis=['exam','chronic'];
    if(c==='0'){vis.push('normal','ability'); if(n==='1')vis.push('minor')}
    if(c==='1'){vis.push('course','ability'); if(co==='0')vis.push('curable'); if(co==='1')vis.push('comorbid','risk'); if(co==='2')vis.push('comorbid','comp','palliative')}
    Object.entries(m).forEach(([id,o])=>o.wrap.hidden=!vis.includes(id));
  }
  show();
  return {
    read:()=>Object.fromEntries(Object.entries(m).map(([id,o])=>[id,o.wrap.hidden?'':o.s.value])),
    fill:(data={})=>Object.entries(m).forEach(([id,o])=>o.s.value=data[id]??''),
    reset:()=>{Object.values(m).forEach(o=>o.s.value=''); show();},
    show,
  };
}
const questions=makeQuestions($('questions'));

document.querySelectorAll('.navBtn').forEach(b=>b.onclick=()=>showView(b.dataset.view));
document.querySelectorAll('input[name="profileMode"]').forEach(r=>r.onchange=updateModeBlocks);
document.querySelectorAll('input[name="personMode"]').forEach(r=>r.onchange=updateAccountMode);
updateModeBlocks();

$('accountForm').onsubmit=e=>{
  e.preventDefault();
  const phone=$('regPhone').value.trim();
  const pin=$('regPin').value.trim();
  const pin2=$('regPin2').value.trim();
  if(!validPhone(phone)){notice('Утасны дугаар 8 оронтой байна.','danger');return}
  if(!validPin(pin)){notice('PIN код 4 оронтой цифр байна.','danger');return}
  if(pin!==pin2){notice('PIN код таарахгүй байна.','danger');return}
  if(state.accounts.some(a=>a.phone===phone)){notice('Энэ утасны дугаараар аккаунт өмнө нь үүссэн байна.','danger');return}
  state.accounts.push({phone,pin,createdAt:new Date().toISOString()});
  saveState();
  $('accountForm').reset();
  notice('Аккаунт амжилттай үүслээ. Одоо утасны дугаар, PIN-аараа нэвтэрнэ.','ok');
};

$('loginForm').onsubmit=e=>{
  e.preventDefault();
  const phone=$('loginPhone').value.trim(), pin=$('loginPin').value.trim();
  const acc=state.accounts.find(a=>a.phone===phone && a.pin===pin);
  if(!acc){notice('Утасны дугаар эсвэл PIN буруу байна.','danger');return}
  session={role:'citizen',phone};
  currentRecordId=(state.records.find(r=>r.ownerPhone===phone)?.id)||null;
  loadCurrentRecord();
  showView('citizen');
  updateSessionLabel();
  notice('Иргэн амжилттай нэвтэрлээ. Бүртгэлээ бөглөж хадгална уу.','ok');
};

$('adminLoginForm').onsubmit=e=>{
  e.preventDefault();
  const pin=$('adminPin').value.trim();
  if(pin!==state.adminPin){notice('Админ PIN буруу байна.','danger');return}
  session={role:'admin',phone:null};
  renderStats();
  showView('admin');
  notice('Админ хэсэгт амжилттай нэвтэрлээ.','ok');
};

$('logoutBtn').onclick=()=>{
  session={role:null,phone:null}; currentRecordId=null; $('profileForm').reset(); questions.reset(); $('groupResult').hidden=true; updateModeBlocks(); updateSessionLabel(); showView('register'); notice('Системээс гарлаа.');
};

$('birthDate').onchange=()=>syncAge('birthDate','age'); $('childBirthDate').onchange=()=>syncAge('childBirthDate','childAge');
function syncAge(dateId, ageId){const v=$(dateId).value; if(!v) return; const d=new Date(v); if(isNaN(d)) return; const now=new Date(); let age=now.getFullYear()-d.getFullYear(); const m=now.getMonth()-d.getMonth(); if(m<0 || (m===0 && now.getDate()<d.getDate())) age--; $(ageId).value=Math.max(age,0)}

$('profileForm').onsubmit=e=>{
  e.preventDefault();
  if(session.role!=='citizen' || !session.phone){notice('Эхлээд иргэнээр нэвтэрнэ үү.','danger');showView('register');return}
  if(!$('consent').checked){notice('Зөвшөөрөл өгсний дараа хадгална уу.','danger');return}
  const mode=document.querySelector('input[name="profileMode"]:checked')?.value || 'adult';
  const base={
    id: currentRecordId || crypto.randomUUID(),
    ownerPhone: session.phone,
    mode,
    phone: session.phone,
    province:$('province').value.trim(), district:$('district').value.trim(), area:$('area').value.trim(), address:$('address').value.trim(),
    waterSource:$('waterSource').value, housingType:$('housingType').value,
    smoking:$('smoking').value, alcohol:$('alcohol').value,
    consent:true,
    updatedAt:new Date().toISOString(),
    createdAt: currentRecordId ? (state.records.find(r=>r.id===currentRecordId)?.createdAt || new Date().toISOString()) : new Date().toISOString()
  };
  let rec;
  if(mode==='adult'){
    rec={...base,
      rd:sanitizeRd($('rd').value), surname:$('surname').value.trim(), given:$('given').value.trim(), birthDate:$('birthDate').value,
      age:Number($('age').value||0), sex:$('sex').value, familyRole:$('familyRole').value, employment:$('employment').value,
      parentName:'', parentRelation:'', parentRd:'', parentPhone:'', childRd:'', childSurname:'', childGiven:'', childBirthDate:'', childAge:'', childSex:'', childStatus:''
    };
    if(!validRd(rec.rd)){notice('Том хүний РД-г 2 үсэг, 8 цифрээр зөв оруулна уу.','danger');return}
    if(!rec.surname || !rec.given || !rec.sex || !rec.age){notice('Овог, нэр, нас, хүйсийг бүрэн бөглөнө үү.','danger');return}
  } else {
    rec={...base,
      rd:'', surname:'', given:'', birthDate:'', age:'', sex:'', familyRole:'', employment:'Хүүхэд',
      parentName:$('parentName').value.trim(), parentRelation:$('parentRelation').value, parentRd:sanitizeRd($('parentRd').value), parentPhone:$('parentPhone').value.trim(),
      childRd:sanitizeRd($('childRd').value), childSurname:$('childSurname').value.trim(), childGiven:$('childGiven').value.trim(), childBirthDate:$('childBirthDate').value,
      childAge:Number($('childAge').value||0), childSex:$('childSex').value, childStatus:$('childStatus').value || 'Хүүхэд'
    };
    if(!validRd(rec.childRd)){notice('Хүүхдийн РД-г 2 үсэг, 8 цифрээр зөв оруулна уу.','danger');return}
    if(rec.parentRd && !validRd(rec.parentRd)){notice('Эцэг / эхийн РД буруу байна.','danger');return}
    if(rec.parentPhone && !validPhone(rec.parentPhone)){notice('Эцэг / эхийн утас буруу байна.','danger');return}
    if(!rec.parentName || !rec.parentRelation || !rec.childSurname || !rec.childGiven || !rec.childSex || !rec.childAge){notice('Эцэг / эх болон хүүхдийн мэдээллийг бүрэн бөглөнө үү.','danger');return}
  }
  const dup = state.records.find(r=> r.id!==rec.id && (personRd(r)===personRd(rec) || (mode==='adult' && personPhone(r)===rec.phone && r.mode==='adult')));
  if(dup){notice('Энэ иргэн / хүүхэд өмнө нь бүртгэгдсэн байна. Давхардуулж бүртгэхгүй.','danger');return}
  const idx=state.records.findIndex(r=>r.id===rec.id);
  if(idx>=0) state.records[idx]={...state.records[idx],...rec}; else state.records.push({...rec, group:0, groupName:'', clinical:{}});
  currentRecordId=rec.id;
  saveState();
  notice('Бүртгэл хадгалагдлаа. Одоо асуумж бөглөж бүлэг тооцоолж болно.','ok');
  loadCurrentRecord();
};

$('calcBtn').onclick=()=>{
  if(session.role!=='citizen' || !currentRecordId){notice('Эхлээд үндсэн бүртгэлээ хадгална уу.','danger');return}
  const rec=state.records.find(r=>r.id===currentRecordId); if(!rec){notice('Бүртгэл олдсонгүй.','danger');return}
  const clinical=questions.read();
  const group=classify(clinical);
  rec.group=group; rec.groupName=names[group]; rec.clinical=clinical;
  rec.riskBp=$('riskBp').value; rec.riskSugar=$('riskSugar').value; rec.childGrowth=$('childGrowth').value; rec.childVaccination=$('childVaccination').value;
  rec.assessedAt=new Date().toISOString();
  saveState();
  $('groupResult').hidden=false;
  $('groupResult').textContent=`${group?roman[group]+' бүлэг · ':''}${names[group]}\n${descriptions[group]}`;
  notice('Эрүүл мэндийн бүлэг тооцоологдлоо.','ok');
};

$('refreshStats').onclick=()=>renderStats();
$('exportCsv').onclick=()=>{
  const lines=[['Төрөл','РД','Овог','Нэр','Нас','Хүйс','Утас','Хаяг','ЭМ бүлэг','Ажил эрхлэлт','Тамхи','Архи','Ус','Сууц']];
  state.records.forEach(r=>lines.push([
    r.mode==='child'?'Хүүхэд':'Том хүн', personRd(r), r.mode==='child'?r.childSurname:r.surname, r.mode==='child'?r.childGiven:r.given,
    personAge(r), personSex(r), personPhone(r), personArea(r), groupLabel(groupOf(r)), personEmployment(r), r.smoking||'', r.alcohol||'', r.waterSource||'', r.housingType||''
  ]));
  const blob=new Blob(['\ufeff'+lines.map(x=>x.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='EM_buleg_V5_local.csv'; a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$('clearLocal').onclick=()=>{
  if(!confirm('Локал туршилтын бүх бүртгэлийг устгах уу?')) return;
  state=structuredClone(defaultState); saveState(); renderStats(); notice('Локал туршилтын сан цэвэрлэгдлээ. Админ PIN дахин 1111 боллоо.','ok');
};

function loadCurrentRecord(){
  if(!currentRecordId){$('profileForm').reset(); questions.reset(); $('groupResult').hidden=true; updateModeBlocks(); return}
  const r=state.records.find(x=>x.id===currentRecordId); if(!r)return;
  document.querySelector(`input[name="profileMode"][value="${r.mode}"]`).checked=true; updateModeBlocks();
  ['province','district','area','address','waterSource','housingType','smoking','alcohol'].forEach(id=>$(id).value=r[id]??'');
  $('consent').checked=!!r.consent;
  if(r.mode==='adult'){
    $('rd').value=r.rd||''; $('surname').value=r.surname||''; $('given').value=r.given||''; $('birthDate').value=r.birthDate||''; $('age').value=r.age||''; $('sex').value=r.sex||''; $('familyRole').value=r.familyRole||''; $('employment').value=r.employment||'';
  } else {
    $('parentName').value=r.parentName||''; $('parentRelation').value=r.parentRelation||''; $('parentRd').value=r.parentRd||''; $('parentPhone').value=r.parentPhone||''; $('childRd').value=r.childRd||''; $('childSurname').value=r.childSurname||''; $('childGiven').value=r.childGiven||''; $('childBirthDate').value=r.childBirthDate||''; $('childAge').value=r.childAge||''; $('childSex').value=r.childSex||''; $('childStatus').value=r.childStatus||'Хүүхэд';
  }
  questions.fill(r.clinical||{}); questions.show();
  $('riskBp').value=r.riskBp||''; $('riskSugar').value=r.riskSugar||''; $('childGrowth').value=r.childGrowth||''; $('childVaccination').value=r.childVaccination||'';
  if(r.group){$('groupResult').hidden=false; $('groupResult').textContent=`${roman[r.group]} бүлэг · ${names[r.group]}\n${descriptions[r.group]}`;} else {$('groupResult').hidden=true}
}
function updateSessionLabel(){
  if(session.role==='citizen') $('sessionLabel').textContent=`Иргэн · +976 ${session.phone}`;
  else if(session.role==='admin') $('sessionLabel').textContent='Админ';
  else $('sessionLabel').textContent='Нэвтрээгүй байна';
}

function statBox(label,value){return `<div class="box"><div class="muted small">${label}</div><div class="big">${value}</div></div>`}
function renderStats(){
  const rows=state.records;
  $('statTop').innerHTML=[
    statBox('Нийт бүртгэл',rows.length),
    statBox('Хүүхдийн бүртгэл',rows.filter(r=>r.mode==='child').length),
    statBox('Том хүний бүртгэл',rows.filter(r=>r.mode==='adult').length),
    statBox('Бүлэг тогтоосон',rows.filter(r=>groupOf(r)>0).length)
  ].join('');
  const bars=$('bars'); bars.innerHTML='';
  [1,2,3,4,5,0].forEach(g=>{
    const c=rows.filter(r=>groupOf(r)===g).length; const p=rows.length?((c/rows.length)*100).toFixed(1):'0.0';
    const div=document.createElement('div');
    div.innerHTML=`<div class="row" style="justify-content:space-between"><strong>${g?roman[g]+' бүлэг':'Тодорхойлоогүй'}</strong><span>${c} (${p}%)</span></div><div class="bar"><i style="width:${p}%"></i></div>`;
    bars.append(div);
  });
  const groups=[
    ['Хүйс',r=>personSex(r)||'Тодорхойгүй'],
    ['Насны бүлэг',r=>ageBand(personAge(r))],
    ['Ажил эрхлэлт',r=>personEmployment(r)||'Тодорхойгүй'],
    ['Ундны ус',r=>r.waterSource||'Тодорхойгүй'],
    ['Орон сууц',r=>r.housingType||'Тодорхойгүй'],
    ['Тамхи',r=>r.smoking||'Тодорхойгүй'],
    ['Архи',r=>r.alcohol||'Тодорхойгүй'],
    ['Байршил',r=>personArea(r)||'Тодорхойгүй']
  ];
  const root=$('breakdowns'); root.innerHTML='';
  groups.forEach(([title,keyFn])=>{
    const card=document.createElement('div'); card.className='card';
    const h=document.createElement('h3'); h.textContent=title; card.append(h);
    byCount(rows,keyFn).forEach(([k,c])=>{const p=rows.length?((c/rows.length)*100).toFixed(1):'0.0'; const pEl=document.createElement('p'); pEl.textContent=`${k} — ${c} (${p}%)`; card.append(pEl)});
    root.append(card);
  });
  const list=$('recordList'); list.innerHTML='';
  if(!rows.length){list.innerHTML='<div class="item">Бүртгэл алга.</div>'; return}
  rows.slice().reverse().forEach(r=>{
    const item=document.createElement('div'); item.className='item';
    item.innerHTML=`<div class="row" style="justify-content:space-between"><strong>${personTitle(r)||'(Нэр ороогүй)'}</strong><span class="pill">${r.mode==='child'?'Хүүхэд':'Том хүн'}</span></div>
    <p>${personRd(r)} · ${personPhone(r)||'-'} · ${personAge(r)} нас · ${personSex(r)||'-'}</p>
    <p class="muted">${personArea(r)} ${r.address||''}</p>
    <p>${groupLabel(groupOf(r))}</p>
    <p class="small muted">Ажил эрхлэлт: ${personEmployment(r)||'-'} · Ус: ${r.waterSource||'-'} · Сууц: ${r.housingType||'-'}</p>`;
    list.append(item);
  });
}

(function init(){
  updateSessionLabel();
  renderStats();
  showView('home');
  notice('V5 туршилтын хувилбар бэлэн боллоо. Иргэд 4 оронтой PIN-аар нэвтрэх, том хүн болон хүүхдийн бүртгэл үүсгэх, давхардал шалгах боломжтой.','ok');
})();

if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}))}
