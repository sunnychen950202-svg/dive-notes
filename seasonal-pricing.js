(function seasonalEngine(DATA,SOURCES){
'use strict';
const bands={flight:{high:1.15,normal:1,low:.94},hotel:{high:1.13,normal:1,low:.92},dive:{high:1.04,normal:1,low:.98}};
const money=n=>'NT$ '+Math.round(Number(n)||0).toLocaleString('zh-TW');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const airLinks={
  tulamben:'https://www.trip.com/flights/taipei-to-bali/airfares-tpe-dps/',
  'nusa-penida':'https://www.trip.com/flights/taipei-to-bali/airfares-tpe-dps/',
  moalboal:'https://www.trip.com/flights/taipei-to-cebu/airfares-TPE-CEB/',
  malapascua:'https://www.google.com/travel/flights/flights-from-taipei-city-to-cebu-city.html',
  ari:'https://www.skyscanner.com.sg/routes/tpe/mv/taipei-taiwan-taoyuan-to-maldives.html',
  kerama:'https://www.google.com/travel/flights/flights-from-taipei-city-to-naha.html',
  gbr:'https://www.virginaustralia.com/au/en/destinations/cairns/best-time-to-visit-cairns/'
};
const demandFor=id=>DATA[id]?{...DATA[id],flightSource:airLinks[id]||''}:null;
const tier=(m,high,low)=>high.includes(m)?'high':low.includes(m)?'low':'normal';
function rating(d,m,kind){
 const x=demandFor(d?.id);
 if(!x)return 'normal';
 if(kind==='flight')return tier(m,x.flightHigh,x.flightLow);
 if(kind==='dive')return d.peak?.includes(m)?'high':d.open?.includes(m)?'normal':'low';
 return tier(m,x.hotelHigh,x.hotelLow);
}
function factor(d,m,kind){
 if(!DATA[d?.id]||!Number.isInteger(m)||m<1||m>12)return 1;
 return bands[kind][rating(d,m,kind)];
}
function dates(plan,kind){
 const t=Date.parse(String(plan.start||'')+'T00:00:00Z');
 const m=Number(plan.month)||1;
 if(!Number.isFinite(t))return [m];
 const days=Math.max(1,Math.min(31,Number(plan.days)||1));
 const at=i=>new Date(t+i*86400000).getUTCMonth()+1;
 if(kind==='flight')return [at(0),at(days-1)];
 if(kind==='hotel')return Array.from({length:Math.max(0,days-1)},(_,i)=>at(i));
 if(kind==='dive')return Array.from({length:Math.max(0,days-3)},(_,i)=>at(i+1));
 return [m];
}
function averageFactor(plan,d,kind){
 const months=dates(plan,kind);
 return months.length?months.reduce((s,m)=>s+factor(d,m,kind),0)/months.length:1;
}
function classify(item){
 if(item.type!=='allowance')return null;
 if(item.category==='airfare'||/國際來回機票|國內線來回機票/.test(item.label||''))return 'flight';
 if(/^住宿\s*\d+\s*晚/.test(item.label||''))return 'hotel';
 if(/^Fun Dive/.test(item.label||''))return 'dive';
 return null;
}
function adjust(item,plan,d){
 if(!item||item.type!=='allowance'||!DATA[d?.id])return item;
 const kind=classify(item);if(!kind)return item;
 const coef=averageFactor(plan,d,kind),base=Number(item.value)||0,value=Math.round(base*coef);
 const delta=value-base,names={flight:'機票',hotel:'住宿',dive:'Fun Dive'};
 const fmt=v=>money(Math.abs(v));
 const note=names[kind]+'季節預留係數 ×'+coef.toFixed(3)+'，原預留 '+money(base)+'，變化 '+(delta<0?'-':'+')+fmt(delta)+'。係數為規劃假設，非業者報價。';
 return {...item,value,detail:String(item.detail||'')+'｜'+note,seasonCategory:kind,seasonBase:base,seasonDelta:delta,seasonFactor:coef};
}
function explain(plan,d){
 const r=demandFor(d?.id);if(!r)return null;
 const m=Number(plan.month)||1;
 return {...r,month:m,hotel:rating(d,m,'hotel'),flight:rating(d,m,'flight'),
  dive:rating(d,m,'dive'),hotelFactor:averageFactor(plan,d,'hotel'),
  flightFactor:averageFactor(plan,d,'flight'),diveFactor:averageFactor(plan,d,'dive'),
  open:d.open?.includes(m)!==false};
}
function summary(plan,d,list){
 const x=explain(plan,d);if(!x)return null;
 const totals={flight:0,hotel:0,dive:0},base={flight:0,hotel:0,dive:0};
 for(const r of list){if(!r.seasonCategory)continue;totals[r.seasonCategory]+=r.value;base[r.seasonCategory]+=r.seasonBase;}
 return {...x,totals,base,netDelta:Object.keys(base).reduce((s,k)=>s+totals[k]-base[k],0),modelDate:'2026-12-14',
 disclaimer:'僅對原本的機票、住宿和 Fun Dive「規劃預留額度」套用季節係數；不調整公開票價、潛店固定價目與預備金。'};
}
function monthPlan(plan,m){
 const y=Number(String(plan.start||'2027').slice(0,4))||2027;
 const date=Number(String(plan.start||'').slice(8,10))||1;
 const safe=Math.min(date,new Date(Date.UTC(y,m,0)).getUTCDate());
 const start=new Date(Date.UTC(y,m-1,safe));
 const end=new Date(start.getTime()+(Math.max(1,Math.min(31,Number(plan.days)||1))-1)*86400000);
 return {...plan,start:start.toISOString().slice(0,10),end:end.toISOString().slice(0,10),month:m};
}
function comparison(plan,d,estimate){
 // Like-for-like comparisons: HOLD all diving outings, room nights, published
 // prices, transfers and reserve CONSTANT. Only reweight the original planning
 // allowances. Recalling estimate() for each month would change the budget-
 // driven dive count, resulting in a falsely cheap itinerary with fewer dives.
 const original=estimate(plan,d);
 const rows=[];
 const canCompare=!!original&&!!original.seasonality&&
   d.open?.includes(Number(plan.month))!==false;
 for(let m=1;m<=12;m++){
   const p=monthPlan(plan,m),season=explain(p,d);
   const diveMonths=dates(p,'dive');
   const operating=d.open?.includes(m)!==false&&diveMonths.every(x=>d.open?.includes(x)!==false);
   const open=canCompare&&operating;
   if(!open){rows.push({month:m,open:false,operating,season,total:null});continue;}
   const change=item=>item.seasonCategory?
     Math.round(item.seasonBase*averageFactor(p,d,item.seasonCategory)):item.value;
   rows.push({month:m,open:true,season,
    total:original.list.reduce((sum,item)=>sum+change(item),0),
    flight:original.list.filter(x=>x.category==='airfare').reduce((sum,item)=>sum+change(item),0),
    hotel:original.list.filter(x=>/^住宿\s*\d+\s*晚/.test(x.label)).reduce((sum,item)=>sum+change(item),0),
    dives:(original.plannedDives||0)+(original.provisionalDives||0)});
 }
 return rows;
}
function markup(plan,d,estimate){
 if(!d||!demandFor(d.id))return '';
 const rows=comparison(plan,d,estimate),s=explain(plan,d);
 const valid=rows.filter(x=>x.open&&Number.isFinite(x.total));
 const prices=valid.map(x=>x.total),lowest=valid.length?Math.min(...prices):0,highest=valid.length?Math.max(...prices):1;
 const level={high:'旺季',normal:'平季',low:'淡季'};
 const cards=rows.map(x=>{
   const current=x.month===s.month;
   if(!x.open)return '<div class="season-month season-closed'+(current?' is-current':'')+'"><strong>'+x.month+'月</strong><small>'+(x.operating?'可選擇此月':'非主要營運期')+'</small><span>'+(x.operating?'請先調整出發月份':'不列低價比較')+'</span></div>';
   const width=Math.max(12,Math.round(18+82*(x.total-lowest)/Math.max(1,highest-lowest)));
   return '<div class="season-month'+(current?' is-current':'')+'" title="'+x.month+'月：住宿'+level[x.season.hotel]+'、機票'+level[x.season.flight]+'，均為情境推算"><strong>'+x.month+'月'+(current?'（目前）':'')+'</strong><small>住'+level[x.season.hotel]+' · 機'+level[x.season.flight]+'</small><div class="season-month-bar"><i style="width:'+width+'%"></i></div><b>'+money(x.total)+'</b></div>';
 }).join('');
 const choice=rows.find(x=>x.month===s.month);
 const warning=choice&&!choice.open?'目前日期不適合直接做等量的價格比較。請先把出發月份改到此潛區的主要營運期，再計算整趟含潛水的行程；不以未排潛水造成的較低總額當折扣。':'全年比較固定同一趟行程的潛水支數、住房晚數與交通方案；較低金額只代表預留額度變少，不代表實際有便宜機票或住房可訂。';
 return '<section class="season-pricing-panel" aria-labelledby="seasonPricingTitle"><div class="season-pricing-heading"><span class="kicker">SEASONAL COST · 全年預算情境</span><h3 id="seasonPricingTitle">'+esc(d.name)+'｜12 個月份的預算浮動</h3><p>固定目的地、住宿晚數、潛水支數、交通方案與原有公開價目，只比較不同出發月份的預留成本。</p></div>'+
 '<div class="season-pricing-current"><span>目前 <strong>'+s.month+'月</strong></span><span>住宿 <strong>'+level[s.hotel]+'（×'+s.hotelFactor.toFixed(2)+'）</strong></span><span>機票 <strong>'+(plan.scope==='taiwan'?'依所選交通核對':level[s.flight]+'（×'+s.flightFactor.toFixed(2)+'）')+'</strong></span><span>潛水 <strong>'+(s.open?(d.peak?.includes(s.month)?'推薦季節':'可考慮月份'):'主要營運期外')+'</strong></span></div>'+
 '<div class="season-month-grid">'+cards+'</div><p class="season-pricing-explain">'+esc(warning)+' '+esc(s.note)+'</p>'+
 '<p class="season-pricing-disclaimer">這不是逐月即時報價。僅對尚未核價的機票、住宿和 Fun Dive 預留額度套用保守假設係數；已公開價目、船票及安全預備金不推測漲跌。淡季可能有雨季、颱風、浪況或暫停營業風險。</p>'+
 '<p class="season-pricing-links">來源：<a href="'+esc(s.source)+'" target="_blank" rel="noopener noreferrer">目的地旺淡季</a>'+(s.flightSource?' · <a href="'+esc(s.flightSource)+'" target="_blank" rel="noopener noreferrer">該航線月份資料</a>':'')+' · <a href="'+SOURCES.flights+'" target="_blank" rel="noopener noreferrer">Google Flights 價格圖</a> · <a href="'+SOURCES.skyscanner+'" target="_blank" rel="noopener noreferrer">Skyscanner 全月價格</a> · <a href="'+SOURCES.hotels+'" target="_blank" rel="noopener noreferrer">Booking.com 住宿價格說明</a></p></section>';
}
window.DiveSeasonality=Object.freeze({rules:DATA,sources:SOURCES,demandFor,rating,factor,adjust,explain,summary,monthPlan,comparison,markup});
})({"raja":{"hotelHigh":[11,12,1,2,3],"hotelLow":[5,6,7,8,9],"flightHigh":[12,1,7,8],"flightLow":[5,9],"source":"https://www.neptuneliveaboards.com/blog/raja-ampat-best-time-to-visit/","note":"船宿十一月至三月較熱門；五月至九月船宿選擇較少。","sourceGroup":"raja"},"komodo":{"hotelHigh":[6,7,8,9],"hotelLow":[1,2,3],"flightHigh":[7,8,12],"flightLow":[2,3],"source":"https://www.virginaustralia.com/au/en/destinations/bali/best-time-to-visit-bali/","note":"科莫多旺季與拉賈安帕特不同，乾季暑假需求較高。","sourceGroup":"bali"},"tulamben":{"hotelHigh":[7,8,12],"hotelLow":[1,2,3,11],"flightHigh":[12,1,7,8],"flightLow":[9],"source":"https://www.virginaustralia.com/au/en/destinations/bali/best-time-to-visit-bali/","note":"峇里島七八月及年底住宿較熱門；TPE–DPS 機票低價月份另查。","sourceGroup":"bali"},"sipadan":{"hotelHigh":[7,8,12],"hotelLow":[2,3,10],"flightHigh":[7,8,12],"flightLow":[2,3,9],"source":"https://www.sekawantravel.com/east-coast-diving-season/","note":"西巴丹不沿用馬來西亞東岸島嶼的冬季停業規則。","sourceGroup":"malay"},"tubbataha":{"hotelHigh":[4,5],"hotelLow":[3,6],"flightHigh":[4,5,12],"flightLow":[3,9],"source":"https://www.travelphil.com/en/best-time-to-visit-philippines/","note":"只有三月至六月的主要船宿航季，沒有船宿不等於淡季可便宜潛水。","sourceGroup":"phi"},"moalboal":{"hotelHigh":[12,1,2,4,5],"hotelLow":[6,9,10],"flightHigh":[6,7,12],"flightLow":[3,9],"source":"https://www.travelphil.com/en/best-time-to-visit-philippines/","note":"宿霧旺季與 TPE–CEB 機票價格低價月份不同。","sourceGroup":"phi"},"palau":{"hotelHigh":[12,1,2,3],"hotelLow":[6,7,8,9],"flightHigh":[12,1,2,3],"flightLow":[5,9],"source":"https://www.lonelyplanet.com/articles/first-time-guide-to-palau","note":"十二月至三月是較受歡迎的乾季。","sourceGroup":"palau"},"ari":{"hotelHigh":[12,1,2,3],"hotelLow":[6,7,8,9],"flightHigh":[12,7,8],"flightLow":[2,6,9],"source":"https://immaldives.com/travel-guide/first-time/best-time-to-visit/","note":"馬爾地夫冬季度假村房價高，不代表台灣出發機票同月最貴。","sourceGroup":"maldives"},"gbr":{"hotelHigh":[6,7,8],"hotelLow":[12,1,2,3],"flightHigh":[6,7,8],"flightLow":[2,3],"source":"https://www.virginaustralia.com/au/en/destinations/cairns/best-time-to-visit-cairns/","note":"凱恩斯六月至八月旅遊較旺。","sourceGroup":"cairns"},"ningaloo":{"hotelHigh":[4,5,6,7,8,9],"hotelLow":[12,1,2],"flightHigh":[4,5,7,8],"flightLow":[1,2],"source":"https://www.australia.com/en/places/perth-and-surrounds/guide-to-ningaloo-reef.html","note":"鯨鯊三月至七月、乾季至十月是旅客常見的安排月份。","sourceGroup":"ningaloo"},"ras":{"hotelHigh":[12,1,4,10,11],"hotelLow":[6,7,8],"flightHigh":[12,1,10],"flightLow":[7,8],"source":"https://www.lonelyplanet.com/articles/best-time-to-visit-egypt","note":"紅海潛水適宜季節與歐洲冬季度假需求不完全相同。","sourceGroup":"egypt"},"thistlegorm":{"hotelHigh":[12,1,4,10,11],"hotelLow":[6,7,8],"flightHigh":[12,1,10],"flightLow":[7,8],"source":"https://www.lonelyplanet.com/articles/best-time-to-visit-egypt","note":"沙姆沙伊赫遊客需求與沉船潛水條件分開判斷。","sourceGroup":"egypt"},"galapagos":{"hotelHigh":[3,4,7,8,12],"hotelLow":[9,10],"flightHigh":[7,8,12],"flightLow":[9,10],"source":"https://whc.unesco.org/document/228155","note":"觀光客月別高峰與大型洄游生物潛季不同。","sourceGroup":"galapagos"},"cocos":{"hotelHigh":[12,1,2,3],"hotelLow":[6,9,10],"flightHigh":[12,1,7,8],"flightLow":[9,10],"source":"https://www.creescapes.com/when-to-visit-costa-rica/","note":"哥斯大黎加乾季觀光旺季不等同可可島六月至十二月潛季。","sourceGroup":"costa"},"socorro":{"hotelHigh":[12,1,2,3,4],"hotelLow":[11,5],"flightHigh":[12,1,3],"flightLow":[5,11],"source":"https://www.padi.com/diving-in/socorro-islands/","note":"十一月至五月主要船宿期，非航季不提供低價出海假象。","sourceGroup":"socorro"},"bonaire":{"hotelHigh":[12,1,2,3,4],"hotelLow":[6,9,10,11],"flightHigh":[12,1,2,3],"flightLow":[6,9,11],"source":"https://bonaire.com/en/travel-info/weather-climate/","note":"十二月至四月為觀光旺季，秋季住宿相對平價。","sourceGroup":"bonaire"},"bluehole":{"hotelHigh":[12,1,2,3,4],"hotelLow":[6,9,10],"flightHigh":[12,1,3,4],"flightLow":[9,10],"source":"https://www.lonelyplanet.com/articles/best-time-to-visit-belize","note":"貝里斯冬春乾季熱門；雨季便宜可能帶來風險。","sourceGroup":"belize"},"cenotes":{"hotelHigh":[12,1,2,3,4],"hotelLow":[9,10],"flightHigh":[12,1,3,7,8],"flightLow":[9,10],"source":"https://www.cancunyou.com/plan/best-time-to-visit-cancun","note":"尤卡坦冬春觀光旺季，九、十月低需求伴隨颶風風險。","sourceGroup":"mexico"},"chuuk":{"hotelHigh":[12,1,2,3],"hotelLow":[6,7,8,9],"flightHigh":[12,1,2],"flightLow":[6,9],"source":"https://www.padi.com/diving-in/chuuk-truk-lagoon/","note":"楚克潟湖偏遠航線供給有限，預算估算不代表有空位。","sourceGroup":"chuuk"},"silfra":{"hotelHigh":[6,7,8],"hotelLow":[1,2,11],"flightHigh":[6,7,8,12],"flightLow":[2,11],"source":"https://www.icelandair.com/en-ie/arora/budgeting-for-iceland/","note":"冰島六月至八月住宿與航班熱門；Silfra 需確認乾衣資格。","sourceGroup":"ice"},"tw-green":{"hotelHigh":[6,7,8],"hotelLow":[11,12,1,2,3],"flightHigh":[],"flightLow":[],"source":"https://admin.taiwan.net.tw/fapi/AttFile?id=26336&type=AttFile","note":"綠島六月至八月遊客多，冬季東北季風可能影響船班。","sourceGroup":"tw"},"tw-lanyu":{"hotelHigh":[5,6,7,8],"hotelLow":[3,10,11],"flightHigh":[],"flightLow":[],"source":"https://admin.taiwan.net.tw/fapi/AttFile?id=26336&type=AttFile","note":"蘭嶼四月至八月較熱門，七八月尤其旺。","sourceGroup":"tw"},"tw-liuqiu":{"hotelHigh":[2,5,7,8],"hotelLow":[9,10],"flightHigh":[],"flightLow":[],"source":"https://admin.taiwan.net.tw/fapi/AttFile?id=26336&type=AttFile","note":"離島旅遊研究指出小琉球二、五、七月較旺、九十月較淡。","sourceGroup":"tw"},"tw-kenting":{"hotelHigh":[4,5,6,7,8],"hotelLow":[11,12,1,2],"flightHigh":[],"flightLow":[],"source":"https://taiwan.tcawg.com/en/travel-info/weather-and-seasons","note":"墾丁暖季與暑假旅客較多，冬天依潛點注意浪況。","sourceGroup":"tw2"},"tw-longdong":{"hotelHigh":[6,7,8],"hotelLow":[4,10],"flightHigh":[],"flightLow":[],"source":"https://taiwan.tcawg.com/en/travel-info/weather-and-seasons","note":"龍洞四月至十月為潛季，暑假需求較多。","sourceGroup":"tw2"},"tw-penghu":{"hotelHigh":[4,5,6,7,8],"hotelLow":[3,10],"flightHigh":[],"flightLow":[],"source":"https://taiwan.tcawg.com/en/travel-info/weather-and-seasons","note":"澎湖四月至八月觀光旺季，冬季風浪影響出海。","sourceGroup":"tw2"},"malapascua":{"hotelHigh":[12,1,2,3,4,5],"hotelLow":[6,9,10],"flightHigh":[6,7,12],"flightLow":[3,9],"source":"https://www.travelphil.com/en/best-time-to-visit-philippines/","note":"宿霧航價與長尾鯊潛季分開。","sourceGroup":"phi"},"anilao":{"hotelHigh":[12,1,2,3,4,5],"hotelLow":[7,8,9],"flightHigh":[12,1,4],"flightLow":[6,9],"source":"https://www.travelphil.com/en/best-time-to-visit-philippines/","note":"阿尼洛冬春微距潛水較熱門。","sourceGroup":"phi"},"coron":{"hotelHigh":[12,1,2,3,4],"hotelLow":[7,8,9],"flightHigh":[12,1,3,4],"flightLow":[9,10],"source":"https://www.travelphil.com/en/best-time-to-visit-philippines/","note":"科隆旱季較熱門，島際轉機需另外查價。","sourceGroup":"phi"},"dauin":{"hotelHigh":[12,1,2,3,4,5],"hotelLow":[7,8,9],"flightHigh":[12,1,6,7],"flightLow":[3,9],"source":"https://www.travelphil.com/en/best-time-to-visit-philippines/","note":"道因冬春較穩定，雨季和船班需確認。","sourceGroup":"phi"},"balicasag":{"hotelHigh":[12,1,2,3,4,5],"hotelLow":[7,8,9],"flightHigh":[12,1,6,7],"flightLow":[3,9],"source":"https://www.travelphil.com/en/best-time-to-visit-philippines/","note":"薄荷島旅遊與宿霧海況仍有差異。","sourceGroup":"phi"},"apo-island":{"hotelHigh":[12,1,2,3,4],"hotelLow":[7,8,9],"flightHigh":[12,1,6,7],"flightLow":[3,9],"source":"https://www.travelphil.com/en/best-time-to-visit-philippines/","note":"阿波島乾季較熱門，需核對海況渡船。","sourceGroup":"phi"},"bunaken":{"hotelHigh":[7,8,9,10],"hotelLow":[1,2,3],"flightHigh":[7,8,12],"flightLow":[2,3],"source":"https://www.padi.com/us/en/blog/diving-in-lembeh","note":"布納肯與峇里島旅客季節不完全相同。","sourceGroup":"sulawesi"},"lembeh":{"hotelHigh":[7,8,9,10],"hotelLow":[1,2,3],"flightHigh":[7,8,12],"flightLow":[2,3],"source":"https://www.padi.com/us/en/blog/diving-in-lembeh","note":"藍碧海峽七至十月常見微距潛水旅客。","sourceGroup":"sulawesi"},"wakatobi":{"hotelHigh":[5,6,9,10],"hotelLow":[1,2,3],"flightHigh":[7,8,12],"flightLow":[2,3],"source":"https://sulawesi.travel/en/travel-guide/wakatobi-travel-guide","note":"瓦卡托比潛季有春秋適宜月份，轉運多需查價。","sourceGroup":"wakatobi"},"nusa-penida":{"hotelHigh":[7,8,9],"hotelLow":[1,2,3],"flightHigh":[12,1,7,8],"flightLow":[9],"source":"https://www.virginaustralia.com/au/en/destinations/bali/best-time-to-visit-bali/","note":"努沙佩尼達住宿與峇里島航價旺淡季可不同。","sourceGroup":"bali"},"alor":{"hotelHigh":[6,7,8,9,10],"hotelLow":[3,11],"flightHigh":[7,8,12],"flightLow":[3,11],"source":"https://www.virginaustralia.com/au/en/destinations/bali/best-time-to-visit-bali/","note":"亞羅島乾季旅客較多，非航季轉機不能保證可訂。","sourceGroup":"bali"},"gili":{"hotelHigh":[7,8,9,12],"hotelLow":[1,2,3],"flightHigh":[12,1,7,8],"flightLow":[9],"source":"https://www.virginaustralia.com/au/en/destinations/bali/best-time-to-visit-bali/","note":"吉利三島暑假和年底旅遊需求較高。","sourceGroup":"bali"},"perhentian":{"hotelHigh":[6,7,8],"hotelLow":[3,10],"flightHigh":[6,7,8],"flightLow":[3,10],"source":"https://www.sekawantravel.com/east-coast-diving-season/","note":"停泊島七八月旺季，冬季季風可能導致大多數店家停業。","sourceGroup":"malay"},"redang":{"hotelHigh":[6,7,8],"hotelLow":[3,10],"flightHigh":[6,7,8],"flightLow":[3,10],"source":"https://www.sekawantravel.com/east-coast-diving-season/","note":"熱浪島暑假較繁忙，冬季船班與潛店可能關閉。","sourceGroup":"malay"},"tioman":{"hotelHigh":[6,7,8],"hotelLow":[3,10],"flightHigh":[6,7,8],"flightLow":[3,10],"source":"https://www.sekawantravel.com/east-coast-diving-season/","note":"刁曼島暑期旺季，冬季部分服務停業。","sourceGroup":"malay"},"kerama":{"hotelHigh":[7,8],"hotelLow":[1,2,11],"flightHigh":[7,8],"flightLow":[11,2],"source":"https://www.visit-okinawa.com/en/plan-your-trip/best-time-visit-okinawa/","note":"沖繩暑期旺季，台北到那霸的航空低價月份另核對。","sourceGroup":"japan"},"ishigaki":{"hotelHigh":[7,8,9],"hotelLow":[1,2,11],"flightHigh":[7,8],"flightLow":[11,2],"source":"https://www.visit-okinawa.com/en/plan-your-trip/best-time-visit-okinawa/","note":"石垣島夏季旺季，鬼蝠魟觀察另有秋季特色。","sourceGroup":"japan"},"yonaguni":{"hotelHigh":[12,1,2,3],"hotelLow":[4,5,11],"flightHigh":[7,8,12,1],"flightLow":[4,11],"source":"https://www.visit-okinawa.com/en/plan-your-trip/best-time-visit-okinawa/","note":"與那國冬季槌頭鯊旅客與沖繩暑期一般觀光潮不同。","sourceGroup":"japan"},"similan":{"hotelHigh":[12,1,2,3,4],"hotelLow":[10,11,5],"flightHigh":[12,1,2,3],"flightLow":[5,10],"source":"https://www.visit-thailand.org/plan-your-trip/best-time-for-thai-islands","note":"斯米蘭十月至五月開放，十二月至四月熱門。","sourceGroup":"thailand"},"koh-tao":{"hotelHigh":[2,3,4,7,8],"hotelLow":[10,11,12],"flightHigh":[7,8,12,1],"flightLow":[10,11],"source":"https://www.visit-thailand.org/plan-your-trip/best-time-for-thai-islands","note":"泰灣與安達曼海季風不同，龜島七八月仍受歡迎。","sourceGroup":"thailand"},"taveuni":{"hotelHigh":[6,7,8,9],"hotelLow":[1,2,3],"flightHigh":[7,8,12],"flightLow":[2,3],"source":"https://www.virginaustralia.com/au/en/destinations/fiji/best-time-to-visit-fiji/","note":"斐濟乾季與澳紐學校假期通常較繁忙。","sourceGroup":"fiji"},"beqa":{"hotelHigh":[6,7,8,9],"hotelLow":[1,2,3],"flightHigh":[7,8,12],"flightLow":[2,3],"source":"https://www.virginaustralia.com/au/en/destinations/fiji/best-time-to-visit-fiji/","note":"貝卡礁六月至九月是常見旅遊旺季。","sourceGroup":"fiji"}},{"tw":"https://admin.taiwan.net.tw/fapi/AttFile?id=26336&type=AttFile","tw2":"https://taiwan.tcawg.com/en/travel-info/weather-and-seasons","raja":"https://www.neptuneliveaboards.com/blog/raja-ampat-best-time-to-visit/","bali":"https://www.virginaustralia.com/au/en/destinations/bali/best-time-to-visit-bali/","baliAir":"https://www.trip.com/flights/taipei-to-bali/airfares-tpe-dps/","phi":"https://www.travelphil.com/en/best-time-to-visit-philippines/","cebuAir":"https://www.trip.com/flights/taipei-to-cebu/airfares-TPE-CEB/","sulawesi":"https://www.padi.com/us/en/blog/diving-in-lembeh","wakatobi":"https://sulawesi.travel/en/travel-guide/wakatobi-travel-guide","malay":"https://www.sekawantravel.com/east-coast-diving-season/","palau":"https://www.lonelyplanet.com/articles/first-time-guide-to-palau","maldives":"https://immaldives.com/travel-guide/first-time/best-time-to-visit/","maldivesAir":"https://www.skyscanner.com.sg/routes/tpe/mv/taipei-taiwan-taoyuan-to-maldives.html","cairns":"https://www.virginaustralia.com/au/en/destinations/cairns/best-time-to-visit-cairns/","ningaloo":"https://www.australia.com/en/places/perth-and-surrounds/guide-to-ningaloo-reef.html","egypt":"https://www.lonelyplanet.com/articles/best-time-to-visit-egypt","galapagos":"https://whc.unesco.org/document/228155","cocos":"https://www.padi.com/diving-in/cocos-island/","costa":"https://www.creescapes.com/when-to-visit-costa-rica/","socorro":"https://www.padi.com/diving-in/socorro-islands/","bonaire":"https://bonaire.com/en/travel-info/weather-climate/","belize":"https://www.lonelyplanet.com/articles/best-time-to-visit-belize","mexico":"https://www.cancunyou.com/plan/best-time-to-visit-cancun","chuuk":"https://www.padi.com/diving-in/chuuk-truk-lagoon/","ice":"https://www.icelandair.com/en-ie/arora/budgeting-for-iceland/","japan":"https://www.visit-okinawa.com/en/plan-your-trip/best-time-visit-okinawa/","thailand":"https://www.visit-thailand.org/plan-your-trip/best-time-for-thai-islands","fiji":"https://www.virginaustralia.com/au/en/destinations/fiji/best-time-to-visit-fiji/","flights":"https://support.google.com/travel/answer/7664728","skyscanner":"https://help.skyscanner.net/hc/en-us/articles/201750142-How-do-I-find-the-cheapest-prices-across-a-month","hotels":"https://www.booking.com/articles/when-is-the-best-time-to-book-a-hotel.html"});