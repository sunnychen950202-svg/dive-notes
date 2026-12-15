(function journalExportModule(){
  'use strict';
  const utf=s=>new TextEncoder().encode(String(s));
  const xml=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
  const number=n=>n===undefined||n===null||n===''?'未填寫':String(n);
  const safeRecords=list=>{
    if(!Array.isArray(list)||list.length===0)throw Error('目前沒有可匯出的潛水日誌，請先新增紀錄。');
    return [...list].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
  };
  function blocks(records){
    const sorted=safeRecords(records),out=[
      {type:'title',text:'我的潛水日誌'},
      {type:'sub',text:'DIVE NOTES · MY UNDERWATER COLLECTION'},
      {type:'para',text:'匯出日期：'+today()+'　｜　共 '+sorted.length+' 篇潛水日誌'},
      {type:'fine',text:'這是可閱讀與分享的日誌文件。需要把原始紀錄和照片重新匯入網站時，請使用 JSON 完整資料備份。'}
    ];
    sorted.forEach((r,i)=>{
      out.push({type:'h1',text:(i+1)+'. '+(r.site?.trim()||'未命名潛點')+'　｜　'+(r.date||'日期未填')});
      out.push({type:'para',text:'潛水日期：'+(r.date||'未填寫')+'　｜　地區：'+(r.region||'未填寫')+'　｜　類型：'+(r.type||'未填寫')});
      out.push({type:'para',text:'最大深度：'+number(r.depth)+(r.depth!=null?' m':'')+
          '　｜　水下時間：'+number(r.duration)+(r.duration!=null?' 分鐘':'')+
          '　｜　水溫：'+number(r.temp)+(r.temp!=null?' °C':'')});
      out.push({type:'para',text:'能見度：'+number(r.visibility)+(r.visibility!=null?' m':'')+
          '　｜　氣瓶壓力：'+number(r.airStart)+' → '+number(r.airEnd)+' bar'});
      out.push({type:'para',text:'心情：'+((Array.isArray(r.moods)?r.moods.join('、'):r.mood)||'未填寫')+'　｜　海洋生物：'+(Array.isArray(r.animals)&&r.animals.length?r.animals.join('、'):'未記錄')});
      if(r.photo&&/^data:image\/(jpeg|png|webp);base64,/.test(r.photo))
        out.push({type:'photo',text:'水下照片',src:r.photo});
      out.push({type:'heading',text:'這次的水下故事'});
      out.push({type:'para',text:r.note?.trim()||'這篇日誌尚未填寫文字心得。'});
    });
    return out;
  }
  function crc(b){
    let c=0xffffffff;
    for(let i=0;i<b.length;i++){c^=b[i];for(let k=0;k<8;k++)c=c&1?(c>>>1)^0xedb88320:c>>>1;}
    return (c^0xffffffff)>>>0;
  }
  function u16(b,p,n){b[p]=n&255;b[p+1]=(n>>>8)&255}
  function u32(b,p,n){u16(b,p,n);u16(b,p+2,n>>>16)}
  function zip(files){
    const entries=files.map(([path,contents])=>{
      const name=utf(path),bytes=contents instanceof Uint8Array?contents:utf(contents);
      return {name,bytes,crc:crc(bytes),offset:0};
    });
    let capacity=22;for(const e of entries)capacity+=76+e.name.length*2+e.bytes.length;
    const a=new Uint8Array(capacity);let p=0;
    for(const e of entries){
      e.offset=p;u32(a,p,0x04034b50);u16(a,p+4,20);u16(a,p+6,0x0800);
      u32(a,p+14,e.crc);u32(a,p+18,e.bytes.length);u32(a,p+22,e.bytes.length);u16(a,p+26,e.name.length);
      a.set(e.name,p+30);a.set(e.bytes,p+30+e.name.length);p+=30+e.name.length+e.bytes.length;
    }
    const central=p;
    for(const e of entries){
      u32(a,p,0x02014b50);u16(a,p+4,20);u16(a,p+6,20);u16(a,p+8,0x0800);
      u32(a,p+16,e.crc);u32(a,p+20,e.bytes.length);u32(a,p+24,e.bytes.length);u16(a,p+28,e.name.length);
      u32(a,p+42,e.offset);a.set(e.name,p+46);p+=46+e.name.length;
    }
    u32(a,p,0x06054b50);u16(a,p+8,entries.length);u16(a,p+10,entries.length);u32(a,p+12,p-central);u32(a,p+16,central);
    return a.slice(0,p+22);
  }
  const fromBase64=s=>{const raw=atob(s);const arr=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)arr[i]=raw.charCodeAt(i);return arr;};
  async function preparePhoto(uri){
    try{
      const image=new Image();
      await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=reject;image.src=uri});
      if(!image.naturalWidth||!image.naturalHeight)return null;
      const scale=Math.min(1,1100/image.naturalWidth,900/image.naturalHeight);
      const width=Math.max(1,Math.round(image.naturalWidth*scale)),height=Math.max(1,Math.round(image.naturalHeight*scale));
      const c=document.createElement('canvas');c.width=width;c.height=height;
      const ctx=c.getContext('2d');if(!ctx)return null;
      ctx.fillStyle='#ffffff';ctx.fillRect(0,0,width,height);ctx.drawImage(image,0,0,width,height);
      const data=c.toDataURL('image/jpeg',.82);
      return {image,bytes:fromBase64(data.split(',')[1]),width,height};
    }catch(err){return null}
  }
  async function prepareBlocks(records){
    const src=blocks(records);
    const result=[];
    for(const b of src){
      if(b.type!=='photo'){result.push(b);continue}
      const photo=await preparePhoto(b.src);
      if(photo)result.push({...b,photo});
      else result.push({type:'fine',text:'（原紀錄有照片，但此裝置暫時無法匯出該照片。原始照片仍可透過 JSON 備份保存。）'});
    }
    return result;
  }
  function wordRun(text,isBold=false){
    return '<w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="標楷體"/>'+
      '<w:color w:val="000000"/><w:sz w:val="24"/><w:szCs w:val="24"/>'+(isBold?'<w:b/>':'')+'</w:rPr>'+
      '<w:t xml:space="preserve">'+xml(text)+'</w:t></w:r>';
  }
  function wordParagraph(b){
    const heading=['title','h1','heading','sub'].includes(b.type);
    const text=b.type==='bullet'?'• '+b.text:b.text;
    const before=heading?200:40,after=heading?130:45;
    const lines=String(text).split(/\r?\n/);
    const content=lines.map((line,i)=>(i?'<w:r><w:br/></w:r>':'')+wordRun(line,heading)).join('');
    return '<w:p><w:pPr><w:spacing w:before="'+before+'" w:after="'+after+'" w:line="345" w:lineRule="auto"/></w:pPr>'+
      content+'</w:p>';
  }
  function pictureXml(id,relId,photo){
    const maxWidth=5150000,maxHeight=3950000,ratio=Math.min(maxWidth/photo.width,maxHeight/photo.height);
    const cx=Math.max(1,Math.round(photo.width*ratio)),cy=Math.max(1,Math.round(photo.height*ratio));
    const imageName='潛水照片 '+id;
    return '<w:p><w:pPr><w:spacing w:before="75" w:after="130"/></w:pPr><w:r><w:drawing>'+
      '<wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0">'+
      '<wp:extent cx="'+cx+'" cy="'+cy+'"/><wp:docPr id="'+id+'" name="'+xml(imageName)+'"/>'+
      '<a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">'+
      '<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">'+
      '<pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">'+
      '<pic:nvPicPr><pic:cNvPr id="0" name="'+xml(imageName)+'"/><pic:cNvPicPr/></pic:nvPicPr>'+
      '<pic:blipFill><a:blip xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:embed="'+relId+'"/>'+
      '<a:stretch><a:fillRect/></a:stretch></pic:blipFill>'+
      '<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm>'+
      '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>'+
      '</pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>';
  }
  async function createWord(records){
    if(safeRecords(records).length>150)throw Error('一次最多可匯出 150 篇 Word 日誌。請分批保存或使用 JSON 完整備份。');
    const b=await prepareBlocks(records),media=[],rels=[],body=[];
    let imageIndex=0;
    for(const item of b){
      if(item.type!=='photo'){body.push(wordParagraph(item));continue}
      imageIndex++;
      const rid='rId'+(imageIndex+1),filename='journal-'+imageIndex+'.jpg';
      media.push(['word/media/'+filename,item.photo.bytes]);
      rels.push('<Relationship Id="'+rid+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/'+filename+'"/>');
      body.push(pictureXml(imageIndex,rid,item.photo));
    }
    const header='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
    const documentXml=header+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+
      body.join('')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>'+
      '<w:pgMar w:top="1100" w:right="1120" w:bottom="1100" w:left="1120" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>';
    const types=header+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
      '<Default Extension="xml" ContentType="application/xml"/>'+
      '<Default Extension="jpg" ContentType="image/jpeg"/>'+
      '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'+
      '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'+
      '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'+
      '</Types>';
    const relroot=header+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'+
      '</Relationships>';
    const relationships=header+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'+
      rels.join('')+'</Relationships>';
    const styles=header+'<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'+
      '<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="標楷體"/>'+
      '<w:color w:val="000000"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:rPrDefault></w:docDefaults></w:styles>';
    const core=header+'<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">'+
      '<dc:title>我的潛水日誌</dc:title><dc:creator>Dive Notes</dc:creator></cp:coreProperties>';
    return zip([['[Content_Types].xml',types],['_rels/.rels',relroot],['word/document.xml',documentXml],
      ['word/_rels/document.xml.rels',relationships],['word/styles.xml',styles],['docProps/core.xml',core],...media]);
  }
  function pdfPage(){
    const width=1240,height=1754,pad=86,bottom=1625,canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx)throw Error('瀏覽器目前無法建立 PDF 頁面。');
    let y=170,page=0;const jpegPages=[];
    function pageStart(){
      page++;
      ctx.fillStyle='#fffdf6';ctx.fillRect(0,0,width,height);
      ctx.fillStyle='#e6f3ef';ctx.fillRect(0,0,width,117);
      ctx.fillStyle='#9bc9c3';ctx.fillRect(0,113,width,4);
      ctx.font='bold 25px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
      ctx.fillStyle='#3d777e';ctx.fillText('DIVE NOTES   /   我的潛水日誌',pad,71);
      ctx.fillStyle='#778981';ctx.font='20px "PingFang TC","Microsoft JhengHei",sans-serif';
      ctx.fillText('海洋觀察手帳 · 個人潛水回憶',pad,height-88);
      ctx.fillText('PAGE '+page,width-pad-118,height-88);y=170;
    }
    function snapshot(){jpegPages.push(fromBase64(canvas.toDataURL('image/jpeg',.87).split(',')[1]));}
    function next(){snapshot();pageStart();}
    function drawText(item){
      const fontSizes={title:46,sub:26,h1:37,heading:30,para:24,fine:21,bullet:24};
      const size=fontSizes[item.type]||24,bold=['title','sub','h1','heading'].includes(item.type);
      const font=(bold?'bold ':'')+size+'px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
      ctx.font=font;const lines=[];let line='';
      for(const paragraph of String(item.text??'').split('\n')){
        for(const char of Array.from(paragraph)){
          if(ctx.measureText(line+char).width>width-2*pad&&line){lines.push(line);line=char}
          else line+=char;
        }
        lines.push(line);line='';
      }
      const lineHeight=Math.round(size*1.52),pre=bold?18:7;
      if(y+pre+Math.min(2,lines.length)*lineHeight>bottom)next();y+=pre;
      for(const part of lines){
        if(y+lineHeight>bottom)next();
        ctx.font=font;ctx.fillStyle=bold?'#2c6671':'#3e5052';
        ctx.fillText(part,pad,y);y+=lineHeight;
      }
      y+=bold?13:8;
      if(item.type==='heading'){ctx.fillStyle='#bbdcd5';ctx.fillRect(pad,y,180,2);y+=10}
    }
    function drawPhoto(photo){
      const ratio=Math.min((width-pad*2-100)/photo.width,440/photo.height);
      const pw=Math.round(photo.width*ratio),ph=Math.round(photo.height*ratio);
      if(y+ph+32>bottom)next();
      ctx.drawImage(photo.image,pad,y,pw,ph);y+=ph+26;
    }
    pageStart();
    return {draw(item){if(item.type==='photo')drawPhoto(item.photo);else drawText(item)},
      finish(){snapshot();return jpegPages}};
  }
  function pdfBytes(images){
    const parts=[],offsets=[0];let size=0;
    const append=x=>{const b=x instanceof Uint8Array?x:utf(x);parts.push(b);size+=b.length;};
    function obj(id,head,content,tail){
      offsets[id]=size;append(id+' 0 obj\n');append(head);
      if(content)append(content);if(tail)append(tail);append('\nendobj\n');
    }
    append('%PDF-1.4\n');append(new Uint8Array([37,226,227,207,211,10]));
    obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
    const pages=images.map((_,i)=>3+i*3);
    obj(2,'<< /Type /Pages /Kids ['+pages.map(i=>i+' 0 R').join(' ')+'] /Count '+images.length+' >>');
    for(let i=0;i<images.length;i++){
      const page=3+i*3,content=page+1,photo=page+2;
      obj(page,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+photo+' 0 R >> >> /Contents '+content+' 0 R >>');
      const draw='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';
      obj(content,'<< /Length '+utf(draw).length+' >>\nstream\n',draw,'endstream');
      obj(photo,'<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+images[i].length+' >>\nstream\n',images[i],'\nendstream');
    }
    const xref=size,end=3+images.length*3;
    append('xref\n0 '+end+'\n0000000000 65535 f \n');
    for(let i=1;i<end;i++)append(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
    append('trailer\n<< /Size '+end+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
    const out=new Uint8Array(size);let p=0;for(const x of parts){out.set(x,p);p+=x.length;}return out;
  }
  async function createPDF(records){
    if(safeRecords(records).length>60)throw Error('為避免 iPad 記憶體不足，一次最多匯出 60 篇 PDF 日誌，較多紀錄請使用 Word 或 JSON 備份。');
    const data=await prepareBlocks(records),painter=pdfPage();
    for(const item of data)painter.draw(item);
    return pdfBytes(painter.finish());
  }
  function saveBlob(bytes,name,type){
    const blob=new Blob([bytes],{type}),url=URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download=name;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  async function exportPDF(records){
    const data=await createPDF(records);
    saveBlob(data,'我的潛水日誌_'+today()+'.pdf','application/pdf');
    return records.length;
  }
  async function exportWord(records){
    const data=await createWord(records);
    saveBlob(data,'我的潛水日誌_'+today()+'.docx','application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    return records.length;
  }
  window.DiveJournalExport=Object.freeze({blocks,createPDF,createWord,exportPDF,exportWord});
})();