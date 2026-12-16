(async function qaRunner(){
'use strict';
const {chromium,webkit}=require('playwright-core');
const fs=require('node:fs');
const BASE='http://127.0.0.1:8765/';
const group=process.argv[2]||'all';
const assert=(v,m)=>{if(!v)throw Error(m)};
const sleep=n=>new Promise(r=>setTimeout(r,n));
const cases=[];
const test=(g,n,fn)=>cases.push({group:g,name:n,fn});
let browser,passed=0,failed=0;
async function context(options={}){
 const ctx=await browser.newContext({viewport:{width:1280,height:820},acceptDownloads:true,...options});
 const page=await ctx.newPage();
 const errors=[];
 page.on('pageerror',e=>errors.push(String(e.message||e)));

 await page.goto(BASE,{waitUntil:'load',timeout:25000});
 await page.waitForFunction(()=>!!(window.DivePlanner&&window.DivePriceResearch&&window.DiveTripSafety&&window.DiveJournalExport),null,{timeout:10000});
 return {ctx,page,errors};
}
const visible=async(p,s)=>p.locator(s).first().isVisible();
const count=async(p,s)=>p.locator(s).count();
const click=async(p,s)=>p.locator(s).first().click({timeout:12000});
const tripForm=async p=>{
 await click(p,'nav .nav-link[data-view="planner"]');
 await click(p,'[data-planner-mode="trip"]');
 await p.locator('#tripStart').fill('2027-07-10');
 await p.locator('#tripEnd').fill('2027-07-16');
 await p.locator('#tripBudget').fill('65000');
 await p.locator('#tripPeople').fill('2');
 await p.locator('#tripOrigin').selectOption('taipei');
 await p.locator('#tripCert').selectOption('aow');
 await p.locator('#tripStyle').selectOption('balanced');
 await click(p,'#tripPlanForm .planner-submit');
 await p.locator('#tripPlanOutput [data-trip-pick]').first().waitFor({state:'visible',timeout:15000});
 await click(p,'#tripPlanOutput [data-trip-pick]');
 await p.locator('#tripPlanOutput section.trip-safety-review').waitFor({state:'visible',timeout:10000});
};
async function downloadCheck(p,selector,checkType){
 const pending=p.waitForEvent('download',{timeout:20000});
 await click(p,selector);
 const download=await pending;
 const path=await download.path();
 const contents=fs.readFileSync(path);
 assert(contents.length>80,`${checkType} file empty`);
 if(checkType==='pdf')assert(contents.subarray(0,8).toString('latin1').startsWith('%PDF-'),`PDF magic invalid`);
 if(checkType==='word')assert(contents.subarray(0,4).toString('latin1')==='PK\u0003\u0004','DOCX missing ZIP header');
 if(checkType==='json')assert(JSON.parse(contents.toString('utf8')).app==='Dive Notes','JSON missing expected app');
 if(checkType==='csv')assert(contents.toString('utf8').includes('日期'),'CSV missing headers');
 return {file:download.suggestedFilename(),contents};
}
test('nav','Homepage, direct exploration, top navigation',async p=>{
 assert(await visible(p,'#view-home'),'homepage is not visible');
 assert(!(await visible(p,'#view-diary')),'diary unexpectedly visible');
 await click(p,'[data-home-explore]');
 assert(await visible(p,'#plannerExploreFlow'),'homepage Explore did not enter explore');
 assert(await visible(p,'#atlasZoneChooser'),'zone selector not visible');
 assert(!(await visible(p,'#plannerLanding')),'unexpected planning landing');
 await click(p,'[data-planner-scope="taiwan"]');
 assert((await count(p,'#atlasCards [data-atlas-open]'))===6,'Taiwan dive area count not 6');
 await click(p,'nav .nav-link[data-view="diary"]');
 assert(await visible(p,'#view-diary'),'diary nav failed');
 await click(p,'nav .nav-link[data-view="home"]');
 assert(await visible(p,'#view-home'),'home navigation failed');
 await click(p,'nav .nav-link[data-view="planner"]');
 assert(await visible(p,'#plannerLanding'),'planner nav landing failed');
});
test('nav','Mobile and iPad horizontal layout',async p=>{
 for(const width of [390,820]){
  await p.setViewportSize({width,height:1050});
  for(const which of ['home','diary','planner']){
   const nav=(await p.locator(".mobile-bottom-nav").isVisible()) ? `.mobile-bottom-nav [data-view="${which}"]` : `nav .nav-link[data-view="${which}"]`; await p.locator(nav).click();
   const dimensions=await p.evaluate(()=>({w:innerWidth,doc:document.documentElement.scrollWidth,body:document.body.scrollWidth}));
   assert(dimensions.doc<=dimensions.w+7,`${which} @${width}px horizontal overflow ${JSON.stringify(dimensions)}`);
  }
 }
});
test('nav','Diary and Travel are isolated even after scrolling to bottom',async p=>{
  for(const width of [390,820,1280]){
    await p.setViewportSize({width,height:900});
    const navName=width<=880?'.mobile-bottom-nav [data-view="diary"]':'nav .nav-link[data-view="diary"]';
    await click(p,navName);
    await p.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
    await sleep(120);
    const snapshot=await p.evaluate(()=>({
      current:document.querySelectorAll('main > .view.is-current-view').length,
      diaryHidden:document.querySelector('#view-diary').hidden,
      plannerHidden:document.querySelector('#view-planner').hidden,
      plannerInert:document.querySelector('#view-planner').inert,
      plannerDisplay:getComputedStyle(document.querySelector('#view-planner')).display,
      plannerHeight:document.querySelector('#view-planner').getBoundingClientRect().height,
      diaryVisible:getComputedStyle(document.querySelector('#view-diary')).display
    }));
    assert(snapshot.current===1&&snapshot.diaryHidden===false,'diary is not the only selected chapter @'+width);
    assert(snapshot.plannerHidden&&snapshot.plannerInert&&snapshot.plannerDisplay==='none'&&snapshot.plannerHeight===0,
      'scroll exposed planner chapter @'+width+': '+JSON.stringify(snapshot));
    assert(snapshot.diaryVisible!=='none','diary invisible @'+width);
    const toPlanner=width<=880?'.mobile-bottom-nav [data-view="planner"]':'nav .nav-link[data-view="planner"]';
    await click(p,toPlanner);
    assert(await visible(p,'#view-planner'),'manual planner navigation failed');
    assert(!(await visible(p,'#view-diary')),'diary appears within planner view');
  }
});
test('explore','Six Taiwan and forty-two overseas sites, filters, map',async p=>{
 await click(p,'[data-home-explore]');
 await click(p,'[data-planner-scope="taiwan"]');
 assert((await count(p,'#atlasCards [data-atlas-open]'))===6,'Taiwan cards !=6');
 await p.locator('#atlasSearch').fill('綠島');
 assert((await count(p,'#atlasCards [data-atlas-open]'))>=1,'Search by site failed');
 await click(p,'#atlasReset');
 assert((await count(p,'#atlasCards [data-atlas-open]'))===6,'Reset did not return 6 destinations');
 await p.locator('#atlasMonth').selectOption('7');
 await p.locator('#atlasCert').selectOption('aow');
 assert((await p.locator('#atlasCount').innerText()).includes('7 月'),'selected month not applied');
 await click(p,'#atlasCards [data-atlas-open]');
 assert(await visible(p,'#atlasDetailModal'),'site detail failed to open');
 await click(p,'#atlasDetailClose');
 assert(!(await visible(p,'#atlasDetailModal')),'detail failed close');
 await click(p,'[data-planner-back="zones"]');
 await click(p,'[data-planner-scope="abroad"]');
 assert((await count(p,'#atlasCards [data-atlas-open]'))===42,'Overseas cards !=42');
 assert((await count(p,'#atlasMapPins [data-atlas-open]'))>=1,'Map has no selectable pins');
});
test('explore','Taiwan geographic marker alignment and interactions',async p=>{
 await click(p,'[data-home-explore]');
 await click(p,'[data-planner-scope="taiwan"]');
 const pins=await p.locator('#atlasMapPins button').evaluateAll(els=>els.map(e=>({id:e.dataset.atlasOpen,x:parseFloat(e.style.left),y:parseFloat(e.style.top)})));
 assert(pins.length===6,'Taiwan marker count');
 const get=id=>pins.find(p=>p.id===id);
 assert(get('tw-penghu').x<get('tw-liuqiu').x,'Penghu must be west of Xiaoliuqiu');
 assert(get('tw-liuqiu').x<get('tw-kenting').x,'Xiaoliuqiu must be west of Kenting');
 assert(get('tw-longdong').y<get('tw-penghu').y,'Longdong must be north');
 assert(get('tw-green').y<get('tw-lanyu').y,'Green Island must be north of Lanyu');
 assert(get('tw-green').x>get('tw-kenting').x,'Green Island must be east of Kenting');
 assert(pins.every(p=>p.x>0&&p.x<100&&p.y>0&&p.y<100),'Pins outside map');
 for(const pin of pins){await click(p,'#atlasMapPins [data-atlas-open="'+pin.id+'"]');assert(await visible(p,'#atlasDetailModal'),'Map marker not interactive '+pin.id);await p.keyboard.press('Escape');if(await visible(p,'#atlasDetailModal'))await p.locator('#atlasDetailModal button').first().click();}
});
test('explore','Favorites and qualification controls',async p=>{
 await click(p,'[data-home-explore]');
 await click(p,'[data-planner-scope="taiwan"]');
 assert((await count(p,'[data-atlas-fav]'))>0,'No favorite buttons');
 await click(p,'#atlasCards [data-atlas-fav]');
 await click(p,'#atlasFavoritesToggle');
 assert((await count(p,'#atlasCards [data-atlas-open]'))>=1,'Favorites filter lost saved dive area');
 await click(p,'#atlasFavoritesToggle');
 await p.locator('#atlasQualified').check();
 await p.locator('#atlasQualified').uncheck();
 assert((await count(p,'#atlasCards [data-atlas-open]'))===6,'Qualifications toggles broke browse');
});

test('journal','AI preview, cancel, save, restore and failure protection',async p=>{
 const original='今天潛水時看見海龜從我身旁游過，我很開心。',polished='今天潛水時，海龜從我身旁游過，讓我感到十分開心。';
 let calls=0;
 await p.addInitScript(()=>{window.addEventListener('DOMContentLoaded',()=>{window.DIVE_DIARY_AI_ENDPOINT='https://ai.example.test/polish';});});
 await p.evaluate(()=>{window.DIVE_DIARY_AI_ENDPOINT='https://ai.example.test/polish';});
 await p.route('https://ai.example.test/polish',async route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type'}});
  const body=route.request().postDataJSON();calls++;
  assert(body.note===original&&Object.keys(body).length===1,'AI must receive only original note');
  assert(!JSON.stringify(body).includes('QA_PRIVATE_SITE'),'AI received other fields');
  await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({text:polished})});
 });
 await click(p,'.hero-actions [data-action="new"]');
 await p.locator('#logSite').fill('QA_PRIVATE_SITE');await p.locator('#logDate').fill('2026-12-10');
 await p.locator('#logNote').fill(original);
 await click(p,'#aiOpen');await click(p,'#aiGenerate');
 await p.locator('#aiPreviewArea').waitFor({state:'visible'});
 assert(await p.locator('#aiPreview').inputValue()===polished,'preview absent');
 assert(await p.locator('#logNote').inputValue()===original,'preview overwrote original');
 await click(p,'#aiDismiss');assert(await p.locator('#logNote').inputValue()===original,'cancel changed note');
 await click(p,'#aiOpen');await click(p,'#aiGenerate');await p.locator('#aiPreviewArea').waitFor({state:'visible'});
 await click(p,'#aiAdopt');await p.locator('#editorModal').waitFor({state:'hidden'});
 let saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('dive-notes-records-v1'))[0]);
 assert(saved.note===polished&&saved.noteOriginal===original&&saved.noteOptimized===polished,'both versions not saved');
 assert(await p.locator('#aiKey').count()===0,'Visitor must not enter a key');
 await p.reload();await click(p,'#logGrid [data-detail]');await click(p,'[data-note-switch="original"]');
 saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('dive-notes-records-v1'))[0]);
 assert(saved.note===original&&saved.noteOptimized===polished,'restore lost AI version');
 await click(p,'[data-note-switch="ai"]');assert((await p.locator('.detail-note').innerText())===polished,'switch failed');
 await click(p,'#detailContent [data-edit]');await click(p,'#aiRestoreOriginal');
 assert(await p.locator('#logNote').inputValue()===original,'editor restore failed');
 await p.unroute('https://ai.example.test/polish');
 await p.route('https://ai.example.test/polish',route=>route.request().method()==='OPTIONS'?route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type'}}):route.fulfill({status:429,headers:{'access-control-allow-origin':'*'},body:'{}'}));
 await click(p,'#aiOpen');await click(p,'#aiGenerate');
 await p.waitForFunction(()=>document.querySelector('#aiStatus').textContent.includes('額度'));
 assert(await p.locator('#logNote').inputValue()===original,'failure lost original');
 await click(p,'#saveBtn');await p.locator('#editorModal').waitFor({state:'hidden'});
 assert(calls===2,'unexpected AI requests');
 await click(p,'[data-view="home"]:visible');await click(p,'.hero-actions [data-action="new"]');
 assert(await p.locator('#noteOriginal').inputValue()===''&&await p.locator('#noteOptimized').inputValue()==='','New diary inherited previous versions');
 assert(!(await visible(p,'#aiVersionTools')),'New diary unexpectedly shows existing versions');
 await p.evaluate(()=>{window.DIVE_DIARY_AI_ENDPOINT='';});
 await p.locator('#logSite').fill('QA offline');await p.locator('#logNote').fill(original);
 await click(p,'#aiOpen');await click(p,'#aiGenerate');
 await p.waitForFunction(()=>document.querySelector('#aiStatus').textContent.includes('尚未啟用'));
 assert(await p.locator('#logNote').inputValue()===original,'unconfigured service changed note');
 await click(p,'#saveBtn');await p.locator('#editorModal').waitFor({state:'hidden'});
});

