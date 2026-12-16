/* Dive Notes v1.3 – a static GitHub Pages-ready local-first prototype. */
(() => {
  'use strict';
  const STORAGE_KEY = 'dive-notes-records-v1';
  const ANIMAL_COVERS = Object.freeze({'小丑魚':'clownfish.webp','海龜':'turtle.webp','魟魚':'ray.webp','鯊魚':'shark.webp','珊瑚':'coral.webp','海葵':'anemone.webp','海星':'starfish.webp','獅子魚':'lionfish.webp','沙丁魚風暴':'sardines.webp','海蛞蝓':'nudibranch.webp','海豚':'dolphins.webp','熱帶魚':'tropical-fish.webp','其他':'tropical-fish.webp'});
  let records;
  let view = 'home';
  let selectedPhoto = null;
  let deleteTarget = null;
  let currentDetailId = null;
  let toastTimer = null;
  let voiceSession = null;
  let draftKey=null, draftBaseline='', draftTimer=null, draftDirty=false;
  let aiController=null, aiEpoch=0, aiSource='', aiPending=false, aiBefore='';

  const $ = (selector, base = document) => base.querySelector(selector);
  const $$ = (selector, base = document) => Array.from(base.querySelectorAll(selector));
  const icon = name => `<svg aria-hidden="true"><use href="#i-${name}"></use></svg>`;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dateLabel = value => { if(!/^\d{4}-\d{2}-\d{2}$/.test(String(value)))return String(value||''); const [y,m,d] = value.split('-'); return `${y}.${m}.${d}`; };
  const fmt = n => Number(n ?? 0).toLocaleString('zh-TW');
  const num = (value,min,max) => (value === '' || value == null || !Number.isFinite(Number(value))) ? null : Math.min(max,Math.max(min,Number(value)));
  const generateId = () => (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : 'log-'+Date.now()+'-'+Math.random().toString(36).slice(2);
  const todayLocal = () => {let d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
  const MOODS=['驚喜','平靜','開心','挑戰'];
  const normalizeMoods=value=>{
    const values=Array.isArray(value)?value:typeof value==='string'?value.split(/[、，,・·／/\s]+/):[];
    return MOODS.filter(m=>values.includes(m));
  };
  const getMoods=r=>normalizeMoods(Array.isArray(r.moods)?r.moods:r.mood);
  const moodText=r=>getMoods(r).join('、');
  const selectedMoods=()=>$$('#moodOptions input:checked').map(el=>el.value);
  function setMoods(value){
    const selected=normalizeMoods(value);
    $$('#moodOptions input').forEach(el=>el.checked=selected.includes(el.value));
  }
  records = loadRecords();

  function loadRecords() {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === null) return [];
      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) return [];
      const valid = parsed.filter(isRecord);
      const ownRecords = valid.filter(r => r.sample !== true);
      // Remove only old sample logs, leaving all actual user entries intact.
      if (ownRecords.length !== valid.length) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(ownRecords)); }
        catch (e) { console.warn('Could not persist sample cleanup:', e); }
      }
      return ownRecords.map(cleanRecord);
    } catch (e) {
      console.warn('Unable to access local storage:', e);
      return [];
    }
  }
  function isRecord(v) {return Boolean(v && typeof v === 'object' && typeof v.site==='string' && typeof v.date==='string' && /^\d{4}-\d{2}-\d{2}$/.test(v.date));}
  function cleanRecord(r) {
    const text = (v,max=3000) => String(v??'').slice(0,max);
    return {
      id:text(r.id||generateId(),100),
      date:text(r.date,10),site:text(r.site,80),region:text(r.region,80),
      type:['岸潛','船潛','夜潛','其他'].includes(r.type)?r.type:'其他',
      depth:num(r.depth,0,150),duration:num(r.duration,0,600),temp:num(r.temp,-5,45),
      visibility:num(r.visibility,0,100),airStart:num(r.airStart,0,400),airEnd:num(r.airEnd,0,400),
      moods:getMoods(r),mood:moodText(r),
      animals:Array.isArray(r.animals)?r.animals.filter(v=>typeof v==='string').slice(0,20).map(v=>text(v,30)):[],
      coverAnimal:typeof r.coverAnimal==='string' && r.animals?.includes(r.coverAnimal) && Object.prototype.hasOwnProperty.call(ANIMAL_COVERS,r.coverAnimal) ? r.coverAnimal : null,
      note:text(r.note),...window.DiveDiaryAI.versions(r),photo:typeof r.photo==='string' && /^data:image\/(?:jpeg|png|webp);base64,/.test(r.photo) && r.photo.length < 1200000?r.photo:null
    };
  }
  function saveRecords(next) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next)); records = next; renderAll(); return true; }
    catch(e) {console.error('Save failed:',e);toast('儲存空間不足或瀏覽器禁止寫入；請匯出備份或移除照片。');return false;}
  }
  const sortedRecords = () => [...records].sort((a,b) => b.date.localeCompare(a.date));
  // Choose randomly when saving, but persist the choice so covers stay stable on reload.
  const chooseCoverAnimal = animals => {
    const eligible = [...new Set(animals)].filter(name => Object.prototype.hasOwnProperty.call(ANIMAL_COVERS,name));
    return eligible.length ? eligible[Math.floor(Math.random()*eligible.length)] : null;
  };
  function findCoverAnimal(record) {
    if(record.coverAnimal && record.animals.includes(record.coverAnimal) && ANIMAL_COVERS[record.coverAnimal]) return record.coverAnimal;
    // Legacy log from V1.2: display one consistent cover without modifying user data.
    const eligible = record.animals.filter(name => Object.prototype.hasOwnProperty.call(ANIMAL_COVERS,name));
    if(!eligible.length) return null;
    const hash = Array.from(String(record.id)).reduce((sum,ch) => ((sum*31)+ch.charCodeAt(0))>>>0, 0);
    return eligible[hash%eligible.length];
  }
  function useCover(r) {
    if(r.photo) return `<img class="cover-user-photo" src="${r.photo}" alt="${esc(r.site)} 的個人上傳照片" loading="lazy">`;
    const animal=findCoverAnimal(r);
    return animal ? `<img class="watercolor-animal-cover" data-animal="${esc(animal)}" src="assets/animal-watercolors/${ANIMAL_COVERS[animal]}" alt="${esc(animal)}水彩插畫" loading="lazy" decoding="async">` : '';
  }

  function renderStats() {
    const data = records;
    const duration = data.reduce((s,r)=>s+(r.duration||0),0);
    const depth = data.length?Math.max(0,...data.map(r=>r.depth||0)):0;
    const sites = new Set(data.map(r=>r.site.trim()).filter(Boolean)).size;
    const items = [
      {symbol:'book',label:'我的潛水次數',value:data.length,unit:'次'},
      {symbol:'clock',label:'累積水下時間',value:fmt(duration),unit:'分鐘'},
      {symbol:'depth',label:'最深潛水紀錄',value:fmt(depth),unit:'m'},
      {symbol:'pin',label:'探索過的潛點',value:sites,unit:'個'}
    ];
    $('#statsGrid').innerHTML = items.map(i=>`<div class="stat-card"><span class="stat-icon">${icon(i.symbol)}</span><div><div class="stat-label">${i.label}</div><div class="stat-number">${i.value}<small>${i.unit}</small></div></div></div>`).join('');
  }
  function renderHomeSavedTrips(){
    const root=$('#homeSavedTrips');
    if(!root)return;
    const saved=window.DiveSavedTrips?.load?.()||[];
    const list=saved.slice(0,3);
    root.innerHTML=list.length
      ? '<div class="home-saved-count">目前保存 '+saved.length+' 份旅程</div>'+
        list.map(item=>'<article class="home-saved-card"><div class="home-saved-card-copy"><strong>'+esc(item.title)+'</strong>'+
          '<small>'+esc(item.plan.start)+' ～ '+esc(item.plan.end)+' · 每人預算 NT$ '+fmt(item.plan.budget)+'</small></div>'+
          '<button type="button" class="home-saved-continue" data-home-saved-trip="'+esc(item.id)+'" aria-label="繼續規劃 '+esc(item.title)+'">'+icon('arrow')+'<span>繼續</span></button></article>').join('')+
        '<button type="button" class="home-saved-all" data-open-saved-plans>查看全部已儲存旅程 '+icon('arrow')+'</button>'
      : '<p class="home-saved-empty">還沒有儲存的旅行規劃。完成一趟潛旅後按「儲存這趟旅程」，就能從首頁繼續安排。</p>'+
        '<button type="button" class="home-saved-all" data-open-saved-plans>開始規劃第一趟旅行 '+icon('arrow')+'</button>';
  }
  function renderHome() {
    const list = sortedRecords().slice(0,3);
    renderHomeSavedTrips();
    $('#homeLogs').innerHTML = list.length ? list.map(r=>`<article class="recent-card"><div class="recent-thumb">${useCover(r)}</div><div class="recent-info"><div class="recent-date">${esc(dateLabel(r.date))}</div><h3 class="recent-title">${esc(r.site)}</h3><div class="recent-meta"><span>${icon('pin')}${esc(r.region||'未填地區')}</span><span>${icon('depth')}${r.depth===null?'—':esc(r.depth)+'m'}</span></div></div><button type="button" class="circle-arrow" data-detail="${esc(r.id)}" aria-label="查看 ${esc(r.site)} 的日誌">${icon('arrow')}</button></article>`).join('') : `<div class="empty-state"><div class="empty-icon">${icon('book')}</div><h3>你的第一篇海洋日記，從這裡開始</h3><p>記錄一次潛水，讓故事有個可以回來的地方。</p><button type="button" class="btn btn-primary" data-action="new">${icon('plus')} 開始記錄</button></div>`;
  }
  // Search both saved text versions without altering any journal.
  const normalizeSearch = value => String(value??'').normalize('NFKC').toLowerCase()
    .replace(/[\u200b-\u200d\ufeff]/g,'').replace(/龟/g,'龜').replace(/鱼/g,'魚').replace(/鲨/g,'鯊').replace(/绿/g,'綠').replace(/岛/g,'島').replace(/潜/g,'潛').replace(/湾/g,'灣').replace(/热/g,'熱').replace(/丑/g,'丑').replace(/\s+/g,' ').trim();
  const searchAliases = [
    ['海龜','sea turtle','sea turtles','turtle','turtles'],
    ['小丑魚','clownfish','clown fish'],['鯊魚','shark','sharks'],['珊瑚','coral','corals'],
    ['魟魚','stingray','stingrays','manta ray','manta rays'],['海葵','anemone','anemones'],
    ['海星','starfish','sea star'],['獅子魚','lionfish'],['沙丁魚','sardine','sardines'],
    ['海蛞蝓','nudibranch','nudibranchs'],['海豚','dolphin','dolphins'],['熱帶魚','tropical fish'],
    ['小琉球','xiaoliuqiu','liu qiu','liuqiu'],['綠島','green island'],['蘭嶼','orchid island'],
    ['台灣','臺灣','taiwan'],['岸潛','shore dive','shore diving'],['船潛','boat dive','boat diving'],['夜潛','night dive','night diving']
  ];
  function recordMatches(r,query){
    if(!query)return true;
    const fields=[r.site,r.region,r.note,r.noteOriginal,r.noteOptimized,...getMoods(r),r.type,r.date,dateLabel(r.date),...(r.animals||[])].map(normalizeSearch);
    // Search a full phrase first, then require every whitespace-separated term.
    const terms=query.split(/\s+/).filter(Boolean);
    const matches=term=>fields.some(field=>field.includes(term))||searchAliases.some(group=>group.includes(term)&&group.some(alias=>fields.some(field=>{
      if(/^[a-z ]+$/.test(alias)){const words=field.split(/[^a-z]+/).filter(Boolean);return alias.includes(' ')?(' '+words.join(' ')+' ').includes(' '+alias+' '):words.includes(alias);}
      return field.includes(alias);
    })));
    return matches(query)||terms.every(matches);
  }
  let lastRenderedQuery=null;
  function syncDiarySearch(){
    if(normalizeSearch($('#searchInput')?.value)!==lastRenderedQuery)renderDiary();
  }
  function clearDiarySearch(){
    $('#searchInput').value='';renderDiary();
  }
  function renderDiary() {
    const query=normalizeSearch($('#searchInput')?.value);
    lastRenderedQuery=query;
    const sort = $('#sortSelect')?.value || 'newest';
    const list=[...records];
    $('#diaryResultsTitle').textContent=query?'搜尋結果（符合優先）':'全部潛水紀錄';
    $('#diaryClearSearch').hidden=!query;
    list.sort((a,b)=>sort==='deep'?(b.depth??-1)-(a.depth??-1):sort==='oldest'?a.date.localeCompare(b.date):b.date.localeCompare(a.date));
    const matched=query?list.filter(r=>recordMatches(r,query)):list;
    const others=query?list.filter(r=>!recordMatches(r,query)):[];
    $('#countText').textContent = query ? `搜尋結果：${matched.length}／${records.length} 篇` : `所有日誌 · ${records.length} 篇`;
    const card=(r,isMatch=false)=>`<article class="log-card${isMatch?' search-match':''}"><div class="log-cover">${useCover(r)}<span class="log-cover-badge">${esc(r.type)}</span><span class="log-cover-date">${esc(dateLabel(r.date))}</span></div><div class="log-card-body"><h3 class="log-card-title">${esc(r.site)}</h3><div class="log-card-place">${icon('pin')}${esc(r.region||'未填地區')}</div><p class="log-card-note">${esc(r.note||'還沒有寫下心得，點擊編輯為這次潛水留下一點回憶。')}</p><div class="log-measures"><div class="log-measure">${icon('depth')}${r.depth===null?'—':esc(r.depth)+' m'}</div><div class="log-measure">${icon('clock')}${r.duration===null?'—':esc(r.duration)+' 分'}</div><div class="log-measure">${icon('heart')}${esc(moodText(r)||'未記錄')}</div></div></div><div class="log-card-foot"><span class="log-mood">${esc(r.animals.slice(0,3).join(' · ')||'一頁海洋回憶')}</span><div class="log-buttons"><button type="button" class="view-btn" data-detail="${esc(r.id)}">查看</button><button type="button" class="diary-single-pdf" data-entry-export="pdf" data-record-id="${esc(r.id)}" title="只下載這篇 PDF" aria-label="下載 ${esc(r.site)} 這篇日誌的 PDF">PDF</button><button type="button" class="small-icon-btn" data-edit="${esc(r.id)}" title="編輯" aria-label="編輯 ${esc(r.site)}">${icon('pencil')}</button><button type="button" class="small-icon-btn delete" data-delete="${esc(r.id)}" title="刪除" aria-label="刪除 ${esc(r.site)}">${icon('trash')}</button></div></div></article>`;
    const empty=`<div class="empty-state"><div class="empty-icon">${icon('search')}</div><h3>${query?'找不到符合的日誌':'還沒有潛水紀錄'}</h3><p>${query?'試試其他地點、海洋生物或心得關鍵字。':'按下新增日誌，寫下你在水下的第一個故事。'}</p>${query?'<button type="button" class="btn btn-outline" id="clearSearch">清除搜尋</button>':''}</div>`;
    const otherHeading=others.length?`<div class="diary-other-heading"><h3>其他潛水紀錄</h3><span>${others.length} 篇</span></div>`:'';
    $('#logGrid').classList.toggle('is-searching',!!query);
    $('#logGrid').innerHTML=(matched.length?matched.map(r=>card(r,!!query)).join(''):empty)+otherHeading+others.map(r=>card(r)).join('');
    $('#clearSearch')?.addEventListener('click',clearDiarySearch);
  }
  function renderAll() {renderStats();renderHome();renderDiary();}
  function navigate(target) {
    if(!['home','diary','planner'].includes(target)) target='home';
    view=target;
    if(target==='home')renderHomeSavedTrips();
    if(target==='planner' && window.DivePlanner) window.DivePlanner.render();
    // Strict route isolation: inactive chapters cannot be reached by scrolling,
    // swiping, tabbing or screen-reader navigation. Only nav buttons change views.
    $$('.view').forEach(el => {
      const active=el.id===`view-${target}`;
      el.hidden=!active;
      el.inert=!active;
      el.setAttribute('aria-hidden',String(!active));
      el.classList.toggle('is-current-view',active);
    });
    $$('[data-view]').forEach(el=>{el.classList.toggle('is-active',el.dataset.view===target);if(el.classList.contains('nav-link')||el.closest('.mobile-bottom-nav')){if(el.dataset.view===target)el.setAttribute('aria-current','page');else el.removeAttribute('aria-current');}});
    if(location.hash!==`#${target}`) history.replaceState(null,'',`#${target}`);
    window.scrollTo({top:0,behavior:'auto'});
  }
  function showModal(el){el.hidden=false;document.body.classList.add('no-scroll');}
  function hideModal(el){el.hidden=true;if($$('.modal-backdrop:not([hidden]),.confirm-backdrop:not([hidden])').length===0)document.body.classList.remove('no-scroll');}
  function toast(text){const el=$('#toast');el.textContent=text;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),3600);}
  
  // Voice input works in supporting browsers; recording audio is never stored.
  const SpeechAPI = () => window.SpeechRecognition || window.webkitSpeechRecognition;
  function setVoiceState(active, message) {
    const button = $('#voiceBtn'), status = $('#voiceStatus');
    if (!button || !status) return;
    button.classList.toggle('is-listening', active);
    button.setAttribute('aria-pressed', String(active));
    button.textContent = active ? '■ 完成語音輸入' : '🎙 開始語音輸入';
    $('#voiceLang').disabled = active;
    if (message) status.textContent = message;
  }
  function stopSpeech(discard = false) {
    if (!voiceSession) return;
    const session = voiceSession;
    if (discard) {
      voiceSession = null;
      session.recognition.onresult = null;
      session.recognition.onend = null;
      session.recognition.onerror = null;
      try { session.recognition.abort(); } catch (_) {}
     setVoiceState(false, '已停止語音輸入。');
      return;
    }
    if (session.stopping) return;
    session.stopping = true;
    $('#voiceStatus').textContent = '正在完成辨識，請稍候確認文字…';
    try { session.recognition.stop(); }
    catch (e) { session.recognition.onend?.(); }
  }
  function toggleVoice() {
    if (voiceSession) { stopSpeech(); return; }
    const API = SpeechAPI();
    if (!API) {
     setVoiceState(false, '目前瀏覽器不支援內建語音辨識；可使用鍵盤上的麥克風口述輸入。');
      return;
    }
    const textarea = $('#logNote');
    const recognition = new API();
    const session = { recognition, base: textarea.value.trimEnd(), final: '', interim: '', stopping: false, error: null };
    recognition.lang = $('#voiceLang').value || 'zh-TW';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    const compose = words => session.base + (session.base && words ? '\n' : '') + words;
    recognition.onresult = event => {
      if (voiceSession !== session) return;
      const finalized = [], pending = [];
      for (let i = 0; i < event.results.length; i++) {
        const phrase = (event.results[i][0]?.transcript || '').trim();
        if (!phrase) continue;
        (event.results[i].isFinal ? finalized : pending).push(phrase);
      }
      session.final = finalized.join(' ').trim();
      session.interim = pending.join(' ').trim();
      textarea.value = compose([session.final, session.interim].filter(Boolean).join(' ')).slice(0, 3000);
      scheduleDraft();
      $('#voiceStatus').textContent = session.interim ? '正在辨識：' + session.interim.slice(-70) : '已轉寫到日記欄位，繼續說話即可。';
    };
    recognition.onerror = event => {
      if (voiceSession !== session) return;
      const message = ({
        'not-allowed':'麥克風權限未開啟，請允許瀏覽器使用麥克風。',
        'service-not-allowed':'此瀏覽器不允許語音辨識，請改用鍵盤語音輸入。',
        'no-speech':'沒有偵測到語音，可以重新按開始。',
        'audio-capture':'無法存取麥克風，請檢查裝置權限。',
        'network':'語音辨識服務連線異常，請稍後重試。'
      })[event.error] || '語音辨識已中斷，可重新開始。';
      session.error = message;
      $('#voiceStatus').textContent = message;
    };
    recognition.onend = () => {
      if (voiceSession !== session) return;
      textarea.value = compose(session.final).slice(0, 3000);
      scheduleDraft();
      voiceSession = null;
     setVoiceState(false, session.error || (session.final ? '辨識完成，文字已加入潛水日記；可以繼續編輯。' : '辨識結束，沒有新增文字。'));
    };
    try {
      recognition.start();
      voiceSession = session;
      setVoiceState(true, '正在聆聽…請開始說你的潛水故事。');
    } catch (e) {
      voiceSession = null;
     setVoiceState(false, '啟動失敗，請檢查麥克風權限或使用鍵盤語音輸入。');
    }
  }
  function setupVoice() {
    $('#voiceBtn').addEventListener('click', toggleVoice);
    $('#logNote').addEventListener('input', event => {
      if (event.isTrusted && voiceSession) {
        stopSpeech(true);
        $('#voiceStatus').textContent = '偵測到手動編輯，已停止聆聽以保留你的文字。';
      }
    });
    if (!SpeechAPI()) {
      $('#voiceBtn').disabled = true;
      $('#voiceStatus').textContent = '此瀏覽器暫不支援網頁語音辨識，可用鍵盤內建麥克風輸入繁中或英文。';
    }
  }
  // Drafts are separate from formally saved records. No network requests.
  const draftFieldNames=['date','site','region','type','depth','duration','temp','visibility','airStart','airEnd','note','noteOriginal','noteOptimized','noteVersion'];
  function draftFormSnapshot(){
    const form=$('#logForm'),fields={};
    for(const name of draftFieldNames)fields[name]=String(form.elements.namedItem(name)?.value??'');
    if(fields.noteOriginal&&fields.noteOptimized&&fields.note.trim()){
      if(fields.noteVersion==='ai')fields.noteOptimized=fields.note;
      else fields.noteOriginal=fields.note;
    }
    fields.mood=selectedMoods().join('、');
    fields.animals=Array.from(document.querySelectorAll('#animalOptions input:checked')).map(el=>el.value);
    return {fields,photo:selectedPhoto||null};
  }
  function draftSignature(){return JSON.stringify(draftFormSnapshot());}
  function draftStatus(text){const element=$('#diaryDraftStatus');if(element)element.textContent=text;}
  function flushDraft(){
    clearTimeout(draftTimer);draftTimer=null;
    if(!draftKey||$('#editorModal').hidden||!window.DiveDiaryDraft)return false;
    const current=draftFormSnapshot();
    draftDirty=JSON.stringify(current)!==draftBaseline;
    if(!draftDirty){window.DiveDiaryDraft.clear(draftKey);draftStatus('未變更內容；不需另存草稿。');return true;}
    const saved=window.DiveDiaryDraft.save(draftKey,current.fields,current.photo);
    draftStatus(!saved.ok?'無法自動暫存，請先正式儲存或釋出瀏覽器空間。':
      saved.omittedPhoto?'文字與欄位草稿已暫存；照片未能暫存，正式儲存前請重新加入。':
      '未完成內容已暫存在此裝置，正式儲存後會自動清除草稿。');
    return saved.ok;
  }
  function scheduleDraft(){
    if(!draftKey||$('#editorModal').hidden)return;
    draftDirty=draftSignature()!==draftBaseline;
    clearTimeout(draftTimer);
    if(!draftDirty){flushDraft();return;}
    draftStatus('有尚未正式儲存的內容，正在暫存……');
    draftTimer=setTimeout(flushDraft,420);
  }
  function restoreDraft(data){
    const form=$('#logForm'),fields=data.fields||{};
    for(const name of draftFieldNames){
      const el=form.elements.namedItem(name);
      if(el&&fields[name]!==undefined)el.value=fields[name];
    }
    setMoods(fields.mood);
    const animals=new Set(Array.isArray(fields.animals)?fields.animals:[]);
    document.querySelectorAll('#animalOptions input[type="checkbox"]').forEach(el=>el.checked=animals.has(el.value));
    selectedPhoto=data.photo||null;
    if(selectedPhoto)showPhoto(selectedPhoto);
    else{$('#photoPreviewWrap').hidden=true;$('#uploadLabel').textContent='點一下選擇水下照片';}
    $('#logPhoto').value='';
    refreshAIVersionControls();
    draftStatus(data.omittedPhoto?'已還原文字草稿；照片未能暫存，請重新加入。':'已還原上次未完成的草稿。');
  }
  function openEditor(id=null,prefill=null) {
    resetAIEditor();
    setSaveStatus('');
    stopSpeech(true);
    setVoiceState(false, SpeechAPI() ? '選擇繁體中文或 English，按麥克風後直接說出你的故事。' : '此瀏覽器不支援網頁語音辨識，可使用鍵盤的麥克風按鈕。');
     const f=$('#logForm');f.reset();$('#noteOriginal').value='';$('#noteOptimized').value='';$('#noteVersion').value='original';selectedPhoto=null;$('#logId').value='';$('#logDate').value=todayLocal();$('#logDate').max=todayLocal();$('#photoPreviewWrap').hidden=true;$('#uploadLabel').textContent='點一下選擇水下照片';$('#logPhoto').value='';
    if(id){const r=records.find(v=>v.id===id);if(!r){toast('找不到這篇日誌');return;}
      $('#logId').value=r.id;
      ['date','site','region','type','depth','duration','temp','visibility','airStart','airEnd','note','noteOriginal','noteOptimized','noteVersion'].forEach(k=>{const input=f.elements.namedItem(k); if(input)input.value=r[k]??'';});
      setMoods(getMoods(r));
      $$('#animalOptions input[type="checkbox"]').forEach(input=>input.checked=r.animals.includes(input.value));
      selectedPhoto=r.photo||null;if(selectedPhoto)showPhoto(selectedPhoto);
      $('#editorTitle').textContent='編輯潛水日誌';$('#saveBtn').innerHTML=icon('check')+' 更新這篇日記';
    } else {$('#editorTitle').textContent='記錄一次潛水';$('#saveBtn').innerHTML=icon('check')+' 儲存這篇日記';}
    if(prefill&&!id){$('#logDate').value=prefill.date;$('#logSite').value=prefill.site;$('#logRegion').value=prefill.region||'';}
    refreshAIVersionControls();
    showModal($('#editorModal'));$('#editorModal .editor-panel').scrollTop=0;
    clearTimeout(draftTimer);draftTimer=null;
    draftKey=id||(prefill?'trip-'+prefill.tripId:'new');draftBaseline=draftSignature();draftDirty=false;
    draftStatus('輸入後會自動暫存未完成內容（僅保存在此裝置）。');
    const previous=window.DiveDiaryDraft?.load(draftKey);
    if(previous){
      const payload={fields:previous.fields,photo:previous.photo};
      if(JSON.stringify(payload)!==draftBaseline||previous.omittedPhoto){
        if(confirm('找到上次尚未完成的潛水日誌草稿。是否還原？\n選「取消」會捨棄舊草稿，改用目前正式儲存的內容。')){
          restoreDraft(previous);
          draftDirty=draftSignature()!==draftBaseline;
        }else window.DiveDiaryDraft?.clear(draftKey);
      }else window.DiveDiaryDraft?.clear(draftKey);
    }
  }
  window.DiveOpenTripDiary=info=>{if(!info)return false;const today=todayLocal(),past=info.date&&info.date<=today;navigate('diary');openEditor(null,{...info,date:past?info.date:today,site:info.site||''});toast(past&&info.site?'已帶入旅程結束日期與潛區，請修改為實際下潛日期、地點及心得。':'請填寫實際下潛日期、地點及心得。');return true;};
  function closeEditor(force=false){
    stopSpeech(true);
    clearTimeout(draftTimer);draftTimer=null;
    if(force!==true&&draftKey&&draftSignature()!==draftBaseline){
      const protectedDraft=flushDraft();
      const message=protectedDraft
        ? '這篇日誌還有未正式儲存的修改。\n確定離開嗎？已暫存的草稿可在下次開啟時還原。'
        : '草稿暫存失敗（可能是瀏覽器儲存空間不足）。\n若現在離開，未儲存的文字可能遺失。確定仍要關閉嗎？';
      if(!confirm(message))return;
    }
    resetAIEditor();
    hideModal($('#editorModal'));
    draftKey=null;draftBaseline='';draftDirty=false;
  }
  function showPhoto(data){$('#photoPreview').src=data;$('#photoPreviewWrap').hidden=false;$('#uploadLabel').textContent='已選擇照片（可重新上傳）';}
  async function processImage(file){
    if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)){toast('照片請使用 JPG、PNG 或 WebP 格式');return;}
    if(file.size>20*1024*1024){toast('照片超過 20 MB，請先縮小後再上傳');return;}
    try{
      const source=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
      const image=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=source;});
      const max=960;const scale=Math.min(1,max/Math.max(image.naturalWidth,image.naturalHeight));
      const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      const ctx=canvas.getContext('2d');if(!ctx)throw Error('No canvas context');ctx.drawImage(image,0,0,canvas.width,canvas.height);
      let output=canvas.toDataURL('image/jpeg',.68);
      if(output.length>560000){const factor=.68;canvas.width=Math.max(1,Math.round(canvas.width*factor));canvas.height=Math.max(1,Math.round(canvas.height*factor));ctx.drawImage(image,0,0,canvas.width,canvas.height);output=canvas.toDataURL('image/jpeg',.55);}
      if(output.length>900000)throw Error('Image too large');
      selectedPhoto=output;showPhoto(output);scheduleDraft();toast('照片已縮小，將與日誌一起儲存');
    }catch(e){console.error(e);toast('照片處理失敗，請換一張照片');}
  }
  // Explicit save action, shared by the original and adopted AI version.
  // No native submit dispatch, network request or completed AI result is required.
  function setSaveStatus(message){
    const status=$('#diarySaveStatus');
    status.textContent=message;
    status.hidden=!message;
  }
  function saveProblem(message,field){
    setSaveStatus(message);toast(message);
    if(field){field.scrollIntoView({block:'center',behavior:'auto'});try{field.focus({preventScroll:true});}catch{field.focus();}}
    return false;
  }
  function validateDiary(){
    const date=$('#logDate'),site=$('#logSite');
    if(date.value>todayLocal())return saveProblem('潛水日誌不可使用未來日期。',date);
    if(!date.value||!/^(19|20)\d{2}-\d{2}-\d{2}$/.test(date.value)||!date.validity.valid)return saveProblem('請填寫正確的潛水日期。',date);
    if(!site.value.trim())return saveProblem('請填寫潛點名稱後再儲存。',site);
    for(const field of $$('#logForm input[type="number"]')){
      if(!field.validity.valid){const label=field.closest('label')?.querySelector('span')?.textContent||'數值';return saveProblem('請確認「'+label+'」的數值及允許範圍。',field);}
    }
    const airStart=num($('#logAirStart').value,0,400),airEnd=num($('#logAirEnd').value,0,400);
    if(airStart!==null&&airEnd!==null&&airEnd>airStart)return saveProblem('結束氣瓶壓力不可高於起始壓力，請檢查數值。',$('#logAirEnd'));
    return true;
  }
  function saveForm(e){
    e?.preventDefault();
    if($('#editorModal').hidden)return false;
    setSaveStatus('');
    if(voiceSession)return saveProblem('請先按「完成語音輸入」，確認轉寫內容後再儲存。',$('#voiceBtn'));
    if(!validateDiary())return false;
    if($('#noteOriginal').value&&$('#noteOptimized').value&&!$('#logNote').value.trim())return saveProblem('目前日誌保有兩個版本，請勿將使用中的心得清空；可還原另一版本。',$('#logNote'));
    const oldId=$('#logId').value;const original=records.find(r=>r.id===oldId);
    const site=$('#logSite').value.trim(),date=$('#logDate').value;
    const animals=$$('#animalOptions input:checked').map(x=>x.value);
    const sameSelection=original && animals.length===original.animals.length && animals.every(a=>original.animals.includes(a));
    const coverAnimal=sameSelection && original.coverAnimal && animals.includes(original.coverAnimal)
      ? original.coverAnimal : chooseCoverAnimal(animals);
    const r=cleanRecord({id:original?.id||generateId(),date,site,region:$('#logRegion').value.trim(),type:$('#logType').value,
      depth:$('#logDepth').value,duration:$('#logDuration').value,temp:$('#logTemp').value,visibility:$('#logVisibility').value,
      airStart:$('#logAirStart').value,airEnd:$('#logAirEnd').value,moods:selectedMoods(),
      animals,coverAnimal,note:$('#logNote').value,...window.DiveDiaryAI.versions(draftFormSnapshot().fields),photo:selectedPhoto});
    let next;if(original)next=records.map(v=>v.id===original.id?r:v);else next=[r,...records];
    if(!saveRecords(next))return saveProblem('無法寫入裝置儲存空間。原文仍保留，請先備份或移除過大的照片後重試。');
    resetAIEditor();clearTimeout(draftTimer);draftTimer=null;window.DiveDiaryDraft?.clear(draftKey);
    closeEditor(true);navigate('diary');toast(original?'日誌更新完成，回憶已珍藏。':'成功儲存！新的一頁海洋故事完成了。');
    return true;
  }
  function resetAIEditor(){
    aiEpoch++;aiController?.abort();aiController=null;aiPending=false;aiSource='';aiBefore='';
    $('#aiPanel').hidden=true;$('#aiPreviewArea').hidden=true;$('#aiPreview').value='';
    $('#aiStatus').textContent='';$('#aiGenerate').disabled=false;$('#aiAdopt').disabled=false;
  }
  function refreshAIVersionControls(){
    const has=!!($('#noteOriginal').value.trim()&&$('#noteOptimized').value.trim());
    $('#aiVersionTools').hidden=!has;
    const active=$('#noteVersion').value==='ai';
    $('#aiVersionLabel').textContent=active?'目前使用：AI 優化版':'目前使用：原文';
    $('#aiRestoreOriginal').disabled=!active;$('#aiRestoreOptimized').disabled=active;
    $('#saveBtn').innerHTML=icon('check')+(has?' 儲存目前版本':' 儲存原文');
  }
  function switchEditorVersion(version){
    if(aiPending)return;
    const fields=draftFormSnapshot().fields,target=version==='ai'?fields.noteOptimized:fields.noteOriginal;
    if(!target?.trim())return;
    $('#noteOriginal').value=fields.noteOriginal;$('#noteOptimized').value=fields.noteOptimized;
    $('#noteVersion').value=version;$('#logNote').value=target;
    resetAIEditor();refreshAIVersionControls();scheduleDraft();
  }
  function openAIPanel(){
    if(voiceSession){toast('請先完成語音輸入。');return;}
    if(!$('#logNote').value.trim()){toast('請先寫下或說出潛水心得。');$('#logNote').focus();return;}
    $('#aiPanel').hidden=false;
    $('#aiStatus').textContent=window.DiveDiaryAI.configured()?'請確認心得可傳送至 AI 服務。':'AI 服務尚未啟用，你仍可儲存原文。';
    $('#aiPanel').scrollIntoView({block:'nearest',behavior:'smooth'});
  }
  async function generateAI(){
    if(aiPending||voiceSession)return;
    const source=$('#noteOriginal').value.trim()&&$('#noteOptimized').value.trim()&&$('#noteVersion').value==='ai'?$('#noteOriginal').value:$('#logNote').value;
    if(!source.trim()){toast('請先輸入心得。');return;}
    if(!window.DiveDiaryAI.enoughDetail(source)){$('#aiPreviewArea').hidden=true;$('#aiStatus').textContent='心得太短，請再多寫一點（中文約 15 字或英文 8 個單字），或直接儲存原文。';return;}
    const before=$('#logNote').value,epoch=++aiEpoch,controller=new AbortController();
    aiController=controller;aiPending=true;
    $('#aiGenerate').disabled=true;$('#aiAdopt').disabled=true;$('#aiPreviewArea').hidden=true;
    $('#aiStatus').textContent='AI 正在潤飾文字……原文仍保留。';
    const timer=setTimeout(()=>controller.abort(),45000);
    try{
      const result=await window.DiveDiaryAI.polish(source,controller.signal);
      if(epoch!==aiEpoch||$('#editorModal').hidden)return;
      if($('#logNote').value!==before||voiceSession){$('#aiStatus').textContent='心得已修改，請重新生成。';return;}
      aiSource=source;aiBefore=before;
      $('#aiOriginalPreview').textContent=source;$('#aiPreview').value=result;
      $('#aiPreviewArea').hidden=false;$('#aiStatus').textContent=result.trim()===source.trim()?'這次 AI 未改動原文；可點重新生成，或手動調整後再採用。':'請核對事實，可直接修改優化版再採用。';
    }catch(e){if(epoch===aiEpoch)$('#aiStatus').textContent=e.name==='AbortError'?'AI 請求已取消或逾時；原文未變更。':e.message;}
    finally{clearTimeout(timer);if(epoch===aiEpoch){aiPending=false;aiController=null;$('#aiGenerate').disabled=false;$('#aiAdopt').disabled=false;}}
  }
  function adoptAI(){
    const value=$('#aiPreview').value.trim();
    if(aiPending||voiceSession||!aiSource.trim()||!value||value.length>3000){toast('請先完成優化並確認文字。');return;}
    if($('#logNote').value!==aiBefore){toast('心得已變更，請重新生成。');return;}
    if(!validateDiary())return;
    $('#noteOriginal').value=aiSource;$('#noteOptimized').value=value;
    $('#noteVersion').value='ai';$('#logNote').value=value;
    $('#aiPanel').hidden=true;refreshAIVersionControls();scheduleDraft();
    saveForm();
  }
  function switchSavedVersion(id,version){
    const record=records.find(r=>r.id===id);
    if(!record||!record.noteOriginal||!record.noteOptimized)return;
    const value=version==='ai'?record.noteOptimized:record.noteOriginal;
    if(saveRecords(records.map(r=>r.id===id?{...r,note:value,noteVersion:version}:r))){
      showDetail(id);toast(version==='ai'?'已切換至 AI 優化版。':'已還原原文，AI 優化版仍保留。');
    }
  }
  function organizeNote(){
    const site=$('#logSite').value.trim()||'今天的潛點';const moods=selectedMoods();
    const animals=$$('#animalOptions input:checked').map(el=>el.value);const depth=$('#logDepth').value;
    const note=$('#logNote');const given=note.value.trim();
    if(given && !confirm('目前已有心得文字，是否改寫成一段整理後的日記草稿？'))return;
    const head=`今天來到${site}，展開了一次潛水旅程。${moods.length?`這次的心情是${moods.join('、')}。`:''}`;
    const part1=depth?`這次最大深度約 ${depth} 公尺。`:'';
    const part2=animals.length?`在水下看見了${animals.join('、')}，留下了難忘的畫面。`:'';
    note.value=[head,part1,part2,given?`我想記住的是：${given}`:'每一次潛入海中，都有新的發現等待被記錄。'].filter(Boolean).join('\n\n');
    scheduleDraft();
    toast('已產生本地文字草稿，可自由修改；此功能尚未串接 AI。');
  }
  function showDetail(id){
    const r=records.find(v=>v.id===id);if(!r)return;currentDetailId=id;
    const detail=(label,val)=>`<div class="detail-data"><span>${label}</span><strong>${esc(val)}</strong></div>`;
    $('#detailContent').innerHTML=`<div class="detail-cover">${useCover(r)}<button type="button" class="icon-btn detail-close" id="closeDetail" aria-label="關閉詳細內容">${icon('close')}</button></div><div class="detail-main"><span class="kicker">MY DIVE JOURNAL</span><h2 id="detailTitle" class="detail-title">${esc(r.site)}</h2><div class="detail-region">${icon('pin')}${esc(r.region||'未填地區')} · ${esc(dateLabel(r.date))} · ${esc(r.type)}</div><div class="detail-grid">${detail('最大深度',r.depth===null?'未記錄':r.depth+' m')}${detail('潛水時間',r.duration===null?'未記錄':r.duration+' 分')}${detail('水溫',r.temp===null?'未記錄':r.temp+' °C')}${detail('能見度',r.visibility===null?'未記錄':r.visibility+' m')}${detail('起始壓力',r.airStart===null?'未記錄':r.airStart+' bar')}${detail('結束壓力',r.airEnd===null?'未記錄':r.airEnd+' bar')}</div><span class="kicker">UNDERWATER MEMORIES · 潛水心得</span><div class="detail-note">${esc(r.note||'這篇日記還沒有心得。')}</div>${r.noteOriginal&&r.noteOptimized?`<div class="ai-saved-versions"><span>目前版本：${r.noteVersion==='ai'?'AI 優化版':'原文'}</span><button type="button" class="btn btn-outline" data-note-switch="${r.noteVersion==='ai'?'original':'ai'}" data-note-id="${esc(r.id)}">${r.noteVersion==='ai'?'還原原文':'切換 AI 優化版'}</button><details><summary>查看另一個版本</summary><p>${esc(r.noteVersion==='ai'?r.noteOriginal:r.noteOptimized)}</p></details></div>`:''}<div class="detail-tags"><span>心情 · ${esc(moodText(r)||'未記錄')}</span>${r.animals.map(a=>`<span>${esc(a)}</span>`).join('')}</div><div class="detail-export-tools" aria-label="下載這篇潛水日誌"><button type="button" class="btn btn-outline" data-entry-export="pdf" data-record-id="${esc(r.id)}">${icon('download')} 下載這篇 PDF</button><button type="button" class="btn btn-outline" data-entry-export="word" data-record-id="${esc(r.id)}">${icon('download')} 下載這篇 Word</button></div><div class="detail-footer"><button type="button" class="btn btn-outline" data-delete="${esc(r.id)}">${icon('trash')} 刪除</button><button type="button" class="btn btn-primary" data-edit="${esc(r.id)}">${icon('pencil')} 編輯日記</button></div></div>`;
    showModal($('#detailModal'));
  }
  async function exportOneDiary(id,format,button){
    const record=records.find(r=>r.id===id);
    if(!record){toast('找不到這篇日誌，請重新開啟。');return;}
    if(!window.DiveJournalExport){toast('文件匯出工具尚未載入，請重新整理頁面。');return;}
    if(button.disabled)return;
    const originalLabel=button.innerHTML;
    button.disabled=true;
    button.setAttribute('aria-busy','true');
    try{
      // The existing document generator accepts record arrays. Supplying only
      // this saved record exports just one diary, including its photo and note.
      const type=format==='word'?'word':'pdf';
      const bytes=type==='word'
        ? await window.DiveJournalExport.createWord([record])
        : await window.DiveJournalExport.createPDF([record]);
      const safeSite=String(record.site||'未命名潛點').replace(/[\\/:*?"<>|\u0000-\u001f]/g,'-').slice(0,48).trim()||'未命名潛點';
      const safeDate=/^\d{4}-\d{2}-\d{2}$/.test(record.date||'')?record.date:todayLocal();
      downloadFile(bytes,`潛水日誌_${safeDate}_${safeSite}.${type==='word'?'docx':'pdf'}`,
        type==='word'?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'application/pdf');
      toast(`「${record.site}」的${type==='word'?' Word':' PDF'} 已產生（只包含這一篇）。`);
    }catch(error){
      console.error('Single diary export failed:',error);
      toast('單篇文件匯出失敗：'+String(error?.message||'請稍後重試').slice(0,75));
    }finally{
      button.disabled=false;
      button.removeAttribute('aria-busy');
      button.innerHTML=originalLabel;
    }
  }
  function closeDetail(){hideModal($('#detailModal'));currentDetailId=null;}
  function askDelete(id){const r=records.find(v=>v.id===id);if(!r)return;deleteTarget=id;$('#confirmText').textContent=`「${r.site}」刪除後無法復原，建議先匯出備份。`;showModal($('#confirmModal'));}
  function confirmDelete(){if(!deleteTarget)return;const next=records.filter(r=>r.id!==deleteTarget);if(saveRecords(next)){hideModal($('#confirmModal'));if(currentDetailId)closeDetail();toast('已刪除這篇日記。');}deleteTarget=null;}
  function downloadFile(content,filename,mime){const blob=new Blob([content],{type:mime});const a=document.createElement('a');const url=URL.createObjectURL(blob);a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
  function exportJson(){const data={app:'Dive Notes',version:1,exportedAt:new Date().toISOString(),records};downloadFile(JSON.stringify(data,null,2),`dive-notes-backup-${todayLocal()}.json`,'application/json;charset=utf-8');toast('JSON 日誌備份已下載。');}
  function exportCsv(){const cols=['date','site','region','type','depth','duration','temp','visibility','airStart','airEnd','mood','animals','note'];const label=['日期','潛點','地區','類型','最大深度(m)','潛水時間(分鐘)','水溫(°C)','能見度(m)','起始壓力(bar)','結束壓力(bar)','心情','海洋生物','潛水日記'];const quote=v=>`"${String(v??'').replace(/"/g,'""')}"`;const rows=[label.map(quote).join(','),...sortedRecords().map(r=>cols.map(c=>quote(c==='animals'?r.animals.join('、'):c==='mood'?moodText(r):r[c])).join(','))];downloadFile('\ufeff'+rows.join('\r\n'),`dive-notes-${todayLocal()}.csv`,'text/csv;charset=utf-8');toast('CSV 已下載（照片請使用 JSON 備份）。');}
  async function importJson(file){if(!file)return;try{if(file.size>18*1024*1024)throw Error('File too large');const parsed=JSON.parse(await file.text());const list=Array.isArray(parsed)?parsed:parsed.records;if(!Array.isArray(list)||list.length>2000)throw Error('Invalid backup');if(!list.every(isRecord))throw Error('Invalid record');const incoming=list.filter(r=>r.sample!==true).map(cleanRecord);if(!confirm(`準備匯入 ${incoming.length} 篇日誌，將與現有的 ${records.length} 篇合併；同 ID 紀錄會更新。是否繼續？`))return;const map=new Map(records.map(r=>[r.id,r]));for(const r of incoming)map.set(r.id,r);if(saveRecords([...map.values()])){navigate('diary');toast(`已匯入 ${incoming.length} 篇日誌。`);}}catch(e){console.error(e);toast('無法匯入：檔案格式錯誤或檔案過大。');}finally{$('#importFile').value='';}}
  function bind(){
    document.addEventListener('click',e=>{
      const savedTrip=e.target.closest('[data-home-saved-trip]');
      if(savedTrip){
        e.preventDefault();
        const id=savedTrip.dataset.homeSavedTrip;
        if(!(window.DiveSavedTrips?.load?.()||[]).some(t=>t.id===id))return;
        navigate('planner');
        window.DivePlanner?.openSavedTrip?.(id);
        return;
      }
      if(e.target.closest('[data-open-saved-plans]')){
        e.preventDefault();
        navigate('planner');
        window.DivePlanner?.openSavedTrips?.();
        return;
      }
      // Homepage dive-spot teaser enters Explore directly (area selector),
      // bypassing the travel-planning landing screen.
      if(e.target.closest('[data-home-explore]')){
        e.preventDefault();
        navigate('planner');
        window.DivePlanner?.openExplore?.();
        return;
      }
      const nav=e.target.closest('[data-view]');if(nav){e.preventDefault();navigate(nav.dataset.view);return;}
      const link=e.target.closest('[data-link]');if(link){e.preventDefault();navigate(link.dataset.link);return;}
      if(e.target.closest('[data-action="new"]')){openEditor();return;}
      const noteSwitch=e.target.closest('[data-note-switch][data-note-id]');if(noteSwitch){switchSavedVersion(noteSwitch.dataset.noteId,noteSwitch.dataset.noteSwitch);return;}
      const single=e.target.closest('[data-entry-export][data-record-id]');
      if(single){
        e.preventDefault();
        exportOneDiary(single.dataset.recordId,single.dataset.entryExport,single);
        return;
      }
      const item=e.target.closest('[data-detail]');if(item){showDetail(item.dataset.detail);return;}
      const edit=e.target.closest('[data-edit]');if(edit){if(!$('#detailModal').hidden)closeDetail();openEditor(edit.dataset.edit);return;}
      const del=e.target.closest('[data-delete]');if(del){askDelete(del.dataset.delete);return;}
    });
    $('#logForm').addEventListener('input',scheduleDraft);
    $('#logForm').addEventListener('change',scheduleDraft);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)flushDraft();});
    window.addEventListener('pagehide',flushDraft);
    $('#logForm').addEventListener('invalid',e=>{
      const field=e.target;
      if(!field.matches('input,textarea,select'))return;
      const label=field.closest('label')?.querySelector('span')?.textContent?.trim()||'欄位';
      toast('請確認「'+label+'」：'+field.validationMessage);
    },true);
    $('#saveBtn').addEventListener('click',saveForm);
    $('#logForm').addEventListener('submit',saveForm);$('#closeEditor').addEventListener('click',closeEditor);$('#cancelEditor').addEventListener('click',closeEditor);
    $('#organizeBtn').addEventListener('click',organizeNote);
    $('#aiOpen').addEventListener('click',openAIPanel);
    $('#aiGenerate').addEventListener('click',generateAI);
    $('#sampleToggle').addEventListener('click',()=>{const el=$('#sampleDiaries'),button=$('#sampleToggle');el.hidden=!el.hidden;button.setAttribute('aria-expanded',String(!el.hidden));button.textContent=el.hidden?'載入範例日誌（預覽）':'收起範例日誌';});
    $('#aiAdopt').addEventListener('click',adoptAI);
    $('#aiDismiss').addEventListener('click',resetAIEditor);
    $('#aiRestoreOriginal').addEventListener('click',()=>switchEditorVersion('original'));
    $('#aiRestoreOptimized').addEventListener('click',()=>switchEditorVersion('ai'));
     setupVoice();
    $('#logPhoto').addEventListener('change',e=>processImage(e.target.files?.[0]));
    $('#removePhoto').addEventListener('click',()=>{selectedPhoto=null;$('#logPhoto').value='';$('#photoPreviewWrap').hidden=true;$('#uploadLabel').textContent='點一下選擇水下照片';scheduleDraft();});
    $('#exportBtn').addEventListener('click',exportJson);$('#csvBtn').addEventListener('click',exportCsv);
    $('#importBtn').addEventListener('click',()=>$('#importFile').click());
    $('#diaryImportMainBtn').addEventListener('click',()=>$('#importFile').click());
    $('#importFile').addEventListener('change',e=>importJson(e.target.files?.[0]));
    // Document downloads are separate from reversible local JSON backups.
    async function exportDiaryDocument(kind){
      const button=$('#diary'+(kind==='pdf'?'Pdf':'Word')+'Btn');
      const status=$('#diaryDocumentStatus');
      if(!window.DiveJournalExport){toast('文件匯出工具尚未載入，請重新整理頁面。');return;}
      if(!records.length){toast('還沒有潛水日誌，請先新增一篇。');return;}
      button.disabled=true;
      if(status)status.textContent='正在整理日誌、潛水數據與照片……';
      try{
        if(kind==='pdf')await window.DiveJournalExport.exportPDF(records);
        else await window.DiveJournalExport.exportWord(records);
        if(status)status.textContent='文件已產生。如果 iPad 先開啟預覽，可點「分享」→「儲存到檔案」。';
        toast((kind==='pdf'?'PDF':'Word')+' 潛水日誌已產生。');
      }catch(error){
        console.error('Diary document export failed:',error);
        const message=error?.message||'文件產生失敗，請確認瀏覽器儲存權限。';
        if(status)status.textContent='匯出失敗：'+message;
        toast('文件匯出失敗，請查看卡片中的提示。');
      }finally{button.disabled=false;}
    }
    $('#diaryPdfBtn').addEventListener('click',()=>exportDiaryDocument('pdf'));
    $('#diaryWordBtn').addEventListener('click',()=>exportDiaryDocument('word'));
    const diarySearch=$('#searchInput');
    diarySearch.addEventListener('input',e=>{if(!e.isComposing)syncDiarySearch();});
    ['compositionend','change','search'].forEach(event=>diarySearch.addEventListener(event,syncDiarySearch));
    $('#diaryClearSearch').addEventListener('click',clearDiarySearch);
    $('#diarySearchForm').addEventListener('submit',e=>{
      e.preventDefault();syncDiarySearch();diarySearch.blur();
      $('#diaryResultsTitle').scrollIntoView({block:'start',behavior:'smooth'});
    });
    $('#sortSelect').addEventListener('change',renderDiary);
    $('#confirmCancel').addEventListener('click',()=>{hideModal($('#confirmModal'));deleteTarget=null;});$('#confirmDelete').addEventListener('click',confirmDelete);
    $('#detailContent').addEventListener('click',e=>{if(e.target.closest('#closeDetail'))closeDetail();});
    [$('#editorModal'),$('#detailModal'),$('#confirmModal')].forEach(modal=>modal.addEventListener('click',e=>{if(e.target===modal){if(modal===$('#editorModal'))closeEditor();else if(modal===$('#detailModal'))closeDetail();else{hideModal(modal);deleteTarget=null;}}}));
    window.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('#confirmModal').hidden){hideModal($('#confirmModal'));deleteTarget=null;}else if(!$('#detailModal').hidden)closeDetail();else if(!$('#editorModal').hidden)closeEditor();}});
    window.addEventListener('hashchange',()=>navigate(location.hash.slice(1)));
    if(window.DivePlanner) window.DivePlanner.init();
  }
  $('#year').textContent=new Date().getFullYear();bind();renderAll();navigate(location.hash.slice(1)||'home');
})();
