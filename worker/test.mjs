import test from 'node:test';
import assert from 'node:assert/strict';
import worker,{DailyQuota} from './src/index.mjs';
const origin='https://sunnychen950202-svg.github.io';
const quotaEnv={DAILY_GLOBAL:'3',DAILY_PER_IP:'2'};
const storage=()=>{let data;return {transaction:async fn=>fn({get:async()=>structuredClone(data),put:async(_,v)=>{data=structuredClone(v)}})};};
const gate=new DailyQuota({storage:storage()},quotaEnv);
const check=(id,day)=>gate.fetch(new Request('https://quota.internal/check',{method:'POST',body:JSON.stringify({id,day})}));
test('persistent quotas enforce per-IP and global caps and reset daily',async()=>{
 const a='a'.repeat(64),b='b'.repeat(64),c='c'.repeat(64),day='2026-12-14';
 for(const id of [a,a])assert.equal((await check(id,day)).status,200);
 assert.equal((await check(a,day)).status,429);
 assert.equal((await check(b,day)).status,200);
 assert.equal((await check(c,day)).status,429);
 assert.equal((await check(a,'2026-12-15')).status,200);
});
const req=(body,headers={})=>new Request('https://example.test/polish',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1',...headers},body:JSON.stringify(body)});
test('relay denies other origins, unconfigured service, invalid data and handles preflight',async()=>{
 assert.equal((await worker.fetch(req({note:'hi'},{Origin:'https://other.test'}),{})).status,403);
 assert.equal((await worker.fetch(req({note:'hi'}),{})).status,503);
 const env={GEMINI_API_KEY:'fake',QUOTA:{}};
 for(const data of [{note:''},{note:'x'.repeat(3001)},{note:'hi',photo:'private'}])assert.equal((await worker.fetch(req(data),env)).status,400);
 const response=await worker.fetch(new Request('https://example.test/polish',{method:'OPTIONS',headers:{Origin:origin}}),{});
 assert.equal(response.status,204);assert.equal(response.headers.get('Access-Control-Allow-Origin'),origin);
});
test('relay sends note only, enforces quota before Gemini, never returns key',async t=>{
 let calls=0;
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  calls++;assert.match(url,/generativelanguage.googleapis.com/);
  assert.equal(options.headers['x-goog-api-key'],'fake');
  const body=JSON.parse(options.body),input=body.contents[0].parts[0].text;
  if(calls===1)assert.equal(input,'今天在小琉球潛水看見海龜從旁邊游過。');
  else {
    assert.deepEqual(JSON.parse(input),{original:'今天在小琉球潛水看見海龜從旁邊游過。',draft:'在小琉球潛水時，我看見海龜從身旁游過。'});
    assert.match(body.system_instruction.parts[0].text,/FINAL proofreader/);
  }
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:calls===1?'在小琉球潛水時，我看見海龜從身旁游過。':'我在小琉球潛水時，看見海龜從身旁游過。'}]}}]});
 });
 let allowed=true;
 const env={GEMINI_API_KEY:'fake',QUOTA:{idFromName:()=>1,get:()=>({fetch:async()=>new Response(null,{status:allowed?200:429})})}};
 const response=await worker.fetch(req({note:'今天在小琉球潛水看見海龜從旁邊游過。'}),env);
 assert.equal(response.status,200);assert.deepEqual(await response.json(),{text:'我在小琉球潛水時，看見海龜從身旁游過。'});
 allowed=false;assert.equal((await worker.fetch(req({note:'今天在小琉球潛水看見海龜從旁邊游過。'}),env)).status,429);
 assert.equal(calls,2);
});

test('upstream error returns safe diagnostic code, not key or upstream body',async t=>{
 t.mock.method(globalThis,'fetch',async()=>Response.json({error:{message:'secret detail'}},{status:401}));
 const env={GEMINI_API_KEY:'fake',QUOTA:{idFromName:()=>1,get:()=>({fetch:async()=>new Response(null,{status:200})})}};
 const response=await worker.fetch(req({note:'今天在小琉球潛水看見海龜從旁邊游過。'}),env);
 assert.equal(response.status,502);
 assert.deepEqual(await response.json(),{error:'AI unavailable',code:'GEMINI_AUTH',upstreamStatus:401});
});

test('bilingual rewrite and review explicitly preserve English and Traditional Chinese',async t=>{
 const samples=[
  ['Today I went diving. I was nervous and it was really nice.','English'],
  ['今天去潛水，一開始很緊張，後來很開心。','Traditional Chinese (zh-TW)']
 ];
 const env={GEMINI_API_KEY:'fake',QUOTA:{idFromName:()=>1,get:()=>({fetch:async()=>new Response(null,{status:200})})}};
 let i=0;
 t.mock.method(globalThis,'fetch',async(url,options)=>{
  const body=JSON.parse(options.body),[note,language]=samples[Math.floor(i/2)],review=(i++%2===1);
  const input=body.contents[0].parts[0].text;
  if(review){assert.equal(JSON.parse(input).original,note);assert.match(body.system_instruction.parts[0].text,/FINAL proofreader/);}
  else {assert.equal(input,note);assert.match(body.system_instruction.parts[0].text,/grammatical error/);}
  assert.ok(body.system_instruction.parts[0].text.includes('Required output language: '+language));
  return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:note==='今天去潛水，一開始很緊張，後來很開心。'?'今天的潛水從緊張開始，最後卻讓我感到很開心。':'I felt nervous at first, but diving turned out to be a lovely experience.'}]}}]});
 });
 for(const [note] of samples){const r=await worker.fetch(req({note}),env);assert.equal(r.status,200);assert.notEqual((await r.json()).text,note);}
 assert.equal(i,4);
});

