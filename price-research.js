/* Dive Notes price research v1.8 — checked 2026-12-10.
 * Quoted data is from publicly posted vendor menus; never claims availability or date-specific price.
 * All quote values are in original currency. Remaining budget allocations are proposals, not prices.
 */
(()=>{'use strict';
 const FX={TWD:1,PHP:0.515,IDR:0.001799}; // snapshot 2026-12-10; not live FX
 const SOURCE={
  traTaipeiTaitung:'https://bijia.tw/transit/taipei-taitung',
  hsrTaipeiZuoying:'https://www.thsrc.com.tw/ArticleContent/743c51ac-124d-4b1a-a57b-1fd820848032',
  green:'https://www.greenisland-dive.com/price',
  greenPrivate:'https://daoyin.ego.tw/room.html',
  liuqiuFerry:'https://www.tfship.com.tw/taifu/internet_ticket.aspx',
  liuqiuStay:'https://www.baby-house.tw/package',
  liuqiuDive:'https://www.erbase.com.tw/scuba-fundive.html',
  kentingDive:'https://www.taiwan-dive.com/fun-dive',
  kentingStay:'https://www.taiwan-dive.com/divedivesleep',
  longdong:'https://www.longdongcape.com/diving/scubadiving/fundive-long?tab=detail',
  lanyuBoat:'https://www.mutian.com.tw/traffic',
  lanyuDive:'https://www.blueocean-lanyu.tw/service-60-page64',
  penghuDive:'https://www.phbay.info/?tour_id=55',
  moalboal:'https://www.neptunediving.com/price-list/',
  baliDive:'https://evolutiondiver.com/en/fun-dives-amed',
  baliRoom:'https://www.libertydiveresort.com/r1-r2-r3.html',
  baliLuxury:'https://www.libertydiveresort.com/r26.html',
  fxPHP:'https://www.xe.com/currencyconverter/convert/?Amount=1&From=TWD&To=PHP',
  fxIDR:'https://exchangerates.me/idr/twd'
 };
 const PRESETS={
  'tw-green':{
   transport:{price:1120,ccy:'TWD',desc:'台東－綠島來回船票',source:SOURCE.green,sourceName:'台灣潛水綠島店'},
   mobility:{price:400,ccy:'TWD',desc:'機車／24小時／台（需駕照）',source:SOURCE.green,perVehicle:true},
   stays:{value:{price:800,ccy:'TWD',perPerson:true,desc:'潛店背包房／晚',source:SOURCE.green},balanced:{price:2000,ccy:'TWD',perRoom:true,desc:'潛店雙人雅房／晚',source:SOURCE.green},luxury:{price:3200,ccy:'TWD',perRoom:true,desc:'假日雙人套房參考價／晚',source:SOURCE.green}},
   dives:{value:{price:900,ccy:'TWD',perDive:true,soloPrice:1200,desc:'有證照岸潛／支；2人以上NT$900、1人NT$1200',source:SOURCE.green},balanced:{price:3000,ccy:'TWD',perTwo:true,soloPrice:4000,desc:'有證照船潛／2支，2人以上每人NT$3000',source:SOURCE.green},luxury:{price:3000,ccy:'TWD',perTwo:true,soloPrice:4000,desc:'有證照船潛／2支（不含租裝備）',source:SOURCE.green}},
   gear:{price:1200,ccy:'TWD',desc:'全套裝備租借／天',source:SOURCE.green},
   noQuote:'出發城市至台東港的交通仍需按你的日期查票；船班、假日房價也需確認。'
  },
  'tw-liuqiu':{
   transport:{price:450,ccy:'TWD',desc:'東港－小琉球來回船票',source:SOURCE.liuqiuFerry,sourceName:'泰富航運'},
   mobility:{price:400,ccy:'TWD',perVehicle:true,desc:'機車／24小時／台（平日，需駕照）',source:SOURCE.liuqiuStay},
   stays:{value:{price:600,ccy:'TWD',perPerson:true,desc:'寶貝民宿背包房／平日',source:SOURCE.liuqiuStay},balanced:{price:2000,ccy:'TWD',perRoom:true,desc:'寶貝民宿雙人房／平日',source:SOURCE.liuqiuStay},luxury:{price:3000,ccy:'TWD',perRoom:true,desc:'寶貝民宿雙人房／連續假日參考價',source:SOURCE.liuqiuStay}},
   dives:{value:{price:900,ccy:'TWD',perDive:true,soloPrice:1300,desc:'ERBASE岸潛／支，2–6人NT$900、單人NT$1300',source:SOURCE.liuqiuDive},balanced:{price:2800,ccy:'TWD',perTwo:true,soloPrice:3800,desc:'ERBASE船潛／次含2瓶；2人以上NT$2800',source:SOURCE.liuqiuDive},luxury:{price:2800,ccy:'TWD',perTwo:true,soloPrice:3800,desc:'ERBASE船潛／次含2瓶；裝備另計',source:SOURCE.liuqiuDive}},
   gear:{price:1300,ccy:'TWD',desc:'ERBASE全套裝備／天（不含電腦錶）',source:SOURCE.liuqiuDive},
   noQuote:'到東港的鐵路、客運或接駁費尚未查得對應日期的票價。'
  },
  'tw-lanyu':{
   transport:{price:2400,ccy:'TWD',desc:'台東－蘭嶼來回船票參考（季節航班）',source:SOURCE.lanyuBoat},
   dives:{value:{price:1100,ccy:'TWD',perDive:true,desc:'藍洋潛水有證照岸潛／支（2人以上，不含裝備）',source:SOURCE.lanyuDive},balanced:{price:1100,ccy:'TWD',perDive:true,desc:'藍洋潛水岸潛／支，需符合出團與資格',source:SOURCE.lanyuDive}},
   noQuote:'蘭嶼當地住宿、裝備與到台東港陸路接駁尚未查得可用報價；船班受海況與季節影響。'
  },
  'tw-penghu':{
   dives:{value:{price:2050,ccy:'TWD',perTwo:true,desc:'澎湖旅遊潛水半日2潛起價（活動是否成行需確認）',source:SOURCE.penghuDive},balanced:{price:2050,ccy:'TWD',perTwo:true,desc:'澎湖旅遊潛水半日2潛起價',source:SOURCE.penghuDive}},
   noQuote:'澎湖往返機票／船票及住宿尚未取得對應日期的價格；NT$2050 為「起」價，實際可能更高。'
  },
  'tw-kenting':{
   stays:{value:{price:400,ccy:'TWD',perPerson:true,desc:'台灣潛水「潛潛睡」背包床位／晚（限符合活動條件）',source:SOURCE.kentingStay}},
   dives:{value:{price:1600,ccy:'TWD',perTwo:true,desc:'台灣潛水岸潛／2支',source:SOURCE.kentingDive},balanced:{price:2600,ccy:'TWD',perTwo:true,desc:'台灣潛水船潛／2支',source:SOURCE.kentingDive},luxury:{price:2600,ccy:'TWD',perTwo:true,desc:'台灣潛水船潛／2支',source:SOURCE.kentingDive}},
   noQuote:'到恆春的交通、一般雙人房與高階房型尚未取得可核實價格；「潛潛睡」可能須搭配指定潛水活動。'
  },
  'tw-longdong':{
   dives:{value:{price:2000,ccy:'TWD',perTwo:true,desc:'龍洞岬Fun Dive／2支氣瓶',source:SOURCE.longdong},balanced:{price:2000,ccy:'TWD',perTwo:true,desc:'龍洞岬Fun Dive／2支氣瓶',source:SOURCE.longdong},luxury:{price:2000,ccy:'TWD',perTwo:true,desc:'龍洞岬Fun Dive／2支氣瓶',source:SOURCE.longdong}},
   noQuote:'接駁、住宿及裝備租借須按出發地、房型與潛店報價確認。'
  },
  moalboal:{
   transport:{price:6000,ccy:'PHP',desc:'宿霧機場－墨寶雙程專車（PHP3000／單程／2人車）',perVehicle:true,source:SOURCE.moalboal},
   stays:{value:{price:2250,ccy:'PHP',perRoom:true,desc:'Neptune Deluxe Room／房／晚',source:SOURCE.moalboal},balanced:{price:2250,ccy:'PHP',perRoom:true,desc:'Neptune Deluxe Room／房／晚',source:SOURCE.moalboal}},
   dives:{value:{price:1600,ccy:'PHP',perDive:true,desc:'Neptune岸潛／支（價目表含裝備與海洋費）',source:SOURCE.moalboal},balanced:{price:1800,ccy:'PHP',perDive:true,desc:'Neptune船潛／支（價目表含裝備與海洋費）',source:SOURCE.moalboal},luxury:{price:1800,ccy:'PHP',perDive:true,desc:'Neptune船潛／支',source:SOURCE.moalboal}},
   noQuote:'台灣－宿霧來回機票未報價；價目表有效期至2026/12/31，未來日期需向潛店重確認。'
  },
  tulamben:{
   stays:{value:{price:825000,ccy:'IDR',perRoom:true,desc:'Liberty Dive Resort標準房／晚（1–2人，含早餐）',source:SOURCE.baliRoom},balanced:{price:825000,ccy:'IDR',perRoom:true,desc:'Liberty Dive Resort標準房／晚',source:SOURCE.baliRoom},luxury:{price:1485000,ccy:'IDR',perRoom:true,desc:'Liberty Dive Resort Luxury Garden Cottage／晚',source:SOURCE.baliLuxury}},
   dives:{value:{price:995000,ccy:'IDR',perTwo:true,desc:'Evolution Diver圖蘭奔2支方案（高CP值），需確認裝備內容',source:SOURCE.baliDive},balanced:{price:995000,ccy:'IDR',perTwo:true,desc:'Evolution Diver圖蘭奔自由號＋珊瑚花園2支',source:SOURCE.baliDive},luxury:{price:995000,ccy:'IDR',perTwo:true,desc:'Evolution Diver 2支方案，需確認裝備是否另計',source:SOURCE.baliDive}},
   noQuote:'台灣－峇里島來回機票、機場－圖蘭奔接送及裝備租借未核價；國際行程不能只以已查項目判斷足夠。'
  }
 };
 const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const nt=x=>'NT$ '+Math.round(x).toLocaleString('zh-TW');
 const orig=q=>q.ccy==='TWD'?nt(q.price):(q.ccy+' '+Number(q.price).toLocaleString('en-US'));
 const money=(q,units=1,people=1)=>{
   if(!q)return 0;
   let v=q.price*FX[q.ccy]*units;
   if(q.perVehicle||q.perRoom){v*=Math.ceil(people/2)/people;}
   return Math.round(v);
 };
 const pick=(obj,style)=>obj?(obj[style]||obj.balanced||obj.value||obj.luxury||null):null;
 function quoteLine(label,q,amount,extra=''){
   if(!q)return null;
   return {label,value:amount,type:'published',detail:q.desc||'',original:orig(q),source:q.source||'',extra};
 }
 function estimate(plan,d){
   const id=d?.id||'',p=PRESETS[id]||null,style=['value','balanced','luxury'].includes(plan.style)?plan.style:'balanced';
   const days=Math.max(1,Number(plan.days)||1),people=Math.max(1,Number(plan.people)||1),nights=Math.max(0,days-1);
   const budget=Number(plan.budget)||0;
   const reserve=Math.round(Math.max(500,budget*.10));
   const allowanceMeal=Math.round((plan.scope==='taiwan'?(style==='value'?450:style==='luxury'?1100:700):(style==='value'?600:style==='luxury'?1600:950))*days);
   const allowanceOther=Math.round(budget*(style==='value'?.035:style==='luxury'?.075:.05));
   const missingTransportPct=plan.scope==='taiwan'?(style==='value'?.10:style==='luxury'?.20:.14):(style==='value'?.32:style==='luxury'?.45:.38);
   let suggestedTravel=Math.round(budget*missingTransportPct);
   // An allowance is not a fare; do not pretend a fraction of a very small budget covers transport.
   suggestedTravel=Math.max(plan.scope==='taiwan'?1200:12000,Math.min(suggestedTravel,plan.scope==='taiwan'?8000:55000));
   const list=[];let known=0;
   const add=(line)=>{if(line){list.push(line);if(line.type==='published')known+=line.value;}};
   // Choose real, possible transport segments per origin and preference.
   const transport=window.DiveTransportRoutes?.build(plan,d)||null;
   if(transport?.selected){
     for(const item of transport.selected.segments){
       add({label:'交通｜'+item.label,value:item.value,type:item.type,
         detail:item.detail||'',source:item.source||'',original:item.type==='published'?'公開一般票價／來源':''});
     }
     suggestedTravel=0; // Do not double-count the previous budget-proportional travel placeholder.
   }else{
     // Fallback for old environments without the transport module.
     const ferry=p?.transport;
     if(ferry)add(quoteLine('公開交通價目',ferry,money(ferry,1,people),'不含本島往返碼頭及未報價接駁'));
     add({label:'主要交通待查額度',value:suggestedTravel,type:'allowance',
       detail:'來源不足的預留金額，不是已取得機票／火車／船票報價'});
     suggestedTravel=0;
   }
   if(p?.mobility)add(quoteLine('島上交通',p.mobility,money(p.mobility,Math.max(1,nights),people)));
   const stay=pick(p?.stays,style);
   const roomMissing=!stay;
   if(stay)add(quoteLine('住宿 '+nights+' 晚',stay,money(stay,nights,people),`以${people}人分攤住房`));
   // A dive trip should not quietly drop every dive just to match a budget.
   // Keep one quoted dive outing if safe days exist, and show any cost shortfall.
   let plannedDives=0,provisionalDives=0;
   const effectiveFlight=plan.returnFlight!=='no'||Boolean(transport?.selected?.requiresFlight);
   const maxDiveDays=Math.max(0,days-(effectiveFlight?3:2));
   // If the return mode is not confirmed, keep the conservative preflight rest day.
   const pace=Math.max(1,Math.min(3,Number(plan.pace)||2));
   const inOperatingSeason=!d?.open||!Number(plan.month)||d.open.includes(Number(plan.month));
   const certPermitted=!d?.level||d.level===1||plan.cert==='aow';
   const targetDives=(plan.cert==='none'||!inOperatingSeason||!certPermitted)?0:
     Math.min(maxDiveDays*pace,style==='value'?8:style==='balanced'?6:8);
   const dive=pick(p?.dives,style);
   const luxuryDiveFallback=style==='luxury'&&!p?.dives?.luxury&&!!dive;
   const luxuryStayFallback=style==='luxury'&&!p?.stays?.luxury&&!!stay;
   if(targetDives>0&&dive){
     const full=(dive.soloPrice&&people===1?dive.soloPrice:dive.price)*FX[dive.ccy];
     const packSize=dive.perSix?6:dive.perTwo?2:1;
     const gear=plan.equipment==='own'?null:p?.gear;
     const kitPrice=gear?money(gear,1,people):0;
     const baseKnown=list.reduce((sum,r)=>sum+r.value,0);
     const essential=baseKnown+allowanceMeal+allowanceOther+reserve+suggestedTravel;
     const minimum=Math.min(targetDives,pace);
     let planned=targetDives;
     while(planned>minimum){
       const packages=Math.ceil(planned/packSize)*full;
       const kit=kitPrice*Math.ceil(planned/pace);
       if(essential+packages+kit<=budget)break;
       planned--;
     }
     plannedDives=planned;
     add(quoteLine('Fun Dive '+plannedDives+' 支',dive,Math.round(Math.ceil(plannedDives/packSize)*full),
       '按公開方案整組計價（'+packSize+'支一組）；實際空位與報價須再確認'));
     if(gear){
       const rentalDays=Math.ceil(plannedDives/pace);
       add(quoteLine('全套裝備租借 '+rentalDays+' 天',gear,kitPrice*rentalDays,'自備裝備可向潛店核對是否有折扣'));
     }
   }else if(targetDives>0){
     provisionalDives=targetDives;
     add({label:'Fun Dive '+provisionalDives+' 支（暫定）',value:0,type:'unquoted',
       detail:'此地目前沒有合適的已查潛店報價；只是初步安排，費用尚未計入總額。'});
   }else{
     add({label:'潛水活動',value:0,type:'none',
       detail:plan.cert==='none'?'尚未持有水肺證照，未安排持證 Fun Dive。':
        !inOperatingSeason?'所選月份不在此潛區主要開放期，無法自動安排水肺活動。':
        !certPermitted?'目前證照未達該潛區建議經驗門檻，不能直接自動排潛水。':
        '天數不足以同時安排水肺潛水及返程安全緩衝。'});
   }
   add({label:'餐飲配置',value:allowanceMeal,type:'allowance',detail:'依旅行天數設定的建議花費額度，並非餐廳報價'});
   add({label:'其他／門票預留',value:allowanceOther,type:'allowance',detail:'供保險、入園費及當地活動使用，尚未核價'});
   // Transport has already been itemized above; never count it a second time.
   add({label:'安全與價格浮動預備金',value:reserve,type:'reserve',detail:'預留資金，未視為已消費'});
   const total=list.reduce((sum,x)=>sum+x.value,0),gap=Math.max(0,total-budget);
   const missing=[];
   if(!p)missing.push('這個潛區尚未建立有來源的交通／住宿／潛店價目，無法確認總成本');
   else {if(roomMissing)missing.push('尚缺具體房型／住宿可核實價目');if(!dive)missing.push('尚缺潛水活動可核實價目');missing.push(p.noQuote);}
   if(luxuryDiveFallback)missing.push('奢華潛水方案尚無獨立價格，暫採已公開的一般方案；升級費用待查。');
   if(luxuryStayFallback)missing.push('奢華住宿房型尚無價格，暫採已公開房型；升級差價待查。');
   if(targetDives>0&&!dive)missing.push('有暫定潛水行程，但未取得潛店報價，總費用可能更高。');
   if(!inOperatingSeason)missing.push('所選月份不在此潛區的常見營運期，請調整月份或向實際船宿業者確認航期；暫不排 Fun Dive。');
   if(!certPermitted && plan.cert!=='none')missing.push('證照／經驗不足以直接安排部分進階潛點，請先確認合適路線及必要訓練。');
   if(targetDives>0 && dive && plan.equipment!=='own' && !p?.gear && !/含裝備/.test(dive.desc||''))
     missing.push('裝備租借尚缺完整的公開價目；不能視為免費。');
   if(pace===3 && targetDives>0)missing.push('三支／日為密集安排上限，需由導潛依潛水電腦、氮累積、休息和海況重新評估。');
   if(plan.origin==='unknown'||!plan.origin)missing.push('出發城市尚未選定：票價依城市不同，請先選城市才能精準比較；有部分路段待查價。');
   if(transport?.warning)missing.push(transport.warning);
   if(transport?.selected?.needsQuote)missing.push('所選路線部分接駁／班機／船票仍未取得有效報價，已列預留額度或待查價；不保證符合預算。');
   if(plan.returnFlight==='no'&&transport?.selected?.requiresFlight)missing.push('這份路線包含回程飛行，即使你選「不搭機」，仍已自動套用保守的潛水後搭機緩衝。');
   if(maxDiveDays===0&&plan.cert!=='none')missing.push(!effectiveFlight?'行程天數太短，無法同時保留抵達及返程日。':'因所選交通路線有搭機、或回程尚未確定，此行程不足以保守預留潛水後至少 24 小時安全間隔。');
   if(plan.cert==='none')missing.push('未持證照，不安排 Fun Dive；體驗潛水需另找合法潛店及費用');
   return {list,total,known,roomMissing,missing,transport,airfare:transport?.selected?.airfare||0,plannedDives,provisionalDives,divingCost:list.filter(x=>x.type==='published'&&/Fun Dive/.test(x.label)).reduce((n,x)=>n+x.value,0),style,sourceDate:'2026-12-13',remaining:budget-total,gap,hasQuotes:!!p,uncertain:missing.length>0,complete:false,nights,people,budget};
 }
 function markup(plan,d){
   const x=estimate(plan,d),unknown= !x.hasQuotes;
   const modeLabel={value:'高 CP 值',balanced:'均衡舒適',luxury:'舒適奢華'}[x.style];
   const message=x.gap>0?`已把國外來回機票及潛水活動列入預留後，每人超出預算 ${nt(x.gap)}，不可當作已可負擔。`:x.provisionalDives>0?'已暫排潛水日，但潛店費用未報價，無法確認預算足夠。':'已按每人總預算提出費用分配，但未完成即時機票／住宿／潛店報價驗證。';
   const list=x.list.map(item=>`<div class="verified-budget-row"><span><strong>${esc(item.label)}</strong><small>${esc(item.detail)}${item.extra?' · '+esc(item.extra):''}</small>${item.source?`<a target="_blank" rel="noopener noreferrer" href="${esc(item.source)}">${item.type==='allowance'?'查看票價參考（非即時報價）':'查看公開價目與條件'}</a>`:''}</span><span class="verified-budget-amount"><b>${item.type==='unquoted'?'待查價':item.type==='none'?'未安排':nt(item.value)}</b><small>${item.type==='published'?'公開價目換算'+(item.original?' · '+esc(item.original):''):item.type==='unquoted'?'此項尚未核價，不計入合計':item.type==='none'?'未安排（詳見原因）':item.type==='reserve'?'尚未支出':'建議預留額度'}</small></span></div>`).join('');
   return `<section class="verified-budget-box" aria-label="已查資料與每人旅費分配"><div class="verified-budget-top"><small>RESEARCH-BASED BUDGET · ${esc(modeLabel)}</small><h4>${esc(d?.name||plan.place||'指定潛區')} — 每人預算如何使用</h4><p>${esc(message)}</p></div>
      <div class="verified-budget-figures"><span>每人預算 <strong>${nt(x.budget)}</strong></span><span>規劃分配合計 <strong>${nt(x.total)}</strong></span><span>${x.remaining>=0?'待保留餘額':'目前缺口'} <strong>${x.remaining>=0?nt(x.remaining):nt(-x.remaining)}</strong></span>${plan.scope==='abroad'?'<span>國際來回機票預留（已計入合計） <strong>'+nt(x.airfare)+'</strong></span>':''}<span>潛水活動參考費 <strong>${x.divingCost>0?nt(x.divingCost):x.provisionalDives>0?'待查價':'未安排'}</strong></span><span>其中查得的項目參考小計 <strong>${nt(x.known)}</strong></span></div>
      <div class="verified-budget-lines">${list}</div><p class="verified-budget-note">${x.plannedDives>0?x.plannedDives+' 支 Fun Dive 已列入預算':x.provisionalDives>0?x.provisionalDives+' 支 Fun Dive 暫定、費用待查':'未安排 Fun Dive'}；住宿 ${x.nights} 晚。房間依人數分攤，部分潛店費用另須裝備、保險或交通。價格來源查核：${x.sourceDate}。${unknown?'此地尚無足夠的已查價目，以下各項非實際報價。':''}</p>
      <div class="verified-budget-warnings"><strong>尚待確認，因此不能保證預算足夠</strong><ul>${x.missing.map(item=>`<li>${esc(item)}</li>`).join('')}</ul></div>
      <p class="verified-budget-foot">匯率參考（2026-12-10）：PHP ×0.515、IDR ×0.001799 換算 TWD，非銀行實際換匯價。<a href="${SOURCE.fxPHP}" target="_blank" rel="noopener noreferrer">PHP 匯率</a> · <a href="${SOURCE.fxIDR}" target="_blank" rel="noopener noreferrer">IDR 匯率</a>。網站不能即時連接訂房或航空價格，出發日期、旺季與房型需逐一確認。</p></section>`;
 }
 window.DivePriceResearch=Object.freeze({estimate,markup,hasQuote:id=>Boolean(PRESETS[id]),styles:['value','balanced','luxury'],checked:'2026-12-10'});
})();