test('journal','Create, edit, search, sort, persisted record and delete',async p=>{
 await click(p,'.hero-actions [data-action="new"]');
 assert(await visible(p,'#editorModal'),'new log editor not open');
 await p.locator('#logSite').fill('綠島石朗');
 await p.locator('#logRegion').fill('台灣・綠島');
 await p.locator('#logDate').fill('2026-12-10');
 await p.locator('#logDepth').fill('18');
 await p.locator('#logDuration').fill('43');
 await p.locator('#logAirStart').fill('200');
 await p.locator('#logAirEnd').fill('220');
 await p.locator('#logNote').fill('海龜在珊瑚上方游過。');
 await click(p,'#saveBtn');
 assert(await visible(p,'#editorModal'),'invalid air pressure did not block save');
 await p.locator('#logAirEnd').fill('80');
 await p.locator('#animalOptions label').filter({has:p.locator('input[value="海龜"]')}).click();
 await click(p,'#saveBtn');
 assert(!(await visible(p,'#editorModal')),'form not closed after save');
 await click(p,'nav .nav-link[data-view="diary"]');
 assert((await count(p,'#logGrid .log-card'))===1,'Saved log absent');
 await p.locator('#searchInput').fill('不存在的名稱');
 assert((await count(p,'#logGrid .search-match'))===0&&await visible(p,'#clearSearch'),'no-match search broken');
 await p.locator('#searchInput').fill('海龜');
 assert((await count(p,'#logGrid .search-match'))===1,'search marine life broken');
 await p.locator('#sortSelect').selectOption('deep');
 await click(p,'#logGrid [data-detail]');
 assert(await visible(p,'#detailModal'),'detail popup absent');
 await click(p,'#detailContent [data-edit]');
 assert(await visible(p,'#editorModal'),'edit popup absent');
 await p.locator('#logNote').fill('編輯成功，海龜和小丑魚。');
 await click(p,'#saveBtn');
 assert((await p.locator('#logGrid .log-card-note').first().innerText()).includes('編輯成功'),'edited text not rendered');
 await p.reload({waitUntil:'load'});
 await click(p,'nav .nav-link[data-view="diary"]');
 await p.locator('#searchInput').fill('');
 assert((await count(p,'#logGrid .log-card'))===1,'saved log did not survive reload');
 await click(p,'#logGrid [data-delete]');
 assert(await visible(p,'#confirmModal'),'delete confirmation missing');
 await click(p,'#confirmCancel');
 assert((await count(p,'#logGrid .log-card'))===1,'cancel delete failed');
 await click(p,'#logGrid [data-delete]');
 await click(p,'#confirmDelete');
 assert((await count(p,'#logGrid .log-card'))===0,'delete did not remove entry');
});