test('upstream 400 key and project errors are classified without sensitive details',async t=>{
 let body={error:{status:'INVALID_ARGUMENT',message:'API key not valid. private content',details:[{reason:'API_KEY_INVALID'}]}};
 t.mock.method(globalThis,'fetch',async()=>Response.json(body,{status:400}));
 const env={GEMINI_API_KEY:'fake',QUOTA:{idFromName:()=>1,get:()=>({fetch:async()=>new Response(null,{status:200})})}};
 let response=await worker.fetch(req({note:'今天在小琉球潛水看見海龜從旁邊游過。'}),env);
 assert.deepEqual(await response.json(),{error:'AI unavailable',code:'GEMINI_AUTH',upstreamStatus:400,upstreamType:'INVALID_ARGUMENT'});
 body={error:{status:'FAILED_PRECONDITION',message:'not supported in region'}};
 response=await worker.fetch(req({note:'今天在小琉球潛水看見海龜從旁邊游過。'}),env);
 assert.equal((await response.json()).code,'GEMINI_REGION');
});

test('Gemini precondition or outage uses backup draft and review with one quota charge',async t=>{
 let status=400,primaryCalls=0,backupCalls=0,quotaCalls=0;
 t.mock.method(globalThis,'fetch',async()=>{primaryCalls++;return Response.json({error:{status:status===400?'FAILED_PRECONDITION':'UNAVAILABLE',message:'unavailable'}},{status});});
 const note='今天潛水時看見海龜從我旁邊游過，我很開心。';
 const env={GEMINI_API_KEY:'fake',QUOTA:{idFromName:()=>1,get:()=>({fetch:async()=>{quotaCalls++;return new Response(null,{status:200})}})},AI:{run:async(model,opts)=>{backupCalls++;assert.equal(model,'@cf/google/gemma-4-26b-a4b-it');if(backupCalls%2===1)assert.equal(opts.messages[1].content,note);else {assert.equal(JSON.parse(opts.messages[1].content).original,note);assert.match(opts.messages[0].content,/FINAL proofreader/);}assert.equal(opts.store,false);assert.equal(opts.chat_template_kwargs.enable_thinking,false);assert.match(opts.messages[0].content,/Traditional Chinese/);return {choices:[{finish_reason:'stop',message:{content:'今天看見海龜游過，讓我感到十分開心。'}}]};}}};
 for(const s of [400,503]){status=s;const r=await worker.fetch(req({note}),env);assert.equal(r.status,200);assert.equal((await r.json()).provider,'cloudflare-gemma');}
 assert.equal(primaryCalls,2);assert.equal(backupCalls,4);assert.equal(quotaCalls,2);
});
test('backup is not called for safety-blocked Gemini output or site quota, and dual outage is honest',async t=>{
 let mode='safety',backupCalls=0,allow=true;
 t.mock.method(globalThis,'fetch',async()=>mode==='safety'?Response.json({candidates:[{finishReason:'SAFETY'}]}):Response.json({error:{status:'UNAVAILABLE'}},{status:503}));
 const env={GEMINI_API_KEY:'fake',QUOTA:{idFromName:()=>1,get:()=>({fetch:async()=>new Response(null,{status:allow?200:429})})},AI:{run:async()=>{backupCalls++;throw Error('unavailable');}}};
 assert.equal((await worker.fetch(req({note:'今天在小琉球潛水看見海龜從旁邊游過。'}),env)).status,502);assert.equal(backupCalls,0);
 allow=false;assert.equal((await worker.fetch(req({note:'今天在小琉球潛水看見海龜從旁邊游過。'}),env)).status,429);assert.equal(backupCalls,0);
 allow=true;mode='unavailable';const r=await worker.fetch(req({note:'今天在小琉球潛水看見海龜從旁邊游過。'}),env);assert.equal(r.status,503);assert.equal((await r.json()).code,'AI_BOTH_UNAVAILABLE');assert.equal(backupCalls,1);
});

