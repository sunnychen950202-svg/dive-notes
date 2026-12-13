/* Dive Notes V2.0 | Research-backed, static transport route alternatives. 2026-12-13.
   Public regular fares are snapshots, never quotes for the travel date or evidence of seats.
   Explicit allowances are NOT ticket prices. Keep departure city-specific calculations. */
(()=>{'use strict';
 const SOURCES={
  hsr:'https://www.thsrc.com.tw/ArticleContent/743c51ac-124d-4b1a-a57b-1fd820848032',
  tra:'https://www.railway.gov.tw/tra-tip-web/tip/tip001/tip112/gobytime',
  taipeiT:'https://bijia.tw/transit/taipei-taitung',taoyuanT:'https://bijia.tw/transit/taoyuan-taitung',
  hsinchuT:'https://taiwanhelper.com/railway/price/1210/6000',taichungT:'https://bijia.tw/transit/taichung-taitung',
  tainanT:'https://trctrack.com/station/tainan?to=taitung',kaohsiungT:'https://bijia.tw/transit/kaohsiung-taitung',hualienT:'https://bijia.tw/transit/hualien-taitung',
  taipeiK:'https://bijia.tw/transit/taipei-kaohsiung',taoyuanK:'https://bijia.tw/transit/taoyuan-kaohsiung',taichungK:'https://bijia.tw/transit/taichung-kaohsiung',
  ferryGreen:'https://www.greenisland-dive.com/price',ferryLanyu:'https://www.mutian.com.tw/traffic',
  ferryLiuqiu:'https://www.tfship.com.tw/taifu/internet_ticket.aspx',
  ferryPenghu:'https://www.no3-farnlin.com.tw/route-main.html?routestand=27',
  airTaitung:'https://www.tta.gov.tw/Japan/StaticPage/BookingInfo',
  islandInfo:'https://tour.taitung.gov.tw/zh-tw/traffic/island',
  penghuShips:'https://ferry.tw/line/penghu',
  googleFlights:'https://www.google.com/travel/flights'
 };
 const cities={unknown:'出發城市未定',taipei:'台北',taoyuan:'桃園',hsinchu:'新竹',taichung:'台中',tainan:'台南',kaohsiung:'高雄',hualien:'花蓮',taitung:'台東',other:'其他城市'};
 // TWD per direction, general adult fare snapshots. Route/city is explicit.
 const toTaitung={
   taipei:[936,SOURCES.taipeiT],taoyuan:[1000,SOURCES.taoyuanT],hsinchu:[1107,SOURCES.hsinchuT],
   taichung:[982,SOURCES.taichungT],tainan:[614,SOURCES.tainanT],kaohsiung:[485,SOURCES.kaohsiungT],
   hualien:[462,SOURCES.hualienT],taitung:[0,SOURCES.tra]
 };
 const toKaohsiung={taipei:[994,SOURCES.taipeiK],taoyuan:[930,SOURCES.taoyuanK],taichung:[616,SOURCES.taichungK],kaohsiung:[0,SOURCES.tra]};
 const hsrStations=['taipei','taoyuan','hsinchu','taichung','tainan','kaohsiung'];
 const hsrFare={zuoying:{taipei:1490,taoyuan:1330,hsinchu:1200,taichung:790,tainan:140,kaohsiung:0},chiayi:{taipei:1080,taoyuan:920,hsinchu:790,taichung:380,tainan:280,kaohsiung:410}};
 const published=(label,value,source,detail)=>({label,value,source,detail,type:'published'});
 const allowance=(label,value,detail)=>({label,value,detail,type:'allowance'});
 const unquoted=(label,detail,source='')=>({label,value:0,detail,source,type:'unquoted'});
 const roundTripRail=(table,origin,toName)=>table[origin]?
   (table[origin][0]===0?[]:[published(`${cities[origin]}－${toName}臺鐵來回`,table[origin][0]*2,table[origin][1],`一般自強號全票單程 NT$${table[origin][0]} × 2；時刻與座位未查`)]):
   [unquoted(`${cities[origin]}－${toName}臺鐵來回`,`未取得此城市的可靠票價；需要依日期與班次查價`,SOURCES.tra)];
 const hsrRail=(origin,target,targetName)=>origin==='kaohsiung'&&target==='zuoying'?[]:
   hsrFare[target]?.[origin]!==undefined?
     [published(`${cities[origin]}－${targetName}高鐵來回`,hsrFare[target][origin]*2,SOURCES.hsr,
       `標準車廂對號座一般全票：單程 NT$${hsrFare[target][origin]} × 2；非折扣或訂位報價`)]:
     [unquoted(`${cities[origin]}－${targetName}高鐵／接駁`,`此出發城市未有對應高鐵站直達；須先查往高鐵站的移動費用`,SOURCES.hsr)];
 const isAir=route=>route.segments.some(s=>s.mode==='air');
 const route=(id,label,kind,segments,meta={})=>({id,label,kind,segments,requiresFlight:isAir({segments}),
    brief:meta.brief||'',limitations:meta.limitations||[],operators:meta.operators||[],needsQuote:segments.some(x=>x.type!=='published'),
    quotedTotal:segments.filter(x=>x.type==='published').reduce((n,x)=>n+x.value,0),
    allocatedTotal:segments.reduce((n,x)=>n+x.value,0),transfers:meta.transfers??2,
    ...meta});
 function eastIsland(origin,id){
   const green=id==='tw-green',name=green?'綠島':'蘭嶼';
   const mainBoat=green?1120:2400;
   const planeFare=green?2089:2838; // Taitung->Green 1070, back 1019; Lanyu 1428+1410
   const islandBoat=published(`臺東富岡－${name}客輪來回`,mainBoat,green?SOURCES.ferryGreen:SOURCES.ferryLanyu,
      `${name}經台東富岡港搭船；不同船公司、航班及旺季售價可能不同`);
   const islandAir={...published(`臺東－${name}德安航空來回`,planeFare,SOURCES.airTaitung,
      `臺東航空站飛${name}；去回票價分別計算，19人座小型機位少，天候易影響航班`),mode:'air'};
   const stationToPort=allowance('臺東車站－富岡港往返接駁預留',700,'預留計程車／公車費；不是已查得的計程車報價');
   const stationToAir=allowance('臺東車站－臺東機場往返接駁預留',550,'依移動需求預留，未取得可訂車資');
   const base=roundTripRail(toTaitung,origin,'臺東');
   const variants=[];
   variants.push(route('rail-ferry',`臺鐵＋${name}客輪`,`economy`,[...base,stationToPort,islandBoat],{
     transfers:2,brief:'優先搭一般自強號抵臺東，再接富岡港客輪；比小飛機更著重費用',limitations:['火車到站至開船需留足接駁緩衝','船班可能受冬季浪況與颱風取消'],operators:[SOURCES.tra,SOURCES.islandInfo]}));
   variants.push(route('rail-air',`臺鐵＋${name}小飛機`,`comfort`,[...base,stationToAir,islandAir],{
     transfers:2,brief:'鐵路至臺東，德安小飛機至離島，減少海上乘船時間',limitations:['德安小型機座位與行李限重需另確認','航空班次需留轉乘緩衝，未查得當日空位'],operators:[SOURCES.airTaitung]}));
   if(origin==='taichung'||origin==='taoyuan'||origin==='hsinchu'||origin==='taipei'||origin==='tainan'){
      const h=hsrRail(origin,'zuoying','左營');
      const southRail=published('高雄－臺東南迴鐵路來回',970,SOURCES.kaohsiungT,'高雄－臺東臺鐵一般自強號：NT$485 × 2');
      const transfer=allowance('左營－高雄車站／臺東航空站接駁預留',650,'跨站轉乘費用預留，實際接駁未核價');
      variants.push(route('hsr-train-air',`高鐵＋南迴臺鐵＋${name}小飛機`,`comfort`,[...h,southRail,transfer,islandAir],{
        transfers:4,brief:'提供高鐵和小飛機的舒適組合，但須在左營轉臺鐵，轉乘更多、不一定更省時',
        limitations:['高鐵不直達臺東；此為高鐵＋臺鐵＋小飛機，不能省略南迴鐵路','轉乘多，務必核對班次、航空天候和托運限制'] }));
   }
   if(origin==='taipei'||origin==='taoyuan'){
     const airportMove=origin==='taoyuan'?[allowance('桃園－松山機場往返接駁預留',800,'未取得專車實際報價；需先至松山機場')]:[];
     const flyTaitung={...published('台北松山－臺東國內線來回',4560,SOURCES.airTaitung,'官方單程一般參考 NT$2,280 × 2，航班／優惠／訂位另查'),mode:'air'};
     variants.push(route('air-air',`松山飛臺東＋${name}小飛機`,`comfort`,[...airportMove,flyTaitung,islandAir,allowance('臺東轉機／航班緩衝與地面移動預留',450,'若需要轉場，僅先保留額度')],{
       transfers:2,brief:'飛行為主，適合不想長時間搭火車的人；多段航班均有天候及空位限制',
       limitations:['需先核對兩段航班是否銜接、行李額度及延誤風險','這不是單張聯程機票，錯過銜接不保證受保護'] }));
   }
   return variants;
 }
 function southIsland(origin,id){
   const liuqiu=id==='tw-liuqiu';
   const target=liuqiu?'東港港口':'墾丁／恆春';
   const ferry=liuqiu?[published('東港－小琉球客輪來回',450,SOURCES.ferryLiuqiu,'一般成人往返船票，航運公司與港口仍須確認')]:[];
   const tra=roundTripRail(toKaohsiung,origin,'高雄');
   const shuttle=allowance(`高雄－${target}往返接駁預留`,liuqiu?850:1250,'客運／接駁依日期、車次、行李及集合點另查；非已核實票價');
   const hsr=hsrRail(origin,'zuoying','左營');
   const comfyShuttle=allowance(`左營－${target}舒適接駁預留`,liuqiu?1500:1900,'預留併車／專車，尚未取得業者正式報價');
   return [
     route('train-shuttle-boat',liuqiu?'臺鐵＋接駁＋小琉球客輪':'臺鐵＋客運／接駁', 'economy',[...tra,shuttle,...ferry],{
       transfers:liuqiu?3:2,brief:liuqiu?'先到高雄後轉往東港搭船':'搭火車到高雄後，再前往恆春／墾丁',limitations:liuqiu?['小琉球沒有民用定期航空航線，登島必須搭船','東港接駁費仍待查']:['到恆春的接駁／客運需核實班次']}),
     route('hsr-shuttle-boat',liuqiu?'高鐵＋舒適接駁＋小琉球客輪':'高鐵＋左營舒適接駁','comfort',[...hsr,comfyShuttle,...ferry],{
       transfers:liuqiu?3:2,brief:'高鐵段可縮短西部幹線移動時間，接駁與轉船需留充裕時間',limitations:liuqiu?['島上沒有機場，不會推薦不存在的「高鐵＋飛機」路線','接駁屬預留額，非已查價包車']:['高鐵抵左營後仍需一段地面交通']})
   ];
 }
 function penghu(origin){
   const main=hsrRail(origin,'chiayi','嘉義');
   const boat=published('嘉義布袋－澎湖馬公客輪來回參考',2400,SOURCES.ferryPenghu,
      '凱旋船舶一般單程全票 NT$1,200 × 2，航季／優惠與船班需重新確認');
   const bus=allowance('嘉義高鐵－布袋港往返接駁預留',850,'接駁車價格依班次／人數另查，非公開報價');
   const save=route('hsr-ferry','高鐵至嘉義＋布袋客輪','economy',[...main,bus,boat],{
     transfers:2,brief:'以西部鐵路到嘉義，再經布袋搭船往澎湖',limitations:['布袋－馬公船航季與天候限制，非全年保證','需確認高鐵至布袋的接駁班次和費用']});
   const air=route('domestic-air','本島機場直飛馬公','comfort',[
     unquoted(`${cities[origin]}出發－澎湖來回機票（待查價）`,'需先確認出發城市是否有當季直飛馬公的定期航班；票價／空位未知',SOURCES.googleFlights),
     allowance('往返機場與機場－住宿接駁預留',1100,'建議的交通額度，不是可購買的票價')],{
     transfers:1,brief:'優先比較飛馬公的國內航班，若所在城市無直飛，須先移動至有航班的機場',
     limitations:['國內線是否直飛與特定日期的票價、空位尚未確認','未找到票價，不能當成免費機票']});
   return [save,air];
 }
 function northEast(origin){
   const base=origin==='taipei'?[allowance('台北－龍洞公共運輸往返預留',500,'基隆客運與轉乘待查')]:
     [unquoted(`${cities[origin]}至東北角／龍洞的火車票價`,'不同城市與轉乘點尚待核價',SOURCES.tra),allowance('火車站－龍洞接駁預留',650,'接駁未核價')];
   return [route('train-bus','臺鐵＋客運／接駁','economy',base,{transfers:2,brief:'到東北角後轉乘客運或接駁到潛點'}),
      route('private-transfer','鐵路＋較舒適的接駁','comfort',[
        ...base.filter(x=>x.type==='published'),allowance('往返舒適接駁預留',origin==='taipei'?1800:3200,'依人數及距離預留，未詢得接駁公司實際報價')],
        {transfers:1,brief:'少轉車、適合攜帶重裝備；接駁價仍待查'} )];
 }
 function abroad(origin,plan){
   const airport=origin==='taoyuan'?'桃園國際機場':origin==='taichung'?'桃園／臺中國際機場（依實際航線）':origin==='kaohsiung'?'高雄／桃園機場（依航線）':'台灣出發機場（視出發地）';
   const econ=route('abroad-economy','經濟艙＋大眾運輸接駁','economy',[
      unquoted(`${airport}－目的地來回機票`,'必須依旅行日期與實際轉機路線查詢，不能用預算比例當作機票報價',SOURCES.googleFlights),
      allowance('當地機場－潛區往返接駁預留',1600,'示範額度，須確認實際接駁車／渡輪／船宿交通')],
      {transfers:2,brief:'優先比較一般經濟艙、轉機與共乘／接駁方案，沒有即時航班空位'});
   const comfort=route('abroad-comfort','較少轉機航班＋舒適接駁','comfort',[
      unquoted(`${airport}－目的地舒適航班`,'優先搜尋較少轉機與行李條件較適合的航班；未取得可訂票價',SOURCES.googleFlights),
      allowance('機場－潛區較舒適接駁預留',3400,'依人數與行李預留，非已查得的包車價格')],
      {transfers:1,brief:'優先較少轉機、較佳轉乘時間與裝備行李安排；無法保證航班'});
   return [econ,comfort];
 }
 function build(plan,d){
   const origin=plan.origin||'unknown',id=d?.id||'';
   let routes=plan.scope==='abroad' ? abroad(origin,plan) :
     ['tw-green','tw-lanyu'].includes(id)?eastIsland(origin,id):
     ['tw-liuqiu','tw-kenting'].includes(id)?southIsland(origin,id):
     id==='tw-penghu'?penghu(origin):
     id==='tw-longdong'?northEast(origin):[];
   if(!routes.length)return {selected:route('unknown','當地交通待查','economy',[
       unquoted('出發地至指定潛區', '目前無足夠資訊產生可靠路線，請向當地交通業者確認')]),routes:[],unavailable:true};
   const pref=plan.transportPref||'auto';
   let selected;
   if(plan.routeId)selected=routes.find(r=>r.id===plan.routeId);
   if(!selected){
     if(pref==='budget'||pref==='avoid-air')selected=routes.find(r=>r.kind==='economy'&&!r.requiresFlight);
     else if(pref==='comfort'||pref==='avoid-boat')selected=routes.find(r=>r.kind==='comfort'&&(pref!=='avoid-boat'||!r.segments.some(x=>/客輪|渡輪/.test(x.label))));
     else if(pref==='air')selected=routes.find(r=>r.requiresFlight);
     if(!selected){
       if(plan.style==='value')selected=routes.find(r=>r.kind==='economy');
       else if(plan.style==='luxury' && ['tw-green','tw-lanyu'].includes(id)){
         if(origin==='taipei'||origin==='taoyuan')selected=routes.find(r=>r.id==='air-air');
         else if(['taichung','hsinchu','tainan'].includes(origin))selected=routes.find(r=>r.id==='hsr-train-air');
       }
       if(!selected)selected=routes.find(r=>r.kind==='comfort');
     }
   }
   selected=selected||routes[0];
   let warning='';
   if(pref==='avoid-boat' && selected.segments.some(x=>/客輪|渡輪/.test(x.label)))warning='此潛區無法避免搭船（如小琉球）；已保留實際可行的路線，請調整交通偏好或目的地。';
   if(pref==='avoid-air' && selected.requiresFlight)warning='目前沒有已整理的免搭機替代路線，請重新確認交通。';
   if(pref==='air' && !selected.requiresFlight)warning='目的地沒有可用的航空路線資料，不應假設可搭飛機直達。';
   return {selected,routes,warning,unavailable:false,originName:cities[origin]||'未指定出發城市'};
 }
 window.DiveTransportRoutes=Object.freeze({build,cities,SOURCES,reviewed:'2026-12-13'});
})();