test('journal','Search multiple records, both versions, bilingual keywords and touch IME',async p=>{
 const seed=[
 {id:'turtle',site:'小琉球花瓶岩',region:'台灣',date:'2026-12-14',type:'岸潛',animals:['海龜'],note:'水下好平靜',noteOriginal:'第一次看見海龜，十分緊張',noteOptimized:'水下好平靜',noteVersion:'ai'},
 {id:'shark',site:'綠島石朗',region:'台灣',date:'2026-12-13',type:'船潛',animals:['鯊魚'],note:'看到鯊魚'},
 {id:'english',site:'Dahab',region:'Egypt',date:'2026-12-12',type:'岸潛',animals:[],note:'I saw a sea turtle near the reef.'},
 {id:'coral',site:'墾丁',region:'台灣',date:'2026-12-11',type:'岸潛',animals:['珊瑚'],note:'今天只有珊瑚'}
 ];
 await p.evaluate(seed=>localStorage.setItem('dive-notes-records-v1',JSON.stringify(seed)),seed);
 await p.reload();
 assert((await count(p,'.header-actions [data-action="new"]'))===0,'Duplicate header button remains');
 assert(await visible(p,'.hero-actions [data-action="new"]'),'Home primary entry missing');
 await click(p,'nav .nav-link[data-view="diary"]');
 const search=p.locator('#searchInput'),cards=p.locator('#logGrid .log-card-title');
 const check=async(q,expected)=>{
   await search.fill(q);
   const got=await p.locator('#logGrid .search-match .log-card-title').allTextContents();
   assert(await cards.count()===4,'Search must preserve all records');
   assert(JSON.stringify((await cards.allTextContents()).slice(0,expected.length))===JSON.stringify(expected),'Matching records not first');
   assert(JSON.stringify(got)===JSON.stringify(expected),'Search '+q+': '+JSON.stringify(got));
 };
 await check('海龜',['小琉球花瓶岩','Dahab']);
 await click(p,'#logGrid .search-match [data-detail]');
 assert(await visible(p,'#detailModal'),'Clicking a result after typing did not open detail');
 await click(p,'#closeDetail');
 await check('海龟',['小琉球花瓶岩','Dahab']);
 await check('SEA TURTLE',['小琉球花瓶岩','Dahab']);
 await check('緊張',['小琉球花瓶岩']);
 await check('水下好平靜',['小琉球花瓶岩']);
 await check('綠島 鯊魚',['綠島石朗']);
 await check('2026.12.11',['墾丁']);
 await check('不存在',[]);
 assert(await visible(p,'#clearSearch'),'Empty result clear missing');
 await click(p,'#clearSearch');assert(await cards.count()===4,'Clear empty results failed');
 await p.setViewportSize({width:820,height:1050});
 await search.evaluate(el=>{el.value='海龜';el.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:'海龜'}));});
 assert(await p.locator('#logGrid .search-match').count()===2,'IME search did not update');
 assert((await p.locator('#countText').innerText()).includes('2／4'),'Search count wrong');
 await click(p,'#diarySearchForm button[type="submit"]');
 assert(await p.locator('#logGrid .search-match').count()===2&&await cards.count()===4,'Submit changed ranking');
 assert((await p.locator('#diaryResultsTitle').innerText())==='搜尋結果（符合優先）','Ranked heading missing');
 await click(p,'#diaryClearSearch');assert(await cards.count()===4,'Clear search failed');
 assert((await p.locator('#diaryResultsTitle').innerText())==='全部潛水紀錄','Clear heading wrong');
 assert(await visible(p,'#view-diary [data-action="new"]'),'Diary new-entry shortcut missing');
 assert(await p.evaluate(()=>JSON.parse(localStorage.getItem('dive-notes-records-v1')).length)===4,'Search mutated records');
});