test('backup reports quota safely without revealing provider message or private text',async t=>{
 t.mock.method(globalThis,'fetch',async()=>Response.json({error:{status:'FAILED_PRECONDITION',message:'User location is not supported for the API use.'}},{status:400}));
 const env={GEMINI_API_KEY:'fake',QUOTA:{idFromName:()=>1,get:()=>({fetch:async()=>new Response(null,{status:200})})},AI:{run:async()=>{throw Error('AI Error 3036: private detail');}}};
 const r=await worker.fetch(req({note:'今天在小琉球潛水看見海龜從旁邊游過。'}),env);
 assert.deepEqual(await r.json(),{error:'AI temporarily unavailable',code:'AI_BOTH_UNAVAILABLE',primaryCode:'GEMINI_REGION',backupCode:'CF_FREE_QUOTA',upstreamStatus:400});
});
test('synthetic backup probe exercises real binding path without allowing arbitrary probe text',async t=>{
 let calls=0,quota=0;
 const env={GEMINI_API_KEY:'fake',QUOTA:{idFromName:()=>1,get:()=>({fetch:async()=>{quota++;return new Response(null,{status:200})}})},AI:{run:async()=>{calls++;return {choices:[{finish_reason:'stop',message:{content:'潛水時看見海龜，讓我十分開心。'}}]};}}};
 const probe=note=>new Request('https://example.test/polish?probe=backup',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'},body:JSON.stringify({note})});
 assert.equal((await worker.fetch(probe('今天在小琉球潛水看到一群小丑魚從身旁游過。'),env)).status,400);
 const r=await worker.fetch(probe('今天潛水時看見一隻海龜從旁邊游過，我覺得很開心。'),env);
 assert.equal(r.status,200);assert.equal((await r.json()).provider,'cloudflare-gemma');assert.equal(calls,2);assert.equal(quota,2);
});

test('sparse notes and unsupported added details are rejected',async t=>{
 let calls=0,quota=0;
 t.mock.method(globalThis,'fetch',async()=>{calls++;return Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:'今天在海邊浮潛，看見美麗的海龜。教練很有耐心。'}]}}]});});
 const env={GEMINI_API_KEY:'fake',QUOTA:{idFromName:()=>1,get:()=>({fetch:async()=>{quota++;return new Response(null,{status:200})}})}};
 for(const note of ['浮潛','snorkeling','!!!']){const r=await worker.fetch(req({note}),env);assert.equal(r.status,400);assert.equal((await r.json()).code,'NOTE_TOO_SHORT');}
 assert.equal(calls,0);assert.equal(quota,0);
 const r=await worker.fetch(req({note:'今天去海邊浮潛，水面很平靜，我覺得很開心。'}),env);
 assert.equal(r.status,422);assert.equal((await r.json()).code,'AI_UNSUPPORTED_DETAILS');
});

test('concrete weather, water clarity and motion embellishments are rejected',async t=>{
 const note='今天天氣很好，海水很漂亮，看見海龜從我旁邊游過，我覺得非常開心。';
 let output='';
 t.mock.method(globalThis,'fetch',async()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:output}]}}]}));
 const env={GEMINI_API_KEY:'fake',QUOTA:{idFromName:()=>1,get:()=>({fetch:async()=>new Response(null,{status:200})})}};
 for(const invented of ['今天陽光明媚，海水很漂亮，看見海龜從我旁邊游過，我非常開心。','今天天氣很好，海水清澈，海龜從我旁邊游過，我非常開心。','今天天氣很好，海水很漂亮，海龜從我旁邊緩緩游過，我非常開心。']){
   output=invented;const r=await worker.fetch(req({note}),env);assert.equal(r.status,422);assert.equal((await r.json()).code,'AI_UNSUPPORTED_DETAILS');
 }
 output='今天天氣很好，海水也很漂亮。看到海龜從我身旁游過，我感到非常開心。';
 const ok=await worker.fetch(req({note}),env);assert.equal(ok.status,200);
});

test('English review repairs bad first-pass grammar and never accepts clearly bad drafts',async t=>{
 const note='Yesterday I go diving. I see three sea turtle near me and they was close.';
 const fixed='Yesterday, I went diving and saw three sea turtles near me. They were close.';
 let calls=0,quota=0,mode='fixed';
 const asCandidate=text=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text}]}}]});
 t.mock.method(globalThis,'fetch',async(url,options)=>{
   const body=JSON.parse(options.body);calls++;
   if(calls%2===1)return asCandidate(note);
   assert.deepEqual(JSON.parse(body.contents[0].parts[0].text),{original:note,draft:note});
   assert.match(body.system_instruction.parts[0].text,/FINAL proofreader/);
   return asCandidate(mode==='fixed'?fixed:mode==='invented'?fixed+' The water was crystal clear.':note);
 });
 const env={GEMINI_API_KEY:'fake',QUOTA:{idFromName:()=>1,get:()=>({fetch:async()=>{quota++;return new Response(null,{status:200})}})}};
 const ok=await worker.fetch(req({note}),env);assert.equal(ok.status,200);assert.equal((await ok.json()).text,fixed);
 mode='bad';const bad=await worker.fetch(req({note}),env);assert.equal(bad.status,422);
 mode='invented';const invented=await worker.fetch(req({note}),env);assert.equal(invented.status,422);
 assert.equal(calls,6);assert.equal(quota,3);
});
