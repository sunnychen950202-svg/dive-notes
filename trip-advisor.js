/* Dive Notes v1.9 — richer, transparent dive-trip recommendations and day plans.
 * No browser network/API calls. All price claims are delegated to sourced
 * price-research.js; provisional allowances are never treated as vendor quotes.
 */
(() => {
  'use strict';
  const h = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const money = value => 'NT$ ' + Math.round(Number(value) || 0).toLocaleString('zh-TW');
  const formatDay = str => /^\d{4}-\d\d-\d\d$/.test(str || '') ? str.replaceAll('-', '/') : '';
  const topics = Object.freeze({reef:'珊瑚礁',big:'大型海洋生物',wreck:'沉船',topo:'海底特殊地形',wall:'海牆與斷崖',macro:'微距生物',drift:'漂流潛水'});
  const styleLabels = Object.freeze({value:'高 CP 值',balanced:'均衡舒適',luxury:'舒適奢華'});
  const originLabels = Object.freeze({unknown:'未指定',taipei:'台北',taoyuan:'桃園',hsinchu:'新竹',taichung:'台中',tainan:'台南',kaohsiung:'高雄',hualien:'花蓮',taitung:'台東',other:'其他地區'});
  const dateAt = (start,offset) => new Date(Date.parse(start+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10);
  const flightMode = (plan,d) => window.DiveTransportRoutes.needsFlight(plan,d)?'yes':'no'; // Actual route flight overrides stated 'no flight'.
  const divesPerDay = plan => Math.max(1, Math.min(3, Number(plan.pace) || 2));
  const diveDaysAvailable = (plan,d) => Math.max(0,Number(plan.days) - (flightMode(plan,d)==='no'?2:3));

  function examine(plan,d){
    const quote=window.DivePriceResearch.estimate(plan,d);
    if(!d)return {d,quote,rank:-999,reasons:['指定地點未被收錄，尚無對應潛點、季節或潛店資料。'],cautions:['請先確認目的地及合法潛店。'],season:'未查證',match:'待查證',coverage:'無資料',quoted:false,afford:'unknown',diveCount:0};
    const isPeak=d.peak?.includes(plan.month);
    const isOpen=d.open?.includes(plan.month);
    const season=isPeak?'推薦季節':isOpen?'可考慮月份':'非主要推薦月份';
    const matches=plan.interest==='all'||d.types?.includes(plan.interest);
    const qualified=plan.cert==='aow'||(plan.cert==='ow'&&d.level===1);
    const quoted=quote.known>0;
    const diveCount=quote.plannedDives||quote.provisionalDives||0;
    const aff=quote.gap>0?'over':quoted&&quote.missing.length===0?'ok':'unknown';
    const costWithin=quote.total<=plan.budget;
    const recommendedDives=plan.cert==='none'?0:diveCount;
    let rank=0;
    rank+=isPeak?30:isOpen?11:-30;
    rank+=matches?(plan.interest==='all'?5:24):-10;
    rank+=qualified?20:-75;
    rank+=quoted?24:-15;
    rank+=quote.plannedDives>0?15:quote.provisionalDives>0?3:plan.cert==='none'?0:-15;
    rank+=quote.gap>0?-42:costWithin?8:0;
    if(d.days && plan.days<d.days)rank-=8;
    if(quote.roomMissing)rank-=6;
    if(d.days&&plan.days<d.days)rank-=Math.min(32,(d.days-plan.days)*8);
    if(plan.scope==='abroad'&&!quoted)rank-=15;
    const coverage=quoted ? (quote.roomMissing?'部分潛店公開價目':'具公開價目參考') : '大部分費用待查';
    const reasons=[];
    reasons.push(isPeak?'出發月份符合這個潛區的主要推薦季節。':isOpen?'這個月份通常仍有活動選項，但不屬主要推薦季節。':'目前月份不在主要推薦季節，海象與營運安排尤其需要確認。');
    if(plan.interest!=='all')reasons.push(matches?`符合你想看的「${topics[plan.interest]||plan.interest}」。`:`此地不是以「${topics[plan.interest]||plan.interest}」為主要特色。`);
    if(d.days&&plan.days<d.days)reasons.push(`此潛區原則上建議至少 ${d.days} 天，你設定 ${plan.days} 天，轉乘與休息可能不足。`);
    reasons.push(plan.cert==='none'?'你還沒有水肺證照；僅推薦觀賞／浮潛及向合格潛店洽詢體驗活動，不代表具 Fun Dive 資格。':qualified?'初步證照分類相符，但須另外確認潛數、特殊訓練與海況。':'現有證照級別未達這個潛區的初步經驗建議，須另找較合適的潛點或完成訓練。');
    if(quote.plannedDives>0)reasons.push(`依公開潛店價目，暫排 ${quote.plannedDives} 支 Fun Dive，活動費 ${money(quote.divingCost)}／人${plan.equipment==='rent'?'（租裝備另計）':''}。`);
    else if(quote.provisionalDives>0)reasons.push(`可先暫列 ${quote.provisionalDives} 支 Fun Dive，但尚無適用價目，不能確認成本。`);
    else reasons.push(plan.cert==='none'?'未持證照，不能直接安排 Fun Dive；可另詢體驗潛水。':!isOpen?'目前月份不在常見營運期，因此先不安排 Fun Dive。':!qualified?'進階潛點尚不符合目前證照條件，先不安排 Fun Dive。':'目前旅行天數不足，無法安全安排付費 Fun Dive。');
    const cautions=[];
    if(quote.gap>0)cautions.push(`保留這份方案會超出每人預算 ${money(quote.gap)}。`);
    if(quote.missing.length)cautions.push('還有交通、住宿、入園費等部分待核價，尚不能保證預算足夠。');
    if(plan.cert==='none')cautions.push('體驗潛水需合格潛店確認健康與安全資格。');
    if(!qualified)cautions.push('請先確認進階訓練／實際潛數，不能只看 AOW 名稱。');
    if(d.warning)cautions.push('潛區提醒：'+d.warning);
    if(!isOpen)cautions.push('不在一般主要潛季，可能受季風、海象或船班限制。');
    if(divesPerDay(plan)===3)cautions.push('每日三支屬較密集安排，需依潛水電腦、氮負荷與現場導潛評估，不能保證成行。');
    if(flightMode(plan,d)!=='no')cautions.push('所選交通包含搭機，或返程方式尚不確定：已保留潛水後至少一天不安排潛水；仍須核對最後出水到起飛是否達 24 小時。');
    return {d,quote,rank,reasons,cautions,season,coverage,quoted,afford:aff,diveCount:recommendedDives,qualified,matched:matches};
  }
  function order(plan,list){return list.map(x=>examine(plan,x.d||x)).sort((a,b)=>Number(a.quote.gap>0)-Number(b.quote.gap>0)||(a.quote.gap>0&&b.quote.gap>0?a.quote.gap-b.quote.gap:0)||b.rank-a.rank||String(a.d.name).localeCompare(String(b.d.name),'zh-Hant'));}
  function comparison(plan,candidates,selected){
    const items=order(plan,candidates).slice(0,4);
    if(!items.length)return '<section class="trip-analysis-paper"><h3>目前沒有可比較的潛區</h3><p>可調整出發月份、資格或目的地；目前不會自動安排不合資格的水肺潛水。</p></section>';
    const cards=items.map((x,i)=>{
      const chosen=x.d.id===selected?.id;
      const dive=x.quote.plannedDives>0?x.quote.plannedDives+' 支 Fun Dive':
        x.quote.provisionalDives>0?x.quote.provisionalDives+' 支潛水（費用待查）':
        plan.cert==='none'?'未持證照：不安排 Fun Dive':'暫無可排的 Fun Dive';
      const estimate='參考額度 '+money(x.quote.total)+'／人';
      const season=x.d.peak.includes(plan.month)?'主要推薦月份':
        x.d.open.includes(plan.month)?'可安排月份，需查海況':'非主要營運季';
      const matched=plan.interest==='all'?'水下特色：'+x.d.types.slice(0,2).map(t=>topics[t]||t).join('、'):
        x.matched?'符合偏好：'+(topics[plan.interest]||plan.interest):'特色與偏好不同';
      const warnings=x.quote.gap>0?'超出每人預算 '+money(x.quote.gap):
        x.quote.known>0?'有部分公開價目；其餘待查':'缺少完整潛店與住宿報價';
      const duration=x.d.days>plan.days?'建議停留 '+x.d.days+' 天，現有天數較短':'交通與海況仍須確認';
      return '<button type="button" class="trip-analysis-choice trip-compact-choice'+(chosen?' is-selected':'')+'" data-trip-pick="'+h(x.d.id)+'" aria-pressed="'+chosen+'">'+
        '<span class="trip-analysis-topline">'+(x.quote.gap>0?'超出預算的參考方案':i===0?'優先推薦':'參考目的地 '+(i+1))+' <span>'+h(season)+'</span></span>'+
        '<strong>'+h(x.d.name)+'</strong><span class="trip-analysis-sub">'+h(x.d.subtitle)+'</span>'+
        '<span class="trip-analysis-detail">'+h(matched)+' · '+h(dive)+'</span>'+
        '<span class="trip-compact-price">'+h(estimate)+'</span>'+
        '<span class="trip-analysis-warning">'+h(warnings)+'</span>'+
        '<small class="trip-compact-note">'+h(duration)+' · 尚非可訂報價</small>'+
        '<span class="trip-analysis-link">選這個地方，查看完整規劃 →</span></button>';
    }).join('');
    return '<section class="trip-analysis-paper trip-compact-compare" aria-label="比較推薦潛區">'+
      '<div class="trip-analysis-heading"><span class="kicker">YOUR MATCHES · 先選目的地</span>'+
      '<h3>最適合你出發的四個潛區</h3><p>依季節、潛水條件、個人偏好及費用資料完整度排序。先比較重點，點進去再看每日交通、潛水安排、住宿與完整預算；價格僅為規劃額度。</p></div>'+
      '<div class="trip-analysis-choices">'+cards+'</div></section>';
  }
  function rationale(plan,d){
    const x=examine(plan,d);
    const li=x.reasons.map(t=>`<li>${h(t)}</li>`).join('');
    const warnings=x.cautions.slice(0,5).map(t=>`<li>${h(t)}</li>`).join('');
    const reviewDate='2026/12';
    const selectedTransport=window.DiveTransportRoutes?.build(plan,d)?.selected;
    const intro=`${h(styleLabels[plan.style]||'均衡舒適')} · ${h(originLabels[plan.origin]||'未指定出發城市')}出發 · ${h(selectedTransport?.label||'交通待查')} · 每天${divesPerDay(plan)}支上限 · ${plan.equipment==='own'?'自備裝備':'需估算租裝備'}`;
    return `<section class="trip-analysis-paper trip-analysis-rationale" aria-label="推薦原因與注意事項"><div class="trip-analysis-heading"><span class="kicker">BEFORE YOU BOOK · 先理解這份提案</span><h3>${d?h(d.name)+'：為什麼推薦給你？':'指定目的地待確認'}</h3><p>${intro}</p></div><div class="trip-analysis-columns"><div><strong>符合條件的理由</strong><ul>${li}</ul></div><div><strong>尚須確認的風險</strong><ul>${warnings||'<li>請先向業者確認海象、價格和空位。</li>'}</ul></div></div><p class="trip-analysis-fineprint">潛區月份與景觀參考本站各潛點資料；公開價目會連回供應商網站，研究資料更新於 ${reviewDate}。這不是即時訂位、海象或醫療安全評估。<a href="https://dan.org/health-medicine/health-resource/health-safety-guidelines/guidelines-for-flying-after-diving/" target="_blank" rel="noopener noreferrer">潛水後搭機參考：DAN</a>。</p></section>`;
  }
  function expenses(plan,d){
    const q=window.DivePriceResearch.estimate(plan,d);
    const labels={published:'店家公開價目／換算',allowance:'待查價預留額',reserve:'緊急備用額',unquoted:'尚未取得報價',none:'不適用'};
    const types={published:0,allowance:0,reserve:0,unquoted:0};
    const categories={transport:0,stay:0,diving:0,food:0,other:0,reserve:0};
    q.list.forEach(x=>{
      if(types[x.type]!==undefined)types[x.type]+=x.value;
      const text=x.label;
      const key=x.type==='reserve'?'reserve':/交通|船票|接駁|機車|鐵路/.test(text)?'transport':/住宿/.test(text)?'stay':/潛水|Fun Dive|裝備/.test(text)?'diving':/餐飲/.test(text)?'food':'other';
      categories[key]+=x.value;
    });
    const budget=Math.max(0,Number(plan.budget)||0);
    const flightFare=plan.scope==='abroad'?q.airfare||0:0;
    const landTransport=Math.max(0,categories.transport-flightFare);
    const gaps=q.missing.length;
    const warning=q.gap>0?`目前提案每人超支 ${money(q.gap)}；應減少可選支出或提高預算，不建議直接預約。`:
      gaps?`有 ${gaps} 項尚未完成核價，現在的未分配餘額不代表一定付得起。`:'已列出規劃費用，但仍需確認日期、空位與最新價格。';
    const rows=[...(flightFare>0?[['國際來回機票（預留）',flightFare]]:[]),['其他交通與接駁',landTransport],['住宿',categories.stay],['Fun Dive 與租裝備',categories.diving],['餐飲',categories.food],['活動、保險與雜支',categories.other],['緊急預備金（尚未花費）',categories.reserve]].map(([k,v])=>`<div class="trip-expense-row"><span>${h(k)}</span><strong>${v===0&&k==='Fun Dive 與租裝備'?'未安排':v===0&&k==='住宿'&&q.nights===0?'無需住宿':money(v)}</strong></div>`).join('');
    const status=q.gap>0?'over':'pending';
    return `<section class="trip-analysis-paper" aria-label="每人費用分配與總額核對"><div class="trip-analysis-heading"><span class="kicker">BUDGET BREAKDOWN · 費用核對</span><h3>每人 ${money(budget)}，錢分配到哪些項目？</h3><p>「店家公開價目」與「預留額度」分開核對，未取得報價的項目不能當成免費。</p></div><div class="trip-expense-grid"><div class="trip-expense-rows">${rows}<div class="trip-expense-row total"><span>整趟規劃與預留合計</span><strong>${money(q.total)}</strong></div><div class="trip-expense-row"><span>${q.gap>0?'超出預算':'尚未分配餘額'}</span><strong>${money(q.gap>0?q.gap:q.remaining)}</strong></div></div><div class="trip-expense-explain"><strong>金額可靠程度</strong><p>有公開來源的費用：<b>${money(types.published)}</b></p>${flightFare>0?`<p>國際來回機票已計入規劃：<b>${money(flightFare)}</b>（非指定日期實際票價）</p>`:''}<p>尚未查價的預留額：<b>${money(types.allowance)}</b></p><p>緊急備用、未支出：<b>${money(types.reserve)}</b></p><p>潛水活動費用：<b>${q.divingCost?money(q.divingCost)+(q.provisionalDives?'（規劃預留，非報價）':'（公開價目參考）'):'未安排'}</b></p><p>裝備：<b>${plan.equipment==='own'?'自備（未含額外行李費）':'如需租借，依潛店價目／待查價'}</b></p></div></div><div class="trip-expense-alert trip-expense-alert-${status}">${h(warning)}</div><p class="trip-analysis-fineprint">${h(originLabels[plan.origin]||'未指定')}出發。費用以每人新台幣呈現；已查價項目仍需依旅行日期核對，房型與船潛人數／促銷條件可能改變價格。</p></section>`;
  }
  function compareStyles(plan,d){
    if(!d)return '';
    const styles=['value','balanced','luxury'];
    const tabs=styles.map((style,index)=>{
      const chosen=style===plan.style;
      const q=window.DivePriceResearch.estimate({...plan,style,routeId:chosen?(plan.routeId||null):null},d);
      const label=styleLabels[style];
      return `<button type="button" id="trip-style-tab-${style}" class="trip-style-tab${chosen?' is-selected':''}" data-trip-choose-style="${style}" role="tab" aria-controls="trip-style-panel" aria-selected="${chosen}" tabindex="${chosen?0:-1}"><span class="trip-style-tab-name">${h(label)}</span><span class="trip-style-tab-price">${money(q.total)}<small>／人</small></span></button>`;
    }).join('');
    return `<nav class="trip-style-tab-section" aria-label="旅行預算方案"><div class="trip-style-tab-label">選擇預算方案，查看對應行程與費用</div><div class="trip-style-tablist" role="tablist" aria-label="三種旅行風格">${tabs}</div><p class="trip-style-tab-note">上方金額為每人規劃額度，可能包含待查價項目與預備金，並非可直接訂購的報價。</p></nav>`;
  }
  function dayRows(plan,d){
    if(!d)return '';
    const q=window.DivePriceResearch.estimate(plan,d);
    const certified=plan.cert!=='none';
    const count=certified?(q.plannedDives||q.provisionalDives||0):0;
    const confirmed=q.plannedDives>0;
    const pace=divesPerDay(plan);
    const maxDays=diveDaysAvailable(plan,d);
    let remainder=count;
    const capDay=Math.min(Math.max(0,plan.days-1),1+maxDays);
    const rows=[];
    const details=(a)=>'<ul class="trip-day-points">'+a.map(v=>`<li>${h(v)}</li>`).join('')+'</ul>';
    for(let i=1;i<=plan.days;i++){
      const date=dateAt(plan.start,i-1);
      let title,arr=[];
      if(plan.days===1){
        title='當日往返、行程確認';
        arr=['只有一天，不安排水肺潛水，以交通、入離境與簡單海岸觀景為主。','若需要潛水，請增加停留時間並確認潛店、交通及飛行前安全間隔。'];
      }else if(i===1){
        title='出發、轉乘與入住';
        const route=window.DiveTransportRoutes?.build(plan,d)?.selected;
        const clean=x=>x.replace(/來回|往返/g,'').replace(/↔/g,'→').replace(/預留/g,'').trim();
        const outbound=(route?.segments||[]).filter(segment=>segment.type!=='unquoted').map((segment,k)=>`第${k+1}段：${clean(segment.label)}${segment.type==='published'?'（有公開一般票價）':segment.type==='allowance'?'（預留額度，非即時票價）':'（班次及費用待查）'}`);
        arr=[`建議路線：${route?.label||d.access||'依出發城市及目的地確認交通'}`,...(outbound.length?outbound:['尚未有可核對的逐段交通資料，請先確認轉乘位置。']),`當地最後一段交通與港口／機場：${d.access||'請與潛店確認'}`,`抵達${d.name}，辦理住宿、潛店報到及裝備確認。`,'以上列出去程順序；機票若標示來回，金額已包含往返。出發日期的確切車班／船班／航班仍待確認，抵達當天不安排水肺潛水。'];
      }else if(i===plan.days){
        title='退房、交通與返程';
        arr=[`退房前核對交通：${d.access||'依實際路線返程'}`, '預留搭船、陸路與機場轉乘的延誤緩衝；確認行李與裝備托運。','不安排水肺潛水。',flightMode(plan,d)==='yes'?'如要搭機，實際最後一次出水至起飛的間隔需至少 24 小時（保守規劃），並以潛水電腦及現場專業指示為準。':'所選路線不含飛機，不額外強制飛行休息日；若臨時搭機或經高海拔山區，仍須重新確認等待時間。'];
      }else if(i>capDay && flightMode(plan,d)==='yes'){
        title='飛行前休息日、海岸與文化探索';
        arr=['今天不安排水肺潛水，避免重複潛水後直接搭機。','可選海岸觀景、紀念品、文化景點、休息或不增加減壓負擔的活動。','需核對真正的最後出水時間與航班時間，保守維持至少 24 小時間隔。'];
      }else if(!certified){
        title='浮潛／洽詢體驗潛水（未持證照）';
        arr=['目前沒有安排持證 Fun Dive，也未將未查得的體驗潛水費視為 0。','可以向合格潛店諮詢 Discover Scuba、浮潛或海岸活動。','須經健康、安全與環境條件評估，並取得實際活動報價。'];
      }else if(remainder>0){
        const n=Math.min(pace,remainder);remainder-=n;
        const type=(plan.style==='value'?'以較具性價比的岸潛為主':plan.style==='luxury'?'以符合資格的優質船潛／精緻導潛為主':'視海況安排合適的岸潛或船潛');
        title=`潛水日 · ${n} 支 Fun Dive${confirmed?'':'（費用待查）'}`;
        arr=[`主要安排：${type}；可探索 ${d.topo||'此地適合的海底景觀'}。`,`預期看點：${d.see||'當地地形與生態'}（野生動物及能見度不保證）。`,confirmed?`已依公開潛店價目把 ${q.plannedDives} 支 Fun Dive 的全程費用列入預算；若需要租裝備請另外查看費用明細。`:'已依暫定支數編列潛水費用預留額度，但尚未取得潛店正式報價，不能保證實際符合預算。','每支深度、間隔、海流與裝備須由潛店依證照、經驗和潛水電腦確認；不安排未受訓的洞穴／沉船穿透。'];
        if(pace===3)arr.push('一天三支為密集上限，需評估氮累積、休息、潛水電腦與當日海況；不保證三支都能執行。');
      }else{
        title='陸上活動、自由時間與休息';
        arr=[`可安排 ${d.subtitle||'當地景點'} 周邊適合的陸上行程。`,'此日不另增收費 Fun Dive；可保留彈性因應海況與交通改期。'];
        if(plan.returnFlight==='no' && i===plan.days-1)arr.push('如返程陸路會經過高海拔山區，潛水後仍應注意高度暴露的風險。');
      }
      rows.push(`<li class="trip-day-item"><span>DAY ${String(i).padStart(2,'0')}<small>${formatDay(date)}</small></span><details class="trip-day-accordion"${i===1?' open':''}><summary><strong>${h(title)}</strong><span class="trip-day-chevron" aria-hidden="true">⌄</span></summary>${details(arr)}</details></li>`);
    }
    return rows.join('');
  }
  function routeComparison(plan,d){
    if(!d)return '';
    const t=window.DiveTransportRoutes?.build(plan,d);
    if(!t?.selected)return '';
    const cards=t.routes.map(rt=>{
      const active=rt.id===t.selected.id;
      const quoted=rt.segments.some(x=>x.type==='published')?'已查一般交通票價 '+money(rt.quotedTotal)+'／人':'尚無可核實的交通票價';
      const hold=rt.allocatedTotal-rt.quotedTotal;
      const unknown=rt.segments.some(x=>x.type==='unquoted');
      const status=(hold>0?'另預留 '+money(hold)+' · ':'')+(unknown?'部分票價待查':'仍需依出發日期確認');
      return '<button type="button" class="trip-route-card'+(active?' is-selected':'')+'" data-trip-route="'+h(rt.id)+'" aria-pressed="'+active+'">'+
        '<span class="trip-route-meta">'+(rt.kind==='economy'?'較省錢':'偏舒適')+' · '+(rt.requiresFlight?'含飛機':'未含飛機')+'</span>'+
        '<strong>'+h(rt.label)+'</strong><small>'+h(rt.brief)+'</small><b>'+h(quoted)+'</b>'+
        '<small>'+h(status)+'</small><span class="trip-route-action">'+(active?'目前使用此路線':'改用這條路線')+' →</span></button>';
    }).join('');
    const segments=t.selected.segments.map(x=>{
      const price=x.type==='unquoted'?'待查價':money(x.value);
      const info=x.type==='published'?'公開一般票價':x.type==='allowance'?'建議預留／非報價':'尚未取得票價';
      return '<div class="trip-route-segment"><span><b>'+h(x.label)+'</b><small>'+h(x.detail||'')+'</small>'+
        (x.source?'<a href="'+h(x.source)+'" target="_blank" rel="noopener noreferrer">交通來源及票價查詢</a>':'')+
        '</span><strong>'+h(price)+'</strong><em>'+info+'</em></div>';
    }).join('');
    const caution=[...(t.selected.limitations||[]),...(t.warning?[t.warning]:[])].slice(0,4).map(x=>'<li>'+h(x)+'</li>').join('');
    return '<section class="trip-analysis-paper trip-route-paper" aria-label="交通方式比較與分段費用">'+
      '<div class="trip-analysis-heading"><span class="kicker">CHOOSE YOUR ROUTE · 分段交通規劃</span>'+
      '<h3>從'+h(t.originName||'你的城市')+'出發，怎麼去比較適合？</h3>'+
      '<p>依出發地、目的地與旅行風格選擇可行路線。切換後會同時更新交通預算、潛水支數與逐日行程；一般票價不代表你選的日期有空位。</p></div>'+
      '<div class="trip-route-choices">'+cards+'</div>'+
      '<div class="trip-route-selected"><h4>目前路線：'+h(t.selected.label)+'</h4>'+
      '<p>'+h(t.selected.brief)+'</p><div class="trip-route-segments">'+segments+'</div>'+
      (caution?'<ul class="trip-route-cautions">'+caution+'</ul>':'')+'</div>'+
      '<p class="trip-analysis-fineprint">票價來源與預留額度已逐項標示；國外來回機票會依目的地與旅行風格計入規劃總額，但不是指定日期的即時報價。國內高鐵不直達臺東，轉乘須核對班次。</p></section>';
  }
  function decorate(output,plan,candidates,selected,activeSection='days'){
    if(!output)return;
    const summary=output.querySelector('.planner-trip-summary');
    if(summary)summary.insertAdjacentHTML('afterend',compareStyles(plan,selected));
    const budget=output.querySelector('#tripBudgetOutput');
    if(budget){
      budget.insertAdjacentHTML('beforebegin',rationale(plan,selected)+routeComparison(plan,selected));
      budget.insertAdjacentHTML('afterend',expenses(plan,selected));
    }
    output.querySelector('.planner-trip-matches')?.remove();
    const stylebar=output.querySelector('.trip-style-tab-section');
    const itinerary=output.querySelector('.planner-trip-itinerary');
    const unknownPlace=output.querySelector('.planner-unknown-place');
    const rationaleCard=output.querySelector('.trip-analysis-rationale');
    const routeCard=output.querySelector('.trip-route-paper');
    const expenseCard=output.querySelector('[aria-label="每人費用分配與總額核對"]');
    if(!stylebar)return;
    const sections=['days','budget','transport'];
    const active=sections.includes(activeSection)?activeSection:'days';
    const nav=document.createElement('div');
    nav.className='trip-detail-navigation';
    const tabs=[['days','每日行程'],['budget','費用安排'],['transport','交通方案']];
    nav.innerHTML='<nav class="trip-detail-tabs" role="tablist" aria-label="選擇規劃內容">'+
      tabs.map(([id,label])=>'<button type="button" class="trip-detail-tab'+(active===id?' is-selected':'')+'" role="tab" id="trip-detail-tab-'+id+'" aria-selected="'+(active===id)+'" aria-controls="trip-detail-panel-'+id+'" tabindex="'+(active===id?'0':'-1')+'" data-trip-detail-tab="'+id+'">'+label+'</button>').join('')+'</nav>'+
      tabs.map(([id])=>'<section class="trip-detail-panel" id="trip-detail-panel-'+id+'" data-trip-detail-panel="'+id+'" role="tabpanel" aria-labelledby="trip-detail-tab-'+id+'" tabindex="0"'+(active===id?'':' hidden')+'></section>').join('');
    stylebar.after(nav);
    const dayPanel=nav.querySelector('[data-trip-detail-panel="days"]');
    const budgetPanel=nav.querySelector('[data-trip-detail-panel="budget"]');
    const transportPanel=nav.querySelector('[data-trip-detail-panel="transport"]');
    if(unknownPlace)dayPanel.prepend(unknownPlace);
    if(itinerary)dayPanel.append(itinerary);
    if(selected){
      // Derive a consistent, conservative safety review from the *same*
      // destination, price model and itinerary used by the visible plan.
      // Unknown flight times must remain "待確認", not a false safe result.
      const safetyReview=window.DiveTripSafety?.markup(plan,selected);
      if(safetyReview)dayPanel.insertAdjacentHTML('afterbegin',safetyReview);
      const safety=document.createElement('details');
      safety.className='trip-preflight-checklist';
      safety.innerHTML='<summary>行前檢查清單 · 打包、資格、交通與潛水安全</summary>'+
        '<ul><li>向當地潛店確認潛點深度、流況、天氣、現有證照與專項訓練要求。</li>'+
        '<li>逐段核實機票／船班／接駁時間、行李規則、取消條款及住宿空房。</li>'+
        '<li>確認潛水保險、裝備保養、氣瓶與潛水電腦設定；海洋生物目擊不保證。</li>'+
        '<li>最後出水後按潛水電腦及保守搭機緩衝安排，避免臨時加潛。</li>'+
        '<li>本頁費用含預留額度及未報價項目，正式訂購前務必逐項查價。</li></ul>';
      dayPanel.append(safety);
    }
    if(expenseCard)budgetPanel.append(expenseCard);
    // Monthly comparison is an advisory budget scenario, not observed vendor
    // prices. Show it only inside the detailed cost tab for a chosen dive spot.
    if(selected&&window.DiveSeasonality&&window.DivePriceResearch){
      const calendar=window.DiveSeasonality.markup(plan,selected,window.DivePriceResearch.estimate);
      if(calendar)budgetPanel.insertAdjacentHTML('beforeend',calendar);
    }
    // Budget relief appears only for a real chosen place with a shortfall.
    // Results use exactly the same pricing engine as the current estimate.
    if(selected&&window.DiveBudgetOptimizer){
      const optimizerHTML=window.DiveBudgetOptimizer.markup(plan,selected,window.DIVE_DESTINATIONS||[]);
      if(optimizerHTML)budgetPanel.insertAdjacentHTML('beforeend',optimizerHTML);
    }
    if(budget){
      const itemized=document.createElement('details');
      itemized.className='trip-budget-source-details';
      itemized.innerHTML='<summary>查看逐項費用與公開價目來源</summary>';
      itemized.append(budget);
      budgetPanel.append(itemized);
    }
    if(routeCard)transportPanel.append(routeCard);
    if(rationaleCard){
      const why=document.createElement('details');
      why.className='trip-detail-why';
      why.innerHTML='<summary>為什麼推薦這個潛區？還有哪些需要注意？</summary>';
      why.append(rationaleCard);
      transportPanel.append(why);
    }
  }
  window.DiveTripAdvisor=Object.freeze({examine,order,comparison,rationale,expenses,compareStyles,routeComparison,dayRows,decorate,divesPerDay,diveDaysAvailable});
})();