test('journal','Mood multi-select, old data, draft, export and viewport bounds',async p=>{
 const legacy={id:'legacy-mood',site:'舊日誌',region:'台灣',date:'2026-12-10',type:'岸潛',animals:['海龜'],mood:'平靜',note:'舊心得'};
 await p.evaluate(r=>localStorage.setItem('dive-notes-records-v1',JSON.stringify([r])),legacy);
 await p.reload();
 await click(p,'nav .nav-link[data-view="diary"]');
 const search=p.locator('#searchInput');
 for(const width of [390,820,1024,1100,1280,1366]){
  await p.setViewportSize({width,height:900});
  await search.fill('海龜');
  await p.waitForTimeout(80);
  const bounds=await p.evaluate(()=>{
   const form=document.querySelector('#diarySearchForm'),card=document.querySelector('.diary-organize-card');
   const c=card.getBoundingClientRect(),r=form.getBoundingClientRect();
   return {w:innerWidth,doc:document.documentElement.scrollWidth,formRight:r.right,cardRight:c.right,buttons:[...form.querySelectorAll('button')].filter(b=>!b.hidden).map(b=>b.getBoundingClientRect().right)};
  });
  assert(bounds.doc<=width+2&&bounds.formRight<=bounds.cardRight+1&&bounds.buttons.every(x=>x<=bounds.formRight+1),'search overflow '+width+' '+JSON.stringify(bounds));
 }
 await click(p,'#diaryClearSearch');
 await click(p,'#logGrid [data-edit]');
 assert(await p.locator('#moodOptions input[value="平靜"]').isChecked(),'legacy mood lost');
 await click(p,'#moodOptions label:has(input[value="開心"])');
 await click(p,'#moodOptions label:has(input[value="驚喜"])');
 assert(await p.locator('#moodOptions input:checked').count()===3,'moods are not independent');
 await p.waitForTimeout(250);
 const colors=await p.locator('#moodOptions input:checked + span').evaluateAll(els=>els.map(el=>getComputedStyle(el).backgroundColor));
 assert(colors.length===3&&colors.every(c=>c==='rgb(52, 127, 139)'),'selected mood not visibly filled: '+JSON.stringify(colors));
 for(const width of [390,820,1024,1280]){
  await p.setViewportSize({width,height:900});await p.waitForTimeout(300);
  const b=await p.evaluate(()=>{const panel=document.querySelector('#editorModal .editor-panel');const r=panel.getBoundingClientRect();return {left:r.left,right:r.right,scroll:panel.scrollWidth,client:panel.clientWidth,doc:document.documentElement.scrollWidth,w:innerWidth};});
  assert(b.left>=-1&&b.right<=width+1&&b.scroll<=b.client+2&&b.doc<=width+2,'editor overflow '+width+' '+JSON.stringify(b));
 }
 await p.waitForTimeout(650);
 const draft=await p.evaluate(()=>JSON.parse(localStorage.getItem('dive-notes-editor-draft-v1:legacy-mood')));
 assert(draft.fields.mood==='驚喜、平靜、開心','draft lost selected moods');
 await click(p,'#saveBtn');
 const stored=await p.evaluate(()=>JSON.parse(localStorage.getItem('dive-notes-records-v1'))[0]);
 assert(JSON.stringify(stored.moods)===JSON.stringify(['驚喜','平靜','開心'])&&stored.mood==='驚喜、平靜、開心','saved moods incorrect');
 await p.reload();await p.locator('#searchInput').fill('開心');
 assert(await p.locator('#logGrid .search-match').count()===1,'secondary mood not searchable');
 await click(p,'#logGrid [data-detail]');
 assert((await p.locator('.detail-tags').innerText()).includes('驚喜、平靜、開心'),'detail missing moods');
 await click(p,'#detailContent [data-edit]');
 assert(await p.locator('#moodOptions input:checked').count()===3,'multi-mood reload lost selections');
 await click(p,'#moodOptions label:has(input[value="驚喜"])');
 assert(await p.locator('#moodOptions input:checked').count()===2,'cannot deselect');
 await click(p,'#saveBtn');
 await click(p,'#diaryClearSearch');
 await click(p,'#logGrid [data-detail]');
 const doc=await downloadCheck(p,'#detailContent [data-entry-export="word"]','word');
 assert(doc.contents.length>100,'mood document export failed');
});


test('journal','Save without AI even when service is offline or returns HTTP 502',async p=>{
 let calls=0;
 await p.route('**/polish',route=>{calls++;return route.fulfill({status:502,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({code:'GEMINI_REQUEST',upstreamStatus:400})});});
 await p.evaluate(()=>{window.DIVE_DIARY_AI_ENDPOINT='';});
 await click(p,'.hero-actions [data-action="new"]');
 await p.locator('#logSite').fill('直接儲存驗收');
 await p.locator('#logNote').fill('今天天氣很好 有一隻很大隻的海龜從我旁邊游過 非常開心');
 await click(p,'#moodOptions label:has(input[value="開心"])');
 await click(p,'#moodOptions label:has(input[value="驚喜"])');
 await click(p,'#saveBtn');
 await p.locator('#editorModal').waitFor({state:'hidden'});
 let saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('dive-notes-records-v1'))[0]);
 assert(saved.note.includes('非常開心')&&saved.moods.length===2&&!saved.noteOptimized&&calls===0,'direct save depended on AI');
 await p.reload();await click(p,'#logGrid [data-edit]');
 await p.evaluate(()=>{window.DIVE_DIARY_AI_ENDPOINT='https://ai.example.test/polish';});
 await click(p,'#aiOpen');await click(p,'#aiGenerate');
 await p.waitForFunction(()=>document.querySelector('#aiStatus').textContent.includes('HTTP 502'));
 assert((await p.locator('#logNote').inputValue())===saved.note,'failed optimization changed source');
 await click(p,'#saveBtn');
 await p.locator('#editorModal').waitFor({state:'hidden'});
 const after=await p.evaluate(()=>JSON.parse(localStorage.getItem('dive-notes-records-v1'))[0]);
 assert(after.note===saved.note&&after.moods.length===2,'failed optimization prevented save');
});


test('journal','Direct touch save, visible validation, pending AI and reload',async p=>{
 const touch=process.env.QA_TOUCH==='1';
 const press=async s=>{const el=p.locator(s).first();await el.scrollIntoViewIfNeeded();if(touch)await el.tap();else await el.click();};
 let postCalls=0;
 await p.route('**/polish',async route=>{
  if(route.request().method()==='OPTIONS')return route.fulfill({status:204,headers:{'access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS','access-control-allow-headers':'content-type'}});
  postCalls++;
  await new Promise(r=>setTimeout(r,3500));
  try{await route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify({text:'不應覆蓋已儲存原文'})});}catch{}
 });
 await press('.hero-actions [data-action="new"]');
 const original='今天天氣很好 有一隻很大隻的海龜從我旁邊游過 非常開心';
 await p.locator('#logNote').fill(original);
 await press('#saveBtn');
 assert((await p.locator('#diarySaveStatus').innerText()).includes('潛點名稱'),'missing field feedback absent');
 assert(await p.locator('#logNote').inputValue()===original,'invalid form lost draft');
 await p.locator('#logSite').fill('iPad 直接儲存驗收');
 await p.locator('#logDepth').fill('12.5');
 await press('#moodOptions label:has(input[value="開心"]) span');
 await press('#saveBtn');
 await p.locator('#editorModal').waitFor({state:'hidden'});
 let records=await p.evaluate(()=>JSON.parse(localStorage.getItem('dive-notes-records-v1')));
 assert(records.length===1&&records[0].note===original&&records[0].moods.includes('開心')&&!records[0].noteOptimized&&postCalls===0,'raw save not independent');
 await p.reload();
 await press('#logGrid [data-edit]');
 assert(await p.locator('#logNote').inputValue()===original,'reload lost source');
 await p.evaluate(()=>{window.DIVE_DIARY_AI_ENDPOINT='https://ai.example.test/polish';});
 await press('#aiOpen');await press('#aiGenerate');
 await p.waitForFunction(()=>document.querySelector('#aiStatus').textContent.includes('正在'));
 await press('#saveBtn');
 await p.locator('#editorModal').waitFor({state:'hidden'});
 records=await p.evaluate(()=>JSON.parse(localStorage.getItem('dive-notes-records-v1')));
 assert(records.length===1&&records[0].note===original&&!records[0].noteOptimized,'pending AI blocked or modified save');
});

