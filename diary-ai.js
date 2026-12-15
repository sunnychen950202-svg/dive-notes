/* Optional Gemini integration; credentials are never persisted. */
(()=>{
'use strict';
const MAX=3000;
function enoughDetail(note){const han=(note.match(/\p{Script=Han}/gu)||[]).length,words=(note.match(/[A-Za-z]+(?:['’-][A-Za-z]+)*/g)||[]).length;return han+words*15/8>=15;}
function faithfulOutput(note,output){
 const n=(note.match(/[\p{L}\p{N}]/gu)||[]).length,o=(output.match(/[\p{L}\p{N}]/gu)||[]).length;
 if(!o||o>Math.min(3000,Math.ceil(n*1.65)+8))return false;
 const tokens=s=>s.match(/\d+(?:[.,]\d+)*/g)||[];
 if(tokens(output).some(v=>!tokens(note).includes(v)))return false;
 const groups=[/海[龜龟]|\b(?:sea )?turtles?\b/i,/珊瑚|\bcorals?\b/i,/小[丑醜][魚鱼]|\bclown\s?fish\b/i,/[鯊鲨][魚鱼]|\bsharks?\b/i,/魟魚|蝠魟|\bmanta rays?\b|\bstingrays?\b/i,/熱帶魚|热带鱼|\btropical fish\b/i,/海豚|\bdolphins?\b/i,/獅子魚|狮子鱼|\blionfish\b/i,/教[練练]|\binstructors?\b|\bcoaches?\b/i,/朋友|\bfriends?\b/i,/害怕|恐懼|恐惧|怕水|\bafraid\b|\bfear(?:ful)?\b|\bscared\b/i,/緊張|紧张|\bnervous\b|\banxious\b/i,/克服|\bovercame\b|\bovercome\b/i,/清澈|清徹|透明見底|晶瑩剔透|\bcrystal[- ]clear\b|\bclear water\b|\bwater (?:was |is )?clear\b/i,/晴朗|陽光明媚|阳光明媚|艷陽|艳阳|\bsunny\b|\bsunshine\b|\bclear skies\b/i,/緩緩|缓缓|慢慢游|慢慢遊|悠然游|悠然遊|慢悠悠|\bslowly\b|\bleisurely\b/i,/船潛|船潜|\bboat div(?:e|ing)\b/i,/強流|强流|湍急|\bstrong currents?\b/i,/浮潛|浮潜|\bsnorkel(?:ing|ling|ed|s)?\b/i];
 return !groups.some(re=>re.test(output)&&!re.test(note));
}
const text=v=>typeof v==='string'?v.slice(0,MAX):'';
function versions(r){
 const original=text(r.noteOriginal), optimized=text(r.noteOptimized);
 const has=!!(original.trim()&&optimized.trim());
 return {noteOriginal:has?original:'',noteOptimized:has?optimized:'',noteVersion:has&&r.noteVersion==='ai'?'ai':'original'};
}
function configured(){return typeof window.DIVE_DIARY_AI_ENDPOINT==='string'&&/^https:\/\/[^/\s]+\/polish$/.test(window.DIVE_DIARY_AI_ENDPOINT.trim());}
async function polish(note,signal){
 if(!note.trim()||note.length>MAX)throw Error('請先輸入 1–3000 字的心得。');
 if(!enoughDetail(note))throw Error('心得太短，請再多寫一點（中文約 15 字或英文 8 個單字），也可以直接儲存原文。');
 if(!configured())throw Error('AI 服務尚未啟用，你仍可儲存原文。');
 let res;try{res=await fetch(window.DIVE_DIARY_AI_ENDPOINT.trim(),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({note}),signal,credentials:'omit',referrerPolicy:'no-referrer'});}
 catch(e){if(e.name==='AbortError')throw e;throw Error('AI 連線失敗，原文未變更。');}
 if(!res.ok){
  let info={};try{info=await res.json();}catch{}
  const messages={NOTE_TOO_SHORT:'心得太短，請再多寫一點',AI_UNSUPPORTED_DETAILS:'AI 回覆可能新增原文沒有的內容，請重新生成',AI_BOTH_UNAVAILABLE:'主要與備援 AI 服務目前皆無法使用',AI_NOT_CONFIGURED:'後端金鑰或配額設定尚未就緒',QUOTA_UNAVAILABLE:'後端配額服務異常',DAILY_LIMIT:'今日網站 AI 使用量已達上限',GEMINI_AUTH:'Gemini 金鑰授權失敗',GEMINI_MODEL:'Gemini 模型不可用',GEMINI_REQUEST:'Gemini 拒絕生成請求',GEMINI_PRECONDITION:'Gemini 專案或服務使用條件未滿足',GEMINI_REGION:'Gemini 服務地區限制',GEMINI_FREE_TIER:'Gemini 免費層限制',GEMINI_BILLING:'Gemini 專案帳務或額度設定異常',GEMINI_RATE_LIMIT:'Gemini 使用額度或頻率已達上限',GEMINI_UPSTREAM:'Gemini 服務暫時異常',GEMINI_INVALID_OUTPUT:'Gemini 回覆不完整',GEMINI_TIMEOUT:'Gemini 生成逾時',GEMINI_TRANSPORT:'後端無法連線至 Gemini'};
  const code=typeof info?.code==='string'&&Object.hasOwn(messages,info.code)?info.code:'';
  const message=code?messages[code]:res.status===429?'AI 額度或頻率限制':'AI 服務暫時無法使用';
  const backupMessages={CF_UNSUPPORTED_DETAILS:'備援回覆可能新增未提及內容',CF_FREE_QUOTA:'備援免費額度已用完',CF_PAID_REQUIRED:'備援模型需要付費方案',CF_ACCESS:'備援帳號權限不足',CF_MODEL:'備援模型不可用',CF_CAPACITY:'備援服務繁忙',CF_TIMEOUT:'備援生成逾時',CF_OUTPUT:'備援回覆格式異常',CF_LENGTH:'備援回覆未完成',CF_REFUSED:'備援服務拒絕生成',CF_NOT_BOUND:'備援尚未啟用',CF_INFERENCE:'備援推論失敗'};
  const backup=Object.hasOwn(backupMessages,info.backupCode)?'；'+backupMessages[info.backupCode]:'';
  throw Error(message+backup+'（'+(code?code+' / ':'')+'HTTP '+res.status+(Number.isInteger(info?.upstreamStatus)?' / 上游 '+info.upstreamStatus:'')+'），原文未變更，可直接儲存。');
 }
 const data=await res.json(),output=data.text;
 if(typeof output!=='string'||!output.trim()||output.trim().length>MAX)throw Error('AI 回覆空白或超過 3000 字，請重新生成。');
 if(!faithfulOutput(note,output.trim()))throw Error('AI 回覆可能新增原文沒有的內容，已阻止採用；可重新生成或直接儲存原文。');
 return output.trim();
}
window.DiveDiaryAI=Object.freeze({versions,polish,configured,enoughDetail});
})();