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
 const allowance=(label,value,detail,source='')=>({label,value,detail,source,type:'allowance'});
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
     {...unquoted(`${cities[origin]}出發－澎湖來回機票（待查價）`,'需先確認出發城市是否有當季直飛馬公的定期航班；票價／空位未知',SOURCES.googleFlights),mode:'air'},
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
 const airData={"raja":["SOQ","索龍",27000,39000,58000,"https://www.trip.com/flights/taipei-to-sorong/airfares-tpe-soq/","曾見台北－索龍來回約 US$819 起，通常需轉機",false],"komodo":["LBJ","拉布安巴焦",17000,28000,43000,"https://www.expedia.com/lp/flights/tpe/lbj/taipei-to-labuan-bajo","曾見台北－LBJ 來回 US$470 起，需核對實際轉機",false],"tulamben":["DPS","峇里島登巴薩",9000,16000,28000,"https://www.expedia.com.tw/en/lp/flights/tpe/dps/taipei-to-denpasar","曾見台北－峇里島來回 NT$6,886 起",false],"sipadan":["TWU","斗湖",14000,21000,34000,"https://www.expedia.com.tw/en/lp/flights/tpe/twu/taipei-to-tawau","曾見台北－斗湖來回 NT$12,692 起；到仙本那另需接駁",false],"tubbataha":["PPS","公主港",14000,22000,34000,"https://flights.philippineairlines.com/en-tw/flights-from-taipei-to-puerto-princesa-city","曾見台北－公主港來回 NT$12,575 起，船宿費不含",false],"moalboal":["CEB","宿霧",9000,14500,25000,"https://flights.china-airlines.com/en-tw/flights-from-taipei-to-cebu","中華航空曾刊出台北－宿霧來回 NT$8,571 起",false],"palau":["ROR","帛琉柯羅",18000,25000,37000,"https://flights.china-airlines.com/en-tw/flights-from-taipei-to-koror-palau","中華航空曾刊出台北－帛琉來回 NT$15,938 起",false],"ari":["MLE","馬列",21500,32000,53000,"https://www.expedia.com.tw/en/lp/flights/tpe/mle/taipei-to-male","曾見台北－馬列來回 NT$19,847 起；水上飛機另計",false],"gbr":["CNS","凱恩斯",31000,45000,70000,"https://www.google.com/travel/flights/flights-from-taipei-city-to-cairns.html","Google Flights 曾見台北－凱恩斯來回約 US$932 起",false],"ningaloo":["LEA","里爾蒙斯",44000,68000,98000,"https://www.google.com/travel/flights","澳洲偏遠機場情境預留，未找到完整路線可信票價",true],"ras":["SSH","沙姆沙伊赫",34000,50000,76000,"https://tw.trip.com/flights/taipei-to-sharm-el-sheikh/airfares-tpe-ssh/","曾見台北－沙姆沙伊赫來回 NT$31,730 起",false],"thistlegorm":["SSH","沙姆沙伊赫",34000,50000,76000,"https://tw.trip.com/flights/taipei-to-sharm-el-sheikh/airfares-tpe-ssh/","曾見台北－沙姆沙伊赫來回 NT$31,730 起",false],"galapagos":["UIO","基多",67000,93000,145000,"https://www.expedia.com.tw/lp/flights/tpe/uio/taipei-to-quito?flightType=roundtrip","曾見台北－基多來回 NT$55,245 起；群島國內線另計",false],"cocos":["SJO","哥斯大黎加聖荷西",57000,83000,134000,"https://www.google.com/travel/flights","哥斯大黎加遠距航程情境額度；未查得完整票價",true],"socorro":["SJD","聖荷西德爾卡波",50000,75000,120000,"https://www.google.com/travel/flights","墨西哥遠距航程情境額度；未查得完整票價",true],"bonaire":["BON","博內爾",68000,101000,155000,"https://www.google.com/travel/flights","加勒比海偏遠機場情境額度；未查得完整票價",true],"bluehole":["BZE","貝里斯市",56000,83000,130000,"https://www.google.com/travel/flights","中美洲遠距航程情境額度；未查得完整票價",true],"cenotes":["CUN","坎昆",53000,76000,118000,"https://tw.trip.com/flights/airport-tpe-cun/","曾見台北－坎昆來回 NT$50,492 起，圖盧姆交通另計",false],"chuuk":["TKK","楚克",44000,70000,113000,"https://www.google.com/travel/flights","太平洋島際航程情境額度；航班班期須查證",true],"silfra":["KEF","凱夫拉維克",34000,49000,79000,"https://flights.china-airlines.com/en-tw/flights-from-taipei-to-reykjavik","中華航空曾列台北－雷克雅維克來回 NT$48,127 起",false],"malapascua":["CEB","宿霧",9000,15500,27000,"https://www.google.com/travel/flights?hl=zh-TW","宿霧入境後仍需前往北端碼頭搭船；機票以區域情境額度預留",true],"anilao":["MNL","馬尼拉",8500,15500,27000,"https://www.google.com/travel/flights?hl=zh-TW","馬尼拉到八打雁須陸路接送；此為機票預留額度",true],"coron":["USU","布桑加",13000,23000,38000,"https://www.google.com/travel/flights?hl=zh-TW","通常在菲律賓境內轉國內線前往 USU，機票屬情境預留",true],"dauin":["DGT","杜馬蓋地",13500,23000,36000,"https://www.google.com/travel/flights?hl=zh-TW","可能需轉機至杜馬蓋地，再陸路到道因；情境預留",true],"balicasag":["TAG","邦勞",12500,21000,35000,"https://www.google.com/travel/flights?hl=zh-TW","到保和邦勞機場後仍需渡船前往保護區，情境預留",true],"apo-island":["DGT","杜馬蓋地",13500,23000,36000,"https://www.google.com/travel/flights?hl=zh-TW","抵達杜馬蓋地後再陸路轉船至阿波島，情境預留",true],"bunaken":["MDC","萬鴉老",17000,26000,42000,"https://www.google.com/travel/flights?hl=zh-TW","印尼萬鴉老機場通常需國際轉機，再前往碼頭，情境預留",true],"lembeh":["MDC","萬鴉老",17000,27000,44000,"https://www.google.com/travel/flights?hl=zh-TW","萬鴉老機場轉陸路至 Bitung／藍碧，情境預留",true],"wakatobi":["KDI","肯達里（轉瓦卡托比）",27000,43000,68000,"https://www.google.com/travel/flights?hl=zh-TW","到印尼肯達里後仍需國內航班／渡船／專案交通，實際機票與船宿套裝必須核對",true],"nusa-penida":["DPS","峇里島",9000,16000,29000,"https://www.google.com/travel/flights?hl=zh-TW","峇里島登巴薩機場入境後須陸路至港口及渡輪，情境預留",true],"alor":["ARD","亞羅",26000,41000,68000,"https://www.google.com/travel/flights?hl=zh-TW","可能經印尼其他城市轉國內線至 ARD，情境預留",true],"gili":["LOP","龍目島",13000,21000,36000,"https://www.google.com/travel/flights?hl=zh-TW","龍目島機場之後仍須陸路至港口再渡船，情境預留",true],"perhentian":["KBR","哥打巴魯",11000,18000,32000,"https://www.google.com/travel/flights?hl=zh-TW","哥打巴魯轉 Kuala Besut 港及快艇，情境預留",true],"redang":["TGG","瓜拉登嘉樓",10500,18000,33000,"https://www.google.com/travel/flights?hl=zh-TW","登嘉樓機場後轉碼頭及客輪，情境預留",true],"tioman":["JHB","新山",9000,16000,30000,"https://www.google.com/travel/flights?hl=zh-TW","新山入境後需去 Mersing 碼頭轉船，情境預留",true],"kerama":["OKA","沖繩那霸",8500,15500,26000,"https://www.google.com/travel/flights?hl=zh-TW","那霸入境後轉泊港／潛店船班，情境預留",true],"ishigaki":["ISG","石垣島",11000,20000,35000,"https://www.google.com/travel/flights?hl=zh-TW","前往石垣可經沖繩轉國內線，情境預留",true],"yonaguni":["OGN","與那國島",18000,30000,48000,"https://www.google.com/travel/flights?hl=zh-TW","沖繩／石垣之後仍需日本國內線，情境預留",true],"similan":["HKT","普吉島",9500,17000,30000,"https://www.google.com/travel/flights?hl=zh-TW","普吉機場至 Khao Lak 車程與船班另預留，情境預留",true],"koh-tao":["USM","蘇梅島",13000,23000,36000,"https://www.google.com/travel/flights?hl=zh-TW","蘇梅機場再轉龜島快艇，情境預留",true],"taveuni":["TVU","塔韋烏尼",32000,51000,84000,"https://www.google.com/travel/flights?hl=zh-TW","經斐濟主島轉國內線至 TVU；航班少、行李限制需核查，情境預留",true],"beqa":["NAN","楠迪",28000,43000,75000,"https://www.google.com/travel/flights?hl=zh-TW","楠迪機場陸路至 Pacific Harbour 再出海，情境預留",true]};
 const airportTransfer={"unknown":0,"taipei":500,"taoyuan":350,"hsinchu":800,"taichung":1500,"tainan":2300,"kaohsiung":2900,"hualien":2300,"taitung":3400,"other":0};
 function abroad(origin,plan,d){
 const [code,city,low,mid,high,source,reference,scenario]=airData[d?.id]||["?","入境機場待確認",35000,50000,85000,SOURCES.googleFlights,"航線尚未確認，暫定參考額度",true];
 const title=cities[origin]||"其他城市";
 const local=(origin==="unknown"||origin==="other")?
  [unquoted("出發城市－台灣機場接駁待查價","未提供具體城市，不等於接駁免費")]:
  [allowance(`${title}－桃園機場往返接駁預留`,airportTransfer[origin]||350,"依城市預留的交通額度；非實際交通報價")];
 const fare=type=>type==="value"?low:type==="luxury"?high:mid;
 const flight=type=>({...allowance(`國際來回機票｜桃園 TPE ↔ ${city}（${code}）`,
  fare(type),`${reference}；單人來回機票參考預算（2026/12/13），尚未查詢使用者指定日期的航班、行李和轉機價格`,source),
  mode:"air",category:"airfare",gateway:code});
 const airportTransferLocal=type=>allowance(`機場－${d?.name||"潛區"}往返接駁預留`,
  scenario?(type==="value"?4500:type==="luxury"?12500:7500):
   type==="value"?1800:type==="luxury"?6800:3500,
  "往返地面接駁／渡輪分配額度，非已確認可訂報價");
 const extra=[];
 if(d?.id==="galapagos")extra.push(allowance("基多－加拉巴哥群島國內線來回預留",13000,"TPE－UIO 僅計至基多，後續 GPS／SCY 國內線另外核價"));
 if(["cocos","socorro","tubbataha","galapagos","chuuk","raja"].includes(d?.id))
  extra.push(unquoted("船宿／保護區／特殊轉運費待查","偏遠潛區的額外船宿或許可費尚未完整報價，不應視為免費"));
 return [
  ["abroad-economy","經濟艙＋大眾運輸","economy","value"],
  ["abroad-comfort","較舒適航班＋接駁","comfort",plan.style==="luxury"?"luxury":"balanced"]
 ].map(([id,label,kind,tier])=>{
  const air=flight(tier);
  return route(id,`桃園機場 ↔ ${city}｜${label}`,kind,
    [...local,air,...extra,airportTransferLocal(tier)],{
    transfers:kind==="economy"?3:2,
    brief:`TPE ↔ ${code} 來回機票預留 NT$ ${fare(tier).toLocaleString("zh-TW")}／人，須另查實際日期及行李`,
    limitations:["來回機票金額僅為市場參考或情境額度，非指定日期報價",
      "尚須核對轉機、潛水裝備托運與入境機場至潛區的交通",
      ...(scenario?["此路線缺乏完整公開價格範例，估算的不確定性較大"]:[])],
    gateway:code,airport:city,airfare:air.value,airfareSource:source,
    sourceConfidence:scenario?"scenario":"route-reference"
  });
 });
}
 function needsFlight(plan,d){const route=build(plan,d);return plan.returnFlight==='yes'||route.unavailable||!route.selected||!!route.selected.requiresFlight;}
 function build(plan,d){
   const origin=plan.origin||'unknown',id=d?.id||'';
   let routes=plan.scope==='abroad' ? abroad(origin,plan,d) :
     ['tw-green','tw-lanyu'].includes(id)?eastIsland(origin,id):
     ['tw-liuqiu','tw-kenting'].includes(id)?southIsland(origin,id):
     id==='tw-penghu'?penghu(origin):
     id==='tw-longdong'?northEast(origin):[];
   // Apply seasonality only to unquoted flight allowances. Public regular
   // rail/ferry fares remain untouched, and all itinerary/route views share
   // the identical adjusted airfare instead of showing contradictory totals.
   if(window.DiveSeasonality&&d){
     routes=routes.map(r=>{
       const segments=r.segments.map(x=>window.DiveSeasonality.adjust(x,plan,d));
       const airfare=segments.filter(x=>x.category==='airfare').reduce((n,x)=>n+x.value,0);
       const brief=airfare>0?r.brief.replace(/來回機票預留 NT\$ [\d,]+／人/,
         '來回機票季節預留 NT$ '+airfare.toLocaleString('zh-TW')+'／人'):r.brief;
       return {...r,segments,brief,airfare:airfare||r.airfare||0,
         allocatedTotal:segments.reduce((n,x)=>n+x.value,0),
         quotedTotal:segments.filter(x=>x.type==='published').reduce((n,x)=>n+x.value,0)};
     });
   }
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
 window.DiveTransportRoutes=Object.freeze({needsFlight,build,cities,SOURCES,reviewed:'2026-12-13'});
})();