(function draftModule(){
'use strict';
const PREFIX='dive-notes-editor-draft-v1:';
const fields=['date','site','region','type','depth','duration','temp','visibility','airStart','airEnd','note','mood','noteOriginal','noteOptimized','noteVersion'];
function key(id){return PREFIX+encodeURIComponent(String(id||'new').slice(0,100));}
function sanitize(raw){
 const data={};
 for(const name of fields)data[name]=String(raw?.[name]??'').slice(0,['note','noteOriginal','noteOptimized'].includes(name)?3000:160);
 data.animals=Array.isArray(raw?.animals)?raw.animals.filter(v=>typeof v==='string').slice(0,20).map(v=>v.slice(0,30)):[];
 return data;
}
function load(id){
 try{
  const value=localStorage.getItem(key(id));
  if(!value)return null;
  const draft=JSON.parse(value);
  if(draft?.version!==1||!draft.fields||typeof draft.fields!=='object'||typeof draft.savedAt!=='string')return null;
  return {fields:sanitize(draft.fields),photo:typeof draft.photo==='string'&&/^data:image\/(?:jpeg|png|webp);base64,/.test(draft.photo)&&draft.photo.length<1000000?draft.photo:null,
   omittedPhoto:!!draft.omittedPhoto,savedAt:draft.savedAt};
 }catch(e){return null}
}
function clear(id){try{localStorage.removeItem(key(id));return true}catch(e){return false}}
function save(id,raw,photo){
 const data=sanitize(raw),p=typeof photo==='string'&&/^data:image\/(?:jpeg|png|webp);base64,/.test(photo)&&photo.length<1000000?photo:null;
 const stored={version:1,fields:data,photo:p,omittedPhoto:!!photo&&!p,savedAt:new Date().toISOString()};
 try{localStorage.setItem(key(id),JSON.stringify(stored));return {ok:true,omittedPhoto:stored.omittedPhoto}}
 catch(e){
  // If image bytes exceed Safari's available quota, protect the text/fields.
  stored.photo=null;stored.omittedPhoto=!!photo;
  try{localStorage.setItem(key(id),JSON.stringify(stored));return {ok:true,omittedPhoto:stored.omittedPhoto}}
  catch(err){return {ok:false,omittedPhoto:!!photo}}
 }
}
window.DiveDiaryDraft=Object.freeze({key,save,load,clear,sanitize});
})();