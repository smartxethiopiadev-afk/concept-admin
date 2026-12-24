const $=s=>document.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>`&#${c.charCodeAt(0)};`);
const say=t=>{const m=$('#msg');m.textContent=t;m.style.display='block';clearTimeout(say.t);say.t=setTimeout(()=>m.style.display='none',5000)};
const ok=r=>{if(r.error)throw r.error;return r};
const guard=fn=>async(...a)=>{try{await fn(...a)}catch(e){say('ስህተት: '+e.message)}};
let db,cur='home',page=0,q='',grade='';

// f: form fields [column, label, type]
const T={
 questions:{name:'ጥያቄዎች',title:'question_text',sort:'order_index',search:'question_text',grade:1,add:1,
  f:[['grade','ክፍል','number'],['subject','ትምህርት'],['unit_number','ምዕራፍ','number'],['question_number','ተራ ቁጥር','number'],['question_category','ምድብ',['practice','exam','entrance_12']],['question_type','ዓይነት',['multiple_choice','true_false','blank_space']],['question_text','ጥያቄ','area'],['explanation','ማብራሪያ','area'],['question_image_url','ምስል','file'],['is_active','ይታይ','bool']]},
 learning_contents:{name:'ይዘቶች',title:'title',sort:'order_index',search:'title',grade:1,add:1,
  f:[['content_type','ዓይነት',['short_note','video','announcement','price_plan','how_to_start','motivation','app_tutorial']],['title','ርዕስ'],['description','መግለጫ','area'],['grade','ክፍል','number'],['subject','ትምህርት'],['unit_number','ምዕራፍ','number'],['order_index','ቅደም ተከተል','number'],['pdf_url','PDF','file'],['video_url','ቪዲዮ ሊንክ'],['cover_image_url','ሽፋን ምስል','file'],['price_plan_html','የዋጋ HTML','area'],['is_active','ይታይ','bool']]},
 videos:{name:'ቪዲዮ',title:'title',sort:'order_index',search:'title',grade:1,add:1,
  f:[['title','ርዕስ'],['grade','ክፍል','number'],['subject','ትምህርት'],['unit_number','ምዕራፍ','number'],['order_index','ቅደም ተከተል','number'],['video_url','ቪዲዮ','file'],['youtube_video_id','YouTube ID'],['thumbnail_url','ምስል','file']]},
 payment_submissions:{name:'ክፍያ',title:'student_name',sort:'submitted_at',desc:1,search:'student_name',info:['user_phone','grade','package_type','amount_paid','transaction_ref','status'],f:[]},
 feedback_reports:{name:'አስተያየት',title:'title',sort:'created_at',desc:1,search:'title',info:['author_name','author_phone','description','status'],f:[['status','ሁኔታ'],['admin_notes','ምላሽ','area']]},
 student_progress:{name:'ተማሪዎች',title:'student_name',sort:'updated_at',desc:1,search:'student_name',grade:1,info:['student_phone','subject','composite_mastery','exam_12_score'],f:[]}
};

