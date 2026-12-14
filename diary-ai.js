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
 if(!res.ok)throw Error(res.status===429?'AI 額度或頻率限制，請稍後重試。':'AI 服務暫時無法使用，原文未變更。');
 const data=await res.json(),output=data.text;
 if(typeof output!=='string'||!output.trim()||output.trim().length>MAX)throw Error('AI 回覆空白或超過 3000 字，請重新生成。');
 return output.trim();
}
window.DiveDiaryAI=Object.freeze({versions,polish,configured});
})();