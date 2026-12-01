/* YZM201 transport: localhost test API; production Google Apps Script JSONP + POST receipt. */
(function(){'use strict';
  const C=window.YZM201_CONFIG||{};
  const local=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const gs=String(C.API_URL||'').trim();
  const googleReady=/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec\/?$/.test(gs)&&!gs.includes('BURAYA');
  let callbackIndex=0;
  function jsonp(action,params={}){
    return new Promise((resolve,reject)=>{
      if(!googleReady)return reject(new Error('Google Apps Script /exec adresi henüz ayarlı değil.'));
      const name='y201cb'+Date.now()+String(++callbackIndex);
      let settled=false;const script=document.createElement('script');let timer;
      function finish(err,val){if(settled)return;settled=true;clearTimeout(timer);script.remove();delete window[name];if(err)reject(err);else resolve(val);}
      const u=new URL(gs);u.searchParams.set('action',action);u.searchParams.set('callback',name);u.searchParams.set('_',Date.now());
      for(const [k,v] of Object.entries(params))u.searchParams.set(k,String(v));
      window[name]=v=>finish(null,v);script.src=u.toString();script.async=true;
      script.onerror=()=>finish(new Error('Google Apps Script yanıt vermedi. /exec dağıtımını kontrol edin.'));
      timer=setTimeout(()=>finish(new Error('Sunucu zaman aşımı.')),16000);
      document.head.appendChild(script);
    });
  }
  async function localTopics(){const r=await fetch('/api/topics',{cache:'no-store'});if(!r.ok)throw new Error('Yerel API çalışmıyor');return await r.json();}
  async function topics(){
    // Localhost asla yanlışlıkla canlı Google Sheets'e bağlanmaz.
    if(local)return await localTopics();
    if(googleReady)return await jsonp('topics');
    throw new Error('Canlı sunucu mevcut değil.');
  }
  function newId(){if(!crypto?.randomUUID)throw new Error('Güvenli bağlantı gerekli (localhost/HTTPS).');return crypto.randomUUID();}
  const sleep=t=>new Promise(done=>setTimeout(done,t));
  async function request(data,action){
    if(local){
      try{
        const r=await fetch('/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,action,requestId:newId()})});
        if(r.ok||r.status===400||r.status===409||r.status===423)return await r.json();
      }catch(_){}
    }
    if(local)throw new Error("Yerel test sunucusu çalışmıyor. Gerçek Google Sheets'e bağlantı kurulmadı.");
    if(!googleReady)throw new Error('Kayıt sunucusu tanımlanmadı.');
    const requestId=newId();
    const payload=JSON.stringify({...data,action,requestId});
    // Google ContentService cross-origin yanıtları fetch'te okunamayabilir.
    // POST'un gitmesi başarı anlamına GELMEZ; güvenli rastgele requestId ile receipt sorgulanır.
    try{await fetch(gs,{method:'POST',mode:'no-cors',credentials:'omit',redirect:'follow',headers:{'Content-Type':'text/plain'},body:payload,cache:'no-store'});}catch(_){throw new Error('Kayıt isteği gönderilemedi. Bağlantınızı kontrol edin.');}
    const deadline=Date.now()+30000;
    while(Date.now()<deadline){
      await sleep(1250);
      try{const receipt=await jsonp('receipt',{requestId});if(receipt?.ready && receipt?.result)return receipt.result;}catch(_){}
    }
    throw new Error('Kayıt sonucu doğrulanamadı. İkinci kayıt denemeden önce öğretim üyenizden kontrol isteyin.');
  }
  window.YZM201_API={topics,register:data=>request(data,'register'),lookup:data=>request(data,'lookup'),googleReady,local};
})();
