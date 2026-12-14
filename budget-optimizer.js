(function budgetModule(){
 'use strict';
 const fmt=n=>'NT$ '+Math.round(Number(n)||0).toLocaleString('zh-TW');
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const count=q=>(q?.plannedDives||0)+(q?.provisionalDives||0);
 const dateAt=(start,days)=>{const time=Date.parse(String(start)+'T00:00:00Z');return Number.isFinite(time)?new Date(time+(days-1)*86400000).toISOString().slice(0,10):null};
 function summary(q){
   const sums={transport:0,stay:0,diving:0,food:0,other:0,reserve:0};
   for(const x of q.list){
     const n=x.label||'';
     const key=x.type==='reserve'?'reserve':/住宿/.test(n)?'stay':
       /Fun Dive|裝備租借|潛水活動/.test(n)?'diving':/餐飲/.test(n)?'food':
       /交通|機票|接駁|船票|渡輪|鐵路|高鐵|機車|公車/.test(n)?'transport':'other';
     sums[key]+=x.value;
   }
   return sums;
 }
 function quality(q){
   const published=q.list.filter(x=>x.type==='published').reduce((n,x)=>n+x.value,0);
   const allowance=q.list.filter(x=>x.type==='allowance').reduce((n,x)=>n+x.value,0);
   const unknown=q.list.filter(x=>x.type==='unquoted').length;
   return {published,allowance,unknown,
     sourceShare:published+allowance?Math.round(100*published/(published+allowance)):0};
 }
 function suggest(plan,selected,all){
   if(!plan||!selected||!window.DivePriceResearch)return {base:null,options:[],combo:null};
   const original={...plan,diveLimit:Number.isInteger(plan.diveLimit)?plan.diveLimit:null};
   const base=window.DivePriceResearch.estimate(original,selected),startDives=count(base);
   if(!(base.gap>0))return {base,options:[],combo:null};
   const items=[];
   function evalOne(id,kind,label,reason,next,target){
     const dest=target||selected,p={...next};
     if(p.scope!==original.scope||p.cert!==original.cert||p.people!==original.people||
        p.budget!==original.budget||p.month!==original.month||p.start!==original.start||
        p.days<1||p.days>31||p.end!==dateAt(p.start,p.days)||
        !dest.open?.includes(p.month)||dest.level>1&&p.cert!=='aow'||
        (dest.days||1)>p.days)return null;
     const q=window.DivePriceResearch.estimate(p,dest);
     if(!Number.isFinite(q.total)||q.total<0||q.total>=base.total)return null;
     const dives=count(q);
     if(startDives>0&&dives===0)return null;
     const savings=base.total-q.total,was=summary(base),now=summary(q),change={};
     for(const key of Object.keys(was))change[key]=was[key]-now[key];
     if(Object.values(change).reduce((x,y)=>x+y,0)!==savings)return null;
     const item={id,kind,label,reason,plan:p,targetId:dest.id,targetName:dest.name,
       oldTotal:base.total,total:q.total,save:savings,gap:q.gap,remaining:Math.max(0,p.budget-q.total),
       dives,beforeDives:startDives,days:p.days,beforeDays:original.days,
       delta:change,quality:quality(q),fitsPlan:q.gap===0};
     items.push(item);return item;
   }
   let shorter=null;
   // Compare one- and two-day reductions, not an unexpectedly drastic cut.
   for(const amount of [1,2]){
     const days=original.days-amount;
     if(days<3||days<(selected.days||1))continue;
     const x=evalOne('days-'+amount,'days',`縮短 ${amount} 天`,
       '住宿、餐飲、可能的潛水支數與裝備天數重新計算；來回交通不會自動打折。',
       {...original,days,end:dateAt(original.start,days)},selected);
     // If either fits, preserve as many trip days as possible; otherwise
     // show the more substantial saving while preserving a scuba opportunity.
     if(x&&(!shorter||(x.fitsPlan&&!shorter.fitsPlan)||
       (x.fitsPlan===shorter.fitsPlan&&(x.fitsPlan?
         amount<original.days-shorter.days:x.save>shorter.save))))shorter=x;
   }
   let fewer=null;
   if(startDives>=2&&original.cert!=='none'){
     for(const amount of [1,2,3,4]){
       const cap=Math.max(1,startDives-amount);
       const x=evalOne('dives-'+cap,'dives',`減少 Fun Dive（上限 ${cap} 支）`,
         '按潛水套裝與裝備租借的計價方式重算；少潛一支不保證節省整組船潛費。',
         {...original,diveLimit:cap},selected);
       // Keep at least half the user's original dive opportunities.
       if(x&&x.dives<startDives&&x.dives>=Math.ceil(startDives/2)&&
         (!fewer||(x.fitsPlan&&!fewer.fitsPlan)||
           (x.fitsPlan===fewer.fitsPlan&&(x.fitsPlan?
             x.dives>fewer.dives:x.save>fewer.save))))fewer=x;
     }
   }
   let alternative=null;let bestScore=-Infinity;
   for(const other of all||[]){
     if(!other||other.id===selected.id)continue;
     if((other.country==='台灣')!==(original.scope==='taiwan'))continue;
     if(!other.open?.includes(original.month)||other.level>1&&original.cert!=='aow'||(other.days||1)>original.days)continue;
     if(original.interest!=='all'&&!other.types?.includes(original.interest))continue;
     const common=(other.types||[]).filter(t=>selected.types?.includes(t)).length;
     if(!common)continue;
     const x=evalOne('place-'+other.id,'place',`更換為 ${other.name}`,
       `與原潛區有 ${common} 種共通的水下特色，並重新計算機票、接駁、住宿與潛水；生物目擊不保證。`,
       {...original,place:'',routeId:null},other);
     if(!x)continue;
     const score=(x.fitsPlan?10000:0)+common*180+x.quality.sourceShare*12+
       Math.min(x.save,base.gap)/100+(other.country===selected.country?70:0)-
       Math.max(0,startDives-x.dives)*60;
     if(score>bestScore){alternative=x;bestScore=score;}
   }
   let combo=null;
   if(shorter&&fewer&&!shorter.fitsPlan&&!fewer.fitsPlan){
     combo=evalOne('combo','combo','縮短天數＋減少潛水',
       '同時重新計算住宿晚數、潛水套裝、租裝備及餐飲；保留抵達、出境和搭機前休息安排。',
       {...original,days:shorter.days,end:dateAt(original.start,shorter.days),diveLimit:Math.min(fewer.dives,startDives-1)},selected);
     if(combo&&combo.dives>=startDives)combo=null;
   }
   return {base,options:[shorter,fewer,alternative].filter(Boolean),combo,baseQuality:quality(base)};
 }
 function optionCard(option,active){
   const tag={days:'縮短天數',dives:'調整潛水',place:'相似潛區',combo:'組合調整'}[option.kind];
   const statement=option.gap?`仍超支 ${fmt(option.gap)}`:`預留額度落在預算內（餘額 ${fmt(option.remaining)}）`;
   return `<button class="smart-budget-choice${active?' is-selected':''}" type="button" data-budget-preview="${esc(option.id)}" aria-pressed="${active}">
    <small>${esc(tag)}</small><strong>${esc(option.label)}</strong>
    <span>情境估算減少 ${fmt(option.save)}</span><span>${esc(statement)}</span>
    <small>${option.days} 天 · ${option.dives} 支 Fun Dive · ${option.quality.published?'含部分公開參考價目':'主要為預留額度，待查價'}</small>
    <em>${active?'正在查看這個方案':'查看差異 →'}</em></button>`;
 }
 function preview(option){
   const cats=[['交通（機票、接駁）','transport'],['住宿','stay'],['潛水／租裝備','diving'],['餐飲','food'],['其他／保險','other'],['備用金','reserve']];
   const rows=cats.filter(x=>option.delta[x[1]]!==0).map(([label,key])=>{
     const amount=option.delta[key];
     return `<div><span>${esc(label)}</span><strong>${amount>=0?'減少':'增加'} ${fmt(Math.abs(amount))}</strong></div>`;
   }).join('');
   const status=option.gap?`目前仍超支 ${fmt(option.gap)}。`:
     `目前預留合計在預算內，但不代表實際店家報價符合預算。`;
   return `<div class="smart-budget-preview" role="group" aria-label="新舊行程詳細比較">
      <h4>調整前後比較</h4><p>${esc(option.reason)}</p>
      <div class="smart-budget-amounts">
       <span><small>原規劃</small><strong>${fmt(option.oldTotal)}</strong></span>
       <span><small>調整後</small><strong>${fmt(option.total)}</strong></span>
       <span><small>預計節省</small><strong>${fmt(option.save)}</strong></span>
      </div>
      <p>目的地：${esc(option.targetName)}　｜　天數 ${option.beforeDays} → ${option.days}　｜　Fun Dive ${option.beforeDives} → ${option.dives} 支</p>
      <div class="smart-budget-delta">${rows}</div>
      <p class="smart-budget-status">${esc(status)}</p>
      <p class="smart-budget-disclaimer">規劃含情境預留，且可能有未報價費用。公開價目約占可計價非備用金項目的 ${option.quality.sourceShare}%；各項費用都不是指定日期的可訂價。潛水資格、船班、航班及保守搭機前 24 小時緩衝仍須確認。</p>
      <button type="button" class="smart-budget-apply" data-budget-apply="${esc(option.id)}">確認並套用，重新產生每日行程</button>
      <small>不會自動覆寫已儲存旅程；套用後仍需按「儲存這趟旅程」。</small>
    </div>`;
 }
 function markup(plan,d,all,activeId){
   const data=suggest(plan,d,all);
   if(!data.base||data.base.gap<=0)return '';
   const selected=data.options.find(x=>x.id===activeId)||
     (data.combo?.id===activeId?data.combo:null)||data.options[0]||data.combo||null;
   const head=`每人原規劃 ${fmt(data.base.total)}，預算 ${fmt(plan.budget)}，目前超支 ${fmt(data.base.gap)}。下列方案沿用原本的費用模型，不會虛構折扣或將未查價項目當作免費。`;
   return `<section class="smart-budget-panel" aria-labelledby="smartBudgetTitle">
      <div class="smart-budget-header"><small>SMART BUDGET · 只在超支時出現</small><h3 id="smartBudgetTitle">試試更適合預算的方案</h3><p>${esc(head)}</p></div>
      ${data.options.length?`<div class="smart-budget-options">${data.options.map(x=>optionCard(x,selected?.id===x.id)).join('')}</div>`:
         '<p>目前找不到符合相同月份、證照、潛水特色且能有效節省預留額度的方案。請自行調整目的地或預算，不會強行壓低估算。</p>'}
      ${data.combo?`<details class="smart-budget-combo"><summary>進階：同時縮短天數和減少潛水</summary>${optionCard(data.combo,selected?.id===data.combo.id)}</details>`:''}
      ${selected?preview(selected):''}
      </section>`;
 }
 window.DiveBudgetOptimizer=Object.freeze({suggest,markup,summary,quality});
})();