test('journal','Draft autosave, restore, close and cancel confirmation',async p=>{
 await click(p,'.hero-actions [data-action="new"]');
 await p.locator('#logSite').fill('草稿潛點');
 await p.locator('#logNote').fill('尚未儲存的重要海底心得');
 await sleep(950);
 const stored=await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('editor-draft-v1:')));
 assert(stored.length>=1,'no draft was auto-persisted');
 const prompts=[];
 p.once('dialog',async d=>{prompts.push(d.message());await d.accept()});
 await click(p,'#closeEditor');
 assert(prompts.length===1,'close button bypassed unsaved warning');
 assert(!(await visible(p,'#editorModal')),'accepted close warning did not close');
 p.once('dialog',async d=>{prompts.push(d.message());await d.accept()});
 await click(p,'.hero-actions [data-action="new"]');
 assert((await p.locator('#logSite').inputValue())==='草稿潛點','draft site not restored');
 assert((await p.locator('#logNote').inputValue()).includes('重要海底心得'),'draft note not restored');
 p.once('dialog',async d=>{await d.dismiss()});
 await click(p,'#cancelEditor');
 assert(await visible(p,'#editorModal'),'dismissed close warning should leave editor open');
 p.once('dialog',async d=>{await d.accept()});
 await click(p,'#cancelEditor');
 assert(!(await visible(p,'#editorModal')),'accepted cancel did not close');
});
test('journal','Photo upload and human-readable exports PDF Word JSON CSV',async p=>{
 const tiny=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/hQAAAABJRU5ErkJggg==','base64');
 await click(p,'.hero-actions [data-action="new"]');
 await p.locator('#logSite').fill('測試照片潛點');
 await p.locator('#logDate').fill('2026-11-12');
 await p.locator('#logNote').fill('測試 PDF Word 和 JSON 匯出');
 await p.locator('#logPhoto').setInputFiles({name:'photo.png',mimeType:'image/png',buffer:tiny});
 await p.locator('#photoPreviewWrap').waitFor({state:'visible',timeout:12000});
 await click(p,'#saveBtn');
 await click(p,'nav .nav-link[data-view="diary"]');
 assert((await count(p,'#logGrid .log-card'))===1,'photo entry absent');
 const pdf=await downloadCheck(p,'#diaryPdfBtn','pdf');
 const word=await downloadCheck(p,'#diaryWordBtn','word');
 assert(word.contents.toString('utf8').includes('word/document.xml')||word.contents.toString('utf8').includes('我的潛水日誌'),'DOCX not formatted as document');
 await click(p,'.diary-advanced-backup summary');
 const json=await downloadCheck(p,'#exportBtn','json');
 assert(JSON.parse(json.contents.toString('utf8')).records.length===1,'backup not one log');
 await downloadCheck(p,'#csvBtn','csv');
});
test('journal','Export exactly one journal with PDF card button and PDF Word detail controls',async p=>{
  await click(p,'nav .nav-link[data-view="diary"]');
  const entries=[
    {id:'qa-single-1',date:'2026-12-12',site:'單篇石朗',region:'台灣',type:'岸潛',depth:16,duration:45,note:'只出現在第一篇的秘密內容 甲',animals:['海龜'],mood:'開心'},
    {id:'qa-single-2',date:'2026-12-11',site:'單篇龍洞',region:'台灣',type:'船潛',depth:12,duration:33,note:'只出現在第二篇的秘密內容 乙',animals:['海星'],mood:'平靜'}
  ];
  const backup=Buffer.from(JSON.stringify({app:'Dive Notes',records:entries}),'utf8');
  p.once('dialog',async d=>d.accept());
  await p.locator('#importFile').setInputFiles({name:'two-logs.json',mimeType:'application/json',buffer:backup});
  await p.waitForFunction(()=>document.querySelectorAll('#logGrid .log-card').length===2);
  const pdfCard=await downloadCheck(p,'#logGrid [data-entry-export="pdf"]','pdf');
  assert(pdfCard.file.includes('單篇石朗'),'PDF filename did not identify the selected journal');
  assert(pdfCard.file.includes('2026-12-12'),'PDF filename did not include journal date');
  await click(p,'#logGrid [data-detail]');
  assert(await visible(p,'#detailContent [data-entry-export="pdf"]'),'single PDF not available inside detail');
  assert(await visible(p,'#detailContent [data-entry-export="word"]'),'single Word not available inside detail');
  const word=await downloadCheck(p,'#detailContent [data-entry-export="word"]','word');
  const zipContent=word.contents.toString('utf8');
  assert(zipContent.includes('只出現在第一篇的秘密內容 甲'),'Word omitted selected journal');
  assert(!zipContent.includes('只出現在第二篇的秘密內容 乙'),'Word included a different journal');
  const pdf=await downloadCheck(p,'#detailContent [data-entry-export="pdf"]','pdf');
  assert(pdf.file.includes('單篇石朗'),'detail PDF filename incorrect');
  await click(p,'#closeDetail');
  assert(!(await visible(p,'#detailModal')),'detail did not close after download');
});
test('journal','JSON import, duplicate merge, invalid file rejection',async p=>{
 await click(p,'nav .nav-link[data-view="diary"]');
 const entry={id:'qa-unique-0001',date:'2026-12-07',site:'測試匯入綠島',region:'綠島',type:'岸潛',depth:12,duration:38,note:'重新匯入',animals:['海龜'],mood:'開心'};
 const body=Buffer.from(JSON.stringify({app:'Dive Notes',records:[entry]}),'utf8');
 p.once('dialog',async d=>{await d.accept()});
 await p.locator('#importFile').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:body});
 await p.waitForFunction(()=>document.querySelectorAll('#logGrid .log-card').length===1);
 p.once('dialog',async d=>{await d.accept()});
 await p.locator('#importFile').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:body});
 await sleep(250);
 assert((await count(p,'#logGrid .log-card'))===1,'same-ID import duplicated entries');
 await p.locator('#importFile').setInputFiles({name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{"broken":true}')});
 await sleep(300);
 assert((await count(p,'#logGrid .log-card'))===1,'malformed import should not replace data');
});
test('voice','Simulated speech recognition callback and finalized note',async(p)=>{
 assert(await visible(p,'#view-home'),'wrong starting view');
 await click(p,'.hero-actions [data-action="new"]');
 assert(await p.locator('#voiceBtn').isEnabled(),'voice mock not enabled');
 await click(p,'#voiceBtn');
 await p.waitForFunction(()=>document.querySelector('#logNote').value.includes('今天看見海龜'),null,{timeout:6500});
 await click(p,'#voiceBtn');
 await p.waitForFunction(()=>document.querySelector('#voiceBtn').getAttribute('aria-pressed')==='false',{timeout:6500});
 assert((await p.locator('#logNote').inputValue()).includes('今天看見海龜'),'final voice transcript missing');
});
test('trip','Trip recommendations, day cards, safety, month pricing and budgets',async p=>{
 await tripForm(p);
 assert((await count(p,'#tripPlanOutput .trip-day-item'))===7,'7 days not shown');
 assert(await visible(p,'#tripPlanOutput section.trip-safety-review'),'safety review missing');
 await click(p,'section.trip-safety-review summary');
 const text=await p.locator('section.trip-safety-review').innerText();
 assert(text.includes('證照')&&text.includes('搭機'),'safety rules did not cover qualifications and flying');
 await click(p,'[data-trip-detail-tab="budget"]');
 assert(await visible(p,'#trip-detail-panel-budget'),'budget tab failed');
 assert((await count(p,'.season-month'))===12,'12 seasonal months not shown');
 assert(await visible(p,'.trip-expense-rows'),'budget breakdown missing');
 await click(p,'[data-trip-detail-tab="transport"]');
 assert(await visible(p,'#trip-detail-panel-transport'),'transport tab failed');
 assert((await count(p,'[data-trip-route]'))>=1,'transport options absent');
 await click(p,'[data-trip-detail-tab="days"]');
 assert(await visible(p,'.planner-trip-itinerary'),'daily itinerary not visible');
});
test('trip','Saved trips survive reload; rename, PDF Word JSON backups',async p=>{
 await tripForm(p);
 await click(p,'#tripPlanOutput [data-trip-save]');
 await p.waitForFunction(()=>document.querySelectorAll('#tripSavedShelf [data-trip-resume]').length>=1,null,{timeout:7000});
 assert((await count(p,'#tripSavedShelf [data-trip-resume]'))===1,'trip not saved');
 await p.reload({waitUntil:'load'});
 await click(p,'nav .nav-link[data-view="planner"]');
 await click(p,'[data-planner-mode="trip"]');
 assert((await count(p,'#tripSavedShelf [data-trip-resume]'))===1,'trip not saved across reload');
 p.once('dialog',async d=>{await d.accept('QA 驗收旅程')});
 await click(p,'#tripSavedShelf [data-trip-rename]');
 assert((await p.locator('#tripSavedShelf').innerText()).includes('QA 驗收旅程'),'rename failed');
 await downloadCheck(p,'#tripSavedShelf [data-trip-export-pdf]','pdf');
 await downloadCheck(p,'#tripSavedShelf [data-trip-export-word]','word');
 await click(p,'#tripSavedShelf .trip-advanced-backup summary');
 const json=await downloadCheck(p,'#tripSavedShelf [data-trip-backup-export]','json');
 assert(JSON.parse(json.contents.toString('utf8')).trips.length===1,'trip backup missing trip');
 await click(p,'#tripSavedShelf [data-trip-resume]');
 assert(await visible(p,'section.trip-safety-review'),'resumed trip did not generate itinerary');
 await click(p,'#tripSavedShelf [data-trip-remove]');
 // auto dialog gets dismissed by default: ensure record remains
 assert((await count(p,'#tripSavedShelf [data-trip-resume]'))===1,'dismissed delete should preserve trip');
});
test('trip','Low budget, recommendations and no-certificate policy',async p=>{
 await click(p,'nav .nav-link[data-view="planner"]');
 await click(p,'[data-planner-mode="trip"]');
 await p.locator('#tripStart').fill('2027-04-03');
 await p.locator('#tripEnd').fill('2027-04-10');
 await p.locator('#tripBudget').fill('10000');
 await p.locator('#tripPeople').fill('1');
 await p.locator('input[name="tripScope"][value="abroad"]').check();
 await p.locator('#tripCert').selectOption('none');
 await click(p,'#tripPlanForm .planner-submit');
 assert((await count(p,'[data-trip-pick]'))>0,'recommendation absent on low budget');
 await click(p,'[data-trip-pick]');
 await click(p,'section.trip-safety-review summary');
 const safety=await p.locator('section.trip-safety-review').innerText();
 assert(safety.includes('未持有水肺證照'),'no-cert warning absent');
 const records=await p.evaluate(()=>{
  const plan=window.DivePlanner?.getState?.();
  return [...document.querySelectorAll('.trip-day-accordion summary strong')].map(x=>x.textContent);
 });
 assert(!records.some(x=>/潛水日 ·/.test(x)),'no-cert user received Fun Dive itinerary');
 await click(p,'[data-trip-detail-tab="budget"]');
 assert((await count(p,'.season-month'))===12,'season breakdown missing on overseas route');
 assert(await visible(p,'.trip-expense-rows'),'expense grid missing for low-budget route');
});
test('trip','Optimizer preview apply and undo recalculates itinerary',async p=>{
 await tripForm(p);
 await p.locator('#tripBudget').fill('5000');
 await click(p,'#tripPlanForm .planner-submit');
 await click(p,'#tripPlanOutput [data-trip-pick]');
 await click(p,'[data-trip-detail-tab="budget"]');
 const opts=await count(p,'#tripPlanOutput [data-budget-preview]');
 assert(opts>=1,'no optimizer option appears for clearly over-budget trip');
 await click(p,'#tripPlanOutput [data-budget-preview]');
 assert(await visible(p,'#tripPlanOutput [data-budget-apply]'),'optimizer preview missing apply action');
 await click(p,'#tripPlanOutput [data-budget-apply]');
 assert(await visible(p,'#tripPlanOutput [data-budget-undo]'),'optimizer apply did not provide undo');
 const applied=await p.locator('#tripPlanOutput').innerText();
 assert(applied.includes('已套用並重新計算'),'optimizer not recomputed');
 await click(p,'#tripPlanOutput [data-budget-undo]');
 assert((await p.locator('#tripPlanOutput').innerText()).includes('已還原'),'optimizer undo did not restore prior plan');
});
test('trip','Backup download deletion import and all-trip document exports',async p=>{
 await tripForm(p);
 await click(p,'#tripPlanOutput [data-trip-save]');
 assert((await count(p,'#tripSavedShelf [data-trip-resume]'))===1,'new trip not saved');
 await click(p,'#tripSavedShelf .trip-advanced-backup summary');
 const json=await downloadCheck(p,'#tripSavedShelf [data-trip-backup-export]','json');
 const payload=JSON.parse(json.contents.toString('utf8'));
 assert(payload.trips.length===1,'trip JSON lacks saved trip');
 p.once('dialog',async d=>{await d.accept()});
 await click(p,'#tripSavedShelf [data-trip-remove]');
 assert((await count(p,'#tripSavedShelf [data-trip-resume]'))===0,'delete did not remove saved trip');
 await p.locator('#tripBackupFile').setInputFiles({name:'trips.json',mimeType:'application/json',buffer:json.contents});
 await p.waitForFunction(()=>document.querySelectorAll('#tripSavedShelf [data-trip-resume]').length===1);
 await downloadCheck(p,'#tripSavedShelf [data-trip-export-all-pdf]','pdf');
 await downloadCheck(p,'#tripSavedShelf [data-trip-export-all-word]','word');
 await click(p,'#tripSavedShelf [data-trip-resume]');
 assert(await visible(p,'#tripPlanOutput section.trip-safety-review'),'imported trip could not be reopened');
});
test('edge','Policy invariants 48 destinations in page engines',async p=>{
 const result=await p.evaluate(()=>{
  const all=window.DIVE_DESTINATIONS,season=window.DiveSeasonality,safety=window.DiveTripSafety,price=window.DivePriceResearch;
  let errors=[],trials=0,adjusted=0;
  for(const d of all)for(const month of [1,4,7,10])for(const cert of ['none','ow','aow']){
   const start=`2027-${String(month).padStart(2,'0')}-04`;
   const plan={scope:d.country==='台灣'?'taiwan':'abroad',start,end:`2027-${String(month).padStart(2,'0')}-10`,
    month,days:7,people:2,budget:45000,style:'balanced',origin:'taipei',cert,interest:'all',equipment:'rent',pace:2,returnFlight:'yes',transportPref:'auto'};
   try{
    const estimate=price.estimate(plan,d),checks=safety.evaluate(plan,d);
    if(estimate.total!==estimate.list.reduce((sum,x)=>sum+x.value,0))errors.push(d.id+' bad ledger');
    if(cert==='none'&&checks.dives!==0)errors.push(d.id+' uncertified dives');
    if(!season.demandFor(d.id))errors.push(d.id+' no month model');
    if(season.comparison(plan,d,price.estimate).length!==12)errors.push(d.id+' non-annual view');
    adjusted+=estimate.list.filter(x=>x.seasonCategory).length;
    trials++;
   }catch(e){errors.push(d.id+String(e))}
  }
  return {destinations:all.length,trials,adjusted,errors:errors.slice(0,8)};
 });
 assert(result.destinations===48,'not 48 destinations');
 assert(result.trials===576,'policy trials incomplete');
 assert(result.errors.length===0,'policy errors: '+result.errors.join('; '));
});

