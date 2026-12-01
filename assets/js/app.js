(function(){'use strict';
  const $=x=>document.getElementById(x);
  const C=window.YZM201_CONFIG||{};
  const S={topics:[],category:'',mode:'preview',open:false,busy:false,chosen:null};
  const safeUrl=url=>/^https:\/\/[^\s"'<>]+$/i.test(String(url||''))?String(url):null;
  const wait=t=>new Promise(r=>setTimeout(r,t));
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const categories=()=>Array.from(new Set(S.topics.map(t=>t.category)));
  const allowed=()=>S.mode!=='preview'&&S.open;
  let refreshPromise=null, receiptDocument=null;
  function text(id,val){$(id).textContent=String(val);}
  function banner(title,detail,type){text('syncTitle',title);text('syncDetails',detail);$('syncBanner').className='system-banner '+(type||'');}
  function setResponse(items,{mode,open}){
    const indexed=new Map();
    items.forEach(v=>{const id=Number(v.id);if(!Number.isInteger(id)||id<1||id>210||indexed.has(id))return;indexed.set(id,{id,category:String(v.category||''),title:String(v.title||''),description:String(v.description||''),url:String(v.url||''),organization:String(v.organization||''),method:String(v.method||''),doi:String(v.doi||''),available:v.available!==false});});
    S.topics=[...indexed.values()].sort((a,b)=>a.id-b.id);
    S.mode=mode;S.open=open;
    if(!categories().includes(S.category))S.category=categories()[0]||'';
    const prior=S.chosen?.id;S.chosen=S.topics.find(t=>t.id===prior && t.available)||null;
    renderAll();
  }
  async function staticPreview(){
    const r=await fetch('assets/js/topics.json',{cache:'no-store'});if(!r.ok)throw new Error('topics.json dosyası bulunamadı');
    const data=await r.json();if(!Array.isArray(data)||data.length!==210)throw new Error('Konu kataloğu eksik');
    setResponse(data,{mode:'preview',open:false});
    banner('Önizleme modu','Arayüz çalışıyor; öğrenci kaydı için yerel test sunucusu veya Google Apps Script gerekir.','is-warning');
  }
  async function refresh(){
    if(refreshPromise)return refreshPromise;
    refreshPromise=(async()=>{
      try{
        const r=await window.YZM201_API.topics();
        if(!r||r.ok!==true||!Array.isArray(r.topics)||r.topics.length!==210||(!r.localDemo&&r.course!=='YZM201'))throw new Error('Sunucudan 210 konu gelmedi.');
        const mode=r.localDemo===true?'local':'live';
        setResponse(r.topics,{mode,open:r.registrationOpen===true});
        if(mode==='local')banner('Yerel test modu','Kayıtlar yalnızca bilgisayarınızdaki test dosyasına yazılır. Gerçek Google Sheets etkilenmez.','is-warning');
        else if(r.registrationOpen===true)banner('Canlı kayıt açık','Bilgiler Google Sheets kayıt sunucusundan doğrulandı.','is-live');
        else banner('Canlı bağlantı · Kayıt kapalı','Konu durumları güncel; yeni kayıtlar öğretim üyesi tarafından kapatılmış.','is-warning');
      }catch(err){
        // Önceden bilinen boş konuları ağ arızasında güvenli kabul ETME.
        await staticPreview();
        banner('Canlı bağlantı doğrulanamadı','Yalnızca önizleme açık; kayıt yapmak için sunucu bağlantısını kontrol edin.','is-warning');
      }
    })();
    try{await refreshPromise;}finally{refreshPromise=null;}
  }
  function renderStats(){
    const n=S.topics.length,taken=S.topics.filter(t=>!t.available).length,free=n-taken;
    text('statTotal',n||210);text('statTaken',S.mode==='preview'?'—':taken);text('statFree',S.mode==='preview'?'—':free);
    text('statOpen',S.mode==='preview'?'Önizleme':S.mode==='local'?'TEST':S.open?'Açık':'Kapalı');
    $('statOpen').closest('.stat-card').classList.toggle('status-closed',!allowed());
    text('legendFree',S.mode==='preview'?'—':free);text('legendTaken',S.mode==='preview'?'—':taken);
    const percent=S.mode==='preview'?100:Math.round(free/Math.max(n,1)*100);
    text('ringPercent',S.mode==='preview'?'—':'%'+percent);
    $('progressRing').style.background=`conic-gradient(#06b7d2 0 ${percent}%, #cad6e6 ${percent}% 100%)`;
    text('mapNote',S.mode==='preview'?'Önizlemede bütün konular örnek olarak gösterilir. Canlı doluluk doğrulanmamıştır.':`${n} konudan ${taken} tanesi seçilmiş, ${free} konu hâlâ uygun.`);
    $('registerButton').disabled=!allowed()||!S.chosen||S.busy;
  }
  function renderMap(){
    $('topicMap').innerHTML=S.topics.map(t=>{
      const taken=S.mode!=='preview'&&!t.available;
      const isChosen=S.chosen?.id===t.id;
      return `<button type="button" class="map-cell ${taken?'is-taken':'is-free'} ${S.mode==='preview'?'is-preview':''} ${isChosen?'is-current':''}" data-topic="${t.id}" ${taken||!allowed()?'disabled':''} title="${esc('#'+t.id+' '+t.title+(taken?' — SEÇİLDİ':' — BOŞ'))}" aria-label="${esc(t.id+'. konu: '+t.title+(taken?' (Seçilmiş)':' (Boş)'))}">${t.id}</button>`;
    }).join('');
  }
  function renderFilters(){
    $('filters').innerHTML=categories().map((cat,i)=>{
      const free=S.topics.filter(t=>t.category===cat&&(S.mode==='preview'||t.available)).length;
      const icons=['⌘','◉','◈','◇','♢','⛨','♙','▤','▱'];
      return `<button class="filter ${S.category===cat?'active':''}" type="button" data-category="${esc(cat)}" aria-pressed="${S.category===cat}"><span class="filter-dot">${icons[i%icons.length]}</span>${esc(cat)} <span class="filter-count">${free}</span></button>`;
    }).join('');
  }
  function visibleTopics(){
    // OOP davranışı: seçilen konular yalnızca haritada gri görünür, listede hiç yer almaz.
    return S.topics.filter(t=>t.category===S.category&&t.available);
  }
  function renderTopics(){
    const list=visibleTopics();text('categoryName',S.category||'Sunum Konuları');text('resultCount',list.length+' boş konu');
    $('emptyMessage').hidden=list.length>0;
    $('topicRows').innerHTML=list.map(t=>{
      const link=safeUrl(t.url);const doi=safeUrl(t.doi)||(/^10\.\d+\//.test(t.doi)?safeUrl('https://doi.org/'+t.doi):null);
      return `<article class="topic-row"><span class="topic-id">${t.id}</span><div class="topic-info"><h3>${esc(t.title)}</h3><p>${esc(t.description)}</p>${t.method?`<p class="method-note">Yöntem: ${esc(t.method)}</p>`:''}${link?`<a class="topic-link" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(t.organization||'Araştırma kaynağı')} <span aria-hidden="true">↗</span></a>`:''}${doi?` <a class="topic-link" href="${esc(doi)}" target="_blank" rel="noopener noreferrer">Akademik makale ↗</a>`:''}</div><div class="topic-action"><span class="topic-tag ${S.chosen?.id===t.id?'is-pending':''}">${S.chosen?.id===t.id?'SEÇİME HAZIR':'BOŞ'}</span><button class="topic-btn" type="button" data-topic="${t.id}" ${!allowed()?'disabled':''}>Konuyu seç</button></div></article>`;
    }).join('');
  }
  function renderSelection(){
    $('selectionPreview').hidden=!S.chosen;
    $('choicePlaceholder').hidden=!!S.chosen;
    if(S.chosen)text('previewTitle','#'+S.chosen.id+' · '+S.chosen.title);
    $('registerButton').disabled=!allowed()||!S.chosen||S.busy;
  }
  function renderAll(){renderStats();renderMap();renderFilters();renderTopics();renderSelection();}
  function choose(id,scroll){
    if(!allowed()||S.busy)return;
    const found=S.topics.find(t=>t.id===id&&t.available);if(!found)return;
    S.chosen=found;renderStats();renderMap();renderTopics();renderSelection();
    $('feedback').hidden=true;
    if(scroll)document.getElementById('registration').scrollIntoView({behavior:'smooth',block:'start'});
  }
  function feedback(message,type){$('feedback').hidden=false;$('feedback').className='form-feedback '+type;$('feedback').textContent=message;}
  function validate(){
    const no=$('studentNo').value.trim();const first=$('firstName').value.trim(),last=$('lastName').value.trim();
    if(!S.chosen)return {error:'Önce boş konulardan birini seçin.'};
    if(!/^\d{7,12}$/.test(no))return {error:'Geçerli bir öğrenci numarası yazın.'};
    if(first.length<1||first.length>75||last.length<1||last.length>75)return {error:'Ad ve soyad bilgilerini kontrol edin.'};
    if(!$('consent').checked)return {error:'Konu seçimini onaylamanız gerekiyor.'};
    return {data:{studentNo:no,firstName:first,lastName:last,topicId:S.chosen.id}};
  }
  function clearReceipt(){receiptDocument=null;$('receiptPanel').hidden=true;text('receiptSummary','');}
  async function downloadReceipt(){
    if(!receiptDocument)return;
    const button=$('downloadReceipt');button.disabled=true;
    try{await window.YZM201_PDF.download(receiptDocument);text('pdfStatus','PDF indirme isteği gönderildi. Gerekirse yeniden indirebilirsiniz.');}
    catch(e){text('pdfStatus','PDF oluşturulamadı. Kayıt korunuyor; yeniden indirmeyi deneyin.');}
    finally{button.disabled=false;}
  }
  function showReceipt(doc,automatic){
    if(!doc){feedback('Kayıt bulundu ancak belge bilgileri gelmedi. Apps Script sürümünü kontrol edin.','error');return;}
    receiptDocument=doc;$('receiptPanel').hidden=false;
    text('receiptSummary',doc.firstName+' '+doc.lastName+' · #'+doc.topicId+' · '+doc.week+'. Hafta');
    text('pdfStatus','Belgenizi saklayınız.');
    if(automatic)downloadReceipt();
  }
  async function submit(event){
    event.preventDefault();if(S.busy)return;
    if(!allowed()){feedback('Kayıt şu anda kapalı veya sunucu bağlantısı doğrulanamadı.','error');return;}
    const v=validate();if(v.error){feedback(v.error,'error');return;}
    clearReceipt();S.busy=true;renderStats();renderSelection();$('savingOverlay').hidden=false;
    const start=Date.now();let outcome,err;
    try{outcome=await window.YZM201_API.register(v.data);}catch(e){err=e;}
    await wait(Math.max(0,(Number(C.SAVE_LOADING_MS)||1800)-(Date.now()-start)));
    $('savingOverlay').hidden=true;S.busy=false;
    if(err){feedback(err.message,'error');renderStats();renderSelection();return;}
    if(outcome?.ok){
      feedback('Kayıt başarılı! #'+v.data.topicId+' numaralı konu size ayrıldı. Sunum haftanız: '+outcome.week+'. Hafta. Aynı öğrenci tekrar kayıt yapamaz.','success');
      const confirmed=S.topics.find(t=>t.id===v.data.topicId);
      if(confirmed)confirmed.available=false;
      S.chosen=null;$('registerForm').reset();renderAll();showReceipt(outcome.document,true);
      await refresh();return;
    }
    feedback(outcome?.message||'İşlem başarısız.','error');
    if(['TOPIC_TAKEN','ALREADY_SELECTED'].includes(outcome?.code))await refresh();
    renderStats();renderSelection();
  }
  function listeners(){
    $('topicMap').addEventListener('click',e=>{const b=e.target.closest('[data-topic]');if(b)choose(Number(b.dataset.topic),true);});
    $('topicRows').addEventListener('click',e=>{const b=e.target.closest('button[data-topic]');if(b)choose(Number(b.dataset.topic),true);});
    $('filters').addEventListener('click',e=>{const b=e.target.closest('button[data-category]');if(!b)return;S.category=b.dataset.category;renderFilters();renderTopics();});
    $('clearChoice').addEventListener('click',()=>{S.chosen=null;renderStats();renderMap();renderTopics();renderSelection();$('feedback').hidden=true;});
    $('registerForm').addEventListener('submit',submit);
    $('refreshBtn').addEventListener('click',refresh);
    $('downloadReceipt').addEventListener('click',downloadReceipt);
    $('clearReceipt').addEventListener('click',clearReceipt);
  }
  async function boot(){
    listeners();const start=Date.now();
    try{await refresh();}catch(err){banner('Konu listesi yüklenemedi','index.html ve assets/js/topics.json dosyalarını kontrol edin.','is-warning');}
    await wait(Math.max(0,(Number(C.MIN_LOADING_MS)||1200)-(Date.now()-start)));
    $('preloader').classList.add('hidden');setTimeout(()=>$('preloader').remove(),380);
    setInterval(()=>{if(!document.hidden&&!S.busy)refresh();},Number(C.REFRESH_MS)||45000);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
