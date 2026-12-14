/* V2.5 saved trip snapshots — separate from personal dive journals. */
(()=>{
  'use strict';
  const KEY='dive-notes-saved-trips-v1';
  const LIMIT=30;
  const props=['scope','start','end','month','days','people','budget','place','cert','interest','style','origin','equipment','pace','returnFlight','transportPref','routeId','diveLimit'];
  const choices={
    scope:['taiwan','abroad'],cert:['none','ow','aow'],
    style:['value','balanced','luxury'],equipment:['rent','own'],
    returnFlight:['unknown','yes','no'],transportPref:['auto','budget','comfort','air','avoid-air','avoid-boat'],
    interest:['all','reef','big','wreck','topo','wall','macro','drift'],
    origin:['unknown','taipei','taoyuan','hsinchu','taichung','tainan','kaohsiung','hualien','taitung','other']
  };
  function clean(input){
    if(!input||typeof input!=='object'||!input.plan||typeof input.plan!=='object')return null;
    const p=input.plan,o={};
    for(const k of props){
      const v=p[k];
      if(choices[k]){if(!choices[k].includes(v))return null;o[k]=v;}
      else if(['month','days','people','budget','pace'].includes(k)){
        const n=Number(v);
        if(!Number.isFinite(n)||!Number.isInteger(n))return null;
        o[k]=n;
      }else if(k==='routeId'){o[k]=typeof v==='string'?v.slice(0,60):null;}
      else if(k==='diveLimit'){o[k]=v===undefined||v===null?null:(Number.isInteger(v)&&v>=0&&v<=30?v:null);}
      else{o[k]=typeof v==='string'?v.slice(0,100):'';}
    }
    const dateCheck=x=>/^\d{4}-\d{2}-\d{2}$/.test(x)&&!Number.isNaN(Date.parse(x+'T00:00:00Z'))&&new Date(x+'T00:00:00Z').toISOString().slice(0,10)===x;
    if(!dateCheck(o.start)||!dateCheck(o.end)||o.start>o.end||o.days<1||o.days>31||o.people<1||o.people>20||o.budget<1||o.budget>1e9||o.pace<1||o.pace>3||o.month<1||o.month>12)return null;
    if(Math.round((Date.parse(o.end)-Date.parse(o.start))/864e5)+1!==o.days)return null;
    const id=typeof input.id==='string'&&/^[a-zA-Z0-9-]{8,100}$/.test(input.id)?input.id:makeId();
    const title=typeof input.title==='string'&&input.title.trim()?input.title.trim().slice(0,70):'未命名潛旅';
    const selectedId=typeof input.selectedId==='string'?input.selectedId.slice(0,70):null;
    const section=['days','budget','transport'].includes(input.section)?input.section:'days';
    const stamp=typeof input.updatedAt==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(input.updatedAt)?input.updatedAt:new Date().toISOString();
    return {id,title,plan:o,selectedId,section,updatedAt:stamp};
  }
  function makeId(){return typeof crypto!=='undefined'&&crypto.randomUUID?crypto.randomUUID():'trip-'+Date.now()+'-'+Math.random().toString(36).slice(2);}
  function load(){
    try{const src=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(src)?src.slice(0,LIMIT).map(clean).filter(Boolean):[];}
    catch(e){return [];}
  }
  function store(items){
    try{localStorage.setItem(KEY,JSON.stringify(items.slice(0,LIMIT)));return {ok:true,count:items.length};}
    catch(e){return {ok:false,error:'無法保存：瀏覽器儲存空間不足或不允許存取。請先匯出備份。'};}
  }
  function save(snapshot){
    const current=clean({...snapshot,updatedAt:new Date().toISOString()});
    if(!current)return {ok:false,error:'旅程資料不完整，請重新確認日期與預算。'};
    const previous=load().filter(x=>x.id!==current.id);
    const result=store([current,...previous]);return {...result,item:current};
  }
  function remove(id){return store(load().filter(p=>p.id!==id));}
  function backup(){
    const payload=JSON.stringify({app:'Dive Notes',kind:'saved-trips',version:1,exportedAt:new Date().toISOString(),trips:load()},null,2);
    const blob=new Blob([payload],{type:'application/json;charset=utf-8'});
    const url=URL.createObjectURL(blob),a=document.createElement('a');
    a.href=url;a.download='dive-notes-trips-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1500);
  }
  async function importFile(file){
    if(!file||file.size>1024*1024)return {ok:false,error:'備份檔超過 1 MB 或未選取檔案。'};
    try{
      const obj=JSON.parse(await file.text());
      if(obj?.app!=='Dive Notes'||obj?.kind!=='saved-trips'||obj?.version!==1||!Array.isArray(obj.trips)||obj.trips.length>LIMIT)return {ok:false,error:'備份格式不符，請選擇旅程 JSON 備份。'};
      const list=obj.trips.map(clean);
      if(list.some(x=>!x))return {ok:false,error:'備份內容有不完整的旅程，未進行匯入。'};
      const byId=new Map(load().map(x=>[x.id,x]));
      for(const x of list){const current=byId.get(x.id);if(!current||x.updatedAt>current.updatedAt)byId.set(x.id,x);}
      return store([...byId.values()].sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)).slice(0,LIMIT));
    }catch(e){return {ok:false,error:'無法解析備份，請確認檔案內容。'};}
  }
  window.DiveSavedTrips=Object.freeze({load,save,remove,backup,importFile,clean});
})();
