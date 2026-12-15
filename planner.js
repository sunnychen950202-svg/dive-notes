/* Dive Notes V1.6 — Taiwan vs international exploration and guided trip planning. */
(() => {
  'use strict';
  const data = Array.isArray(window.DIVE_DESTINATIONS) ? window.DIVE_DESTINATIONS : [];
  const SAVED_KEY = 'dive-notes-atlas-favorites-v1';
  const LABELS = {reef:'珊瑚礁',big:'大型生物',wreck:'沉船',topo:'特殊地形',wall:'海牆／斷崖',drift:'漂流',macro:'微距',cavern:'洞窟',cold:'冷水'};
  const levels = {1:'OW 參考',2:'進階經驗建議'};
  const artRoot = 'assets/animal-watercolors/';
  const $ = s => document.querySelector(s);
  const escapeHTML = s => String(s??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const state = {month:new Date().getMonth()+1,cert:'ow',days:5,region:'all',scope:'abroad',interests:new Set(),query:'',qualified:false,onlySaved:false,selected:null};
  let currentMode='landing', tripDraft=null, chosenTripId=null;
  let currentSavedTripId=null;
  const savedTrips=()=>window.DiveSavedTrips;
  let tripResultStage='recommendations', tripDetailSection='days';
  let smartBudgetChoiceId=null;
  let smartBudgetUndo=null;
  let favorites = new Set();
  let initiated=false;
  try {const v=JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');if(Array.isArray(v))favorites=new Set(v.filter(x=>typeof x==='string'));}catch(_){}
  const find = id => data.find(x=>x.id===id);
  const scoped = () => data.filter(d => state.scope==='taiwan' ? d.country==='台灣' : d.country!=='台灣');
  const scopeLabel = () => state.scope==='taiwan' ? '台灣' : '國外';
  const isOpen = d => d.open.includes(state.month);
  const inSeason = d => d.peak.includes(state.month);
  const qualified = d => state.cert==='aow' || (state.cert==='ow'&&d.level===1);
  const seasonText = months => {if(months.length===12)return '全年';return months.map(m=>m+'月').join(' · ');};
  const monthsShort = months => {if(months.length===12)return '全年';return months.map(m=>m+'月').join('、');};
  const status = d => !isOpen(d)?'主要航期以外':inSeason(d)?'適合出發月份':'非主要推薦月份';
  const statusClass = d => !isOpen(d)?'closed':inSeason(d)?'peak':'off';
  const score = d => {
    let n=0;
    if(isOpen(d))n+=20;
    if(inSeason(d))n+=28;
    if(qualified(d))n+=24;
    for(const tag of state.interests)if(d.types.includes(tag))n+=30;
    return n;
  };
  const visible = () => scoped().filter(d=>{
    if(state.region!=='all'&&d.region!==state.region)return false;
    if(state.onlySaved&&!favorites.has(d.id))return false;
    if(state.qualified&&!qualified(d))return false;
    if(state.interests.size&&![...state.interests].some(t=>d.types.includes(t)))return false;
    if(state.query){const hay=[d.name,d.en,d.country,d.subtitle,d.topo,d.see,d.access,...d.types.map(t=>LABELS[t]||t)].join(' ').toLowerCase();if(!hay.includes(state.query))return false;}
    return true;
  }).sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name,'zh-Hant'));
  function syncControls(){
    $('#atlasMonth').value=String(state.month);$('#atlasCert').value=state.cert;$('#atlasDays').value=String(state.days);$('#atlasRegion').value=state.region;
    $('#atlasRegionField').hidden=state.scope==='taiwan';
    $('#atlasSearch').value=state.query;$('#atlasQualified').checked=state.qualified;
    const favorite=$('#atlasFavoritesToggle');favorite.setAttribute('aria-pressed',String(state.onlySaved));favorite.textContent=state.onlySaved?'♥ 顯示全部潛點':'♡ 只看我的收藏';
    document.querySelectorAll('#atlasInterests [data-interest]').forEach(b=>b.setAttribute('aria-pressed',String(state.interests.has(b.dataset.interest))));
  }
  function tagList(d, limit=4){return d.types.slice(0,limit).map(t=>`<span class="atlas-type-tag">${escapeHTML(LABELS[t]||t)}</span>`).join('');}
  function drawMap(list){
    const ids=new Set(list.map(d=>d.id));
    const taiwan=state.scope==='taiwan';
    $('#atlasMap').classList.toggle('atlas-taiwan-map',taiwan);
    $('#atlasMap').setAttribute('aria-label',taiwan?'台灣水彩潛水示意地圖，點選標記查看潛區':'世界潛水示意地圖，點選標記查看潛區');
    $('#atlasMapPins').innerHTML=scoped().map(d=>{
      // Same north-up local projection as assets/atlas-taiwan.svg (1200×680).
      const x=taiwan?(640+(d.lon-120.65)*165*Math.cos(23.56*Math.PI/180))/1200*100:(d.lon+180)/360*100;
      const y=taiwan?(340+(23.56-d.lat)*165)/680*100:(90-d.lat)/180*100;
      const match=ids.has(d.id);
      const selected=state.selected===d.id;
      return `<button type="button" class="atlas-map-pin ${match?'in-result':'faded'} ${selected?'selected':''}" style="left:${x.toFixed(3)}%;top:${y.toFixed(3)}%" data-atlas-open="${d.id}" title="${escapeHTML(d.name)} · ${escapeHTML(d.country)}" aria-label="查看 ${escapeHTML(d.name)}" aria-pressed="${selected}"><span aria-hidden="true"></span></button>`;
    }).join('');
  }
  function card(d){
    const fav=favorites.has(d.id);
    return `<article class="atlas-dest-card" data-atlas-card="${d.id}">
      <div class="atlas-card-picture"><img src="${artRoot}${d.cover}" alt="${escapeHTML(d.name)}的主題水彩插畫" loading="lazy"><span class="atlas-card-country">${escapeHTML(d.country)}</span><button type="button" class="atlas-card-heart" data-atlas-fav="${d.id}" aria-pressed="${fav}" aria-label="${fav?'取消收藏':'收藏'} ${escapeHTML(d.name)}">${fav?'♥':'♡'}</button></div>
      <div class="atlas-card-body"><span class="atlas-card-eng">${escapeHTML(d.en)}</span><h3>${escapeHTML(d.name)}</h3><p class="atlas-card-subtitle">${escapeHTML(d.subtitle)}</p>
        <div class="atlas-card-tags">${tagList(d)}</div>
        <div class="atlas-card-facts"><p><strong>適合季節</strong><span>${escapeHTML(monthsShort(d.peak))}</span></p><p><strong>海底特色</strong><span>${escapeHTML(d.topo)}</span></p><p><strong>值得看</strong><span>${escapeHTML(d.see)}</span></p></div>
        <div class="atlas-card-footer"><span class="atlas-season-status ${statusClass(d)}">${status(d)}</span><span class="atlas-cert-label">${qualified(d)?levels[d.level]:'需確認進階資格'}</span></div>
        <button type="button" class="atlas-card-more" data-atlas-open="${d.id}">翻開潛點手帳 <span aria-hidden="true">→</span></button>
      </div>
    </article>`;
  }
  function recommend(d,i){
    const short=['①','②','③'][i];
    const reason=inSeason(d)?`${state.month}月在推薦窗口`:isOpen(d)?'此月份可安排':'需核對船宿航期';
    const interest=[...state.interests].filter(t=>d.types.includes(t)).map(t=>LABELS[t]);
    return `<button type="button" class="atlas-pick" data-atlas-open="${d.id}"><img src="${artRoot}${d.cover}" alt=""><span class="atlas-pick-copy"><small>RECOMMEND ${short} · ${escapeHTML(d.country)}</small><strong>${escapeHTML(d.name)}</strong><span>${escapeHTML(interest.length?interest.join('／')+' · '+reason:reason+' · '+d.subtitle)}</span></span><span class="atlas-pick-arrow">↗</span></button>`;
  }
  function render(){
    if(!initiated||!data.length)return;
    const list=visible();const rec=list.filter(d=>isOpen(d)&&qualified(d)).slice(0,3);
    $('#atlasCount').textContent=`符合篩選的潛區：${list.length}／${scoped().length} 個 · ${state.month} 月出發建議`;
    $('#atlasMapTitle').textContent=`${scoped().length} 個值得收藏的${scopeLabel()}潛水角落`;
    $('#atlasScopeStamp').textContent=`${scopeLabel()} · ${scoped().length} 處潛區`;
    $('#atlasRecommendations').innerHTML=rec.length?rec.map(recommend).join(''):`<div class="atlas-no-picks">目前條件下沒有符合證照和主要開放季的推薦潛點；可調整月份、偏好或取消資格篩選。你仍可以查看下方資料，但不代表適合實際下水。</div>`;
    $('#atlasCards').innerHTML=list.length?list.map(card).join(''):`<div class="atlas-no-results"><h3>這一頁暫時沒有符合的潛點</h3><p>試著取消部分條件，或清除搜尋關鍵字。</p><button type="button" data-atlas-reset="1">重新探索</button></div>`;
    drawMap(list);syncControls();
  }
  function toggleFav(id){
    if(!find(id))return;
    if(favorites.has(id)) favorites.delete(id);else favorites.add(id);
    try{localStorage.setItem(SAVED_KEY,JSON.stringify([...favorites]));}catch(e){console.warn('收藏保存失敗',e);}
    render();
    if(state.selected===id && !$('#atlasDetailModal').hidden)showDetail(id);
  }
  function showStage(mode){
    currentMode=mode;
    $('#plannerLanding').hidden=mode!=='landing';
    $('#plannerExploreFlow').hidden=mode!=='explore';
    $('#plannerTripFlow').hidden=mode!=='trip';
    if(mode==='explore'){ $('#atlasZoneChooser').hidden=false;$('#atlasBrowse').hidden=true; }
    window.scrollTo({top:0,behavior:'auto'});
  }
  function showScope(scope){
    if(!['taiwan','abroad'].includes(scope))return;
    state.scope=scope;state.region='all';state.onlySaved=false;state.query='';state.interests.clear();
    $('#atlasZoneChooser').hidden=true;$('#atlasBrowse').hidden=false;
    render();
    $('#atlasBrowse').scrollIntoView({behavior:'smooth',block:'start'});
  }
  function backStage(target){
    if(target==='zones'){$('#atlasZoneChooser').hidden=false;$('#atlasBrowse').hidden=true;$('#atlasZoneChooser').scrollIntoView({behavior:'smooth',block:'start'});}
    else showStage('landing');
  }
  function jumpToContent(){document.querySelector('#atlasExplorer')?.scrollIntoView({behavior:'smooth',block:'start'});}

  function modalClose(){const modal=$('#atlasDetailModal');modal.hidden=true;state.selected=null;document.body.classList.remove('no-scroll');render();}
  function detailSafety(d){return escapeHTML(d.warning);}
  function calendar(d){return Array.from({length:12},(_,i)=>{
    const m=i+1, open=d.open.includes(m), peak=d.peak.includes(m);
    return `<span class="atlas-month ${!open?'unavailable':peak?'best':'shoulder'}" title="${m} 月：${!open?'主要航期外':peak?'推薦月份':'其他月份'}">${m}月</span>`;
  }).join('');}
  function suggestTrip(d){
    const days=state.days;
    const rows=[];
    for(let day=1;day<=days;day++){
      let label='',detail='';
      if(day===1){label='抵達與環境適應';detail=`辦理住宿、了解 ${d.country} 當地潛店規則、檢查證照與裝備，確認海況與船期。`;}
      else if(day===days){label='返程或移動日';detail='不安排水肺潛水；出發前確認最後一次出水至航班的間隔至少 24 小時。';}
      else if(day===days-1 && days>=4){label='水面休息日';detail='不安排水肺潛水；可安排陸上旅遊、文化景點及休息，保留保守的飛行前間隔。';}
      else{label=`主題潛水日 ${day-1}`;detail=`依天氣、潮流與證照由潛店挑選適合的路線，建議 1–2 支 Fun Dive；主題：${d.types.includes('wreck')?'沉船外部觀察':d.types.includes('topo')?'地形與光影觀察':d.types.includes('big')?'海洋生物與海流觀察':'珊瑚生態與水下攝影'}。`;}
      rows.push(`<li><span>DAY ${String(day).padStart(2,'0')}</span><div><strong>${label}</strong><p>${escapeHTML(detail)}</p></div></li>`);
    }
    return `<div class="atlas-trip-header"><h3>${days} 天潛旅草案</h3><p>目前為區域級行程範本，不代表預約成功。僅供和當地潛店討論，未包含任何未核實價格。</p></div><ol class="atlas-trip-list">${rows.join('')}</ol>${days<=3?'<p class="atlas-caution">3 天行程容易與返程航班間隔衝突；潛水日必須依實際出水和起飛時間調整，無法確認 24 小時就不應安排。</p>':''}`;
  }
  function showDetail(id){
    const d=find(id);if(!d)return;state.selected=d.id;
    const fav=favorites.has(d.id);
    const content=`<div class="atlas-detail-cover"><img src="${artRoot}${d.cover}" alt="${escapeHTML(d.name)}水彩插畫"><button type="button" class="atlas-detail-close" id="atlasDetailClose" aria-label="關閉潛點介紹">×</button><span class="atlas-detail-cover-country">${escapeHTML(d.country)} · ${escapeHTML(d.region)}</span></div>
      <div class="atlas-detail-body"><span class="kicker">DIVING DESTINATION · FIELD NOTES</span><h2 id="atlasDetailTitle">${escapeHTML(d.name)}</h2><p class="atlas-detail-en">${escapeHTML(d.en)}</p><p class="atlas-detail-lead">${escapeHTML(d.subtitle)}</p>
      <div class="atlas-detail-badges">${tagList(d,7)}<span class="atlas-cert-label">${levels[d.level]}</span></div>
      <section class="atlas-detail-section"><h3>什麼時候適合去？</h3><p><strong>主要推薦：</strong>${escapeHTML(seasonText(d.peak))}　<strong>主要航期：</strong>${escapeHTML(seasonText(d.open))}</p><div class="atlas-months">${calendar(d)}</div><p class="atlas-detail-tip">顏色代表一般參考月份；不同年份的海況、船宿航期及季節性動物行為可能不同。</p></section>
      <div class="atlas-detail-facts"><section><h3>地形／水下結構</h3><p>${escapeHTML(d.topo)}</p></section><section><h3>有機會看到</h3><p>${escapeHTML(d.see)}</p></section><section><h3>如何到達</h3><p>${escapeHTML(d.access)}</p></section><section><h3>經驗與安全提醒</h3><p>${detailSafety(d)}</p></section></div>
      <div class="atlas-detail-action-row"><button type="button" class="atlas-fav-large" data-atlas-fav="${d.id}">${fav?'♥ 已收藏':'♡ 收進願望清單'}</button><a href="${escapeHTML(d.source)}" target="_blank" rel="noopener noreferrer">查看資訊來源 ↗</a></div>
      <div class="atlas-trip-panel" id="atlasGeneratedTrip">${suggestTrip(d)}</div><p class="atlas-detail-disclaimer">注意：此處不作為潛點適航、證照核可或預約保證。洞穴穿透、沉船穿透、深潛、強流與冷水需特定訓練。返程時間請與潛店確認。</p></div>`;
    $('#atlasDetailContent').innerHTML=content;
    $('#atlasDetailModal').hidden=false;
    document.body.classList.add('no-scroll');
    $('#atlasDetailModal .atlas-detail-panel').scrollTop=0;
    render();
  }
  function reset(){state.month=new Date().getMonth()+1;state.cert='ow';state.days=5;state.region='all';state.interests.clear();state.query='';state.qualified=false;state.onlySaved=false;render();}

  const readableDate=s => /^\d{4}-\d{2}-\d{2}$/.test(s) ? s.replaceAll('-','/') : '';
  const currency=n => Number(n).toLocaleString('zh-TW');
  const COST_FIELDS = [
    {key:'transport',label:'交通',id:'#tripCostTransport'},
    {key:'stay',label:'住宿',id:'#tripCostStay'},
    {key:'diving',label:'潛水活動',id:'#tripCostDiving'},
    {key:'meals',label:'餐飲',id:'#tripCostMeals'},
    {key:'other',label:'其他與預備金',id:'#tripCostOther'}
  ];
  const yuan = n => 'NT$ ' + currency(n);
  function readAmount(input){
    const s=input.value.trim();
    if(s==='')return null;
    const n=Number(s);
    return Number.isFinite(n)&&n>=0&&n<=1000000000 ? n : NaN;
  }

  // Illustrative per-person budget, NOT a verified quotation. Default origin: Taiwan.
  // Source-backed trip pricebook. Unquoted amounts are proposed allowances only.
  function autoCostEstimate(plan,d){
    const quoted=window.DivePriceResearch?.estimate(plan,d);
    if(!quoted)return {costs:{transport:0,stay:0,diving:0,meals:0,other:0},dives:0,nights:Math.max(0,plan.days-1),reserve:0,baseline:0,uncertain:true};
    const costs={transport:0,stay:0,diving:0,meals:0,other:0};
    for(const x of quoted.list){
      if(/交通/.test(x.label))costs.transport+=x.value;
      else if(/住宿/.test(x.label))costs.stay+=x.value;
      else if(/潛水|裝備|Fun Dive/.test(x.label))costs.diving+=x.value;
      else if(/餐飲/.test(x.label))costs.meals+=x.value;
      else costs.other+=x.value;
    }
    const reserve=quoted.list.find(x=>x.type==='reserve')?.value||0;
    return {costs,dives:quoted.plannedDives,nights:quoted.nights,reserve,baseline:quoted.known,
      uncertain:quoted.uncertain,unit:0,maxDives:quoted.plannedDives,verified:quoted.hasQuotes,provisionalDives:quoted.provisionalDives||0,divingCost:quoted.divingCost||0};
  }
  function currentTripInput(){
    const start=$('#tripStart').value,end=$('#tripEnd').value;
    const days=parseDays(start,end),budget=readAmount($('#tripBudget'));
    if(!days||budget===null||Number.isNaN(budget)||budget<=0)return null;
    return {start,end,days,budget,month:Number(start.slice(5,7)),
      scope:document.querySelector('input[name="tripScope"]:checked')?.value||'taiwan',
      place:document.querySelector('input[name="tripPlaceMode"]:checked')?.value==='specific'?$('#tripPlace').value.trim():'',
      cert:$('#tripCert').value,interest:$('#tripInterest').value,style:$('#tripStyle').value,
      origin:$('#tripOrigin').value,equipment:$('#tripEquipment').value,pace:Number($('#tripPace').value),returnFlight:$('#tripReturnFlight').value,transportPref:$('#tripTransportPref').value,
      people:Number($('#tripPeople').value)||1};
  }
  function costsFromForm(destination=null,plan=null){
    const p=plan||currentTripInput();
    if(!p)return Object.fromEntries(COST_FIELDS.map(x=>[x.key,null]));
    const matches=desiredMatches(p).list;
    if(p.place && !matches.length)return Object.fromEntries(COST_FIELDS.map(x=>[x.key,null]));
    const d=destination||matches[0]||null;
    return autoCostEstimate(p,d).costs;
  }

  function budgetResult(budget,costs,people){
    const values=COST_FIELDS.map(x=>costs[x.key]);
    const missing=COST_FIELDS.filter(x=>costs[x.key]===null).map(x=>x.label);
    const valid=values.filter(x=>Number.isFinite(x));
    const total=valid.reduce((s,v)=>s+v,0);
    const filled=valid.length;
    const complete=filled===COST_FIELDS.length;
    let mode='pending',heading='',details='';
    if(filled===0){heading='還沒有費用資料';details='請先輸入旅行日期與每人預算，系統會自動安排費用。';}
    else if(budget===null){heading=complete?'每人費用已估齊':'目前已填費用小計';details='請輸入每人總預算，才能自動規劃。';}
    else if(total>budget){mode='over';heading=`每人參考成本超出預算 ${yuan(total-budget)}`;details=complete?'僅基本交通、住宿等參考成本就高於預算；建議減少天數或選擇更近的潛區。':'目前已知項目高於預算。';}
    else if(complete){mode=costs.diving===0?'pending':'within';heading=costs.diving===0?'目前沒有預算安排付費潛水':`每人規劃後預留餘額 ${yuan(budget-total)}`;details=costs.diving===0?'基本開銷可能可負擔，但目前天數或剩餘預算無法安排水肺潛水活動；請增加預算、縮短住宿或換更近的潛區。':'依自動成本模型暫時在預算內，但不代表實際報價或訂位保證。';}
    else{mode='pending';heading=`目前已填費用距每人上限還有 ${yuan(budget-total)}`;details=`仍有 ${missing.join('、')} 尚未估價，因此暫時無法確認預算是否足夠。`;}
    return {total,filled,complete,missing,mode,heading,details,groupCost:total*people,groupBudget:budget===null?null:budget*people};
  }
  function budgetMarkup(budget,costs,people){
    const result=budgetResult(budget,costs,people);
    return `<div class="budget-headline"><span class="budget-status budget-status-${result.mode}">${result.mode==='over'?'已超出預算':result.mode==='within'?'估算在預算內':'待確認預算'}</span><strong>${escapeHTML(result.heading)}</strong><p>${escapeHTML(result.details)}</p></div>
      <div class="budget-figures"><div><small>每人預算上限</small><b>${budget===null?'未設定':yuan(budget)}</b></div><div><small>每人${result.complete?'預估總額':'已填費用小計'}</small><b>${result.filled?yuan(result.total):'尚未輸入'}</b></div><div><small>${people} 人合計${result.complete?'估算':'已填小計'}</small><b>${result.filled?yuan(result.groupCost):'尚未輸入'}</b></div><div><small>${people} 人預算上限</small><b>${result.groupBudget===null?'未設定':yuan(result.groupBudget)}</b></div></div>
      <div class="budget-item-list">${COST_FIELDS.map(x=>`<div><span>${escapeHTML(x.label)}</span><strong class="${costs[x.key]===null?'budget-empty':''}">${costs[x.key]===null?'尚未估價':yuan(costs[x.key])}</strong></div>`).join('')}</div>
      <p class="budget-footnote">全部金額均為<strong>每人整趟</strong>參考規劃，預設從台灣出發；其他費用包含約 9% 的應急預備金，屬保留額度不是已支出。船宿、旺季和機票等真實費用需另行核價。</p>`;
  }
  function budgetPreview(){
    const out=$('#tripCostLive');if(!out)return;
    const budget=readAmount($('#tripBudget'));
    const people=Number($('#tripPeople').value);
    if(budget===null||budget<=0||Number.isNaN(budget)){
      out.innerHTML='<p class="planner-budget-live-intro">先輸入每人總預算，網站就會依查得的店家價目安排支出；不需要逐項填價。</p>';return;
    }
    if(!Number.isInteger(people)||people<1||people>20){
      out.innerHTML='<p class="budget-input-error">請確認旅遊人數是 1–20 人。</p>';return;
    }
    out.innerHTML='<p class="planner-budget-live-intro"><strong>每人預算：'+yuan(budget)+'</strong> · '+people+' 人整團上限 '+yuan(budget*people)+'。<br>規劃會列出實際查得的店家公開價目、換算金額、待查價項目與來源連結。</p>';
    if(tripDraft&&!$('#tripPlanOutput').hidden){
      $('#tripPlanOutput').hidden=true;
      out.innerHTML+='<p class="auto-budget-summary">規劃條件已修改，請重新按「依照條件規劃旅程」更新結果。</p>';
    }
  }
  function normalizePlace(s){return String(s||'').toLocaleLowerCase().replace(/[\s·・（）()\-]/g,'');}
  function desiredMatches(plan){
    const eligible=data.filter(d=>(plan.scope==='taiwan'?d.country==='台灣':d.country!=='台灣')&&(plan.cert==='aow'||d.level===1));
    if(!plan.place)return {list:eligible,match:false};
    const q=normalizePlace(plan.place);
    const specific=eligible.filter(d=>[d.name,d.en,d.country,d.region].some(s=>normalizePlace(s).includes(q)||q.includes(normalizePlace(s))));
    return {list:specific,match:specific.length>0};
  }
  function tripPlaceControls(){
    const checked=$('input[name="tripPlaceMode"]:checked')?.value;
    const show=checked==='specific';
    $('#tripPlaceWrap').hidden=!show;
    $('#tripPlace').required=show;
  }

  function parseDays(start,end){
    const check=s => /^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T00:00:00Z'));
    if(!check(start)||!check(end))return null;
    const s=Date.parse(start+'T00:00:00Z'),e=Date.parse(end+'T00:00:00Z');
    if(new Date(s).toISOString().slice(0,10)!==start||new Date(e).toISOString().slice(0,10)!==end)return null;
    const days=Math.round((e-s)/86400000)+1;
    return days>=1&&days<=31?days:null;
  }
  const sortedForTrip=(plan) => window.DiveTripAdvisor.order(plan,desiredMatches(plan).list)
    .map(x=>({d:x.d,score:x.rank}));
  function tripDayRows(d,plan){
    return window.DiveTripAdvisor.dayRows(plan,d);
  }
  function unknownTripDayRows(plan){
    const rows=[];
    for(let i=1;i<=plan.days;i++){
      const date=new Date(Date.parse(plan.start+'T00:00:00Z')+(i-1)*86400000).toISOString().slice(0,10);
      const last=i===plan.days,rest=i===plan.days-1&&plan.days>=4;
      const title=i===1?'到達目的地、確認交通與住宿':last?'返程／離開潛區':rest?'休息、陸上活動與預留飛行間隔':plan.cert==='none'?'詢問合法體驗潛水／安排浮潛':'確認合適潛店和潛水安排';
      const explain=i===1?'查看當地交通、住宿及潛店資訊，確認海況、證照與設備。':last||rest?'不排水肺潛水；若有搭機，先確認最後一次出水與飛行間隔，保守預留至少 24 小時。':plan.cert==='none'?'沒有證照不安排持證 Fun Dive；體驗潛水須當地合法業者評估。':'地點尚不在現有資料庫內，請自行向潛店確認證照、潛點安全及可預約的水肺行程。';
      rows.push(`<li class="trip-day-item"><span>DAY ${String(i).padStart(2,'0')}<small>${readableDate(date)}</small></span><details class="trip-day-accordion"${i===1?' open':''}><summary><strong>${escapeHTML(title)}</strong><span class="trip-day-chevron" aria-hidden="true">⌄</span></summary><p>${escapeHTML(explain)}</p></details></li>`);
    }
    return rows.join('');
  }
  function formatTripTitle(plan,place){
    const label=place?.name||plan.place||(plan.scope==='taiwan'?'台灣潛旅':'國外潛旅');
    return (label+' · '+String(plan.start||'').replaceAll('-','/')).slice(0,70);
  }
  function savedMessage(message){
    const status=$('#tripSavedMessage');
    if(status)status.textContent=message||'';
  }
  function renderSavedTripShelf(){
    const root=$('#tripSavedShelf');
    if(!root)return;
    const list=savedTrips()?.load()||[];
    root.innerHTML='<details class="trip-saved-drawer"'+(list.length?' open':'')+'><summary id="savedTripHeading">我的已儲存旅程 <strong>'+list.length+' 份</strong><span>｜ 可繼續修改、備份與匯入</span></summary>'+
      '<div class="trip-saved-content">'+
      (list.length?'<div class="trip-saved-list">'+list.map(item=>{
        const stamp=String(item.updatedAt).slice(0,10);
        return '<article class="trip-saved-item"><div><strong>'+escapeHTML(item.title)+'</strong>'+
          '<small>'+escapeHTML(item.plan.start)+' 至 '+escapeHTML(item.plan.end)+' · 每人 '+yuan(item.plan.budget)+' · 更新 '+stamp+'</small></div>'+
          '<div class="trip-saved-actions"><button type="button" data-trip-resume="'+escapeHTML(item.id)+'">繼續規劃</button>'+
          '<button type="button" data-trip-diary="'+escapeHTML(item.id)+'" '+(item.plan.end>localDate()?'disabled title="旅程結束後才能建立日誌"':'')+'>完成旅程，寫成日誌</button>'+
          '<button type="button" data-trip-export-pdf="'+escapeHTML(item.id)+'" title="將這趟旅程整理為 PDF">匯出 PDF</button><button type="button" data-trip-export-word="'+escapeHTML(item.id)+'" title="將這趟旅程整理為可編輯 Word">匯出 Word</button><button type="button" data-trip-rename="'+escapeHTML(item.id)+'">命名</button>'+
          '<button type="button" data-trip-remove="'+escapeHTML(item.id)+'">刪除</button></div></article>';
      }).join('')+'</div>':'<p class="trip-saved-empty">目前還沒有已保存的旅程。完成推薦後按「儲存這趟旅程」，下次就能繼續修改。</p>')+
      (list.length?'<section class="trip-document-tools" aria-label="匯出可閱讀的旅程文件"><strong>匯出旅行規劃書</strong><p>包含每日行程、交通路線、費用明細和注意事項，可分享或列印。</p><div class="trip-document-actions"><button type="button" data-trip-export-all-pdf>下載全部 PDF</button><button type="button" data-trip-export-all-word>下載全部 Word</button></div></section>':'')+
      '<div class="trip-saved-backups"><button type="button" data-trip-new>開始新的旅程</button></div>'+
      '<details class="trip-advanced-backup"><summary>進階：資料備份與匯入（JSON）</summary><p>PDF／Word 用來閱讀及分享；只有 JSON 備份可以匯回網站繼續編輯旅程。</p>'+
      '<div class="trip-saved-backups"><button type="button" data-trip-backup-export>下載 JSON 資料備份</button>'+
      '<button type="button" data-trip-backup-import>匯入 JSON 旅程備份</button>'+
      '<input type="file" accept=".json,application/json" id="tripBackupFile" hidden></div></details>'+
      '<p class="trip-saved-disclaimer">旅程保存在目前瀏覽器，不會自動跨裝置同步。換裝置前請用進階 JSON 備份；PDF／Word 不能匯回網站。預估費用不等於已訂位價格。</p>'+
      '<p id="tripSavedMessage" role="status" aria-live="polite"></p></div></details>';
  }
  function saveCurrentTrip(){
    if(!tripDraft){savedMessage('請先完成一次旅行規劃。');return;}
    const prev=currentSavedTripId?(savedTrips()?.load()||[]).find(x=>x.id===currentSavedTripId):null;
    const item={id:prev?.id,title:prev?.title||formatTripTitle(tripDraft,find(chosenTripId)),
      plan:tripDraft,selectedId:chosenTripId,section:tripDetailSection};
    const saved=savedTrips()?.save(item);
    if(saved?.ok){
      currentSavedTripId=saved.item.id;
      renderSavedTripShelf();
      const status=$('#tripSaveStatus');
      if(status)status.textContent='已儲存！下次可從「我的已儲存旅程」繼續修改。';
      savedMessage('已將這趟行程儲存到目前瀏覽器。');
      smartBudgetUndo=null;
      $('#tripPlanOutput .smart-budget-applied')?.remove();
    }else{
      const m=saved?.error||'儲存失敗，請檢查瀏覽器設定。';
      savedMessage(m);
      const status=$('#tripSaveStatus');if(status)status.textContent=m;
    }
  }
  function restoreTrip(item){
    const p=item.plan;
    currentSavedTripId=item.id;
    const scope=$('input[name="tripScope"][value="'+p.scope+'"]');if(scope){scope.checked=true;scope.dispatchEvent(new Event('change',{bubbles:true}));}
    const placeMode=$('input[name="tripPlaceMode"][value="'+(p.place?'specific':'suggest')+'"]');
    if(placeMode)placeMode.checked=true;
    $('#tripStart').value=p.start;$('#tripEnd').value=p.end;syncTripDates();
    for(const [id,value] of [['#tripPeople',p.people],['#tripBudget',p.budget],['#tripOrigin',p.origin],['#tripCert',p.cert],
      ['#tripStyle',p.style],['#tripInterest',p.interest],['#tripEquipment',p.equipment],['#tripPace',p.pace],
      ['#tripReturnFlight',p.returnFlight],['#tripTransportPref',p.transportPref]])$(id).value=value;
    $('#tripPlace').value=p.place||'';tripPlaceControls();
    smartBudgetUndo=null;
    tripDraft={...p,diveLimit:Number.isInteger(p.diveLimit)?p.diveLimit:null};
    smartBudgetChoiceId=null;
    chosenTripId=item.selectedId&&find(item.selectedId)?item.selectedId:null;
    tripResultStage=chosenTripId?'details':'recommendations';
    tripDetailSection=item.section||'days';
    showStage('trip');budgetPreview();renderTrip(chosenTripId?'details':'result');
    savedMessage('已載入儲存的旅程。修改條件後可重新產生推薦，再按「儲存這趟旅程」更新。');
  }
  function setupSavedTripActions(){
    const shelf=$('#tripSavedShelf');
    if(!shelf)return;
    shelf.addEventListener('click',async e=>{
      const diary=e.target.closest('[data-trip-diary]');
      if(diary){const item=(savedTrips()?.load()||[]).find(x=>x.id===diary.dataset.tripDiary);if(!item||item.plan.end>localDate())return;const dest=find(item.selectedId);const site=dest?.name||item.plan.place;if(!site){savedMessage('請先選擇旅程目的地，再建立日誌。');return;}window.DiveOpenTripDiary?.({tripId:item.id,date:item.plan.end,site,region:dest?.country||''});return;}
      const resume=e.target.closest('[data-trip-resume]');
      if(resume){const item=(savedTrips()?.load()||[]).find(x=>x.id===resume.dataset.tripResume);if(item)restoreTrip(item);return;}
      const name=e.target.closest('[data-trip-rename]');
      if(name){
        const item=(savedTrips()?.load()||[]).find(x=>x.id===name.dataset.tripRename);
        if(!item)return;
        const label=prompt('請為這份旅程命名（最多 70 字）',item.title);
        if(label===null||!label.trim())return;
        const saved=savedTrips()?.save({...item,title:label.trim().slice(0,70)});
        renderSavedTripShelf();savedMessage(saved?.ok?'已更新旅程名稱。':saved?.error);return;
      }
      const del=e.target.closest('[data-trip-remove]');
      if(del){
        const id=del.dataset.tripRemove;
        if(!confirm('確定刪除這份已儲存的旅行規劃？刪除後無法從網站還原。'))return;
        const result=savedTrips()?.remove(id);
        if(result?.ok&&id===currentSavedTripId)currentSavedTripId=null;
        renderSavedTripShelf();savedMessage(result?.ok?'已刪除儲存的旅程。':result?.error);return;
      }
      const exportSingle=e.target.closest('[data-trip-export-pdf],[data-trip-export-word]');
      if(exportSingle){
        const id=exportSingle.dataset.tripExportPdf||exportSingle.dataset.tripExportWord;
        const item=(savedTrips()?.load()||[]).find(x=>x.id===id);
        if(!item){savedMessage('找不到這份已儲存的旅程。');return;}
        try{
          if(exportSingle.hasAttribute('data-trip-export-pdf'))window.DiveTripExport.exportPDF([item]);
          else window.DiveTripExport.exportWord([item]);
          savedMessage('已產生文件下載；若 iPad 顯示預覽，請按「分享」並選「儲存到檔案」。');
        }catch(err){savedMessage('匯出失敗：'+(err?.message||'請重新嘗試'));}
        return;
      }
      if(e.target.closest('[data-trip-export-all-pdf],[data-trip-export-all-word]')){
        const list=savedTrips()?.load()||[];
        if(!list.length){savedMessage('目前沒有已儲存的旅程。');return;}
        try{
          if(e.target.closest('[data-trip-export-all-pdf]'))window.DiveTripExport.exportPDF(list);
          else window.DiveTripExport.exportWord(list);
          savedMessage('已產生文件下載；PDF／Word 用於閱讀分享，JSON 才能重新匯入。');
        }catch(err){savedMessage('匯出失敗：'+(err?.message||'請重新嘗試'));}
        return;
      }
      if(e.target.closest('[data-trip-new]')){
        if(tripDraft&&!confirm('開始新的旅程？目前尚未儲存的變更將不保留。'))return;
        currentSavedTripId=null;tripDraft=null;chosenTripId=null;
        tripResultStage='recommendations';tripDetailSection='days';
        $('#tripPlanOutput').hidden=true;
        $('#tripPlanForm').reset();syncTripDates();tripPlaceControls();budgetPreview();
        $('#tripStart').scrollIntoView({behavior:'smooth',block:'center'});
        savedMessage('已開始新的旅程，不會修改先前儲存的資料。');return;
      }
      if(e.target.closest('[data-trip-backup-export]')){savedTrips()?.backup();savedMessage('已下載全部旅程 JSON 備份。');return;}
      if(e.target.closest('[data-trip-backup-import]')){$('#tripBackupFile')?.click();return;}
    });
    shelf.addEventListener('change',async e=>{
      if(e.target.id!=='tripBackupFile')return;
      const f=e.target.files?.[0];e.target.value='';
      if(!f)return;
      const result=await savedTrips()?.importFile(f);
      renderSavedTripShelf();
      savedMessage(result?.ok?'已匯入旅程。按「繼續規劃」即可開啟。':result?.error||'匯入失敗。');
    });
  }

  function renderTrip(scrollTarget='result'){
    const out=$('#tripPlanOutput');if(!tripDraft){out.hidden=true;return;}
    out.hidden=false;
    const plan=tripDraft,ranked=sortedForTrip(plan),candidates=ranked.slice(0,4);
    if(tripResultStage==='recommendations'){
      chosenTripId=null;
      out.innerHTML='<div class="trip-drill-heading"><span class="kicker">STEP 01 / 02 · 先挑選一個目的地</span>'+
        '<h2>'+(candidates.length&&candidates.every(x=>window.DivePriceResearch.estimate(plan,x.d).gap>0)?'目前預算不足，以下是最接近的選擇':'這幾個潛區，哪個比較適合你？')+'</h2>'+
        '<p>'+readableDate(plan.start)+' – '+readableDate(plan.end)+' · '+plan.days+' 天 · 每人上限 '+yuan(plan.budget)+
        '。先比較季節、特色與預算，點選想去的潛區，再看逐日行程與費用。</p></div>'+
        window.DiveTripAdvisor.comparison(plan,candidates.map(x=>x.d),null)+
        (candidates.length?'':'<div class="trip-drill-unverified">目前沒有可直接推薦的潛區。你仍可查看通用行程，但地點、潛水與費用均待查證。<button type="button" data-trip-open-unknown>查看待確認的通用安排</button></div>')+
        '<div class="trip-save-row"><button type="button" data-trip-save>儲存目前推薦條件</button><span id="tripSaveStatus" role="status" aria-live="polite"></span></div>';
      out.scrollIntoView({behavior:'smooth',block:'start'});
      return;
    }
    // Preserve a destination the user intentionally selected when the style changes.
    if(chosenTripId && ranked.some(x=>x.d.id===chosenTripId) && !candidates.some(x=>x.d.id===chosenTripId)){
      const selection=ranked.find(x=>x.d.id===chosenTripId);
      if(candidates.length>=4)candidates[3]=selection;else candidates.push(selection);
    }
    if(!chosenTripId||!candidates.some(x=>x.d.id===chosenTripId))chosenTripId=candidates[0]?.d.id||null;
    const chosen=find(chosenTripId);
    plan.costs=costsFromForm(chosen,plan);
    plan.estimate=autoCostEstimate(plan,chosen);
    state.month=plan.month;state.cert=plan.cert;state.days=plan.days;
    const placeDesc=plan.place?`指定地點：${escapeHTML(plan.place)}`:'依你提供的條件推薦目的地';
    const placeKnown=(!plan.place)||candidates.length>0;
    const q=normalizePlace(plan.place);
    const knownButRestricted=!!plan.place&&data.some(d=>(plan.scope==='taiwan'?d.country==='台灣':d.country!=='台灣')&&[d.name,d.en,d.country,d.region].some(t=>normalizePlace(t).includes(q)||q.includes(normalizePlace(t))));
    const placeMessage=placeKnown?'':knownButRestricted?'這個地點已收錄，但沒有符合目前證照／建議經驗條件的潛區，因此不會自動安排 Fun Dive。請查詢合資格的潛店路線、確認是否需要進階訓練。':'你指定的地點尚未收錄在目前的潛區資料庫中。系統不會擅自改成其他地點，先提供通用的行程框架，季節及潛點安全需另行查證。';
    out.innerHTML=`<div class="planner-trip-summary"><span class="kicker">YOUR TRAVEL NOTE · 行程草案</span><h2>${escapeHTML(plan.scope==='taiwan'?'台灣':'國外')}潛旅提案</h2><p id="tripSummaryPeople">${readableDate(plan.start)} – ${readableDate(plan.end)} · ${plan.days} 天 · ${plan.people} 人 · ${escapeHTML(plan.cert==='none'?'未持證照':plan.cert.toUpperCase())}</p><p class="planner-chosen-place">${placeDesc}</p><p id="tripSummaryBudget">每人預算上限：${plan.budget===null?'尚未設定':yuan(plan.budget)}；${plan.people} 人合計上限：${plan.budget===null?'尚未設定':yuan(plan.budget*plan.people)}。</p><small>先依潛區季節與興趣安排初稿；費用清單會區分潛店公開價目和待查價支出，實際訂位價格仍需確認。</small></div>
      <section class="planner-budget-result" id="tripBudgetOutput" aria-label="每人費用明細與預算評估"><div class="planner-choice-heading"><span class="kicker">PER PERSON · BUDGET CHECK</span><h3>每人費用與預算檢查</h3><p>依公開潛店、住宿及交通價目規劃；其餘分別列為待查價預留額，明確標示潛水支數與費用來源。</p></div>${window.DivePriceResearch.markup(plan,chosen)}<button type="button" class="planner-open-dest planner-adjust-budget" id="tripAdjustBudget">返回調整每人預算 ↗</button></section>
      ${candidates.length?`<div class="planner-trip-matches"><div class="planner-choice-heading"><span class="kicker">WHERE TO GO · INITIAL MATCHES</span><h3>${plan.place?'與目的地相符的潛區':'建議考慮的潛區'}</h3><p>點一個地點，下方會換成該地的行程草案。</p></div><div class="planner-trip-matches-grid">${candidates.map(({d})=>`<button type="button" class="planner-trip-pick ${d.id===chosenTripId?'is-selected':''}" data-trip-pick="${escapeHTML(d.id)}" aria-pressed="${d.id===chosenTripId}"><img src="${artRoot}${escapeHTML(d.cover)}" alt=""><span><strong>${escapeHTML(d.name)}</strong><small>${escapeHTML(d.peak.includes(plan.month)?'推薦月份':d.open.includes(plan.month)?'可考慮月份':'非主要航期')}</small><small>${escapeHTML(d.level===2?'部分進階潛點':'含 OW 參考潛點')}</small><small>${window.DivePriceResearch.hasQuote(d.id)?'附公開價目資料':'尚待蒐集價目'}</small></span></button>`).join('')}</div></div>`:`<div class="planner-unknown-place" role="note"><strong>目的地尚待查證：${escapeHTML(plan.place||'目前沒有合適的潛區')}</strong><p>${escapeHTML(placeMessage||'目前資料庫沒有符合條件的潛區，請調整月份、地區或證照限制。')}</p></div>`}
      ${chosen?`<div class="planner-trip-itinerary"><div class="planner-trip-itinerary-header"><div><span class="kicker">SAMPLE ITINERARY · FOR DISCUSSION</span><h3>${escapeHTML(chosen.name)} · ${plan.days} 天安排</h3></div><button type="button" class="planner-open-dest" data-atlas-open="${escapeHTML(chosen.id)}">查看潛點詳情 ↗</button></div><ol class="atlas-trip-list">${tripDayRows(chosen,plan)}</ol><p class="atlas-caution">${plan.days<=3?'短天數不一定有合適的安全潛水時段，需依航班時間與最後一次出水時間確認。':'行程僅為彈性草案，實際日期、船班與潛點需向業者核對。'} ${plan.cert==='none'?'沒有證照不能直接以持證 Fun Dive 方式安排。':''}</p><div class="planner-trip-bottom"><button type="button" class="planner-open-dest" id="tripExploreRegion">探索更多${escapeHTML(plan.scope==='taiwan'?'台灣':'國外')}潛點 →</button></div></div>`:`<div class="planner-trip-itinerary"><div class="planner-trip-itinerary-header"><div><span class="kicker">UNVERIFIED PLACE · DRAFT</span><h3>${escapeHTML(plan.place||'待選目的地')} · ${plan.days} 天通用行程</h3></div></div><ol class="atlas-trip-list">${unknownTripDayRows(plan)}</ol><p class="atlas-caution">這份通用行程不代表該地可潛、可預約或符合證照要求。請先查證交通、潛店、海況及是否存在合適的潛點。</p></div>`}`;
    out.insertAdjacentHTML('afterbegin','<div class="trip-drill-backbar"><button type="button" data-trip-back-results>← 返回推薦潛區</button><span>STEP 02 / 02 · '+(chosen?escapeHTML(chosen.name):'通用行程')+'</span></div>');
    out.querySelector('.trip-drill-backbar')?.insertAdjacentHTML('afterend','<div class="trip-save-row"><button type="button" data-trip-save>儲存這趟旅程</button><span id="tripSaveStatus" role="status" aria-live="polite"></span></div>');
    if(chosen){const notice=document.createElement('p');notice.className='auto-budget-summary';notice.textContent=plan.cert==='none'?`未持有水肺證照，因此沒有安排持證 Fun Dive；請另向潛店詢問體驗潛水費與資格。`:plan.estimate.dives>0?`已安排 ${plan.estimate.dives} 支 Fun Dive，活動規劃參考費 ${yuan(plan.estimate.divingCost)}（若需租裝備，另於明細列出；未必為即時報價）；${plan.estimate.nights} 晚住宿。超支時請查看預算缺口，並向潛店確認實際報價與出海資格。`:plan.estimate.provisionalDives>0?`暫列 ${plan.estimate.provisionalDives} 支 Fun Dive，潛水預留費 ${yuan(plan.estimate.divingCost)} 已計入總額，但目前沒有可核實的潛店報價；出發前仍須詢價。`:`因旅行天數與搭機前安全間隔，目前沒有安排水肺潛水。`;$('#tripBudgetOutput')?.append(notice);}
    window.DiveTripAdvisor.decorate(out,plan,candidates,chosen,tripDetailSection);
    if(scrollTarget==='tabs'){
      const active=out.querySelector('[data-trip-choose-style="'+plan.style+'"]');
      active?.focus({preventScroll:true});
      out.querySelector('.trip-style-tab-section')?.scrollIntoView({behavior:'smooth',block:'start'});
    }else if(scrollTarget==='detail-tab'){
      out.querySelector('.trip-detail-tabs')?.scrollIntoView({behavior:'smooth',block:'start'});
    }else{
      out.scrollIntoView({behavior:'smooth',block:'start'});
    }
  }
  function selectTripDetailSection(section,focusTab=false){
    if(!['days','budget','transport'].includes(section)||tripResultStage!=='details')return;
    tripDetailSection=section;
    const root=$('#tripPlanOutput');
    root.querySelectorAll('[data-trip-detail-tab]').forEach(btn=>{
      const active=btn.dataset.tripDetailTab===section;
      btn.classList.toggle('is-selected',active);
      btn.setAttribute('aria-selected',String(active));
      btn.tabIndex=active?0:-1;
      if(active&&focusTab)btn.focus({preventScroll:true});
    });
    root.querySelectorAll('[data-trip-detail-panel]').forEach(panel=>{
      panel.hidden=panel.dataset.tripDetailPanel!==section;
    });
    root.querySelector('.trip-detail-tabs')?.scrollIntoView({behavior:'smooth',block:'nearest'});
  }
  const localDate=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');};
  function syncTripDates(){const start=$('#tripStart'),end=$('#tripEnd');start.min=localDate();end.min=start.value>=start.min?start.value:start.min;}
  function generateTrip(ev){
    ev.preventDefault();const f=ev.currentTarget;
    const scope=f.elements.tripScope.value;
    const start=$('#tripStart').value,end=$('#tripEnd').value;
    const days=parseDays(start,end),people=Number($('#tripPeople').value);
    const budget=readAmount($('#tripBudget'));
    const costs=costsFromForm();
    const mode=f.elements.tripPlaceMode.value;
    const place=mode==='specific'?$('#tripPlace').value.trim():'';
    const error=$('#tripPlanError');error.hidden=true;error.textContent='';
    let message='';
    if(start&&start<localDate())message='出發日期不可早於今天，請重新選擇。';
    else if(!days)message='請確認出發與結束日期，並將旅行天數設定在 1～31 天內。';
    else if(!Number.isInteger(people)||people<1||people>20)message='旅行人數請填寫 1～20 人。';
    else if(budget===null||Number.isNaN(budget)||budget<=0)message='請填寫有效的每人總預算，讓系統自動安排交通、住宿及潛水。';
    else if(Object.values(costs).some(Number.isNaN))message='請檢查每人費用，金額不可為負或超過單項上限。';
    else if(!['taiwan','abroad'].includes(scope))message='請選擇台灣或國外。';
    else if(mode==='specific'&&!place)message='你選了指定地點，請填入想去的地方。';
    if(message){error.textContent=message;error.hidden=false;return;}
    tripDraft={scope,start,end,month:Number(start.slice(5,7)),days,people,budget,costs,place,diveLimit:null,cert:$('#tripCert').value,interest:$('#tripInterest').value,style:$('#tripStyle').value,
      origin:$('#tripOrigin').value,equipment:$('#tripEquipment').value,pace:Number($('#tripPace').value),returnFlight:$('#tripReturnFlight').value,transportPref:$('#tripTransportPref').value,routeId:null};
    chosenTripId=null;tripResultStage='recommendations';tripDetailSection='days';smartBudgetChoiceId=null;smartBudgetUndo=null;renderTrip();
  }

  function init(){
    if(initiated||!$('#atlasMonth')||data.length<20)return;
    initiated=true;
    const monthSelect=$('#atlasMonth');monthSelect.innerHTML=Array.from({length:12},(_,i)=>`<option value="${i+1}">${i+1} 月</option>`).join('');
    for(const [id,key,parse] of [['#atlasMonth','month',Number],['#atlasCert','cert',String],['#atlasDays','days',Number],['#atlasRegion','region',String]]){$(id).addEventListener('change',e=>{state[key]=parse(e.target.value);render();});}
    $('#atlasSearch').addEventListener('input',e=>{state.query=e.target.value.trim().toLowerCase();render();});
    $('#atlasQualified').addEventListener('change',e=>{state.qualified=e.target.checked;render();});
    $('#atlasFavoritesToggle').addEventListener('click',()=>{state.onlySaved=!state.onlySaved;render();});
    $('#atlasReset').addEventListener('click',reset);
    // The main 旅行規劃 tab returns to this section's landing screen.
    // Users can leave the form without displaying a premature back button.
    document.querySelectorAll('nav [data-view="planner"]').forEach(b=>
      b.addEventListener('click',()=>showStage('landing')));
    document.querySelectorAll('[data-planner-mode]').forEach(b=>b.addEventListener('click',()=>showStage(b.dataset.plannerMode)));
    document.querySelectorAll('[data-planner-scope]').forEach(b=>b.addEventListener('click',()=>showScope(b.dataset.plannerScope)));
    document.querySelectorAll('[data-planner-back]').forEach(b=>b.addEventListener('click',()=>backStage(b.dataset.plannerBack)));
    $('#tripPlanForm').addEventListener('submit',generateTrip);
    syncTripDates();$('#tripStart').addEventListener('input',syncTripDates);
    document.querySelectorAll('input[name="tripPlaceMode"]').forEach(input=>input.addEventListener('change',tripPlaceControls));
    const populatePlaces=()=>{
      const selected=$('input[name="tripScope"]:checked')?.value||'taiwan';
      $('#tripPlaceList').innerHTML=data.filter(d=>selected==='taiwan'?d.country==='台灣':d.country!=='台灣').map(d=>`<option value="${escapeHTML(d.name)}"></option>`).join('');
    };
    document.querySelectorAll('input[name="tripScope"]').forEach(input=>input.addEventListener('change',populatePlaces));
    ['#tripPeople','#tripBudget','#tripStart','#tripEnd','#tripPlace','#tripCert','#tripStyle','#tripOrigin','#tripEquipment','#tripPace','#tripReturnFlight','#tripTransportPref'].forEach(id=>$(id).addEventListener('input',budgetPreview));
    populatePlaces();tripPlaceControls();budgetPreview();
    renderSavedTripShelf();setupSavedTripActions();
    $('#tripPlanOutput').addEventListener('keydown',event=>{
      const detailTab=event.target.closest('[data-trip-detail-tab]');
      if(detailTab){
        const items=['days','budget','transport'];
        const i=items.indexOf(detailTab.dataset.tripDetailTab);
        let next=-1;
        if(event.key==='ArrowRight')next=(i+1)%items.length;
        else if(event.key==='ArrowLeft')next=(i+items.length-1)%items.length;
        else if(event.key==='Home')next=0;
        else if(event.key==='End')next=items.length-1;
        if(next>=0){event.preventDefault();selectTripDetailSection(items[next],true);}
        return;
      }
      const tab=event.target.closest('[data-trip-choose-style]');
      if(!tab)return;
      const styles=['value','balanced','luxury'];
      const index=styles.indexOf(tab.dataset.tripChooseStyle);
      let next=-1;
      if(event.key==='ArrowRight')next=(index+1)%styles.length;
      else if(event.key==='ArrowLeft')next=(index+styles.length-1)%styles.length;
      else if(event.key==='Home')next=0;
      else if(event.key==='End')next=styles.length-1;
      if(next<0)return;
      event.preventDefault();
      const option=$('#tripPlanOutput').querySelector('[data-trip-choose-style="'+styles[next]+'"]');
      option?.click();
    });
    $('#tripPlanOutput').addEventListener('click',event=>{
      if(event.target.closest('[data-trip-save]')){saveCurrentTrip();return;}
      if(event.target.closest('[data-budget-undo]')&&smartBudgetUndo){
        const previous=smartBudgetUndo;smartBudgetUndo=null;
        tripDraft={...previous.plan};chosenTripId=previous.chosenId;
        const radio=$('input[name="tripPlaceMode"][value="'+(tripDraft.place?'specific':'suggest')+'"]');
        if(radio)radio.checked=true;
        $('#tripPlace').value=tripDraft.place||'';
        $('#tripEnd').value=tripDraft.end;
        $('#tripStyle').value=tripDraft.style;
        tripPlaceControls();budgetPreview();
        smartBudgetChoiceId=null;tripResultStage='details';tripDetailSection='budget';
        renderTrip('detail-tab');
        $('#tripPlanOutput [data-trip-detail-panel="budget"]')?.insertAdjacentHTML('afterbegin',
          '<p class="smart-budget-applied" role="status">已還原至調整前的旅行條件與費用安排。</p>');
        return;
      }
      const previewBtn=event.target.closest('[data-budget-preview]');
      if(previewBtn){
        if(!tripDraft||!chosenTripId||!window.DiveBudgetOptimizer)return;
        const dest=find(chosenTripId),panel=$('#tripPlanOutput [data-trip-detail-panel="budget"]');
        const offered=window.DiveBudgetOptimizer.suggest(tripDraft,dest,data);
        const options=[...offered.options,...(offered.combo?[offered.combo]:[])];
        const option=options.find(x=>x.id===previewBtn.dataset.budgetPreview);
        if(!option||!panel)return;
        smartBudgetChoiceId=option.id;
        const existing=panel.querySelector('.smart-budget-panel');
        if(existing)existing.outerHTML=window.DiveBudgetOptimizer.markup(tripDraft,dest,data,smartBudgetChoiceId);
        return;
      }
      const applyBtn=event.target.closest('[data-budget-apply]');
      if(applyBtn){
        if(!tripDraft||!chosenTripId||!window.DiveBudgetOptimizer)return;
        const current=find(chosenTripId);
        const offered=window.DiveBudgetOptimizer.suggest(tripDraft,current,data);
        const options=[...offered.options,...(offered.combo?[offered.combo]:[])];
        const choice=options.find(x=>x.id===applyBtn.dataset.budgetApply);
        if(!choice||choice.save<=0)return;
        const nextDest=find(choice.targetId);
        if(!nextDest)return;
        // Only apply recomputed, validated suggestions; never silently save them.
        smartBudgetUndo={plan:{...tripDraft},chosenId:chosenTripId};
        tripDraft={...choice.plan};
        chosenTripId=choice.targetId;
        if(choice.kind==='place'){
          const choose=$('input[name="tripPlaceMode"][value="suggest"]');
          if(choose)choose.checked=true;
          $('#tripPlace').value='';
          tripPlaceControls();
        }
        $('#tripEnd').value=choice.plan.end;
        smartBudgetChoiceId=null;
        tripResultStage='details';tripDetailSection='budget';
        budgetPreview();
        renderTrip('detail-tab');
        $('#tripPlanOutput [data-trip-detail-panel="budget"]')?.insertAdjacentHTML('afterbegin',
          '<p class="smart-budget-applied" role="status">已套用並重新計算每日行程與費用。尚未儲存，請按「儲存這趟旅程」才會保留。 <button type="button" data-budget-undo>還原套用前方案</button></p>');
        return;
      }
      const tab=event.target.closest('[data-trip-detail-tab]');
      if(tab){selectTripDetailSection(tab.dataset.tripDetailTab);return;}
      if(event.target.closest('[data-trip-back-results]')){
        smartBudgetChoiceId=null;smartBudgetUndo=null;
        tripResultStage='recommendations';chosenTripId=null;tripDetailSection='days';renderTrip();
        return;
      }
      if(event.target.closest('[data-trip-open-unknown]')){
        tripResultStage='details';chosenTripId=null;tripDetailSection='days';renderTrip('details');
        return;
      }
      const styleChoice=event.target.closest('[data-trip-choose-style]');
      if(styleChoice){
        const style=styleChoice.dataset.tripChooseStyle;
        if(!['value','balanced','luxury'].includes(style))return;
        $('#tripStyle').value=style;
        tripDraft.style=style;
        tripDraft.routeId=null; // New style chooses its own appropriate default transport.
        smartBudgetChoiceId=null;smartBudgetUndo=null;
        renderTrip('tabs');
        return;
      }
      const routeBtn=event.target.closest('[data-trip-route]');
      if(routeBtn){
        const dest=find(chosenTripId);
        const possible=window.DiveTransportRoutes?.build({...tripDraft,routeId:null},dest)?.routes||[];
        if(!possible.some(r=>r.id===routeBtn.dataset.tripRoute))return;
        tripDraft.routeId=routeBtn.dataset.tripRoute;
        smartBudgetChoiceId=null;smartBudgetUndo=null;
        renderTrip('detail-tab');
        return;
      }
      const pick=event.target.closest('[data-trip-pick]');if(pick){smartBudgetChoiceId=null;smartBudgetUndo=null;chosenTripId=pick.dataset.tripPick;tripResultStage='details';tripDetailSection='days';tripDraft.routeId=null;renderTrip('details');return;}
      const detail=event.target.closest('[data-atlas-open]');if(detail){showDetail(detail.dataset.atlasOpen);return;}
      if(event.target.closest('#tripAdjustBudget')){$('#tripBudget').scrollIntoView({behavior:'smooth',block:'center'});$('#tripBudget').focus({preventScroll:true});return;}
      if(event.target.closest('#tripExploreRegion')){showStage('explore');showScope(tripDraft?.scope||'taiwan');}
    });
    $('#atlasInterests').addEventListener('click',e=>{const btn=e.target.closest('[data-interest]');if(!btn)return;const v=btn.dataset.interest;if(state.interests.has(v))state.interests.delete(v);else state.interests.add(v);render();});
    document.querySelector('#view-planner').addEventListener('click',e=>{
      const favorite=e.target.closest('[data-atlas-fav]');if(favorite){toggleFav(favorite.dataset.atlasFav);return;}
      const card=e.target.closest('[data-atlas-open]');if(card){showDetail(card.dataset.atlasOpen);return;}
      if(e.target.closest('[data-atlas-reset]'))reset();
    });
    $('#atlasDetailModal').addEventListener('click',e=>{if(e.target.id==='atlasDetailModal'||e.target.closest('#atlasDetailClose'))modalClose();const fav=e.target.closest('[data-atlas-fav]');if(fav)toggleFav(fav.dataset.atlasFav);});
    window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#atlasDetailModal').hidden)modalClose();});
    render();
    showStage('landing');
  }
  function openSavedTrip(id){
    if(!initiated)init();
    const item=(savedTrips()?.load()||[]).find(x=>x.id===id);
    if(!item)return false;
    restoreTrip(item);
    return true;
  }
  function openSavedTrips(){
    if(!initiated)init();
    showStage('trip');
    renderSavedTripShelf();
    const drawer=$('#tripSavedShelf .trip-saved-drawer');
    if(drawer)drawer.open=true;
    $('#tripSavedShelf')?.scrollIntoView({behavior:'smooth',block:'start'});
    return true;
  }
  // Home-page Explore shortcut opens the actual explore flow, not the planner landing.
  function openExplore(){
    if(!initiated)init();
    showStage('explore');
    return true;
  }
  window.DivePlanner={init,render,openExplore,openSavedTrip,openSavedTrips,getDestinations:()=>data.map(d=>({...d})),getState:()=>({...state,interests:[...state.interests]})};
})();