function login(){
 $('#nav').hidden=$('#out').hidden=true;
 $('#app').innerHTML=`<form id="lf"><h2>አስተዳዳሪ መግቢያ</h2>
 <label>Supabase URL<input name="url" type="url" required value="${esc(localStorage.url)}"></label>
 <label>Anon key<input name="key" required value="${esc(localStorage.key)}"></label>
 <label>ኢሜይል<input name="email" type="email" required></label>
 <label>የይለፍ ቃል<input name="password" type="password" required></label><button class="pri">ግባ</button></form>`;
 $('#lf').onsubmit=guard(async e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));
  localStorage.url=d.url.trim();localStorage.key=d.key.trim();connect();
  ok(await db.auth.signInWithPassword({email:d.email,password:d.password}));await start()});
}
const connect=()=>db=supabase.createClient(localStorage.url,localStorage.key);
async function start(){
 if(!ok(await db.rpc('is_app_admin')).data){await db.auth.signOut();throw Error('ይህ አካውንት አስተዳዳሪ አይደለም')}
 $('#nav').hidden=$('#out').hidden=false;go('home');
}
function go(t){cur=t;page=0;q='';grade='';
 $('#nav').innerHTML=[['home',{name:'መነሻ'}],...Object.entries(T)].map(([k,v])=>`<button data-go="${k}" class="${k==t?'on':''}">${v.name}</button>`).join('');
 guard(t=='home'?home:list)();
}
async function home(){
 $('#app').innerHTML='<div class="stats"></div>';
 const c=await Promise.all(Object.keys(T).map(k=>db.from(k).select('*',{count:'exact',head:true})));
 if(cur!='home')return;
 $('.stats').innerHTML=Object.entries(T).map(([k,v],i)=>`<button data-go="${k}"><b>${c[i].error?'!':c[i].count}</b>${v.name}</button>`).join('');
}
let rows=[];
async function list(){
 const t=cur,c=T[t];
 let r=db.from(t).select('*').order(c.sort,{ascending:!c.desc}).range(page*30,page*30+29);
 if(q)r=r.ilike(c.search,`%${q}%`);if(grade)r=r.eq('grade',+grade);
 const data=ok(await r).data;if(t!=cur)return;rows=data;
 $('#app').innerHTML=`<div class="row"><input id="q" placeholder="ፈልግ" value="${esc(q)}">${c.grade?`<select id="g"><option value="">ሁሉም ክፍል</option>${[9,10,11,12].map(n=>`<option ${grade==n?'selected':''}>${n}</option>`).join('')}</select>`:''}
 ${c.add?'<button class="pri" data-edit="-1">+ አዲስ</button>':''}${t=='questions'?'<label>በጅምላ ጫን (JSON)<input type="file" id="bulk" accept=".json"></label>':''}</div>`+
 (rows.map((x,i)=>`<div class="item"><b>${esc(x[c.title]||'(ርዕስ የለም)')}</b><small>${(c.info||['grade','subject','unit_number','content_type']).filter(k=>x[k]!=null).map(k=>esc(x[k])).join(' | ')}</small><div class="row">
 ${/^https?:/.test(x.receipt_image_url)?`<a href="${esc(x.receipt_image_url)}" target="_blank" rel="noopener">ደረሰኝ እይ</a>`:''}
 ${t=='payment_submissions'&&x.status=='pending'?`<button class="pri" data-pay="approve" data-i="${i}">አጽድቅ</button><button data-pay="reject" data-i="${i}">ውድቅ</button>`:''}
 ${c.f.length?`<button data-edit="${i}">አስተካክል</button>`:''}<button class="bad" data-del="${i}">ሰርዝ</button></div></div>`).join('')||'<p>ምንም አልተገኘም።</p>')+
 `<div class="row">${page?'<button data-page="-1">ቀዳሚ</button>':''}${rows.length==30?'<button data-page="1">ቀጣይ</button>':''}</div>`;
}
function field([k,l,type],v){
 let h;
 if(Array.isArray(type))h=`<select name="${k}">${[...new Set([v,...type].filter(Boolean))].map(o=>`<option ${o==v?'selected':''}>${esc(o)}</option>`).join('')}</select>`;
 else if(type=='area')h=`<textarea name="${k}">${esc(v)}</textarea>`;
 else if(type=='bool')h=`<select name="${k}"><option value="true">አዎ</option><option value="false" ${v===false?'selected':''}>አይ</option></select>`;
 else h=`<input name="${k}" type="${type=='number'?'number':'text'}" value="${esc(v)}">${type=='file'?`<input type="file" data-up="${k}">`:''}`;
 return `<label>${l}${h}</label>`;
}
function edit(i){
 const t=cur,c=T[t],x=rows[i]||{},d=$('#dlg'),o=x.options||[];
 const opts=t=='questions'?`<p>ምርጫዎች (ትክክለኛውን ምረጥ)</p>${[0,1,2,3,4].map(n=>`<div class="row"><input type="radio" name="right" value="${n}" style="width:auto" ${o[n]?.is_correct?'checked':''}><input name="o${n}" placeholder="${'ABCDE'[n]}" value="${esc(o[n]?.text)}"></div>`).join('')}<label>የባዶ ቦታ መልስ<input name="blank_answer" value="${esc(x.blank_answer)}"></label>`:'';
 d.innerHTML=`<form>${c.f.map(f=>field(f,x[f[0]])).join('')}${opts}<div class="row"><button class="pri">አስቀምጥ</button><button type="button" data-close>ዝጋ</button></div></form>`;
 d.showModal();
 d.querySelector('form').onsubmit=guard(async e=>{e.preventDefault();const fd=new FormData(e.target),p={};
  for(const [k,,type] of c.f){const v=String(fd.get(k)).trim();p[k]=type=='bool'?v=='true':v===''?null:type=='number'?+v:v}
  if(t=='questions'){
   const type=p.question_type,right=fd.get('right');
   if(type=='blank_space')p.blank_answer=fd.get('blank_answer')||null;
   else if(type!='matching'){
    const list=[0,1,2,3,4].map(n=>({...o[n],text:fd.get('o'+n).trim(),is_correct:String(n)===right,key:'ABCDE'[n]})).filter(a=>a.text);
    if(list.length<2||!list.some(a=>a.is_correct))throw Error('ቢያንስ 2 ምርጫ እና ትክክለኛ መልስ ያስፈልጋል');
    p.options=list;if(type=='true_false')p.correct_boolean=/^(true|እውነት)$/i.test(list.find(a=>a.is_correct).text);
   }
  }
  await save(t,p,x.id);d.close();say('ተቀምጧል');await list()});
}
async function save(t,p,id){
 if(id!=null)return changed(await db.from(t).update(p).eq('id',id).select());
 let r=await db.from(t).insert(p);
 if(r.error?.code=='23502'&&r.error.message.includes('"id"'))r=await db.from(t).insert({id:crypto.randomUUID(),...p});
 ok(r);
}
function changed(r){if(!ok(r).data.length)throw Error('ምንም አልተቀየረም (ፈቃድ የለም)')}
document.addEventListener('click',guard(async e=>{
 const b=e.target.closest('button');if(!b)return;const s=b.dataset;
 if(b.id=='out'){await db.auth.signOut();login()}
 if(s.go)go(s.go);if('close' in s)$('#dlg').close();
 if(s.edit)edit(+s.edit);
 if(s.page){page+=+s.page;await list()}
 if(s.del&&confirm('በእርግጥ ይሰረዝ? መመለስ አይቻልም')){changed(await db.from(cur).delete().eq('id',rows[s.del].id).select());await list()}
 if(s.pay&&confirm(s.pay=='approve'?'ክፍያው ይጽደቅ?':'ክፍያው ውድቅ ይሁን?')){ok(await db.rpc(s.pay+'_payment_submission',{p_submission_id:rows[s.i].id}));say('ተፈጽሟል');await list()}
}));
document.addEventListener('change',guard(async e=>{
 const el=e.target;
 if(el.id=='q'||el.id=='g'){el.id=='q'?q=el.value:grade=el.value;page=0;await list()}
 if(el.dataset.up&&el.files[0]){const f=el.files[0],path=`admin/${Date.now()}_${f.name.replace(/[^\w.]/g,'_')}`;say('በመጫን ላይ...');
  ok(await db.storage.from('videos').upload(path,f));el.form.elements[el.dataset.up].value=db.storage.from('videos').getPublicUrl(path).data.publicUrl;say('ተጭኗል')}
 if(el.id=='bulk'){const a=JSON.parse(await el.files[0].text());
  if(!Array.isArray(a)||!a.length)throw Error('JSON ዝርዝር (array) መሆን አለበት');
  if(confirm(a.length+' ጥያቄዎች ይጫኑ?')){ok(await db.from('questions').upsert(a.map(x=>({id:crypto.randomUUID(),...x}))));say('ተጭነዋል');await list()}el.value=''}
}));
guard(async()=>{if(localStorage.url){connect();if((await db.auth.getSession()).data.session)return await start()}login()})();
