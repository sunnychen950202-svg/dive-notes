/* Dive Notes V1.4 — static, source-linked world dive planner. No API keys required. */
(() => {
  'use strict';
  const data = Array.isArray(window.DIVE_DESTINATIONS) ? window.DIVE_DESTINATIONS : [];
  const SAVED_KEY = 'dive-notes-atlas-favorites-v1';
  const LABELS = {reef:'珊瑚礁',big:'大型生物',wreck:'沉船',topo:'特殊地形',wall:'海牆／斷崖',drift:'漂流',macro:'微距',cavern:'洞窟',cold:'冷水'};
  const levels = {1:'OW 參考',2:'進階經驗建議'};
  const artRoot = 'assets/animal-watercolors/';
  const $ = s => document.querySelector(s);
  const escapeHTML = s => String(s??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const state = {month:new Date().getMonth()+1,cert:'ow',days:5,region:'all',interests:new Set(),query:'',qualified:false,onlySaved:false,selected:null};
  let favorites = new Set();
  let initiated=false;
  try {const v=JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');if(Array.isArray(v))favorites=new Set(v.filter(x=>typeof x==='string'));}catch(_){}
  const find = id => data.find(x=>x.id===id);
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
  const visible = () => data.filter(d=>{
    if(state.region!=='all'&&d.region!==state.region)return false;
    if(state.onlySaved&&!favorites.has(d.id))return false;
    if(state.qualified&&!qualified(d))return false;
    if(state.interests.size&&![...state.interests].some(t=>d.types.includes(t)))return false;
    if(state.query){const hay=[d.name,d.en,d.country,d.subtitle,d.topo,d.see,d.access,...d.types.map(t=>LABELS[t]||t)].join(' ').toLowerCase();if(!hay.includes(state.query))return false;}
    return true;
  }).sort((a,b)=>score(b)-score(a)||a.name.localeCompare(b.name,'zh-Hant'));
  function syncControls(){
    $('#atlasMonth').value=String(state.month);$('#atlasCert').value=state.cert;$('#atlasDays').value=String(state.days);$('#atlasRegion').value=state.region;
    $('#atlasSearch').value=state.query;$('#atlasQualified').checked=state.qualified;
    const favorite=$('#atlasFavoritesToggle');favorite.setAttribute('aria-pressed',String(state.onlySaved));favorite.textContent=state.onlySaved?'♥ 顯示全部潛點':'♡ 只看我的收藏';
    document.querySelectorAll('#atlasInterests [data-interest]').forEach(b=>b.setAttribute('aria-pressed',String(state.interests.has(b.dataset.interest))));
  }
  function tagList(d, limit=4){return d.types.slice(0,limit).map(t=>`<span class="atlas-type-tag">${escapeHTML(LABELS[t]||t)}</span>`).join('');}
  function drawMap(list){
    const ids=new Set(list.map(d=>d.id));
    $('#atlasMapPins').innerHTML=data.map(d=>{
      const x=(d.lon+180)/360*100, y=(90-d.lat)/180*100;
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
    $('#atlasCount').textContent=`符合篩選的潛區：${list.length}／20 個 · ${state.month} 月出發建議`;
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
  function init(){
    if(initiated||!$('#atlasMonth')||data.length!==20)return;
    initiated=true;
    const monthSelect=$('#atlasMonth');monthSelect.innerHTML=Array.from({length:12},(_,i)=>`<option value="${i+1}">${i+1} 月</option>`).join('');
    for(const [id,key,parse] of [['#atlasMonth','month',Number],['#atlasCert','cert',String],['#atlasDays','days',Number],['#atlasRegion','region',String]]){$(id).addEventListener('change',e=>{state[key]=parse(e.target.value);render();});}
    $('#atlasSearch').addEventListener('input',e=>{state.query=e.target.value.trim().toLowerCase();render();});
    $('#atlasQualified').addEventListener('change',e=>{state.qualified=e.target.checked;render();});
    $('#atlasFavoritesToggle').addEventListener('click',()=>{state.onlySaved=!state.onlySaved;render();});
    $('#atlasReset').addEventListener('click',reset);
    $('#atlasExplore').addEventListener('click',jumpToContent);
    $('#atlasInterests').addEventListener('click',e=>{const btn=e.target.closest('[data-interest]');if(!btn)return;const v=btn.dataset.interest;if(state.interests.has(v))state.interests.delete(v);else state.interests.add(v);render();});
    document.querySelector('#view-planner').addEventListener('click',e=>{
      const favorite=e.target.closest('[data-atlas-fav]');if(favorite){toggleFav(favorite.dataset.atlasFav);return;}
      const card=e.target.closest('[data-atlas-open]');if(card){showDetail(card.dataset.atlasOpen);return;}
      if(e.target.closest('[data-atlas-reset]'))reset();
    });
    $('#atlasDetailModal').addEventListener('click',e=>{if(e.target.id==='atlasDetailModal'||e.target.closest('#atlasDetailClose'))modalClose();const fav=e.target.closest('[data-atlas-fav]');if(fav)toggleFav(fav.dataset.atlasFav);});
    window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#atlasDetailModal').hidden)modalClose();});
    render();
  }
  window.DivePlanner={init,render,getDestinations:()=>data.map(d=>({...d})),getState:()=>({...state,interests:[...state.interests]})};
})();
