/* Dive Notes V2.9 — readable trip exports (PDF and real editable DOCX).
 * No CDN, server account, third-party tracking or extra browser permission.
 * Exported price data is calculated afresh, never presented as a booking quote.
 */
(()=>{
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'' :'&apos;'}[c]));
const money=v=>'NT$ '+Math.round(Number(v)||0).toLocaleString('zh-TW');
const fmtDate=v=>String(v||'').replace(/-/g,'/');
const styles={value:'高 CP 值',balanced:'均衡舒適',luxury:'舒適奢華'};
const certs={none:'未持證照',ow:'OW 開放水域',aow:'AOW 進階開放水域'};
const origins={taipei:'臺北',taoyuan:'桃園',hsinchu:'新竹',taichung:'臺中',tainan:'臺南',kaohsiung:'高雄',hualien:'花蓮',taitung:'臺東',unknown:'未指定',other:'其他城市'};
function safeName(s){return String(s||'trip').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').replace(/\s+/g,'_').slice(0,54)||'trip';}
function dateText(){return new Date().toLocaleDateString('zh-TW',{year:'numeric',month:'2-digit',day:'2-digit'});}
function block(type,text,extra){return {type,text:String(text??''),extra:extra===undefined?'':String(extra)};}
function tripBlocks(trip,number){
 const plan=trip.plan;
 const dest=window.DIVE_DESTINATIONS?.find(d=>d.id===trip.selectedId)||
   window.DIVE_DESTINATIONS?.find(d=>d.name===plan.place)||null;
 const q=dest?window.DivePriceResearch?.estimate(plan,dest):null;
 const trans=dest?window.DiveTransportRoutes?.build(plan,dest):null;
 const out=[];
 out.push(block('h1',number+'. '+(trip.title||'未命名旅行')));
 out.push(block('sub','目的地：'+(dest?.name||plan.place||'尚未選定潛區')));
 out.push(block('para','旅行日期：'+fmtDate(plan.start)+' ～ '+fmtDate(plan.end)+'（'+plan.days+' 天 / '+Math.max(0,plan.days-1)+' 晚）'));
 out.push(block('para','出發城市：'+(origins[plan.origin]||'未指定')+'　｜　人數：'+plan.people+' 人　｜　每人總預算：'+money(plan.budget)));
 out.push(block('para','旅行風格：'+(styles[plan.style]||'均衡舒適')+'　｜　潛水資格：'+(certs[plan.cert]||'待確認')+'　｜　裝備：'+(plan.equipment==='own'?'自備':'需要租借')));
 if(!dest){
   out.push(block('warning','目前只儲存了篩選條件，尚未選定潛區。請到網站選擇目的地後再匯出完整行程。'));
   return out;
 }
 if(q){
   out.push(block('heading','費用與預算摘要'));
   out.push(block('money','每人預算',money(plan.budget)));
   out.push(block('money','每人規劃合計（包含預留）',money(q.total)));
   out.push(block('money',q.gap>0?'目前估算超支':'未分配的預算',money(q.gap>0?q.gap:q.remaining)));
   out.push(block('para','潛水行程：'+(q.plannedDives>0?q.plannedDives+' 支 Fun Dive（有公開價目）':q.provisionalDives>0?q.provisionalDives+' 支 Fun Dive（僅預留費用，待查價）':'未安排 Fun Dive')));
   out.push(block('warning','以上為初步預算規劃，不是訂房、機票或潛水活動可直接訂購的總報價；公開價目、參考額度和未報價項目必須分開核對。'));
 }
 out.push(block('heading','每日行程'));
 if(window.DiveTripAdvisor?.dayRows&&typeof DOMParser!=='undefined'){
   const html=window.DiveTripAdvisor.dayRows(plan,dest);
   const dom=new DOMParser().parseFromString('<ol>'+html+'</ol>','text/html');
   const rows=[...dom.querySelectorAll('li.trip-day-item')];
   if(rows.length){
     for(const row of rows){
       const day=row.querySelector(':scope > span')?.textContent?.replace(/\s+/g,' ').trim()||'當日';
       const title=row.querySelector('.trip-day-accordion summary strong')?.textContent?.trim()||'活動';
       out.push(block('sub',day+'｜'+title));
       const bullets=[...row.querySelectorAll('.trip-day-points > li')].map(x=>x.textContent.trim());
       bullets.forEach(x=>out.push(block('bullet',x)));
     }
   }else out.push(block('para','尚無可產生的逐日行程，請先在網站確認旅行條件。'));
 }else out.push(block('para','此裝置無法讀取逐日行程，請回網站查看詳細安排。'));
 out.push(block('heading','交通方案與轉乘'));
 if(trans?.selected){
   out.push(block('sub',trans.selected.label));
   if(trans.selected.brief)out.push(block('para',trans.selected.brief));
   trans.selected.segments.forEach((s,i)=>{
     const amount=s.type==='unquoted'?'待查價':money(s.value);
     const kind=s.type==='published'?'公開價目':s.type==='allowance'?'預留（非報價）':'費用待確認';
     out.push(block('bullet',(i+1)+'. '+s.label+'｜'+amount+'｜'+kind));
   });
   if(trans.warning)out.push(block('warning',trans.warning));
 }else out.push(block('para','交通資料尚未建立，需自行核實交通方式與轉乘時間。'));
 if(q){
   out.push(block('heading','每人費用明細'));
   q.list.forEach(item=>{
     const amount=item.type==='unquoted'?'待查價':item.type==='none'?'未安排':money(item.value);
     const kind={published:'公開價目參考',allowance:'規劃預留／非店家報價',reserve:'未使用之備用金',unquoted:'未完成核價',none:'未安排'}[item.type]||'待確認';
     out.push(block('money',item.label,amount+'｜'+kind));
     if(item.detail)out.push(block('fine',item.detail));
   });
   out.push(block('money','每人初步規劃與預留合計',money(q.total)));
   out.push(block('para','整團預算上限：'+money(plan.people*plan.budget)+'　｜　每人尚需補足：'+money(q.gap)));
   out.push(block('heading','行前提醒與尚未確認的費用'));
   const notes=[...(q.missing||[]),...(trans?.selected?.limitations||[])];
   if(dest.warning)notes.unshift(dest.warning);
   notes.push('保守規劃最後出水與搭機至少相隔 24 小時；仍需遵照潛水電腦、實際潛水情況和專業人員指示。');
   [...new Set(notes)].slice(0,24).forEach(t=>out.push(block('bullet',t)));
   out.push(block('heading','研究來源與查價入口'));
   const urls=[dest.source,...q.list.map(x=>x.source),trans?.selected?.airfareSource].filter(x=>typeof x==='string'&&/^https:\/\//.test(x));
   const unique=[...new Set(urls)];
   unique.slice(0,22).forEach((u,i)=>out.push(block('fine',(i+1)+'. '+u)));
   out.push(block('fine','來源為規劃時參考，價格與航班應在正式付款前重新查詢。資料基準：'+(q.sourceDate||'待核對')+'；情境預算更新：'+(q.scenarioDate||'待核對')+'。'));
 }
 return out;
}
function build(trips){
 if(!Array.isArray(trips)||!trips.length)throw Error('目前沒有已儲存的旅程可匯出。');
 const blocks=[
   block('title','潛水旅行規劃書'),
   block('sub','DIVE NOTES  ·  OCEAN TRAVEL JOURNAL'),
   block('para','匯出日期：'+dateText()+'　｜　共 '+trips.length+' 份旅程'),
   block('warning','這是可閱讀及分享的旅程規劃書，並非訂位證明或即時報價。如需匯回網站繼續修改，請使用 JSON 資料備份。')
 ];
 trips.forEach((trip,i)=>blocks.push(...tripBlocks(trip,i+1)));
 return blocks;
}
function download(blob,filename){
 const u=URL.createObjectURL(blob);
 const a=document.createElement('a');
 a.href=u;a.download=filename;document.body.appendChild(a);
 a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),60000);
}
function wordParagraph(b){
 const type=b.type;
 let t=b.text;
 if(type==='money')t=b.text+'：'+b.extra;
 if(type==='bullet')t='• '+t;
 if(type==='fine')t='　'+t;
 const text=esc(t);
 const heading=['title','h1','heading','sub'].includes(type);
 const before=heading?(type==='title'?280:220):type==='money'?90:65;
 const after=heading?150:50;
 const paraPr='<w:pPr><w:spacing w:before="'+before+'" w:after="'+after+'" w:line="330" w:lineRule="auto"/></w:pPr>';
 const props='<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="標楷體"/><w:color w:val="000000"/><w:sz w:val="24"/><w:szCs w:val="24"/>'+(heading?'<w:b/>':'')+'</w:rPr>';
 return '<w:p>'+paraPr+'<w:r>'+props+'<w:t xml:space="preserve">'+text+'</w:t></w:r></w:p>';
}
function wordXml(blocks){
 const body=blocks.map(wordParagraph).join('');
 return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'+
 '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'+
 '<w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>'+
 '<w:pgMar w:top="1100" w:right="1150" w:bottom="1100" w:left="1150" w:header="0" w:footer="0" w:gutter="0"/></w:sectPr></w:body></w:document>';
}
const utf=s=>new TextEncoder().encode(s);
function uint16(b,p,n){b[p]=n&255;b[p+1]=(n>>>8)&255;}
function uint32(b,p,n){uint16(b,p,n);uint16(b,p+2,n>>>16);}
const crcTable=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0;}return t;})();
function crc32(b){let c=0xffffffff;for(let i=0;i<b.length;i++)c=crcTable[(c^b[i])&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function zipStore(files){
 let size=22;const entries=files.map(([path,data])=>{const name=utf(path),bytes=utf(data);size+=30+name.length+bytes.length+46+name.length;return {name,bytes,crc:crc32(bytes),offset:0};});
 const out=new Uint8Array(size);let p=0;
 for(const e of entries){e.offset=p;uint32(out,p,0x04034b50);uint16(out,p+4,20);uint16(out,p+6,0x0800);uint16(out,p+8,0);
   uint32(out,p+14,e.crc);uint32(out,p+18,e.bytes.length);uint32(out,p+22,e.bytes.length);uint16(out,p+26,e.name.length);
   out.set(e.name,p+30);out.set(e.bytes,p+30+e.name.length);p+=30+e.name.length+e.bytes.length;}
 const dirStart=p;
 for(const e of entries){uint32(out,p,0x02014b50);uint16(out,p+4,20);uint16(out,p+6,20);uint16(out,p+8,0x0800);
   uint32(out,p+16,e.crc);uint32(out,p+20,e.bytes.length);uint32(out,p+24,e.bytes.length);uint16(out,p+28,e.name.length);
   uint32(out,p+42,e.offset);out.set(e.name,p+46);p+=46+e.name.length;}
 uint32(out,p,0x06054b50);uint16(out,p+8,entries.length);uint16(out,p+10,entries.length);uint32(out,p+12,p-dirStart);uint32(out,p+16,dirStart);
 return out;
}
function createWord(trips){
 const contentTypes='<?xml version="1.0" encoding="UTF-8"?>'+
 '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'+
 '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'+
 '<Default Extension="xml" ContentType="application/xml"/>'+
 '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'+
 '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'+
 '<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>'+
 '</Types>';
 const rels='<?xml version="1.0" encoding="UTF-8"?>'+
 '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
 '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'+
 '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>'+
 '</Relationships>';
 const docRels='<?xml version="1.0" encoding="UTF-8"?>'+
 '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+
 '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'+
 '</Relationships>';
 const style='<?xml version="1.0" encoding="UTF-8"?>'+
 '<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'+
 '<w:docDefaults><w:rPrDefault><w:rPr>'+
 '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="標楷體"/>'+
 '<w:color w:val="000000"/><w:sz w:val="24"/><w:szCs w:val="24"/>'+
 '</w:rPr></w:rPrDefault></w:docDefaults></w:styles>';
 const core='<?xml version="1.0" encoding="UTF-8"?>'+
 '<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/">'+
 '<dc:title>潛水旅行規劃書</dc:title><dc:creator>Dive Notes</dc:creator></cp:coreProperties>';
 return zipStore([['[Content_Types].xml',contentTypes],['_rels/.rels',rels],
  ['word/document.xml',wordXml(build(trips))],['word/_rels/document.xml.rels',docRels],
  ['word/styles.xml',style],['docProps/core.xml',core]]);
}
function pdfCanvas(){
 const width=1240,height=1754,pad=86,bottom=1650;
 const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
 const ctx=canvas.getContext('2d',{alpha:false});
 let y=0,images=[],page=0;
 function pageStart(){
   page++;
   ctx.fillStyle='#fffdf7';ctx.fillRect(0,0,width,height);
   ctx.fillStyle='#e7f3ef';ctx.fillRect(0,0,width,120);
   ctx.fillStyle='#9bcfca';ctx.fillRect(0,116,width,5);
   ctx.fillStyle='#2c6973';ctx.font='bold 24px "PingFang TC","Microsoft JhengHei",sans-serif';
   ctx.fillText('DIVE NOTES  /  潛水旅行手帳',pad,71);
   ctx.fillStyle='#778987';ctx.font='22px "PingFang TC","Microsoft JhengHei",sans-serif';
   ctx.fillText('行程與預算規劃 · 非訂位憑證',pad,height-85);
   ctx.fillText('PAGE '+page,width-pad-125,height-85);
   y=170;
 }
 function finish(){
   if(page)images.push(canvas.toDataURL('image/jpeg',0.88).split(',')[1]);
 }
 function next(){finish();pageStart();}
 function wrap(s,maxWidth,font){
   ctx.font=font;const lines=[];let line='';
   for(const word of String(s).split('\n')){
     line='';
     for(const ch of Array.from(word)){
       if(ctx.measureText(line+ch).width>maxWidth&&line){lines.push(line);line=ch;}else line+=ch;
     }
     lines.push(line);
   }
   return lines;
 }
 function draw(b){
   let value=b.text;
   if(b.type==='money')value=b.text+'：'+b.extra;
   if(b.type==='bullet')value='• '+value;
   const sizes={title:47,h1:36,heading:32,sub:28,para:25,bullet:24,fine:19,warning:23,money:25};
   const colors={title:'#245d65',h1:'#245d65',heading:'#286d76',sub:'#436a71',para:'#384749',bullet:'#3d5052',fine:'#6b7774',warning:'#8c6456',money:'#314a4d'};
   const size=sizes[b.type]||24;
   const bold=['title','h1','heading','sub'].includes(b.type);
   const font=(bold?'bold ':'')+size+'px "PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
   const maxWidth=width-pad*2-(b.type==='bullet'?16:0);
   const lines=wrap(value,maxWidth,font);
   const lineHeight=size*1.52;
   const pre=['title','h1','heading'].includes(b.type)?28:b.type==='sub'?13:7;
   const post=b.type==='heading'?18:9;
   if(y+pre+Math.min(lines.length,2)*lineHeight+post>bottom)next();
   y+=pre;
   ctx.font=font;ctx.fillStyle=colors[b.type]||'#39484b';
   for(const line of lines){
     if(y+lineHeight>bottom)next();
     ctx.font=font;ctx.fillStyle=colors[b.type]||'#39484b';
     ctx.fillText(line,pad+(b.type==='bullet'?16:0),y);
     y+=lineHeight;
   }
   y+=post;
   if(b.type==='heading'){ctx.fillStyle='#bfded8';ctx.fillRect(pad,y-4,220,2);}
 }
 pageStart();
 return {draw,finish:()=>{finish();return images;}};
}
function binaryB64(s){
 const raw=atob(s),a=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++)a[i]=raw.charCodeAt(i);
 return a;
}
function createPDF(trips){
 if(trips.length>10)throw Error('一次匯出 PDF 最多 10 份旅程。可個別匯出，或用 Word 匯出全部。');
 const painter=pdfCanvas();build(trips).forEach(painter.draw);
 const images=painter.finish().map(binaryB64);
 const chunks=[],offsets=[0];let len=0;
 const put=x=>{const b=typeof x==='string'?utf(x):x;chunks.push(b);len+=b.length;};
 const object=(id,head,payload,tail)=>{
   offsets[id]=len;put(id+' 0 obj\n');put(head);
   if(payload)put(payload);
   if(tail)put(tail);
   put('\nendobj\n');
 };
 put('%PDF-1.4\n');put(new Uint8Array([37,226,227,207,211,10]));
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');
 const ids=images.map((_,i)=>3+i*3);
 object(2,'<< /Type /Pages /Count '+images.length+' /Kids ['+ids.map(x=>x+' 0 R').join(' ')+'] >>');
 images.forEach((img,i)=>{
   const page=3+i*3,content=4+i*3,image=5+i*3;
   object(page,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+image+' 0 R >> >> /Contents '+content+' 0 R >>');
   const drawing='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n';
   object(content,'<< /Length '+utf(drawing).length+' >>\nstream\n',drawing,'endstream');
   object(image,'<< /Type /XObject /Subtype /Image /Width 1240 /Height 1754 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+img.length+' >>\nstream\n',img,'\nendstream');
 });
 const xref=len;put('xref\n0 '+(3+images.length*3)+'\n0000000000 65535 f \n');
 for(let id=1;id<3+images.length*3;id++)put(String(offsets[id]).padStart(10,'0')+' 00000 n \n');
 put('trailer\n<< /Size '+(3+images.length*3)+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
 const out=new Uint8Array(len);let p=0;
 for(const chunk of chunks){out.set(chunk,p);p+=chunk.length;}
 return out;
}
function exportWord(trips){
 const bytes=createWord(trips);
 const filename=trips.length===1?'潛旅規劃_'+safeName(trips[0].title)+'.docx':'潛旅規劃_全部_'+dateText().replaceAll('/','-')+'.docx';
 download(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'}),filename);
 return filename;
}
function exportPDF(trips){
 const bytes=createPDF(trips);
 const filename=trips.length===1?'潛旅規劃_'+safeName(trips[0].title)+'.pdf':'潛旅規劃_全部_'+dateText().replaceAll('/','-')+'.pdf';
 download(new Blob([bytes],{type:'application/pdf'}),filename);
 return filename;
}
window.DiveTripExport=Object.freeze({build,createWord,createPDF,exportWord,exportPDF});
})();