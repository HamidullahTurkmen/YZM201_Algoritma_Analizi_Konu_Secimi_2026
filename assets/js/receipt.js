/* PDF creation entirely in the browser: canvas renders Unicode glyphs, JPEG is embedded in a standard single-page A4 PDF. No CDN, no student data sent to any additional service. */
(function(){'use strict';
  const enc=new TextEncoder();
  function imagePdf(jpeg,width,height){
    const chunks=[];let size=0;const offsets=[0];
    function add(v){const b=typeof v==='string'?enc.encode(v):v;chunks.push(b);size+=b.length;}
    function obj(n,body){offsets[n]=size;add(n+' 0 obj\n');add(body);add('\nendobj\n');}
    add('%PDF-1.4\n');
    obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
    obj(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
    obj(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>');
    offsets[4]=size;add('4 0 obj\n<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n');add(jpeg);add('\nendstream\nendobj\n');
    const commands='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';obj(5,'<< /Length '+enc.encode(commands).length+' >>\nstream\n'+commands+'endstream');
    const xref=size;add('xref\n0 6\n0000000000 65535 f \n');for(let i=1;i<=5;i++)add(String(offsets[i]).padStart(10,'0')+' 00000 n \n');add('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
    return new Blob(chunks,{type:'application/pdf'});
  }
  async function create(d){
    if(!d||!/^\d{7,12}$/.test(String(d.studentNo))||!Number.isInteger(Number(d.topicId))||Number(d.topicId)<1||Number(d.topicId)>210||![11,12].includes(Number(d.week))||!d.title||!d.firstName||!d.lastName)throw new Error('Belge bilgileri eksik.');
    const c=document.createElement('canvas');c.width=1240;c.height=1754;const g=c.getContext('2d');
    const navy='#102a48', ink='#182b42', muted='#55677b', teal='#087e93';
    g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);
    function txt(t,x,y,size=28,color=ink,bold=false){g.fillStyle=color;g.font=(bold?'700 ':'400 ')+size+'px Arial, sans-serif';g.textBaseline='top';g.fillText(String(t),x,y);}
    function lines(t,x,y,max,size=34,bold=false,color=ink){
      g.font=(bold?'700 ':'400 ')+size+'px Arial, sans-serif';let row='';const out=[];
      for(const word of String(t).trim().split(/\s+/)){
        if(row&&g.measureText(row+' '+word).width>max){out.push(row);row='';}
        if(g.measureText(word).width>max){for(const ch of word){if(row&&g.measureText(row+ch).width>max){out.push(row);row='';}row+=ch;}}else row+=(row?' ':'')+word;
      }
      if(row)out.push(row);out.forEach((v,i)=>txt(v,x,y+i*(size+12),size,color,bold));return y+out.length*(size+12);
    }
    g.fillStyle=navy;g.fillRect(0,0,1240,265);g.fillStyle=teal;g.fillRect(0,265,1240,12);
    txt('İSTANBUL GELİŞİM ÜNİVERSİTESİ',76,67,33,'#fff',true);txt('Yazılım Mühendisliği',76,119,29,'#dce9f3');txt('YZM201  |  ALGORİTMA ANALİZİ',76,185,34,'#fff',true);
    txt('DÖNEM SONU SUNUMU',76,325,24,teal,true);txt('Konu Seçim Belgesi',76,372,55,navy,true);
    txt(d.localDemo?'YEREL TEST BELGESİ – RESMÎ KAYIT DEĞİLDİR':'Konu seçimi başarıyla kaydedilmiştir.',76,455,28,d.localDemo?'#a13b28':'#237452',true);
    let y=535;
    function field(label,value){txt(label,76,y,23,muted,true);y=lines(value,76,y+39,1088,34,true)+32;g.fillStyle='#e3eaf1';g.fillRect(76,y-13,1088,2);}
    field('ÖĞRENCİ NUMARASI',d.studentNo);field('AD SOYAD',d.firstName+' '+d.lastName);field('KONU NUMARASI VE BAŞLIĞI','#'+d.topicId+'  ·  '+d.title);field('SUNUM HAFTASI',d.week+'. Hafta');
    if(y>1475)throw new Error('Belge içeriği sayfaya sığmadı.');
    const noteY=Math.max(y+55,1170);txt('Öğretim üyesi: Dr. Öğr. Üyesi HAMİDULLAH TÜRKMEN',76,noteY,25,navy,true);lines('Belgenizi saklayınız. Sunumunuzu belirtilen haftada gerçekleştiriniz.',76,noteY+44,1088,25,false,muted);
    g.fillStyle=navy;g.fillRect(0,1615,1240,139);txt('YZM201  •  Dönem Sonu Sunum Konusu Seçimi',76,1650,24,'#fff',true);txt('Kayıt bilgileri sistemdeki öğrenci ve konu listesine dayanır.',76,1690,23,'#dce9f3');
    const jpg=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(new Error('PDF görüntüsü oluşturulamadı.')),'image/jpeg',0.95));
    return imagePdf(new Uint8Array(await jpg.arrayBuffer()),c.width,c.height);
  }
  async function download(d){const pdf=await create(d);const url=URL.createObjectURL(pdf);const a=document.createElement('a');a.href=url;a.download='YZM201_Konu_Secim_Belgesi_'+d.studentNo+'.pdf';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
  window.YZM201_PDF={create,download};
})();
