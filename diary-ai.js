/* Optional Gemini integration; credentials are never persisted. */
(()=>{
'use strict';
const MAX=3000;
const text=v=>typeof v==='string'?v.slice(0,MAX):'';
function versions(r){
 const original=text(r.noteOriginal), optimized=text(r.noteOptimized);
 const has=!!(original.trim()&&optimized.trim());
 return {noteOriginal:has?original:'',noteOptimized:has?optimized:'',noteVersion:has&&r.noteVersion==='ai'?'ai':'original'};
}
function configured(){return typeof window.DIVE_DIARY_AI_ENDPOINT==='string'&&/^https:\/\/[^/\s]+\/polish$/.test(window.DIVE_DIARY_AI_ENDPOINT.trim());}
async function polish(note,signal){
 if(!note.trim()||note.length>MAX)throw Error('請先輸入 1–3000 字的心得。');
 if(!configured())throw Error('AI 服務尚未啟用，你仍可儲存原文。');
 let res;try{res=await fetch(window.DIVE_DIARY_AI_ENDPOINT.trim(),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({note}),signal,credentials:'omit',referrerPolicy:'no-referrer'});}
 catch(e){if(e.name==='AbortError')throw e;throw Error('AI 連線失敗，原文未變更。');}
 if(!res.ok){
  let info={};try{info=await res.json();}catch{}
  const messages={AI_BOTH_UNAVAILABLE:'主要與備援 AI 服務目前皆無法使用',AI_NOT_CONFIGURED:'後端金鑰或配額設定尚未就緒',QUOTA_UNAVAILABLE:'後端配額服務異常',DAILY_LIMIT:'今日網站 AI 使用量已達上限',GEMINI_AUTH:'Gemini 金鑰授權失敗',GEMINI_MODEL:'Gemini 模型不可用',GEMINI_REQUEST:'Gemini 拒絕生成請求',GEMINI_PRECONDITION:'Gemini 專案或服務使用條件未滿足',GEMINI_REGION:'Gemini 服務地區限制',GEMINI_FREE_TIER:'Gemini 免費層限制',GEMINI_BILLING:'Gemini 專案帳務或額度設定異常',GEMINI_RATE_LIMIT:'Gemini 使用額度或頻率已達上限',GEMINI_UPSTREAM:'Gemini 服務暫時異常',GEMINI_INVALID_OUTPUT:'Gemini 回覆不完整',GEMINI_TIMEOUT:'Gemini 生成逾時',GEMINI_TRANSPORT:'後端無法連線至 Gemini'};
  const code=typeof info?.code==='string'&&Object.hasOwn(messages,info.code)?info.code:'';
  const message=code?messages[code]:res.status===429?'AI 額度或頻率限制':'AI 服務暫時無法使用';
  const backupMessages={CF_FREE_QUOTA:'備援免費額度已用完',CF_PAID_REQUIRED:'備援模型需要付費方案',CF_ACCESS:'備援帳號權限不足',CF_MODEL:'備援模型不可用',CF_CAPACITY:'備援服務繁忙',CF_TIMEOUT:'備援生成逾時',CF_OUTPUT:'備援回覆格式異常',CF_LENGTH:'備援回覆未完成',CF_REFUSED:'備援服務拒絕生成',CF_NOT_BOUND:'備援尚未啟用',CF_INFERENCE:'備援推論失敗'};
  const backup=Object.hasOwn(backupMessages,info.backupCode)?'；'+backupMessages[info.backupCode]:'';
  throw Error(message+backup+'（'+(code?code+' / ':'')+'HTTP '+res.status+(Number.isInteger(info?.upstreamStatus)?' / 上游 '+info.upstreamStatus:'')+'），原文未變更，可直接儲存。');
 }
 const data=await res.json(),output=data.text;
 if(typeof output!=='string'||!output.trim()||output.trim().length>MAX)throw Error('AI 回覆空白或超過 3000 字，請重新生成。');
 return output.trim();
}
window.DiveDiaryAI=Object.freeze({versions,polish,configured});
})();