test('final','Short notes block AI, dates reject future, samples never touch storage',async p=>{
 assert(!(await visible(p,'#sampleDiaries')),'Samples shown without consent');
 await click(p,'#sampleToggle');assert(await visible(p,'#sampleDiaries'),'Sample preview missing');
 assert(await count(p,'#sampleDiaries article')===2,'Sample count wrong');
 assert(await p.evaluate(()=>JSON.parse(localStorage.getItem('dive-notes-records-v1')||'[]').length===0),'Samples contaminated actual diary');
 await click(p,'#sampleToggle');assert(!(await visible(p,'#sampleDiaries')),'Cannot hide samples');
 assert((await p.locator('.footer-meta').innerText()).includes('V4.0.14'),'Incorrect version');
 let requests=0;await p.route('**/polish',async route=>{requests++;await route.abort();});
 await click(p,'.hero-actions [data-action="new"]');
 await p.locator('#logSite').fill('短文測試');
 await p.locator('#logNote').fill('浮潛');
 await click(p,'#aiOpen');await click(p,'#aiGenerate');
 assert((await p.locator('#aiStatus').innerText()).includes('心得太短'),'Sparse Chinese not blocked');
 await p.locator('#logNote').fill('snorkeling');await click(p,'#aiGenerate');
 assert((await p.locator('#aiStatus').innerText()).includes('心得太短'),'Sparse English not blocked');
 assert(requests===0,'Short diary reached external AI');
 await p.locator('#logDate').fill('2030-01-01');await click(p,'#saveBtn');
 assert(await visible(p,'#editorModal'),'Future diary saved');
 assert((await p.locator('#diarySaveStatus').innerText()).includes('未來'),'Missing date warning');
 const today=await p.evaluate(()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')});
 await p.locator('#logDate').fill(today);await p.locator('#logNote').fill('浮潛');
 await click(p,'#saveBtn');await p.locator('#editorModal').waitFor({state:'hidden'});
 assert(await p.evaluate(()=>JSON.parse(localStorage.getItem('dive-notes-records-v1'))[0].note==='浮潛'),'Short raw note failed save');
});
test('final','Trip form gutters, dates, budget wording, completed trip opens a real diary',async p=>{
 await click(p,'nav .nav-link[data-view="planner"]');
 await click(p,'[data-planner-mode="trip"]');
 for(const width of [390,820,1024,1280]){
  await p.setViewportSize({width,height:900});
  const b=await p.evaluate(()=>{
   const heading=document.querySelector('#view-planner'),form=document.querySelector('#tripPlanForm'),footer=document.querySelector('.footer');
   const r=form.getBoundingClientRect(),v=heading.getBoundingClientRect(),f=footer.getBoundingClientRect();
   return {width:innerWidth,doc:document.documentElement.scrollWidth,left:r.left,right:r.right,sectionLeft:v.left,sectionRight:v.right,footerLeft:f.left,footerRight:f.right,nested:heading.contains(form)&&document.querySelector('.site-shell').contains(footer)};
  });
  assert(b.nested&&b.left>=10&&b.right<=width-10&&Math.abs(b.left-b.sectionLeft)<=2&&Math.abs(b.right-b.sectionRight)<=2&&Math.abs(b.footerLeft-b.sectionLeft)<=2&&b.doc<=width+2,'Trip page gutters wrong '+JSON.stringify(b));
 }
 await p.locator('#tripStart').fill('2020-01-01');await p.locator('#tripEnd').fill('2020-01-05');await p.locator('#tripBudget').fill('1');
 await click(p,'#tripPlanForm .planner-submit');
 assert((await p.locator('#tripPlanError').innerText()).includes('不可早於今天'),'Past trip allowed');
 await p.locator('#tripStart').fill('2027-07-10');await p.locator('#tripEnd').fill('2027-07-16');
 await click(p,'#tripPlanForm .planner-submit');
 assert((await p.locator('#tripPlanOutput h2').first().innerText()).includes('預算不足'),'Low budget misleading');
 await p.locator('#tripBudget').fill('65000');await click(p,'#tripPlanForm .planner-submit');await click(p,'#tripPlanOutput [data-trip-pick]');
 await click(p,'#tripPlanOutput [data-trip-save]');
 await p.locator('#tripSavedShelf [data-trip-diary]').first().waitFor({state:'visible'});
 assert(await p.locator('#tripSavedShelf [data-trip-diary]').first().isEnabled(),'Trip diary action is disabled');
 const future=await p.evaluate(()=>{const item=window.DiveSavedTrips.load()[0],d=window.DIVE_DESTINATIONS.find(d=>d.id===item.selectedId),now=new Date();return {site:d.name,today:[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')};});
 await click(p,'#tripSavedShelf [data-trip-diary]');
 assert(await visible(p,'#view-diary')&&await visible(p,'#editorModal'),'Future trip diary did not open');
 assert(await p.locator('#logSite').inputValue()===future.site&&await p.locator('#logDate').inputValue()===future.today,'Future trip prefill wrong');
 assert(await p.locator('#logNote').inputValue()==='','Future trip fabricated diary experience');
 assert(await p.evaluate(()=>JSON.parse(localStorage.getItem('dive-notes-records-v1')||'[]').length===0),'Opening trip diary saved a record automatically');
 await click(p,'#closeEditor');await p.locator('#editorModal').waitFor({state:'hidden'});
 await click(p,'nav .nav-link[data-view="planner"]');await click(p,'[data-planner-mode="trip"]');
 const seed=await p.evaluate(()=>{
  const item=window.DiveSavedTrips.load()[0],d=window.DIVE_DESTINATIONS.find(d=>d.id===item.selectedId);
  const changed={...item,id:'qa-completed-trip',plan:{...item.plan,start:'2026-12-01',end:'2026-12-07',month:12}};
  const result=window.DiveSavedTrips.save(changed);return {ok:result.ok,site:d.name};
 });
 assert(seed.ok,'Could not create test trip');
 await p.reload();await click(p,'nav .nav-link[data-view="planner"]');await click(p,'[data-planner-mode="trip"]');
 await click(p,'[data-trip-diary="qa-completed-trip"]');
 assert(await visible(p,'#view-diary')&&await visible(p,'#editorModal'),'Trip diary did not open');
 assert(await p.locator('#logSite').inputValue()===seed.site&&await p.locator('#logDate').inputValue()==='2026-12-07','Trip prefill wrong');
 assert(await p.locator('#logNote').inputValue()==='','Trip fabricated diary experience');
 await p.locator('#logNote').fill('完成旅程，今天記下真實的潛水心得。');await click(p,'#saveBtn');await p.locator('#editorModal').waitFor({state:'hidden'});
 assert(await p.evaluate(()=>JSON.parse(localStorage.getItem('dive-notes-records-v1'))[0].date==='2026-12-07'),'Trip diary not saved');
});
test('final','Flight day rules follow selected route across price and safety engines',async p=>{
 const checks=await p.evaluate(()=>{
 const all=window.DIVE_DESTINATIONS,t=window.DiveTransportRoutes,a=window.DiveTripAdvisor,s=window.DiveTripSafety;
 const base={scope:'taiwan',start:'2027-07-10',end:'2027-07-16',month:7,days:7,people:1,budget:90000,style:'value',origin:'taipei',cert:'aow',interest:'all',equipment:'rent',pace:2,returnFlight:'unknown',transportPref:'auto'};
 const get=id=>all.find(d=>d.id===id);
 const cases=[{p:{...base,routeId:'train-shuttle-boat'},d:get('tw-liuqiu'),flight:false},{p:{...base,routeId:'rail-ferry'},d:get('tw-green'),flight:false},{p:{...base,routeId:'rail-air',returnFlight:'no'},d:get('tw-green'),flight:true},{p:{...base,routeId:'domestic-air'},d:get('tw-penghu'),flight:true},{p:{...base,scope:'abroad'},d:get('moalboal'),flight:true},{p:{...base,routeId:'rail-ferry',returnFlight:'yes'},d:get('tw-green'),flight:true}];
 return cases.map(({p,d,flight})=>({id:d.id,expected:flight,actual:t.needsFlight(p,d),safety:s.evaluate(p,d).flight,days:a.diveDaysAvailable(p,d),rest:a.dayRows(p,d).includes('飛行前休息日、海岸與文化探索')}));
 });
 assert(checks.every(x=>x.actual===x.expected&&x.safety===x.expected&&x.days===(x.expected?4:5)&&x.rest===x.expected),'Flight rules inconsistent '+JSON.stringify(checks));
});

async function launch(){
 if(group==='voice'){
  // Inject a deterministic mock: this verifies UI/recognizer callback wiring,
  // NOT the operating system mic or actual Safari speech service.
  const original=context;
  context=original;
 }
}
const opts={headless:true,args:['--no-sandbox']};
const executablePath=['/usr/bin/google-chrome','/usr/bin/google-chrome-stable','/opt/google/chrome/chrome','/usr/bin/chromium'].find(p=>fs.existsSync(p));
if(process.env.QA_BROWSER==='webkit')browser=await webkit.launch({headless:true});
else{if(!executablePath)throw Error('No preinstalled Chrome/Chromium available for functional QA');browser=await chromium.launch({...opts,executablePath});}
const selected=cases.filter(x=>(group==='all'||x.group===group)&&(!process.argv[3]||x.name.startsWith(process.argv[3])));
assert(selected.length>0,'unknown test group '+group);
try{
 for(const testCase of selected){
  const touch=process.env.QA_TOUCH==='1';
  const ctx=await browser.newContext({viewport:touch?{width:820,height:1180}:{width:1280,height:820},hasTouch:touch,isMobile:touch,acceptDownloads:true});
  const page=await ctx.newPage();
  const errs=[];
  page.on('pageerror',e=>errs.push(String(e.message||e)));
 
  if(testCase.group==='voice'){
   await page.addInitScript(()=>{
    window.SpeechRecognition=class{
     start(){setTimeout(()=>{this.onresult?.({results:[{isFinal:true,0:{transcript:'今天看見海龜'}}]})},150);}
     stop(){setTimeout(()=>this.onend?.(),20)}
     abort(){this.onend?.()}
    };
   });
  }
  try{
   await page.goto(BASE,{waitUntil:'load',timeout:25000});
   await page.waitForFunction(()=>!!(window.DivePlanner&&window.DivePriceResearch&&window.DiveTripSafety&&window.DiveJournalExport),null,{timeout:12000});
   await testCase.fn(page);
   assert(errs.length===0,'Uncaught browser exceptions: '+errs.join(' / '));
   passed++;console.log('PASS ['+testCase.group+'] '+testCase.name);
  }catch(e){
   failed++;console.error('FAIL ['+testCase.group+'] '+testCase.name+'\n'+(e.stack||e));
   try{await page.screenshot({path:'/tmp/dive-qa-'+testCase.group+'-'+failed+'.png',fullPage:true,timeout:5000})}catch{}
  }finally{await ctx.close()}
 }
}finally{await browser.close()}
const summary=`Dive Notes browser QA: ${passed} passed, ${failed} failed. Group=${group}`;
console.log(summary);
if(process.env.GITHUB_STEP_SUMMARY)fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY,`\n### ${group}: ${passed} passed / ${failed} failed\n`);
if(failed)process.exitCode=1;
})().catch(error=>{console.error(error);process.exitCode=1});
