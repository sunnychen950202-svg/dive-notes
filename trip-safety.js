(function safetyModule(){
'use strict';
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const docs=Object.freeze({
 dan:'https://dan.org/health-medicine/health-resource/smart-guides/know-before-you-go-how-to-plan-your-dive-trip/tips-for-health-and-safety/',
 cdc:'https://www.cdc.gov/yellow-book/hcp/environmental-hazards-risks/scuba-diving-decompression-illness-and-other-dive-related-injuries.html'
});
function evaluate(plan,dest){
 if(!plan||!dest)return {items:[],issues:0,needsReview:0,dives:0,verified:false};
 const quote=window.DivePriceResearch?.estimate(plan,dest);
 const route=window.DiveTransportRoutes?.build(plan,dest);
 const count=(quote?.plannedDives||0)+(quote?.provisionalDives||0);
 const pace=Math.min(3,Math.max(1,Number(plan.pace)||2));
 const days=Math.max(1,Number(plan.days)||1);
 const hasFlight=plan.returnFlight!=='no'||!!route?.selected?.requiresFlight;
 const lastDiveDay=count?1+Math.ceil(count/pace):null;
 const items=[];
 const flag=(level,title,detail)=>items.push({level,title,detail});
 // Verified only against coarse catalog flags, not actual site depth / logged dives.
 if(!dest.open?.includes(Number(plan.month)))
  flag('issue','潛區營運月份不符','所選月份不在資料庫列出的主要可安排月份。請先確認潛店／船宿是否實際營運，勿僅因淡季較便宜就預訂。');
 else
  flag('note','營運月份初步符合','已對照潛區資料庫的可安排月份；出發當週的海象、能見度及實際營運仍需與業者確認。');
 if(plan.cert==='none'){
  flag(count?'issue':'note','未持有水肺證照',count?'系統不應安排持證 Fun Dive，請返回修正。':'目前沒有安排持證 Fun Dive。如要體驗潛水，仍需合格潛店另行評估健康、安全與費用。');
 }else if(plan.cert==='ow'&&dest.level>1){
  flag('issue','證照與潛區建議不符','此潛區建議進階經驗，OW 不應直接自動安排；請換適合 OW 的潛區或洽詢合格業者。');
 }else{
  flag('note','證照僅通過初步分類','已比對 OW／AOW 類別，但資料庫沒有每支潛水的實際最大深度及特殊課程資格；須由潛店另行確認。');
 }
 if(count>0){
  if(count>days*pace)flag('issue','潛水支數超出日程','預定支數大於每日上限可容納的數量，應重新安排。');
  else if(pace===3)flag('review','每日三支 Fun Dive 較密集','需確認潛水電腦、免減壓限制、氮負荷、表面休息時間、體力和天氣；不能保證當天能執行三支。');
  else flag('note','潛水支數初步符合每日上限',`目前安排 ${count} 支，設定最多每日 ${pace} 支；仍需潛店確定每支潛水剖面與適當休息時間。`);
 }else{
  flag('note','目前未安排持證 Fun Dive','可能因月份、資格、行程天數或預算而未安排。若要以潛水為旅程目標，請返回調整條件。');
 }
 if(hasFlight){
  if(!count)flag('note','沒有安排潛水後接續搭機','本次沒有排入 Fun Dive；如自行額外增加潛水，須重新確認實際最後出水時間。');
  else if(lastDiveDay>=days-1){
    flag('issue','飛行前緩衝可能不足',`最後潛水落在 DAY ${lastDiveDay}，返程日為 DAY ${days}，尚無法從日期層級保證保守的 24 小時緩衝；應移除或提前潛水。`);
  }else{
    flag('review','飛行前已留休息日，仍須確認時刻',`最後潛水預排在 DAY ${lastDiveDay}，返程日在 DAY ${days}。日曆行程保留至少一天不潛水，但沒有實際最後出水與每段航班時間，不能證明已滿足 24 小時。`);
  }
 }else if(count){
  flag('review','返程未安排搭機','若最後一天改成飛機、經高海拔山路或臨時轉機，仍須重新核對減壓風險與等待時間。');
 }
 if(dest.id==='silfra'&&count>0)flag('review','Silfra 乾式潛水專項條件','需確認乾式潛水衣訓練或潛店要求的實際經驗、裝備與入水條件；僅持 OW／AOW 不一定足夠。');
 if(days<Number(dest.days||0))flag('review','停留天數少於潛區建議',`目前 ${days} 天，但潛區資料建議至少 ${dest.days} 天。請確認遠距交通、報到、船班及休息緩衝是否足夠。`);
 if(route?.unavailable||!route?.selected)flag('issue','未能建立可靠交通路線','目前沒有足夠資料確認往返方式，不能視為已有可執行路線。');
 else{
  const unknown=(route.selected.segments||[]).some(s=>s.type==='unquoted');
  flag('review','交通轉乘時刻未確認',`目前選擇「${route.selected.label}」，${unknown?'部分路段仍待查價。':'已有部分一般交通價格。'} 尚無確定日期的航班／船班時刻、接駁時間或空位，因此不能保證轉乘可行。`);
  if(plan.returnFlight==='no'&&route.selected.requiresFlight)flag('review','交通方式與返程偏好不一致','雖選擇不搭機，路線仍包含飛機；已以搭機標準預留緩衝，但請重新選擇交通方式。');
 }
 if(quote?.gap>0)flag('review','費用超出每人預算',`初步預估超支 NT$ ${quote.gap.toLocaleString('zh-TW')}；應在預訂前調整方案，避免為壓縮預算而刪除安全緩衝。`);
 if(quote?.missing?.length)flag('review','仍有費用與可預訂性未確認',`有 ${quote.missing.length} 項待核實；季節價格是情境預留，不是即時價格或確定有船位。`);
 return {items,issues:items.filter(x=>x.level==='issue').length,
  needsReview:items.filter(x=>x.level==='review').length,
  dives:count,flight:hasFlight,lastDiveDay,verified:false};
}
function markup(plan,dest){
 if(!dest)return '';
 const result=evaluate(plan,dest);
 const head=result.issues?`有 ${result.issues} 項規劃問題需先修正`:`已完成初步檢查，尚需現場核實`;
 const rows=result.items.map(i=>
  `<li class="trip-safety-${i.level}"><strong>${i.level==='issue'?'需修正':i.level==='review'?'待確認':'初步檢查'}｜${e(i.title)}</strong><p>${e(i.detail)}</p></li>`).join('');
 return `<section class="trip-safety-review" aria-labelledby="tripSafetyTitle">
   <div class="trip-safety-head"><span class="kicker">DIVE TRIP SAFETY · 行程合理性檢查</span>
   <h3 id="tripSafetyTitle">行程安全與合理性</h3><p>${e(head)}。以下檢查只能辨識明顯衝突，不能替代合格潛店、潛水電腦或醫師的專業判斷。</p></div>
   <details class="trip-safety-details"${result.issues?' open':''}>
    <summary>查看 ${result.items.length} 項檢查結果（${result.issues} 項需修正、${result.needsReview} 項待確認）</summary>
    <ul class="trip-safety-list">${rows}</ul>
    <p>搭機前預留 24 小時是本站的保守規劃方式。DAN／CDC 對一般無減壓單次潛水與重複、多日潛水另有不同最低等待建議；減壓潛水可能需要更久。</p>
    <p>參考：<a href="${docs.dan}" target="_blank" rel="noopener noreferrer">DAN 潛旅安全指引</a> · <a href="${docs.cdc}" target="_blank" rel="noopener noreferrer">CDC 潛水與飛行風險</a></p>
   </details></section>`;
}
window.DiveTripSafety=Object.freeze({evaluate,markup,sources:docs});
})();