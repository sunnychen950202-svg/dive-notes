/* Dive Notes V1.5 — Taiwan vs international exploration and guided trip planning. */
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
      const twPins={'tw-green':[76,65],'tw-lanyu':[77,87],'tw-liuqiu':[41,79],'tw-kenting':[63,87],'tw-longdong':[68,18],'tw-penghu':[26,50]};
      const pos=twPins[d.id];
      const x=taiwan&&pos?pos[0]:(d.lon+180)/360*100;
      const y=taiwan&&pos?pos[1]:(90-d.lat)/180*100;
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
  function parseDays(start,end){
    const check=s => /^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s+'T00:00:00Z'));
    if(!check(start)||!check(end))return null;
    const s=Date.parse(start+'T00:00:00Z'),e=Date.parse(end+'T00:00:00Z');
    if(new Date(s).toISOString().slice(0,10)!==start||new Date(e).toISOString().slice(0,10)!==end)return null;
    const days=Math.round((e-s)/86400000)+1;
    return days>=1&&days<=31?days:null;
  }
  const sortedForTrip=(plan) => data.filter(d=>(plan.scope==='taiwan'?d.country==='台灣':d.country!=='台灣') && (plan.cert==='aow'||d.level===1))
    .map(d=>{
       let sc=(d.peak.includes(plan.month)?40:d.open.includes(plan.month)?12:-20)
           +(plan.cert==='aow'?d.level===1?25:16:plan.cert==='ow'&&d.level===1?25:-36)
           +(plan.interest==='all'?0:d.types.includes(plan.interest)?45:-18);
       if(d.days && d.days<=plan.days)sc+=10;
       return {d,score:sc};
    }).sort((a,b)=>b.score-a.score||a.d.name.localeCompare(b.d.name,'zh-Hant'));
  function tripDayRows(d,plan){
    const rows=[];
    for(let i=1;i<=plan.days;i++){
      const date=new Date(Date.parse(plan.start+'T00:00:00Z')+(i-1)*86400000).toISOString().slice(0,10);
      let title='',explain='';
      if(i===1){title='抵達、交通與安全確認';explain=`前往 ${d.name}，確認住宿／船班、證照、健康狀況與潛店當日海況。`;}
      else if(i===plan.days){title='返程／離開潛區';explain='不安排水肺潛水。出發前確認最後一次出水到搭機的間隔，預留至少 24 小時；若不能確定時間就不要安排下水。';}
      else if(i===plan.days-1&&plan.days>=4){title='休息與陸上探索';explain='不安排水肺潛水。安排海岸觀景、文化體驗或休息，保留飛行前安全餘裕。';}
      else if(plan.cert==='none'){title='潛水體驗諮詢／海邊活動';explain='未持有水肺證照，不自動安排 Fun Dive。若有意體驗，需由合法潛店依現場條件評估與帶領；也可選浮潛或岸上探索。';}
      else {title=`潛水日 ${i-1} · 主題探索`;explain=`由潛店評估 ${d.topo} 等適合水域，以 1–2 支 Fun Dive 為初步規劃；不包含沉船／洞穴穿透或超出證照與訓練的路線。`;}
      rows.push(`<li><span>DAY ${String(i).padStart(2,'0')}<small>${readableDate(date)}</small></span><div><strong>${escapeHTML(title)}</strong><p>${escapeHTML(explain)}</p></div></li>`);
    }
    return rows.join('');
  }
  function renderTrip(){
    const out=$('#tripPlanOutput');if(!tripDraft){out.hidden=true;return;}
    out.hidden=false;
    const plan=tripDraft,candidates=sortedForTrip(plan).slice(0,4);
    if(!chosenTripId||!candidates.some(x=>x.d.id===chosenTripId))chosenTripId=candidates[0]?.d.id;
    const chosen=find(chosenTripId);
    state.month=plan.month;state.cert=plan.cert;state.days=plan.days;
    const summaryBudget=plan.budget===null?'預算尚未設定，系統不會自行填寫金額。':`總預算上限 NT$ ${currency(plan.budget)}，${plan.people} 人約每人 NT$ ${currency(Math.floor(plan.budget/plan.people))}。這是你輸入的上限，不是估價。`;
    out.innerHTML=`<div class="planner-trip-summary"><span class="kicker">YOUR TRAVEL NOTE · 行程草案</span><h2>${escapeHTML(plan.scope==='taiwan'?'台灣':'國外')}潛旅提案</h2><p>${readableDate(plan.start)} – ${readableDate(plan.end)} · ${plan.days} 天 · ${plan.people} 人 · ${escapeHTML(plan.cert==='none'?'未持證照':plan.cert.toUpperCase())}</p><p>${summaryBudget}</p><small>依目的地季節與興趣提供初步方向，不代表已查證住宿、機票、潛店價格或預約空位。</small></div>
      <div class="planner-trip-matches"><div class="planner-choice-heading"><span class="kicker">WHERE TO GO · INITIAL MATCHES</span><h3>建議考慮的潛區</h3><p>點一個地點，下面會換成該地的行程草案。</p></div><div class="planner-trip-matches-grid">${candidates.map(({d})=>`<button type="button" class="planner-trip-pick ${d.id===chosenTripId?'is-selected':''}" data-trip-pick="${escapeHTML(d.id)}" aria-pressed="${d.id===chosenTripId}"><img src="${artRoot}${escapeHTML(d.cover)}" alt=""><span><strong>${escapeHTML(d.name)}</strong><small>${escapeHTML(d.peak.includes(plan.month)?'推薦月份':d.open.includes(plan.month)?'可考慮月份':'非主要航期')}</small><small>${escapeHTML(d.level===2?'部分進階潛點':'含 OW 參考潛點')}</small></span></button>`).join('')}</div></div>
      ${chosen?`<div class="planner-trip-itinerary"><div class="planner-trip-itinerary-header"><div><span class="kicker">SAMPLE ITINERARY · FOR DISCUSSION</span><h3>${escapeHTML(chosen.name)} · ${plan.days} 天安排</h3></div><button type="button" class="planner-open-dest" data-atlas-open="${escapeHTML(chosen.id)}">查看潛點詳情 ↗</button></div><ol class="atlas-trip-list">${tripDayRows(chosen,plan)}</ol><p class="atlas-caution">${plan.days<=3?'短天數不一定有合適的安全潛水時段，需依航班時間與最後一次出水時間確認。':'行程僅為彈性草案，實際日期、船班與潛點需向業者核對。'} ${plan.cert==='none'?'沒有證照不能直接以持證 Fun Dive 方式安排。':''}</p><div class="planner-trip-bottom"><button type="button" class="planner-open-dest" id="tripExploreRegion">探索更多${escapeHTML(plan.scope==='taiwan'?'台灣':'國外')}潛點 →</button></div></div>`:''}`;
    out.scrollIntoView({behavior:'smooth',block:'start'});
  }
  function generateTrip(ev){
    ev.preventDefault();const f=ev.currentTarget;
    const scope=f.elements.tripScope.value;
    const start=$('#tripStart').value,end=$('#tripEnd').value;
    const days=parseDays(start,end), people=Number($('#tripPeople').value);
    const budgetField=$('#tripBudget').value.trim(),budget=budgetField===''?null:Number(budgetField);
    const error=$('#tripPlanError');error.hidden=true;error.textContent='';
    let message='';
    if(!days)message='請確認出發與結束日期，並將旅行天數設定在 1～31 天內。';
    else if(!Number.isInteger(people)||people<1||people>20)message='旅行人數請填寫 1～20 人。';
    else if(budget!==null&&(!Number.isFinite(budget)||budget<0))message='預算請填寫有效金額，或留空不設定。';
    else if(!['taiwan','abroad'].includes(scope))message='請選擇台灣或國外。';
    if(message){error.textContent=message;error.hidden=false;return;}
    tripDraft={scope,start,end,month:Number(start.slice(5,7)),days,people,budget,cert:$('#tripCert').value,interest:$('#tripInterest').value};
    chosenTripId=null;renderTrip();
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
    document.querySelectorAll('[data-planner-mode]').forEach(b=>b.addEventListener('click',()=>showStage(b.dataset.plannerMode)));
    document.querySelectorAll('[data-planner-scope]').forEach(b=>b.addEventListener('click',()=>showScope(b.dataset.plannerScope)));
    document.querySelectorAll('[data-planner-back]').forEach(b=>b.addEventListener('click',()=>backStage(b.dataset.plannerBack)));
    $('#tripPlanForm').addEventListener('submit',generateTrip);
    $('#tripPlanOutput').addEventListener('click',event=>{
      const pick=event.target.closest('[data-trip-pick]');if(pick){chosenTripId=pick.dataset.tripPick;renderTrip();return;}
      const detail=event.target.closest('[data-atlas-open]');if(detail){showDetail(detail.dataset.atlasOpen);return;}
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
  window.DivePlanner={init,render,getDestinations:()=>data.map(d=>({...d})),getState:()=>({...state,interests:[...state.interests]})};
})();
