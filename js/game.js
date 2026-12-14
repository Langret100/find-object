'use strict';
/* AI 사물 탐정: GitHub Pages static application. No user camera uploads. */
const $=id=>document.getElementById(id);
const LOCAL_ONLY=window.DETECTIVE_LOCAL_ONLY===true;
// Private browsing / embedded previews may disallow localStorage access.
const storage=(()=>{try{const s=window.localStorage;const k='__ai_detective_storage_test__';s.setItem(k,'1');s.removeItem(k);return s}catch(e){console.warn('Local storage unavailable; settings are temporary',e);const m=new Map();return {getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,String(v)),removeItem:k=>m.delete(k)}}})();
const COCO=[
['sports ball','공(축구공·농구공)','축구공이나 농구공 같은 공을 보여줘!','⚽','체육'],['cup','컵(머그컵 포함)','컵이나 머그컵을 찾아봐! AI는 컵 종류를 구분하지 않아.','☕','생활'],['bottle','물병·물통','물을 담는 병이나 물통을 찾아봐!','🧴','생활'],['book','책','읽을 수 있는 책을 찾아봐!','📕','학습'],['scissors','가위','종이를 자를 때 사용하는 가위야!','✂️','학습'],['cell phone','휴대폰','전화도 할 수 있는 휴대폰을 찾아봐!','📱','전자'],['laptop','노트북','접고 펼치는 노트북 컴퓨터를 찾아봐!','💻','전자'],['keyboard','키보드','글자를 입력하는 키보드야!','⌨️','전자'],['mouse','마우스','컴퓨터를 조작할 때 사용하는 마우스!','🖱️','전자'],['remote','리모컨','멀리서 기기를 조작하는 리모컨이야!','🎛️','전자'],['spoon','숟가락','음식을 떠먹을 때 사용하는 도구야!','🥄','생활'],['bowl','그릇','음식을 담는 오목한 그릇을 찾아봐!','🥣','생활'],['toothbrush','칫솔','이를 닦을 때 사용하는 칫솔이야!','🪥','생활'],['clock','시계','시간을 알려주는 시계를 찾아봐!','⏰','생활'],['backpack','배낭','어깨에 메는 가방을 찾아봐!','🎒','생활'],['handbag','손가방','손에 들고 다니는 가방을 찾아봐!','👜','생활'],['umbrella','우산','비가 올 때 쓰는 우산이야!','☂️','생활'],['teddy bear','곰 인형','귀여운 곰 인형을 찾아봐!','🧸','장난감'],['potted plant','화분','식물이 자라는 화분이야!','🪴','생활'],['vase','꽃병','꽃을 꽂아 두는 꽃병을 찾아봐!','🏺','생활'],['apple','사과','빨갛거나 초록색인 사과를 찾아봐!','🍎','음식'],['banana','바나나','길고 노란 바나나를 찾아봐!','🍌','음식'],['orange','오렌지','둥근 오렌지를 찾아봐!','🍊','음식'],['carrot','당근','주황색 채소 당근이야!','🥕','음식'],['broccoli','브로콜리','초록색 나무처럼 생긴 브로콜리야!','🥦','음식'],['donut','도넛','가운데 구멍이 있는 달콤한 도넛!','🍩','음식'],['sandwich','샌드위치','빵 사이에 재료를 넣은 샌드위치야!','🥪','음식'],['pizza','피자','치즈가 올라간 피자야!','🍕','음식'],['cake','케이크','달콤한 케이크를 찾아봐!','🍰','음식']
].map(a=>({key:a[0],name:a[1],desc:a[2],emoji:a[3],group:a[4],kind:'coco'}));
// Extra categories currently use full-frame MobileCLIP similarity comparison; replacement training pipeline is in /training.
const OPEN=[
 ['pencil','연필','연필을 찾아서 보여줘!','✏️','a wooden pencil'],
 ['pen','볼펜','볼펜을 찾아서 보여줘!','🖊️','a ballpoint pen'],
 ['eraser','지우개','지우개를 찾아서 보여줘!','🩹','a pencil eraser'],
 ['a4paper','A4용지','흰 종이를 찾아서 보여줘! (AI는 A4 규격까지 측정하지 못해.)','📄','a sheet of white paper'],
 ['box','박스','종이 상자를 찾아서 보여줘!','📦','a cardboard box'],
 ['jump_rope','줄넘기','줄넘기 줄을 찾아서 보여줘!','➰','a skipping rope'],
 ['basket','바구니','바구니를 찾아서 보여줘!','🧺','a plastic basket'],
 ['shuttlecock','배드민턴 공','셔틀콕을 찾아서 보여줘!','🏸','a badminton shuttlecock'],
 ['traffic_cone','라바콘','주황색 삼각형 안전콘을 찾아서 보여줘!','🔺','an orange traffic cone'],
].map(a=>({key:a[0],name:a[1],desc:a[2],emoji:a[3],prompt:a[4],group:'확장 탐지 (추가 학습 없음)',kind:'open'}));
const CLIP=OPEN; // Preserve older selection paths while removing CLIP inference.
const EVENT_ITEMS=[
 ['ball','공','⚽','공을 찾아서 보여줘!'],['traffic_cone','라바콘','🔺','라바콘을 찾아서 보여줘!'],['pen','펜','🖊️','펜을 찾아서 보여줘!'],['jump_rope','줄넘기','➰','줄넘기를 찾아서 보여줘!'],['paper','종이','📄','종이를 찾아서 보여줘!'],['phone','휴대폰','📱','휴대폰을 찾아서 보여줘!'],['mouse','마우스','🖱️','마우스를 찾아서 보여줘!']
].map(([key,name,emoji,desc])=>({id:'custom_event_'+key,key:'custom_event_'+key,name,emoji,desc,kind:'custom'}));
const RECOMMENDED=EVENT_ITEMS.map(c=>c.id);
const eventClasses=(saved=[])=>EVENT_ITEMS.map(o=>{const prior=Array.isArray(saved)?saved.find(c=>c?.id===o.id):null;return {...o,count:Math.max(0,Number(prior?.count)||0),enabled:prior?.enabled!==false}});
const isEventLabel=id=>RECOMMENDED.includes(id);
const RETURN_MESSAGE='사용한 물건은 꼭 제자리에 가져다 둬!';
const RESULT_MS=5000;
let resultCountdownTimer=null;
const TRAINER_MODE=new URLSearchParams(location.search).get('train')==='1';
const DEFAULT={classifierMode:'neural',recognitionMode:'balanced',mode:'custom',clipMode:'off',openModel:'mobileclip',duration:60,hold:0.65,rerollCount:1,tts:true,sfx:true,sfxVolume:0.68,autoReturn:true,enabled:RECOMMENDED};
const OPEN_DETECTOR_MODELS={mobileclip:'Xenova/mobileclip_s0'};
const OPEN_MODEL_LABELS={mobileclip:'MobileCLIP-S0 (경량)'};
const MIN_SAMPLES=5;
const FEATURE_WIDTH=1280, MAX_CLASS_VALUES=5000000, MAX_DATA_VALUES=6000000, MAX_BACKUP_BYTES=160*1024*1024;
// The pinned MobileNet V2 alpha .5 embedding has 1280 features. Validate every row before loading or committing.
function validateTraining(saved){
 if(!saved||!Array.isArray(saved.classes)||saved.classes.length!==7||new Set(saved.classes.map(c=>c?.id)).size!==7||!saved.classes.every(c=>c&&RECOMMENDED.includes(c.id)))throw Error('학습 물품 정보가 손상됐습니다');
 if(saved.dataset&&Object.hasOwn(saved.dataset,'__background__')){const {__background__:ignored,...remaining}=saved.dataset;saved.dataset=remaining;}
 const ds=saved.dataset;if(!ds||typeof ds!=='object'||Array.isArray(ds))throw Error('학습 데이터가 없는 백업입니다');
 let total=0;for(const [id,o] of Object.entries(ds)){
  if(!isEventLabel(id)||!o||!Array.isArray(o.shape)||o.shape.length!==2||!Number.isInteger(o.shape[0])||o.shape[0]<1||o.shape[1]!==FEATURE_WIDTH||!(Array.isArray(o.data)||o.data instanceof Float32Array)||o.data.length!==o.shape[0]*FEATURE_WIDTH||o.data.length>MAX_CLASS_VALUES)throw Error('학습 특징 규격 오류 (1280차원 필요): '+id);
  total+=o.data.length;if(total>MAX_DATA_VALUES)throw Error('학습 데이터 용량이 너무 큽니다');
  for(let start=0;start<o.data.length;start+=FEATURE_WIDTH){let norm=0;for(let j=start;j<start+FEATURE_WIDTH;j++){const v=o.data[j];if(typeof v!=='number'||!Number.isFinite(v)||!Number.isFinite(Math.fround(v)))throw Error('유효하지 않은 학습 특징: '+id);norm+=v*v}if(!Number.isFinite(norm)||norm<1e-12||norm>1e30)throw Error('비정상 학습 특징 벡터: '+id)}
 }return saved;
}
function syncTrainingCounts(saved){classes=eventClasses(saved?.classes);for(const c of classes)c.count=saved?.dataset?.[c.id]?.shape[0]||0;backgroundCount=saved?.dataset?.__background__?.shape[0]||0;persistClasses()}
function mutationBlocked(){return trainingBusy||trainingMutation||aiBusy||liveCheckBusy||Boolean(inferenceJob)||Boolean(neuralTask)||Boolean(customPromise)||['playing','preparing','spinning','loading-selection'].includes(phase)}
// Preserve old backup on all failed operations. Browser storage for display metadata is optional. // require several distinct views and a negative/background class
// When a validated, locally bundled ONNX model exists, it takes precedence over all legacy AI engines.
// No remote model host is accessed by this path. The ZIP does NOT fabricate missing weights.
let localReady=false,localLabels=new Set(),localPreload=null,localWorker=null,localJobs=new Map(),localSeq=0;
let localModelManifest=null,localInputCanvas=null;
function localRequest(type,data={},ms=35000){
 return new Promise((resolve,reject)=>{
  if(!localWorker){reject(Error('전용 모델 Worker가 준비되지 않았습니다'));return;}
  const id=++localSeq,timer=setTimeout(()=>{localJobs.delete(id);reject(Error('전용 모델 응답 시간 초과'))},ms);
  localJobs.set(id,{resolve,reject,timer});
  try{localWorker.postMessage({id,type,...data},data.buffer?[data.buffer]:[])}
  catch(e){clearTimeout(timer);localJobs.delete(id);reject(e)}
 });
}
async function initializeLocalModel(){
 try{
  const response=await fetch('models/model-manifest.json',{cache:'no-cache'});
  if(!response.ok){if(LOCAL_ONLY)throw Error('전용 모델 명세가 없습니다');return false;}
  const manifest=await response.json();
  if(manifest.format!=='onnx-mobilenet-v3-small-v1'||!Array.isArray(manifest.labels)||manifest.labels.length<3)throw Error('전용 AI 모델 목록이 잘못되었습니다');
  if(new Set(manifest.labels).size!==manifest.labels.length||manifest.input_size!==224||!Number.isFinite(manifest.min_score)||manifest.min_score<.68||manifest.min_score>1||!Number.isFinite(manifest.min_margin)||manifest.min_margin<.15||manifest.min_margin>1)throw Error('전용 AI 판정 규격이 잘못되었습니다');
  if(!manifest.labels.includes('__background__'))throw Error('전용 AI에 배경 거부 클래스가 없습니다');
  if(LOCAL_ONLY&&manifest.labels.length!==COCO.length+OPEN.length+1)throw Error('38종 전용 모델이 필요합니다');
  if(!manifest.labels.every(k=>k==='__background__'||[...COCO,...OPEN].some(o=>o.key===k)))throw Error('등록되지 않은 물품의 학습 데이터입니다');
  const worker=new Worker('js/local-object-worker.js?v=1',{name:'AI 사물탐정 전용 모델'});
  localWorker=worker;
  worker.onmessage=ev=>{const {id,type,result,message}=ev.data||{};const job=localJobs.get(id);if(!job)return;localJobs.delete(id);clearTimeout(job.timer);if(type==='error')job.reject(Error(message));else job.resolve(result)};
  worker.onerror=e=>{for(const job of localJobs.values()){clearTimeout(job.timer);job.reject(Error('로컬 모델 실행 실패: '+(e.message||'')))}localJobs.clear()};
  await localRequest('init',{manifest},90000);
  localModelManifest=manifest;localLabels=new Set(manifest.labels);localReady=true;
  showOpenStatus(`전용 AI 준비 완료 · 물품 ${manifest.labels.length-1}종 · 모델 재사용`,'ready');
  $('engineStatus').textContent='내장 학습 AI 준비 완료';
  if(phase==='selection'&&chosen&&!localLabels.has(chosen.key)){chosen=null;phase='idle';renderMission();updateButtons()}
  return true;
 }catch(e){console.warn('전용 모델 사용 불가:',e);if(LOCAL_ONLY)showOpenStatus('전용 AI 준비 실패 · 파일 확인 필요','error');localReady=false;localWorker?.terminate();localWorker=null;for(const job of localJobs.values()){clearTimeout(job.timer);job.reject(e)}localJobs.clear();return false}
}
function captureLocalFrame(video){
 const size=224;
 if(!localInputCanvas){localInputCanvas=document.createElement('canvas');localInputCanvas.width=size;localInputCanvas.height=size}
 const c=localInputCanvas,ctx=c.getContext('2d',{willReadFrequently:true});
 // Letterbox rather than centre crop: thin jump ropes and long stationery remain visible.
 ctx.fillStyle='#808080';ctx.fillRect(0,0,size,size);
 const w=video.videoWidth||video.width,h=video.videoHeight||video.height,scale=Math.min(size/w,size/h),dw=w*scale,dh=h*scale;
 ctx.drawImage(video,(size-dw)/2,(size-dh)/2,dw,dh);
 const rgba=ctx.getImageData(0,0,size,size).data;
 const out=new Float32Array(3*size*size),plane=size*size;
 for(let i=0,j=0;i<plane;i++,j+=4){out[i]=(rgba[j]/255-.485)/.229;out[i+plane]=(rgba[j+1]/255-.456)/.224;out[i+2*plane]=(rgba[j+2]/255-.406)/.225}
 return out.buffer;
}
async function detectLocal(video){return localRequest('detect',{buffer:captureLocalFrame(video)},18000)}
const RECOGNITION_MODES=Object.freeze({
 score:{label:'간편 판별 (70% 초과)',hint:'1위 점수가 70%를 초과하면 인정합니다. 별도 유사도 검사는 하지 않습니다.'},
 legacy:{label:'기존 판별 (학습 특징 유사도)',hint:'기존 물품별 학습 특징 유사도 기준을 통과한 1위를 인정합니다. 고정 점수 기준은 없습니다.'},
 balanced:{label:'균형 판별 (행사장 권장)',hint:'1위 점수가 70%를 초과하고 완화된 학습 특징 유사도 기준도 통과하면 인정합니다. 신경망 사용 시 7종 학습 특징을 교차 확인하고 종이·휴대폰은 추가 보정합니다.'}
});
const normalizeRecognitionMode=mode=>Object.hasOwn(RECOGNITION_MODES,mode)?mode:'balanced';
const CROSS_CLASS_MARGIN=.03; // Minimum opposing top-3 cosine advantage, in similarity units.
const BALANCED_GUARD_RELAXATION=.05; // Heuristic relaxation in cosine similarity units; not a calibrated probability.
const RECOGNITION_THRESHOLD=.70; // Strictly greater than 70%; never round before deciding.
const PREDICTION_STALE_MS=1600;
const CONFIRM_MAX_GAP_MS=4500; // Allow slower devices, but require distinct consecutive analyzed frames.
const CAMERA_FRAME_TIMEOUT_MS=6500; // Stop a mission when a camera feed freezes
const INFERENCE_TIMEOUT_MS=18000; // Recover from a stuck inference; model initialization happens before timer start

let config={...DEFAULT,...safeParse(storage.getItem('detective_event7_config'),{})};
// One-time event preset migration: previous default score -> balanced. Future explicit choices are preserved.
if(config.recognitionPresetVersion!==1){if(config.recognitionMode==='score')config.recognitionMode='balanced';config.recognitionPresetVersion=1;}
// Persisted user data is untrusted. A malformed old config must not crash the game.
if(!Array.isArray(config.enabled))config.enabled=[...RECOMMENDED];
config.enabled=config.enabled.filter(x=>typeof x==='string');
if(!['general','custom','hybrid'].includes(config.mode))config.mode='general';
if(!['on','off'].includes(config.clipMode))config.clipMode='on';
config.sfx=config.sfx!==false;config.sfxVolume=Math.min(1,Math.max(0,Number.isFinite(+config.sfxVolume)?+config.sfxVolume:.68));
config.classifierMode=config.classifierMode==='similarity'?'similarity':'neural';config.recognitionMode=normalizeRecognitionMode(config.recognitionMode);delete config.featureGuard;config.mode='custom';config.clipMode='off';config.enabled=[...RECOMMENDED];config.catalogVersion=44;config.autoReturn=true;
if(!Object.keys(OPEN_DETECTOR_MODELS).includes(config.openModel))config.openModel='mobileclip';
config.duration=Number.isFinite(+config.duration)?Math.min(180,Math.max(15,Math.round(+config.duration))):60;
config.hold=Number.isFinite(+config.hold)?Math.min(3,Math.max(.2,+config.hold)):.65;
config.rerollCount=Number.isFinite(+config.rerollCount)?Math.min(3,Math.max(0,Math.floor(+config.rerollCount))):1;saveConfig();
const MODEL_READY_TIMEOUT_MS=90000; // first-time model download only
function withDeadline(task,ms,label){let timer;return Promise.race([task,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(label+' 시간 초과. 인터넷 및 외부 모델 서버 접속을 확인하세요.')),ms)})]).finally(()=>clearTimeout(timer))}

let classes=eventClasses(safeParse(storage.getItem('detective_event7_classes'),[]));
let backgroundCount=0,trainingBusy=false,trainingMutation=false,resultReadyAt=0,resultButtonTimer=null;
let phase='idle',chosen=null,previous=null,remainingRerolls=1,stream=null,camReady=false,model=null,modelPromise=null,mobile=null,knn=null,customPromise=null,clip=null,clipPromise=null;
let lastPred=[],lastCustom=[],lastClip=[],lastLocal=[],lastInferenceAt=0,detectorReady=false,timerDeadline=0,timerTask=null,detectTask=null,holdStart=0,holdKey='',lastSpeech=0,drawFrame=0,returnTimeout=null,spinTimeout=null,aiBusy=false,loopActive=false,animToken=0,frameCounter=0,confirmedFrames=0;
let spinTimers=[],spinVersion=0,robotSpeechTimer=null,cameraSession=0,inferenceFailures=0,lastVideoTime=-1,lastPredictedVideoTime=-1,lastFrameHealthyAt=0,activeInferenceSince=0,latestPredictionId=0,lastTrainingFrameAt=0;
let cameraPromise=null, cameraController=null, inferenceJob=null, inferenceStuck=false, modelUnderlying=null;
let openWorker=null,openPending=new Map(),openSeq=0,openRequestedId='',openFailure=null,openState='idle',openGeneration=0;
let lastPositiveAt=0; // A long gap cannot count as continuous recognition
let wrongKey='',wrongStart=0,wrongLast=0,wrongFrames=0;
function clearWrongCandidate(){wrongKey='';wrongStart=0;wrongLast=0;wrongFrames=0;}
let renderFps=0,frameSample=0,frameSampleAt=performance.now(),lastOpenInferenceMs=0,openPredictionCount=0;
function recordRenderFps(t){frameSample++;if(t-frameSampleAt>=1200){renderFps=Math.round(frameSample*1000/(t-frameSampleAt));frameSample=0;frameSampleAt=t}requestAnimationFrame(recordRenderFps)}
requestAnimationFrame(recordRenderFps);
let timeWarning30=false,timeWarning10=false;
const isLiveCamera=()=>Boolean(camReady&&stream?.getVideoTracks()?.some(t=>t.readyState==='live')&&$('video').readyState>=2);
function invalidatePredictions(){++latestPredictionId;lastPred=[];lastCustom=[];lastClip=[];lastLocal=[];lastInferenceAt=0;holdStart=0;holdKey='';confirmedFrames=0;lastPositiveAt=0;clearWrongCandidate();}

// Pick the most natural Korean voice the device offers: neural/online voices
// (Edge "SunHi Online (Natural)", Google 한국의) before the robotic offline default.
let koVoice=null;
function bestKoreanVoice(){
 if(koVoice)return koVoice;
 const ko=('speechSynthesis'in window?speechSynthesis.getVoices():[]).filter(v=>/^ko([-_]|$)/i.test(v.lang));
 const rank=v=>/natural|neural/i.test(v.name)?0:/online/i.test(v.name)?1:/google/i.test(v.name)?2:!v.localService?3:/yuna|sora|heami|sunhi|injoon/i.test(v.name)?4:5;
 koVoice=ko.sort((a,b)=>rank(a)-rank(b))[0]||null;return koVoice;
}
if('speechSynthesis'in window)speechSynthesis.addEventListener?.('voiceschanged',()=>{koVoice=null;bestKoreanVoice()});
// Locally bundled original sound effects: no CDN, autoplay only after a player gesture.
const SOUND_NAMES=['tap','spin_start','spin_tick','reroll','select','camera','recognize','warning30','warning10','error','fail','success','fanfare','start'];
const soundBank=new Map();
for(const name of SOUND_NAMES){const a=new Audio(`assets/sfx/${name}.wav`);a.preload='auto';soundBank.set(name,a)}
let soundUnlocked=false;let lastSfxAt=0;
function unlockSound(){if(soundUnlocked)return;soundUnlocked=true;const a=soundBank.get('tap');if(a){const wasMuted=a.muted;a.muted=true;try{const p=a.play();if(p&&p.then)p.then(()=>{a.pause();a.currentTime=0;a.muted=wasMuted}).catch(()=>{a.muted=wasMuted})}catch{a.muted=wasMuted}}}
function playSfx(name,volume=1){
 if(!config.sfx)return;
 const source=soundBank.get(name);if(!source)return;
 try{const audio=source.cloneNode();audio.volume=Math.min(1,Math.max(0,(Number(config.sfxVolume)||0)*volume));const p=audio.play();if(p?.catch)p.catch(()=>{});audio.onended=()=>{audio.src='';audio.load()}}catch(e){console.warn('SFX',name,e)}
}
function refreshSoundUI(){$('soundBtn').textContent=(config.tts||config.sfx)?'🔊':'🔇';$('soundBtn').setAttribute('aria-label',(config.tts||config.sfx)?'음소거':'소리 켜기')}

const sleep=t=>new Promise(r=>setTimeout(r,t));
function safeParse(s,d){try{return JSON.parse(s)||d}catch{return d}}
function saveConfig(){config.enabled=[...new Set(Array.isArray(config.enabled)?config.enabled:[])];try{storage.setItem('detective_event7_config',JSON.stringify(config))}catch(e){console.warn('설정 메타데이터 저장 실패',e)};}
function setSpeech(s,force=false,speak=true){
 $('speech').textContent=s;
 if(robotSpeechTimer)clearTimeout(robotSpeechTimer);
 if(speak&&config.tts&&(force||Date.now()-lastSpeech>2500)&&'speechSynthesis'in window){
  try{speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(s);u.lang='ko-KR';u.rate=1.03;u.pitch=1.12;u.voice=bestKoreanVoice();
   const previous=$('robot').dataset.state;
   if(phase!=='playing'&&phase!=='spinning'&&previous!=='success'&&previous!=='fail')robot('talk');
   u.onend=()=>{if(['selection','idle'].includes(phase)&&$('robot').dataset.state==='talk')robot('idle')};
   speechSynthesis.speak(u);lastSpeech=Date.now();
  }catch(e){console.warn('TTS',e)}
 }
}
function robot(state){
 const el=$('robot');
 const allowed=new Set(['idle','talk','think','search','success','fail']);
 const pose=allowed.has(state)?state:'idle';
 el.dataset.state=pose;
 // WebP atlas: switch CSS background-position, no individual downloads.
 el.dataset.state=pose;
}

const ITEM_ICON_ASSETS={traffic_cone:'assets/traffic_cone.svg',jump_rope:'assets/jump_rope.svg',shuttlecock:'assets/shuttlecock.svg',eraser:'assets/eraser.svg',bottle:'assets/bottle.svg',remote:'assets/remote.svg'};
function reelGraphic(o, mount){
 if(!mount)return;
 mount.replaceChildren();
 if(!o){mount.textContent='✦';return}
 const icon=ITEM_ICON_ASSETS[o.key.replace(/^custom_event_/,'')];
 if(icon){const pic=document.createElement('img');pic.src=icon;pic.alt=o.name;pic.decoding='async';mount.append(pic);return;}
 mount.textContent=o.emoji||'🔎';
}
function renderMission(){
 const o=chosen,p=pool(),idx=p.findIndex(x=>x.key===o?.key),n=p.length;
 reelGraphic(idx>=0?p[(idx-1+n)%n]:null,$('slotPrev'));
 reelGraphic(idx>=0?p[(idx+1)%n]:null,$('slotNext'));
 $('targetName').textContent=o?o.name:'미션을 뽑아 주세요';
 $('targetDesc').textContent=o?o.desc:'로봇이 물건을 골라 줄 거야!';
 reelGraphic(o,$('targetEmoji'));
 $('itemName').textContent=o?o.name:'미션 준비!';
 reelGraphic(o,$('itemGraphic'));
}

function pool(){
 const counts=knn?.getClassExampleCount()||{};
 if(RECOMMENDED.filter(id=>(counts[id]||0)>=MIN_SAMPLES).length<2)return [];
 return classes.filter(c=>c.enabled!==false&&(counts[c.id]||0)>=MIN_SAMPLES);
}
function showTrainingRequired(){
 const enabled=classes.some(c=>c.enabled!==false);const msg=enabled?'직접 학습에서 물건 2종 이상을 각각 최소 '+MIN_SAMPLES+'장 학습해 줘!':'룰렛에 사용할 물건을 하나 이상 선택해 줘!';
 $('feedback').textContent=msg;setSpeech(msg,true);updateFields();renderTraining();renderObjects();if(!$('settings').open)$('settings').showModal();switchTab(enabled?'training':'objects');
}
function updateButtons(){for(let id of ['startBtn','rerollBtn','confirmBtn','resetBtn'])$(id).classList.add('hidden');if(phase==='idle'||phase==='finished')$('startBtn').classList.remove('hidden');if(phase==='selection'){$('confirmBtn').classList.remove('hidden');if(remainingRerolls>0&&pool().length>1){$('rerollBtn').classList.remove('hidden');$('rerollBtn').textContent=`↻ 다시? (${remainingRerolls}/${config.rerollCount})`}}$('checkItemBtn').classList.toggle('hidden',phase!=='playing');if(phase==='playing')$('resetBtn').classList.remove('hidden')}
function pick(exclude){let choices=pool().filter(o=>o.key!==exclude);if(!choices.length)choices=pool();if(!choices.length){setSpeech('관리자 설정에서 미션 물품을 골라줘!',true);$('settings').showModal();switchTab('objects');return}chosen=choices[Math.floor(Math.random()*choices.length)];renderMission();}
function cancelSpin(){
 ++spinVersion;
 for(const id of spinTimers)clearTimeout(id);
 spinTimers=[];
 if(spinTimeout)clearTimeout(spinTimeout);
 spinTimeout=null;
 $('slot').classList.remove('spinning');
 $('slot').classList.remove('slot-landed');
}
function showReelItem(o){
 const p=pool(),n=p.length,index=p.findIndex(x=>x.key===o.key);
 reelGraphic(p[(index-1+n)%n],$('slotPrev'));
 reelGraphic(o,$('itemGraphic'));
 reelGraphic(p[(index+1)%n],$('slotNext'));
 $('itemName').textContent=o.name;
}

function spin(exclude){
 cancelSpin();const candidates=pool().filter(o=>o.key!==exclude);
 if(!candidates.length){phase='idle';updateButtons();showTrainingRequired();return}
 const target=candidates[Math.floor(Math.random()*candidates.length)];
 const catalogue=pool();const ticket=spinVersion;
 phase='spinning';playSfx(exclude?'reroll':'spin_start');updateButtons();robot('search');setSpeech('이번 미션을 뽑아 볼까?',true);
 $('slot').classList.add('spinning');
 // A contiguous reel advances in catalogue order, not unrelated random jumps.
 // Full rows are separate DOM elements; the bezel and camera never get rasterized into the reel.
 let elapsed=0;const totalSteps=19;
 const targetIndex=catalogue.findIndex(o=>o.key===target.key);
 const initialIndex=(targetIndex-totalSteps+1+catalogue.length*10)%catalogue.length;
 for(let i=0;i<totalSteps;i++){
  const t=i/(totalSteps-1);
  const delay=43+Math.round(245*t*t*t);
  elapsed+=delay;
  const id=setTimeout(()=>{
   if(ticket!==spinVersion||phase!=='spinning')return;
   const item=catalogue[(initialIndex+i)%catalogue.length];
   showReelItem(item);if(i%2===0)playSfx('spin_tick',.35);
   const win=$('slot-window');
   if(win&&win.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    win.getAnimations().forEach(a=>a.cancel());
    win.animate([
      {transform:'translateY(-14px)',opacity:.77},
      {transform:'translateY(0)',opacity:1}
    ],{duration:Math.min(235,delay+65),easing:'cubic-bezier(.2,.75,.3,1)'});
   }
  },elapsed);
  spinTimers.push(id);
 }

 spinTimeout=setTimeout(()=>{
  if(ticket!==spinVersion||phase!=='spinning')return;
  if(!pool().some(o=>o.key===target.key)){phase='idle';updateButtons();$('feedback').textContent='확장 AI 연결에 실패해 해당 물건은 이번 미션에서 제외됐어요. 다시 뽑아 주세요.';return;}
  chosen=target;renderMission();phase='selection';playSfx('select');
  $('slot').classList.remove('spinning');$('slot').classList.add('slot-landed');
  robot('talk');setSpeech(`이번 미션은 ${chosen.name}! ${chosen.desc}`,true);
  updateButtons();
 },elapsed+150);
}
async function startSelection(){
  if(trainingBusy||trainingMutation||aiBusy||liveCheckBusy)return;
  if(localPreload){$('feedback').textContent='AI 준비 확인 중…';await localPreload;}
  if(!['idle','finished'].includes(phase)||trainingBusy||trainingMutation||aiBusy||liveCheckBusy||$('settings').open)return;
  if(inferenceJob||inferenceStuck){$('feedback').textContent='이전 AI 분석이 끝나면 다시 미션을 뽑아 줘!';return;}
  if(LOCAL_ONLY&&!localReady){$('feedback').textContent='전용 AI 파일이 누락되었거나 손상되었어요. 관리자에게 알려 주세요.';return;}
  stopRound();const selectionToken=spinVersion;
  phase='loading-selection';updateButtons();
  remainingRerolls=Math.max(0,config.rerollCount);chosen=null;renderMission();
  try{
    if(!knn){
      const saved=await idbGet('training');
      if(selectionToken!==spinVersion||phase!=='loading-selection')return;
      if(!saved?.dataset||!Object.keys(saved.dataset).length){phase='idle';updateButtons();showTrainingRequired();return}
      $('feedback').textContent='직접 학습 자료를 불러오는 중…';
      try{await loadCustom()}catch(e){modelError('직접 학습 AI',e);if(config.mode==='custom')throw e}
    }
    if(selectionToken!==spinVersion||phase!=='loading-selection')return;
    if(pool().length&&config.classifierMode==='neural'){ $('feedback').textContent='신경망 분류 모델 준비 중…';await ensureNeuralHead(); }
    if(pool().length&&usesFeatureGuard()){ $('feedback').textContent='학습 특징 판별 기준 준비 중…';for(const [,t] of headEntries()){await qualityProfile(t);if(selectionToken!==spinVersion||phase!=='loading-selection')return;await sleep(0)}}
    // Expanded detector is already preloaded at startup; never load per reel item.
    if(selectionToken!==spinVersion||phase!=='loading-selection')return;
    phase='idle';spin(null);
  }catch(e){
    if(selectionToken===spinVersion&&phase==='loading-selection'){
      phase='idle';updateButtons();
      $('feedback').textContent='AI 준비 실패: '+String(e?.message||e).slice(0,120);
    }
  }
}
async function confirm(){
  if(phase!=='selection'||!chosen)return;
  phase='preparing'; const missionToken=spinVersion,mission=chosen;const current=()=>phase==='preparing'&&spinVersion===missionToken&&chosen===mission;updateButtons();
  $('feedback').textContent='카메라를 준비하는 중이야…';
  if(inferenceStuck||inferenceJob||aiBusy||liveCheckBusy||trainingBusy||trainingMutation){$('feedback').textContent='이전 AI 분석이 아직 종료되지 않았어요. 잠시 뒤 다시 시도하거나 페이지를 새로고침해 주세요.';phase='selection';updateButtons();return}
  const ready=isLiveCamera()||await startCamera();
  if(!current())return;
  if(!ready){phase='selection';updateButtons();$('feedback').textContent='카메라 권한을 확인한 뒤 다시 시도해 줘!';return}
  // A network/model failure must not consume the child's allotted time.
  try {
    $('feedback').textContent='AI 모델을 준비하는 중이야…';
    if(localReady&&localLabels.has(chosen.key)){}
    else if(chosen.kind==='coco')await loadCoco();
    else if(chosen.kind==='custom'){await loadCustom();if(!pool().some(c=>c.id===chosen.id))throw Error('해당 물품의 학습 자료가 부족합니다');if(config.classifierMode==='neural')await ensureNeuralHead()}
    else if(chosen.kind==='open')await loadClip();
  } catch(e){if(!current())return;modelError('미션 AI',e);phase='selection';updateButtons();$('feedback').textContent='AI 준비 실패: '+String(e.message||e).slice(0,110)+' · 설정의 AI 테스트에서 재시도해 줘.';return}
  if(!current())return;
  if(!isLiveCamera()){phase='selection';updateButtons();$('feedback').textContent='카메라가 준비되지 않았습니다. 다시 연결해 주세요.';return}
  if(inferenceJob||inferenceStuck||aiBusy||liveCheckBusy||trainingBusy||trainingMutation){phase='selection';updateButtons();$('feedback').textContent='이전 AI 분석이 끝난 뒤 다시 시작해 줘!';return;}
  invalidatePredictions();phase='playing';playSfx('start');inferenceFailures=0;lastVideoTime=-1;lastPredictedVideoTime=-1;lastFrameHealthyAt=performance.now();holdStart=0;holdKey='';confirmedFrames=0;lastInferenceAt=0;lastPred=[];lastCustom=[];lastClip=[];lastLocal=[];lastPositiveAt=0;timerDeadline=performance.now()+config.duration*1000;
  robot('search');setSpeech(`찾을 물건은 ${chosen.name}! 카메라에 보여줘! 시작!`,true);
  $('feedback').textContent=`찾을 물건: ${chosen.name} · ${chosen.kind==='open'?'화면 중앙에 크게 보여줘!':'카메라에 보여줘!'}`;startTimer();updateButtons();
}
function startTimer(){stopTimer();timeWarning30=false;timeWarning10=false;function tick(){if(phase!=='playing')return;if(activeInferenceSince&&performance.now()-activeInferenceSince>INFERENCE_TIMEOUT_MS){pauseForInferenceError('AI 응답이 너무 오래 걸려 미션을 중단했어. 다시 시도해 줘.');return}const t=Math.max(0,Math.ceil((timerDeadline-performance.now())/1000));$('clock').textContent=`${String(Math.floor(t/60)).padStart(2,'0')}:${String(t%60).padStart(2,'0')}`;$('clock').parentElement.classList.toggle('urgent',t<=10);
 if(t>0&&t<=30&&!timeWarning30&&config.duration>35){timeWarning30=true;playSfx('warning30');$('feedback').textContent='⏳ 30초 남았어! 물건을 찾아줘!';setSpeech('30초 남았어! 주변을 잘 찾아봐!',true)}
 if(t>0&&t<=10&&!timeWarning10){timeWarning10=true;playSfx('warning10');$('feedback').textContent='🚨 10초 남았어! 물건을 보여줘!';setSpeech('이제 10초! 서둘러서 물건을 보여줘!',true)}
 if(t===0)finish(false)}tick();if(phase==='playing')timerTask=setInterval(tick,120)}
function stopTimer(){if(timerTask){clearInterval(timerTask);timerTask=null}}
function pauseForInferenceError(message){
 if(phase!=='playing')return;
 clearCameraResults();
 stopTimer();playSfx('error');activeInferenceSince=0;phase='selection';lastPred=[];lastCustom=[];lastClip=[];
 holdStart=0;confirmedFrames=0;holdKey='';lastInferenceAt=0;
 $('progressFill').style.width='0%';$('clock').textContent=fmt(config.duration);$('clock').parentElement.classList.remove('urgent');
 $('feedback').textContent=message;
 $('engineStatus').textContent='인식 중단 · 재시도 가능';
 robot('think');updateButtons();
}

function stopRound(){clearInterval(resultCountdownTimer);resultCountdownTimer=null;invalidatePredictions();lastVideoTime=-1;lastPredictedVideoTime=-1;activeInferenceSince=0;lastInferenceAt=0;lastPred=[];lastCustom=[];lastClip=[];cancelSpin();stopTimer();if(returnTimeout){clearTimeout(returnTimeout);returnTimeout=null}holdStart=0;holdKey='';confirmedFrames=0;$('progressFill').style.width='0%'}
function confetti(){let el=$('confetti');el.replaceChildren();const colors=['#ffce19','#46e6ff','#fd51bd','#76fb86','#fff'];for(let i=0;i<125;i++){let p=document.createElement('div');p.className='particle';p.style.setProperty('--x',Math.random()*100+'%');p.style.setProperty('--dx',(Math.random()-.5)*300+'px');p.style.setProperty('--rot',Math.random()*180+'deg');p.style.setProperty('--dur',(1.6+Math.random()*2.4)+'s');p.style.setProperty('--color',colors[Math.floor(Math.random()*colors.length)]);p.style.animationDelay=(Math.random()*1.3)+'s';el.appendChild(p)}}
function finish(win,reason='timeout'){
 if(phase!=='playing')return;
 const winner=lastCustom[0];
 phase='finished';stopRound();robot(win?'success':'fail');playSfx(win?'fanfare':'fail');
 $('result').classList.toggle('victory',win);
 $('resultMedal').textContent=win?'🏆':reason==='wrong'?'🔎':'⏰';
 $('resultTitle').textContent=win?'성공!':reason==='wrong'?'아쉬워요!':'시간 초과!';
 $('resultDetail').textContent=win?`${chosen.name} 찾기 성공! 멋진 탐정이야!`:reason==='wrong'?`AI 판별: ${winner?displayName(winner.classIndex):'알 수 없음'} · 목표: ${chosen.name}`:'괜찮아! 다시 도전해 보자!';
 $('returnReminder').textContent=RETURN_MESSAGE;resultReadyAt=performance.now()+2500;$('resultAgain').disabled=true;clearTimeout(resultButtonTimer);resultButtonTimer=setTimeout(()=>{$('resultAgain').disabled=false},2500);
 $('result').classList.remove('hidden');if(win)confetti();else $('confetti').replaceChildren();
 setSpeech(RETURN_MESSAGE,true);
 const deadline=performance.now()+RESULT_MS;
 const countdown=()=>{$('resultCountdown').textContent=`${Math.max(0,Math.ceil((deadline-performance.now())/1000))}초 후 다음 탐정`;$('resultTimeFill').style.width=`${Math.max(0,100*(deadline-performance.now())/RESULT_MS)}%`};countdown();resultCountdownTimer=setInterval(countdown,100);
 updateButtons();returnTimeout=setTimeout(()=>resetGame(true),RESULT_MS);
}
function checkItem(){
 if(phase!=='playing'||!chosen)return;
 if(!isLiveCamera()||!lastInferenceAt||performance.now()-lastInferenceAt>PREDICTION_STALE_MS||!lastCustom.length){$('feedback').textContent='AI가 물건을 분석하는 중이야. 잠시 뒤 확인해 줘!';return}
 if(performance.now()>=timerDeadline){finish(false);return}
 const top=lastCustom[0];
 if(!top||!customAccept(lastCustom,top.classIndex)){$('feedback').textContent=top?'판별 보류 · '+recognitionFeedback(top):'물건을 카메라에 보여줘!';return}
 if(top.classIndex===chosen.id){
  if(holdKey===chosen.key&&confirmedFrames>=2&&lastPositiveAt-holdStart>=config.hold*1000)finish(true);
  else $('feedback').textContent='정답 후보야! 잠깐만 그대로 보여줘!';
 }else if(wrongKey===top.classIndex&&wrongFrames>=2&&wrongLast-wrongStart>=config.hold*1000){finish(false,'wrong');}
 else $('feedback').textContent='다른 물건으로 보여. 잠깐 더 보여주고 다시 확인해 줘!';
}
function resetGame(preserveSpeech=false){clearTimeout(resultButtonTimer);$('result').classList.remove('victory');$('confetti').replaceChildren();$('resultAgain').disabled=false;stopRound();$('detected').textContent='아직 없음';showCandidates([],'relative');$('engineStatus').textContent=camReady?'카메라 연결됨':'카메라 대기';phase='idle';chosen=null;remainingRerolls=config.rerollCount;renderMission();$('result').classList.add('hidden');$('clock').textContent=fmt(config.duration);$('clock').parentElement.classList.remove('urgent');$('feedback').textContent='미션을 뽑고 물건을 카메라에 보여줘!';robot('idle');setSpeech('다음 탐정 준비! 미션을 뽑아 보자!',true,preserveSpeech!==true);updateButtons()}
function fmt(t){return `${String(Math.floor(t/60)).padStart(2,'0')}:${String(t%60).padStart(2,'0')}`}
function modelError(where,e){console.error(where,e);$('engineStatus').textContent=`${where} 불러오기 실패`;if(phase==='playing')$('feedback').textContent='AI 모델을 불러오지 못했어요. 인터넷 연결을 확인해 주세요.'}
async function loadCoco(){
 if(LOCAL_ONLY)throw Error('전용 AI 배포판에서는 외부 COCO 모델을 사용하지 않습니다');
 if(model)return model;
 if(!modelUnderlying){
  modelUnderlying=(async()=>{
   if(!window.DetectiveVendors)throw Error('AI 로더 파일이 없습니다. js/vendor-loader.js 포함 여부를 확인하세요');
   await DetectiveVendors.ensure(['tf','coco'],text=>$('engineStatus').textContent=text);
   await tf.ready();
   $('engineStatus').textContent='기본 AI 가중치 다운로드 중…';
   const result=await cocoSsd.load({base:'lite_mobilenet_v2'});
   if(!result||typeof result.detect!=='function')throw Error('모델 초기화 결과가 올바르지 않습니다');
   model=result;$('engineStatus').textContent='기본 AI 준비 완료';return result;
  })();
  modelUnderlying.then(()=>{if(!model)modelUnderlying=null},()=>{modelUnderlying=null});
 }
 // Timeout only limits UI waiting; it does not launch a duplicate model download.
 return withDeadline(modelUnderlying,MODEL_READY_TIMEOUT_MS,'기본 AI 모델 다운로드');
}
// Keep a single actual MobileNet load alive even if the UI times out.
let mobileLoadTask=null,mobileSource='미로드';
async function loadMobileFeatureModel(){
 if(mobile)return mobile;
 if(!mobileLoadTask){
  const task=(async()=>{
   const options={version:2,alpha:0.5};
   if(await DetectiveVendors.localPack()){
    try{const m=await mobilenet.load({...options,modelUrl:'vendor/ai/model/model.json',inputRange:[0,1]});mobileSource='사이트 내 모델';return m}catch(e){console.warn('사이트 내 모델 로딩 실패, 공식 모델 재시도',e)}
   }
   const m=await mobilenet.load(options);mobileSource='공식 온라인 모델';return m;
  })();mobileLoadTask=task;
  task.then(m=>{mobile=m;mobileLoadTask=null},()=>{mobileLoadTask=null});
 }
 return withDeadline(mobileLoadTask,MODEL_READY_TIMEOUT_MS,'직접 학습 모델 다운로드');
}
async function loadCustom(){
 if(LOCAL_ONLY)throw Error('전용 AI 배포판에서는 외부 직접 학습 모델을 사용하지 않습니다');
 if(mobile&&knn)return true;
 if(customPromise)return customPromise;
 customPromise=(async()=>{
  await DetectiveVendors.ensure(['tf','mobilenet','knn'],text=>$('engineStatus').textContent=text);
  await tf.ready();$('engineStatus').textContent='직접 학습 모델 준비 중…';
  const loadedMobile=await loadMobileFeatureModel();
  const loadedKnn=knnClassifier.create();
  try{
   const backup=await idbGet('training');if(backup)validateTraining(backup);
   // IndexedDB stores the actual trained tensors AND their matching class metadata.
   // If localStorage was cleared, recover trained class names from this canonical backup.
   if(backup?.dataset && Array.isArray(backup.classes)){
    classes=eventClasses(backup.classes);
   }
   if(backup?.dataset){
    const dataset={};
    try{
     for(const [label,obj] of Object.entries(backup.dataset)){
      dataset[label]=tf.tensor2d(obj.data,obj.shape);
     }
     if(Object.keys(dataset).length)loadedKnn.setClassifierDataset(dataset);
    }catch(e){for(const t of Object.values(dataset))t.dispose();throw e}
   }
   mobile=loadedMobile;knn=loadedKnn;
   const counts=loadedKnn.getClassExampleCount();
   for(const c of classes)c.count=counts[c.id]||0;
   backgroundCount=counts.__background__||0;persistClasses();renderTraining();
   $('engineStatus').textContent='직접 학습 AI 준비';return true;
  }catch(e){loadedKnn.dispose();if(loadedMobile!==mobile)loadedMobile.model?.dispose?.();throw e}
 })();
 const task=customPromise;try{return await task}finally{if(customPromise===task)customPromise=null}
}
// All expanded objects share ONE model, initialized at page startup rather than per mission.
// Heavy ONNX downloads + inference run inside a same-origin Web Worker to keep the UI responsive.
let openLoadedModelId='';
function showOpenStatus(message,state='loading'){
 openState=state;
 const el=$('openStatus');
 if(el){el.textContent=message;el.dataset.status=state;el.title=message;}
}
function stopOpenWorker(){
 // Invalidate every previous load, even when the next load uses the same model ID.
 // Otherwise an old rejected init can destroy a freshly started Worker.
 ++openGeneration;
 const w=openWorker;openWorker=null;
 // Prevent obsolete responses from old workers and never leave a pending call unresolved.
 for(const rec of openPending.values()){clearTimeout(rec.timer);rec.reject(Error('확장 탐지 엔진이 종료되었습니다.'))}
 openPending.clear();w?.terminate();
 clip=null;clipPromise=null;openLoadedModelId='';openRequestedId='';
}
function startOpenWorker(){
 if(openWorker)return openWorker;
 if(typeof Worker==='undefined')throw Error('브라우저가 백그라운드 AI 실행을 지원하지 않습니다.');
 const w=new Worker('js/open-detector-worker.js?v=whalebook2',{type:'module',name:'AI 사물탐정 확장탐지'});
 openWorker=w;
 const rejectAll=error=>{
  if(openWorker!==w)return;
  for(const rec of openPending.values()){clearTimeout(rec.timer);rec.reject(error)}
  openPending.clear();
 };
 w.addEventListener('message',event=>{
  if(openWorker!==w)return;
  const data=event.data||{};
  if(data.type==='progress'){
   const pct=Number.isFinite(data.loaded)&&Number.isFinite(data.total)&&data.total>0?` ${Math.min(100,Math.round(data.loaded/data.total*100))}%`:'';
   const stateText=data.status==='host'?data.file:['download','progress'].includes(data.status)?`모델 가중치 다운로드${pct}`:data.status==='initiate'?'모델 파일 연결 중':data.status==='done'?'모델 파일 준비됨':'AI 초기화 중';
   showOpenStatus(`${OPEN_MODEL_LABELS[config.openModel]||'확장 AI'} · ${stateText}`);
   return;
  }
  const rec=openPending.get(data.id);if(!rec)return;
  openPending.delete(data.id);clearTimeout(rec.timer);
  if(data.type==='error')rec.reject(Error(data.message||'확장 모델 처리 실패'));
  else if(data.type==='result')rec.resolve(data.result);
 });
 w.addEventListener('error',event=>{
  if(openWorker!==w)return;
  console.error('open-detector-worker',event.message,event);
  rejectAll(Error(`확장 탐지 Worker 실행 실패: ${event.message||'모듈 네트워크/CORS 오류'}`));
 });
 w.addEventListener('messageerror',()=>rejectAll(Error('확장 탐지 Worker 메시지 처리 오류')));
 return w;
}
function callOpenWorker(type,payload,timeout){
 const w=startOpenWorker(),id=++openSeq;
 return new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>{
   openPending.delete(id);
   reject(Error(type==='init'?'모델 다운로드/초기화 시간 초과 (외부 모델 서버나 연결 확인)':'AI 분석 시간 초과'));
  },timeout);
  openPending.set(id,{resolve,reject,timer});
  try{w.postMessage({type,id,...payload})}catch(e){clearTimeout(timer);openPending.delete(id);reject(e)}
 });
}
async function loadClip(){
 if(LOCAL_ONLY)throw Error('전용 AI 배포판에서는 외부 확장 모델을 사용하지 않습니다');
 const modelId=OPEN_DETECTOR_MODELS.mobileclip;
 if(clip&&openLoadedModelId===modelId)return clip;
 if(clipPromise&&openRequestedId===modelId)return clipPromise;
 if(openWorker)stopOpenWorker();
 const generation=++openGeneration;
 openFailure=null;openRequestedId=modelId;
 showOpenStatus(`${OPEN_MODEL_LABELS[config.openModel]} · 준비 중…`);
 const task=Promise.resolve().then(()=>callOpenWorker('init',{modelId},120000)).then(()=>{
  if(openGeneration!==generation||openRequestedId!==modelId)throw Error('이전 확장 AI 초기화가 취소되었습니다');
  openLoadedModelId=modelId;
  clip=(image,labels,options)=>callOpenWorker('detect',{image,labels,options},INFERENCE_TIMEOUT_MS);
  showOpenStatus(`${OPEN_MODEL_LABELS[config.openModel]} · 준비 완료`,'ready');
  return clip;
 }).catch(e=>{
  // No impossible missions: if the remote model cannot load, remove only expanded missions.
  if(openGeneration===generation&&openRequestedId===modelId){stopOpenWorker();openFailure=e;
   showOpenStatus(`확장 AI 실패: ${String(e.message||e).slice(0,90)} · 설정에서 재시도`,'failed');
   if(chosen?.kind==='open'&&phase==='selection'){phase='idle';chosen=null;updateButtons();$('feedback').textContent='확장 AI 연결에 실패해 해당 물건을 제외했어요. 다시 미션을 뽑아 주세요.';}
   console.error('확장 탐지 모델 초기화 실패:',e);
   if(phase==='idle'||phase==='selection')renderMission();
  }
  throw e;
 });
 clipPromise=task;
 return task;
}
function warmupAI(){if(localReady||LOCAL_ONLY)return;
 // Load sequentially on low-memory Chromebooks: no simultaneous model compilation spike.
 // Preload happens when the page starts, NEVER when a particular roulette item appears.
 if(config.mode==='custom'){showOpenStatus('행사 7종 · 직접 학습 AI','off');return}
 const base=loadCoco().catch(e=>console.warn('기본 AI 사전 로딩 실패:',e));
 if(config.clipMode==='on'&&OPEN.some(o=>config.enabled.includes(o.key))){
  showOpenStatus('경량 확장 AI 대기 · 기본 AI 준비 후 시작','loading');
  base.then(()=>{if(config.mode!=='custom'&&config.clipMode==='on'&&OPEN.some(o=>config.enabled.includes(o.key)))return loadClip()})
   .catch(e=>console.warn('경량 확장 AI 사전 로딩 실패:',e));
 }else showOpenStatus('확장 AI 사용 안 함','off');
}
// MobileCLIP classifies the item held at the camera centre, rather than predicting bounding boxes.
// Every request compares ALL classes, including empty-background examples, not only the chosen item.
function openLabelToObject(label){return OPEN.find(o=>o.key===label)}
function takeFrame(source=null){
 const v=source||$('video');const w=v.videoWidth||v.width,h=v.videoHeight||v.height;
 if(!w||!h)throw Error('카메라 영상이 준비되지 않았습니다.');
 const c=document.createElement('canvas');c.width=256;c.height=256;
 const side=Math.min(w,h)*.85;
 c.getContext('2d').drawImage(v,(w-side)/2,(h-side)/2,side,side,0,0,256,256);
 return c;
}
async function detectOpenObjects(sourceCanvas=null,target=chosen,all=false){
 const requestedModel=OPEN_DETECTOR_MODELS.mobileclip;
 const detector=await loadClip();
 if(openLoadedModelId!==requestedModel)throw Error('확장 AI 설정이 변경되었습니다. 다시 시도하세요.');
 const image=takeFrame(sourceCanvas).toDataURL('image/jpeg',.78);
 const begin=performance.now();
 const result=await detector(image,[],{});
 lastOpenInferenceMs=Math.round(performance.now()-begin);openPredictionCount++;
 // Model scores are relative ranking values, not calibrated probabilities.
 const normalized=(Array.isArray(result)?result:[]).filter(r=>r&&Number.isFinite(r.score)&&Number.isFinite(r.similarity)).sort((a,b)=>b.score-a.score);
 const top=normalized[0],runner=normalized[1];
 const confident=top&&top.label!=='__none__'&&top.similarity>=.18&&top.score>=.38&&top.score-(runner?.score||0)>=.08;
 return normalized.filter(r=>r.label!=='__none__').map(r=>({
  key:r.label,label:r.label,score:r.score,
  similarity:r.similarity,verified:confident&&r.label===top.label,bbox:null
 }));
}
function cameraButtons(connecting=false){
 $('camBtn').textContent=connecting?'취소':camReady?'⏹ 카메라 끄기':'📷 카메라 켜기';
 $('trainCamBtn').textContent=connecting?'연결 취소':camReady?'⏹ 학습 카메라 끄기':'📷 학습 카메라 켜기';
 $('cameraChangeBtn').disabled=connecting;
}
function cameraEmpty(message){const el=$('camEmpty'),hint=document.createElement('small');hint.textContent=message;el.replaceChildren('📷',hint);el.classList.remove('hidden')}
function clearCameraResults(){invalidatePredictions();$('detected').textContent='아직 없음';$('progressFill').style.width='0%';showCandidates([],'relative');const c=$('overlay');c.getContext('2d').clearRect(0,0,c.width,c.height)}
async function startCamera(force=false){
 if(force)stopCamera();
 if(isLiveCamera())return true;
 if(cameraPromise)return cameraPromise;
 if(stream){const wasPreparing=phase==='preparing';stopCamera();if(wasPreparing){phase='preparing';updateButtons()}}
 const session=++cameraSession,controller=new AbortController();cameraController=controller;
 const signal=controller.signal;
 cameraButtons(true);cameraEmpty('카메라 연결 및 선택 중…');$('engineStatus').textContent='카메라 연결 중';
 const task=(async()=>{
  let acquired=null,playTimer=null;
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('HTTPS 또는 localhost에서 카메라를 실행해 주세요');
   acquired=await window.CameraPick.open({facingMode:'environment',width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}},{signal,force});
   if(session!==cameraSession){acquired.getTracks().forEach(t=>t.stop());return false}
   stream=acquired;
   const video=$('video');video.srcObject=acquired;$('trainPreview').srcObject=acquired;
   // A hidden training video must never block game startup.
   await Promise.race([video.play(),new Promise((_,reject)=>{playTimer=setTimeout(()=>reject(Error('카메라 영상 재생 시간 초과')),8000)})]);
   if(session!==cameraSession){acquired.getTracks().forEach(t=>t.stop());return false}
   if(!video.videoWidth||!acquired.getVideoTracks().some(t=>t.readyState==='live'))throw Error('카메라에서 영상이 들어오지 않습니다');
   camReady=true;lastVideoTime=-1;lastPredictedVideoTime=-1;lastFrameHealthyAt=performance.now();
   for(const track of acquired.getVideoTracks()){
    track.addEventListener('ended',()=>{if(stream===acquired){stopCamera();cameraEmpty('카메라 연결이 끊겼습니다. 다시 연결해 주세요.')}},{once:true});
    if(track.applyConstraints)track.applyConstraints({width:{ideal:1280},height:{ideal:720},frameRate:{ideal:30}}).catch(()=>{});
   }
   if($('settings').open&&!$('training').classList.contains('hidden'))$('trainPreview').play().catch(()=>{});
   $('camEmpty').classList.add('hidden');cameraButtons();$('engineStatus').textContent='카메라 연결됨';
   runDetection();return true;
  }catch(e){
   acquired?.getTracks().forEach(t=>t.stop());
   if(session===cameraSession){if(stream===acquired)stream=null;camReady=false;$('video').srcObject=null;$('trainPreview').srcObject=null;cameraButtons();clearCameraResults();const cancelled=e?.name==='AbortError';$('engineStatus').textContent=cancelled?'카메라 대기':'카메라 실패';cameraEmpty(cancelled?'카메라 켜기를 눌러 주세요':window.CameraPick.message(e));if(!cancelled)console.warn('camera',e)}
   return false;
  }finally{clearTimeout(playTimer)}
 })();
 cameraPromise=task;
 try{return await task}finally{if(cameraPromise===task){cameraPromise=null;cameraController=null;cameraButtons()}}
}
function stopCamera(){
 ++cameraSession;cameraController?.abort();cameraController=null;cameraPromise=null;lastVideoTime=-1;lastPredictedVideoTime=-1;
 if(phase==='playing'||phase==='preparing'){phase='selection';stopTimer();$('clock').textContent=fmt(config.duration);$('clock').parentElement.classList.remove('urgent');$('feedback').textContent='카메라가 꺼졌어. 다시 켜고 미션을 시작해 줘!';updateButtons()}
 const old=stream;stream=null;camReady=false;old?.getTracks().forEach(t=>t.stop());
 $('video').srcObject=null;$('trainPreview').srcObject=null;
 clearCameraResults();cameraButtons();cameraEmpty('카메라 켜기를 눌러 주세요');$('engineStatus').textContent='카메라 꺼짐';
}
function drawBoxes(preds){const cn=$('overlay'),v=$('video');if(!v.videoWidth)return;if(cn.width!==v.videoWidth)cn.width=v.videoWidth;if(cn.height!==v.videoHeight)cn.height=v.videoHeight;const c=cn.getContext('2d');c.clearRect(0,0,cn.width,cn.height);c.lineWidth=4;c.font=`bold ${Math.max(16,cn.width/45)}px system-ui`;for(const p of preds.filter(p=>p.score>.38)){let [x,y,w,h]=p.bbox;const isHit=(chosen?.kind==='coco'&&p.class===chosen.key)||(chosen?.kind==='open'&&p.class===chosen.name);c.strokeStyle=isHit?'#42ff96':'#5deeff';c.fillStyle=isHit?'#42ff96':'#5deeff';c.strokeRect(x,y,w,h);let label=`${p.class} ${Math.round(p.score*100)}%`;c.fillText(label,x+5,Math.max(28,y-8))}}
const ALL_ITEMS=[...COCO,...OPEN];
const displayName=key=>key==='__background__'?'배경 / 다른 물건':classes.find(o=>o.id===key)?.name||ALL_ITEMS.find(o=>o.key===key)?.name||key;
function showCandidates(candidates,kind){
 const el=$('candidateList');if(!el)return;
 const valid=(candidates||[]).filter(c=>Number.isFinite(c.score)&&c.score>=0).sort((a,b)=>b.score-a.score).slice(0,4);
 el.replaceChildren();
 $('candidateHint').textContent=recognitionLabel()+' · AI 상대 점수 (실제 정답 확률 아님)';
 if(!valid.length){el.textContent='AI 분석 대기 중';return;}
 for(const [index,c] of valid.entries()){
  const line=document.createElement('div');line.className='candidate-row';if(index===0)line.classList.add('candidate-winner');
  const name=document.createElement('span');name.textContent=(index===0?'1위 · ':'')+displayName(c.key);
  const track=document.createElement('div');track.className='candidate-track';
  const fill=document.createElement('i');fill.style.width=`${Math.min(100,Math.round(c.score*100))}%`;track.append(fill);
  const pct=document.createElement('strong');pct.textContent=confidenceText(c.score);
  if(c.key===chosen?.key)line.classList.add('candidate-target');
  line.append(name,track,pct);el.append(line);
 }
}
function exceedsRecognitionThreshold(score){return Number.isFinite(score)&&score>RECOGNITION_THRESHOLD&&score<=1}
function confidenceText(score){const pct=(score*100).toFixed(1);return pct==='70.0'&&score!==RECOGNITION_THRESHOLD?(score>RECOGNITION_THRESHOLD?'>70.0%':'<70.0%'):pct+'%'}
function recognitionLabel(mode=config.recognitionMode){return RECOGNITION_MODES[normalizeRecognitionMode(mode)].label}
function recognitionHint(mode=config.recognitionMode){return RECOGNITION_MODES[normalizeRecognitionMode(mode)].hint}
function usesFeatureGuard(mode=config.recognitionMode){return normalizeRecognitionMode(mode)!=='score'}
function guardCutoff(cutoff,mode){return mode==='balanced'?Math.max(.15,cutoff-BALANCED_GUARD_RELAXATION):cutoff}
function validScore(score){return Number.isFinite(score)&&score>=0&&score<=1}
function recognitionFeedback(top,mode=config.recognitionMode){
 if(!top)return '물건을 카메라에 보여줘!';
 if(mode==='balanced'&&top.pairConflict)return '종이인지 휴대폰인지 헷갈려요. 물건만 화면 가운데에 크게 보여줘!';
 if(mode==='balanced'&&top.crossClassConflict)return '다른 물건과 헷갈려요. 찾은 물건만 화면 가운데에 크게 보여줘!';
 if(mode!=='legacy'&&!exceedsRecognitionThreshold(top.confidence))return '1위 점수가 70%를 넘도록 물건을 보여줘!';
 if(usesFeatureGuard(mode)&&top.featureWarning)return '물건을 조금 더 가까이 보여주거나 방향을 바꿔 줘!';
 return '물건이 잘 보이도록 다시 보여줘!';
}
function recognitionReason(top,mode=config.recognitionMode){
 if(!top)return '분류 결과 없음';
 if(top.accepted)return top.pairCorrected?'정답 후보 · 종이/휴대폰 교차 보정':'정답 후보';
 if(mode==='balanced'&&top.pairConflict)return '종이/휴대폰 교차 확인 불일치 · 판별 보류';
 if(mode==='balanced'&&top.crossClassConflict)return '다른 물품의 학습 특징이 더 가까움 · 판별 보류 ('+displayName(top.crossClassConflict)+')';
 if(mode!=='legacy'&&!exceedsRecognitionThreshold(top.confidence))return '70% 초과 기준 미충족';
 if(usesFeatureGuard(mode)&&top.featureWarning)return '학습 특징 유사도 기준 미충족';
 return '1위 동점 또는 학습 기준 미충족';
}
function localAccept(results,key,mode=config.recognitionMode,manifest=localModelManifest){
 const p=results[0],runner=results[1];
 if(!p||p.key!==key||key==='__background__'||!validScore(p.score)||(runner&&(!validScore(runner.score)||p.score<=runner.score)))return false;
 if(mode==='legacy')return p.score>=(manifest?.min_score??.68)&&p.score-(runner?.score??0)>=(manifest?.min_margin??.15);
 return exceedsRecognitionThreshold(p.score)&&(mode!=='balanced'||p.score-(runner?.score??0)>=(manifest?.min_margin??.15));
}
function customAccept(results,id,mode=config.recognitionMode){
 const p=results[0],r=results[1],counts=knn?.getClassExampleCount()||{};mode=normalizeRecognitionMode(mode);
 if(!p||p.classIndex!==id||!RECOMMENDED.includes(id)||(counts[id]||0)<MIN_SAMPLES||!validScore(p.confidence)||(r&&(!validScore(r.confidence)||p.confidence<=r.confidence)))return false;
 if(mode!=='legacy'&&!exceedsRecognitionThreshold(p.confidence))return false;
 if(mode==='balanced'&&(p.pairConflict||p.crossClassConflict))return false;
 if(!usesFeatureGuard(mode))return true;
 return Number.isFinite(p.featureSimilarity)&&Number.isFinite(p.featureCutoff)&&p.featureSimilarity>=guardCutoff(p.featureCutoff,mode);
}
function readTarget(){
 if(!chosen||phase!=='playing'||!lastInferenceAt||performance.now()-lastInferenceAt>PREDICTION_STALE_MS)return false;
 const now=performance.now();if(now>=timerDeadline){finish(false);return false}
 let ok=false;
 if(localReady&&localLabels.has(chosen.key))ok=localAccept(lastLocal,chosen.key);
 else if(chosen.kind==='coco'&&config.mode!=='custom')ok=lastPred.some(p=>p.class===chosen.key&&(config.recognitionMode==='legacy'?p.score>=.58:exceedsRecognitionThreshold(p.score)));
 else if(chosen.kind==='custom'&&config.mode!=='general')ok=customAccept(lastCustom,chosen.id);
 else if(chosen.kind==='open'&&config.clipMode==='on'){const p=lastClip[0];ok=Boolean(p&&p.key===chosen.key&&p.verified&&(config.recognitionMode==='legacy'||exceedsRecognitionThreshold(p.score)))}
 // An incorrect manual confirmation must be based on stable, distinct analyzed frames too.
 const candidate=lastCustom[0];
 if(!ok&&candidate&&candidate.classIndex!==chosen.id&&customAccept(lastCustom,candidate.classIndex)){
  if(wrongKey!==candidate.classIndex||now-wrongLast>CONFIRM_MAX_GAP_MS){wrongKey=candidate.classIndex;wrongStart=now;wrongFrames=0;}
  wrongLast=now;wrongFrames++;
 }else clearWrongCandidate();
 if(ok){
  if(holdKey!==chosen.key||(lastPositiveAt&&now-lastPositiveAt>CONFIRM_MAX_GAP_MS)){holdKey=chosen.key;holdStart=now;confirmedFrames=0}
  lastPositiveAt=now;confirmedFrames++;const elapsed=now-holdStart;
  $('progressFill').style.width=Math.min(100,100*elapsed/(config.hold*1000))+'%';
  $('feedback').textContent=`${chosen.name} 판별 중… ${confirmedFrames}회 확인`;
  if(elapsed>=config.hold*1000&&confirmedFrames>=2)finish(true);
 }else{
  holdStart=0;holdKey='';confirmedFrames=0;lastPositiveAt=0;$('progressFill').style.width='0%';
  const top=lastCustom[0];
  $('feedback').textContent=(top?.pairConflict||top?.crossClassConflict)?recognitionFeedback(top):top?.classIndex===chosen.id&&!customAccept(lastCustom,chosen.id)?`${chosen.name} ${confidenceText(top.confidence)} · ${recognitionFeedback(top)}`:`찾을 물건: ${chosen.name} · 카메라에 보여줘!`;
 }
 return ok;
}
const featureCache=new WeakMap(), qualityProfiles=new WeakMap(), paperPhoneCache=new WeakMap();
async function normalizedTensorRows(t){let rows=featureCache.get(t);if(!rows){rows=DetectiveQuality.normalizeRows(await t.data(),t.shape[1]);featureCache.set(t,rows)}return rows}
async function qualityProfile(t){const rows=await normalizedTensorRows(t);let cutoff=qualityProfiles.get(t);if(cutoff===undefined){cutoff=DetectiveQuality.profile(rows,t.shape[1]);qualityProfiles.set(t,cutoff)}return {rows,cutoff}}
// One decision policy for camera, mission, manual confirmation and photo tests.
// Skip the extra nearest-example scan in score mode; the strict modes must never silently bypass a failed guard.
// Mean of the three nearest normalized training examples: equal evidence count per class.
function classSupport3(q,rows){
 let a=-1,b=-1,c=-1;
 for(let i=0;i<rows.length;i+=q.length){let v=0;for(let j=0;j<q.length;j++)v+=q[j]*rows[i+j];if(v>a){c=b;b=a;a=v}else if(v>b){c=b;b=v}else if(v>c)c=v;}
 return (a+b+c)/3;
}
async function reviewCrossClass(top,q,ds){
 const own=ds[top.classIndex];if(!own||own.shape[0]<MIN_SAMPLES)return;
 const ownSupport=classSupport3(q,await normalizedTensorRows(own));
 let strongest=ownSupport,rival=null;
 for(const [id,t] of Object.entries(ds)){
  if(id===top.classIndex||!isEventLabel(id)||t.shape[0]<MIN_SAMPLES)continue;
  const support=classSupport3(q,await normalizedTensorRows(t));
  if(support>strongest){strongest=support;rival=id;}
 }
 if(rival&&strongest-ownSupport>=CROSS_CLASS_MARGIN)top.crossClassConflict=rival;
}
async function classifyFeature(raw,mode,head,policy=config.recognitionMode){
 policy=normalizeRecognitionMode(policy);
 const ds=knn.getClassifierDataset();let results=mode==='neural'?DetectiveNeural.predict(head,raw):await rankFeatures(raw,ds);
 let q=null;const query=()=>q||(q=DetectiveQuality.unit(raw));
 if(mode==='neural'&&policy==='balanced'&&DetectivePaperPhone.pair(results[0]?.classIndex)){
  const p=ds[DetectivePaperPhone.PAPER],f=ds[DetectivePaperPhone.PHONE];
  if(p&&f&&p.shape[0]>=MIN_SAMPLES&&f.shape[0]>=MIN_SAMPLES){
   const paperRows=await normalizedTensorRows(p),phoneRows=await normalizedTensorRows(f);
   let byPhone=paperPhoneCache.get(p);if(!byPhone){byPhone=new WeakMap();paperPhoneCache.set(p,byPhone)}
   if(!byPhone.has(f))byPhone.set(f,DetectivePaperPhone.fit(paperRows,phoneRows,raw.length));
   results=DetectivePaperPhone.review(results,query(),byPhone.get(f),paperRows,phoneRows);
  }
 }
 const top=results[0];if(!top)return results;
 if(usesFeatureGuard(policy)){
  const t=ds[top.classIndex];
  if(t&&t.shape[0]>=MIN_SAMPLES){const {rows,cutoff}=await qualityProfile(t);const similarity=DetectiveQuality.nearest(query(),rows);top.featureSimilarity=similarity;top.featureCutoff=cutoff;top.appliedFeatureCutoff=guardCutoff(cutoff,policy);top.featureWarning=similarity<top.appliedFeatureCutoff;}
 }
 // Only review a candidate that otherwise qualifies. Keep the original score and rank:
 // conflicting evidence requests another view, never automatically accepts the rival.
 // Similarity mode already compares all trained classes; score/legacy policies stay intact.
 if(mode==='neural'&&policy==='balanced'&&customAccept(results,top.classIndex,policy))await reviewCrossClass(top,query(),ds);
 top.accepted=customAccept(results,top.classIndex,policy);return results;
}
function winnerName(id){return id==='__tie__'?'동점/보류':id==='__unknown__'?'판별 보류':displayName(id)}
function unitVector(raw){let norm=0;for(const x of raw)norm+=x*x;if(!Number.isFinite(norm)||norm<=1e-12)throw Error('유효하지 않은 영상 특징');const inv=1/Math.sqrt(norm);return Float32Array.from(raw,x=>x*inv)}
function classSimilarity(query,rows,width){
 const top=[];const k=5;
 for(let i=0;i<rows.length;i+=width){let dot=0;for(let j=0;j<width;j++)dot+=query[j]*rows[i+j];
  if(top.length<k||dot>top[top.length-1]){top.push(dot);top.sort((a,b)=>b-a);if(top.length>k)top.pop()}}
 return top.reduce((a,b)=>a+b,0)/top.length;
}
async function rankFeatures(raw,dataset){
 const query=unitVector(raw), scores=[];
 for(const [classIndex,t] of Object.entries(dataset)){
  if(!isEventLabel(classIndex)||t.shape[0]<MIN_SAMPLES)continue;
  const width=t.shape[1];if(width!==query.length)throw Error('학습 특징 크기가 현재 모델과 맞지 않습니다');
  const rows=await normalizedTensorRows(t);
  scores.push({classIndex,similarity:classSimilarity(query,rows,width)});
 }
 scores.sort((a,b)=>b.similarity-a.similarity);if(!scores.length)return [];
 // A softmax of class-balanced nearest-example similarities: relative ranking, not calibrated probability.
 const top=scores[0].similarity;const sum=scores.reduce((a,b)=>a+Math.exp((b.similarity-top)/.08),0);
 return scores.map(p=>({classIndex:p.classIndex,confidence:Math.exp((p.similarity-top)/.08)/sum}));
}
let neuralHead=null,neuralRefs=null,neuralTask=null,neuralGeneration=0;
const classifierLabel=()=>config.classifierMode==='neural'?'신경망 전이학습':'최근접 특징 비교';
function headEntries(){return Object.entries(knn?.getClassifierDataset()||{}).filter(([id,t])=>isEventLabel(id)&&t.shape[0]>=MIN_SAMPLES).sort(([a],[b])=>a.localeCompare(b))}
function sameHeadEntries(a,b){return !!a&&a.length===b.length&&a.every(([id,t],i)=>id===b[i][0]&&t===b[i][1])}
function headStatus(text){$('headStatus').textContent=text}
async function featureFingerprint(groups){
 if(!globalThis.crypto?.subtle)return null;
 const parts=[];for(const g of groups){const raw=g.rows instanceof Float32Array?g.rows:Float32Array.from(g.rows);const digest=await crypto.subtle.digest('SHA-256',raw);parts.push([g.id,g.width,raw.length,Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')])}
 return JSON.stringify(['mobilenet-v2-alpha0.5-dense32-adam36-v1',parts]);
}
function validCachedHead(c,key,groups){
 if(!key||c?.key!==key)return false;const m=c.model,d=groups[0].width,H=32,C=groups.length;
 if(!m||m.d!==d||m.H!==H||m.C!==C||!Array.isArray(m.labels)||m.labels.length!==C||!groups.every((g,i)=>m.labels[i]===g.id))return false;
 return [['w',d*H],['b',H],['v',H*C],['c',C]].every(([k,n])=>m[k] instanceof Float32Array&&m[k].length===n&&m[k].every(x=>Number.isFinite(x)&&Math.abs(x)<1e6));
}
function invalidateNeural(){neuralGeneration++;neuralHead=null;neuralRefs=null;headStatus('학습 자료 변경 · 신경망 모델을 다시 학습합니다.');}
async function ensureNeuralHead(){
 const entries=headEntries();if(entries.length<2)throw Error('물품 2종 이상을 각각 5장 이상 학습해 주세요.');
 if(neuralHead&&sameHeadEntries(neuralRefs,entries))return neuralHead;
 if(neuralTask){await neuralTask;return ensureNeuralHead()}
 const generation=neuralGeneration;
 const task=(async()=>{headStatus('신경망 모델 학습 준비 중…');const groups=[];
  for(const [id,t] of entries)groups.push({id,width:t.shape[1],rows:await t.data()});
  let key=null,cached=null;try{key=await featureFingerprint(groups);if(key)cached=await idbGet('neuralHead')}catch(e){console.warn('신경망 캐시 확인 실패',e)}
  const reused=validCachedHead(cached,key,groups);
  const model=reused?cached.model:await DetectiveNeural.train(groups,{onProgress:({epoch,epochs})=>{headStatus(`신경망 학습 ${epoch}/${epochs} · ${groups.length}개 분류`);$('engineStatus').textContent=`신경망 학습 ${epoch}/${epochs}`;if(phase==='loading-selection'||phase==='preparing')$('feedback').textContent=`신경망 학습 ${epoch}/${epochs} · 기존 학습 자료 사용 중`;}});
  if(generation!==neuralGeneration||!sameHeadEntries(entries,headEntries()))throw Error('학습 자료가 변경되었습니다. 다시 학습해 주세요.');
  let cacheSaved=reused;if(!reused&&key){try{await idbSet('neuralHead',{key,model});cacheSaved=true}catch(e){console.warn('신경망 캐시 저장 실패: 특징 데이터는 유지',e)}}
  if(generation!==neuralGeneration||!sameHeadEntries(entries,headEntries()))throw Error('학습 자료가 변경되었습니다. 다시 학습해 주세요.');
  neuralHead=model;neuralRefs=entries;headStatus(`신경망 준비 완료 · ${groups.length}개 물품 분류 · ${reused?'저장 모델 재사용':cacheSaved?'모델 저장 완료':'현재 실행에서만 재사용'}`);$('engineStatus').textContent='신경망 분류 AI 준비';return model;
 })();neuralTask=task;
 try{return await task}catch(e){headStatus('신경망 학습 실패: '+e.message);throw e}finally{if(neuralTask===task)neuralTask=null}
}
function requireTrainedClasses(){const counts=knn?.getClassExampleCount()||{};if(RECOMMENDED.filter(id=>(counts[id]||0)>=MIN_SAMPLES).length<2)throw Error('물품 2종 이상을 각각 최소 '+MIN_SAMPLES+'장 학습해 주세요.');return counts}
async function extractTrainedFeature(source){const emb=tf.tidy(()=>mobile.infer(source,true));try{const raw=await emb.data();if(raw.length!==FEATURE_WIDTH)throw Error('영상 특징 규격이 다릅니다');unitVector(raw);return raw}finally{emb.dispose()}}
async function predictTrained(source){requireTrainedClasses();const mode=config.classifierMode,policy=config.recognitionMode;const head=mode==='neural'?await ensureNeuralHead():null;const raw=await extractTrainedFeature(source);return classifyFeature(raw,mode,head,policy)}
$('trainHeadBtn').onclick=async()=>{if(trainingBusy||trainingMutation||aiBusy||liveCheckBusy||inferenceJob||!['idle','finished','selection'].includes(phase))return;trainingBusy=true;renderTraining();try{await loadCustom();await ensureNeuralHead()}catch(e){headStatus('신경망 학습 실패: '+e.message)}finally{trainingBusy=false;renderTraining();renderObjects()}};

async function doPredict(){
 const predictionId=++latestPredictionId;
 if(!camReady||!$('video').videoWidth||$('video').readyState<2)throw Error('카메라에서 영상 프레임을 받지 못했습니다');
 const activeStream=stream, activeSession=cameraSession, target=phase==='playing'?chosen:null;
 const testing=phase!=='playing';
 const useLocal=localReady&&(testing||Boolean(target&&localLabels.has(target.key)));
 const useCoco=!useLocal&&config.mode!=='custom'&&(testing||target?.kind==='coco');
 const useCustom=!useLocal&&config.mode!=='general'&&(testing||target?.kind==='custom');
 const useClip=!useLocal&&config.mode!=='custom'&&config.clipMode==='on'&&clip&&(testing||target?.kind==='open');
 let msgs=[],preds=[],custom=[],clips=[],locals=[];
 if(useLocal){locals=await detectLocal($('video'));msgs.push(...locals.slice(0,3).filter(x=>x.key!=='__background__').map(x=>`${displayName(x.key)}: 상대점수 ${(x.score*100).toFixed(1)}%`))}
 if(useCoco){try{const m=await loadCoco();preds=await m.detect($('video'),12,.28);msgs.push(...preds.slice(0,5).map(p=>`${p.class}: ${Math.round(p.score*100)}%`))}catch(e){modelError('기본 AI',e);if(target?.kind==='coco')throw e}}
 if(useCustom){try{await loadCustom();if(knn.getNumClasses()>=2||testing){custom=await predictTrained($('video'));msgs.push(...custom.slice(0,2).map(p=>`${displayName(p.classIndex)}: ${confidenceText(p.confidence)}`))}}catch(e){modelError('학습 AI',e);if(target?.kind==='custom'||testing)throw e}}
 if(useClip){try{
   clips=await detectOpenObjects();
   msgs.push(...clips.slice(0,3).map(p=>`${openLabelToObject(p.label)?.name||p.label}: 상대점수 ${Math.round(p.score*100)}%${p.verified?' ✓':''}`));
  }catch(e){modelError('확장 탐지',e);if(target?.kind==='open')throw e}}
 // Never attribute a stale inference to a different stream or a different mission.
 if(predictionId!==latestPredictionId||!camReady||cameraSession!==activeSession||stream!==activeStream||(target&&(chosen!==target||phase!=='playing'))||!['playing','selection','idle','finished'].includes(phase))return;
 lastPred=preds;lastCustom=custom;lastClip=clips;lastLocal=locals;
 drawBoxes(target?.kind==='open'||useLocal?[]:preds);
 lastInferenceAt=performance.now();$('detected').textContent=custom[0]?.accepted===false?`판별 보류 · ${displayName(custom[0].classIndex)} ${confidenceText(custom[0].confidence)}`:msgs.length?msgs[0]:'인식 물품 없음';
 const mode=target?.kind||chosen?.kind;
 if(useLocal)showCandidates(locals,'relative');
 else if(mode==='open'&&clips.length)showCandidates(clips.map(x=>({key:x.key,score:x.score})),'relative');
 else if(custom.length)showCandidates(custom.map(x=>({key:x.classIndex,score:x.confidence})),'relative');
 else if(preds.length)showCandidates(preds.map(x=>({key:x.class,score:x.score})).sort((a,b)=>b.score-a.score),'coco');
 else showCandidates([],'relative');
 if(phase==='playing')readTarget();
}
async function runDetection(){
 // One inference loop per camera generation. If a replacement camera arrives while
 // the old loop is winding down, the finally block starts a fresh loop for it.
 if(loopActive)return;
 loopActive=true;
 const detectionSession=cameraSession;
 try{
  while(camReady && cameraSession===detectionSession){
   if(phase==='playing'){
    try{
     const currentTime=$('video').currentTime;
     const track=stream?.getVideoTracks()?.[0];
     if(!track||track.readyState!=='live'||!camReady)throw Error('카메라 연결이 종료되었습니다');
     // Video may be visible while the camera is frozen. Check media timestamps before each inference.
     if($('video').readyState<2||!$('video').videoWidth){
      if(performance.now()-lastFrameHealthyAt>CAMERA_FRAME_TIMEOUT_MS)throw Error('카메라 영상이 준비되지 않습니다');
      await sleep(250);continue;
     }
     if(currentTime!==lastVideoTime){lastVideoTime=currentTime;lastFrameHealthyAt=performance.now()}
     else if(performance.now()-lastFrameHealthyAt>CAMERA_FRAME_TIMEOUT_MS)throw Error('카메라 영상이 멈췄습니다');
     // Only classify fresh video frames; repeated processing of one frozen frame must not count twice.
     if(currentTime===lastPredictedVideoTime){await sleep(90);continue}
     lastPredictedVideoTime=currentTime;
     activeInferenceSince=performance.now();
     // A never-settling model call must not deadlock the detection loop.
     let inferenceTimeoutId;
     try {
      if(inferenceStuck)throw Error('이전 AI 추론이 종료되지 않았습니다');
      const job=doPredict();inferenceJob=job;
      await Promise.race([job,new Promise((_,reject)=>{inferenceTimeoutId=setTimeout(()=>reject(new Error('AI 추론 시간 초과')),INFERENCE_TIMEOUT_MS)})]);
     } catch(e){
      // Ignore failures from an obsolete camera generation.
      if(cameraSession!==detectionSession)break;
      if(String(e.message||e).includes('시간 초과')){
       inferenceStuck=true;invalidatePredictions();
       const old=inferenceJob;
       old?.finally(()=>{if(inferenceJob===old){inferenceJob=null;inferenceStuck=false}}).catch(()=>{});
       pauseForInferenceError('AI 분석이 멈췄습니다. 분석이 끝나면 다시 시도하거나 페이지를 새로고침해 주세요.');
      }
      throw e;
     } finally {if(inferenceTimeoutId)clearTimeout(inferenceTimeoutId);if(!inferenceStuck)inferenceJob=null} 
     if(phase==='playing')inferenceFailures=0;
    }
    catch(e){
     if(cameraSession!==detectionSession)break;
     console.error('inference',e);
     clearCameraResults(); // Never carry a prior positive frame across an inference failure.
     inferenceFailures++;
     if(inferenceFailures>=2&&phase==='playing')pauseForInferenceError('AI 또는 카메라 인식 오류! 연결을 확인하고 다시 시작해 줘.');
    }finally{activeInferenceSince=0}
   }
   await sleep(260);
  }
 }finally{
  loopActive=false;
  if(camReady && cameraSession!==detectionSession){
   // Do not strand a new stream when its initial runDetection call hit loopActive.
   queueMicrotask(()=>{if(camReady && !loopActive)runDetection()});
  }
 }
}
function switchTab(id){for(const el of document.querySelectorAll('.tab-body'))el.classList.toggle('hidden',el.id!==id);for(const b of document.querySelectorAll('.tabs button'))b.classList.toggle('active',b.dataset.tab===id);if(id==='training'){renderTraining();if(camReady)$('trainPreview').play().catch(()=>{})}else $('trainPreview').pause()}
async function setEventEnabled(ids,enabled){
 if(mutationBlocked()){renderObjects();return}trainingMutation=true;const prior=classes.map(c=>({...c}));
 try{const next=classes.map(c=>ids.includes(c.id)?{...c,enabled}:({...c}));const backup=await idbGet('training');if(backup){validateTraining(backup);await idbSet('training',{...backup,classes:next})}classes=next;persistClasses()}
 catch(e){classes=prior;alert('설정 저장 실패: '+e.message)}finally{trainingMutation=false;renderObjects();renderTraining()}
}
function renderObjects(){
 const el=$('objectList');el.replaceChildren();
 for(const c of classes){const l=document.createElement('label'),i=document.createElement('input');i.type='checkbox';i.checked=c.enabled!==false;i.disabled=trainingBusy||trainingMutation;i.onchange=()=>setEventEnabled([c.id],i.checked);l.append(i,document.createTextNode(c.emoji+' '+c.name));el.append(l)}
}
function renderTraining(){
 renderFolderSelection();
 $('trainHeadBtn').disabled=trainingBusy||trainingMutation; $('exportDeploy').disabled=trainingBusy||trainingMutation; $('photoTrainInput').disabled=trainingBusy||trainingMutation; $('batchCount').disabled=trainingBusy||trainingMutation; $('photoTrainTarget').disabled=trainingBusy||trainingMutation;const ready=classes.filter(c=>c.count>=MIN_SAMPLES).length;const eligible=classes.filter(c=>c.enabled!==false&&c.count>=MIN_SAMPLES).length;$('trainingReadiness').textContent=`학습 준비: ${ready}/7종 · 룰렛 가능 ${ready>=2?eligible:0}종 (최소 기준 ${MIN_SAMPLES}장, 정확도 보장 아님)`;const container=$('trainingList');container.replaceChildren();
 for(const c of classes){
  const row=document.createElement('div');row.className='train-row';
  const title=document.createElement('strong');title.textContent=`${c.emoji||'◻'} ${c.name} · ${c.count||0}장`; const meter=document.createElement('progress');meter.max=100;meter.value=Math.min(100,c.count||0);meter.title='권장 100장';title.append(meter);if(c.count>=200)title.append(document.createTextNode(' · 200장 이상: 다양성 확인')); 
  const add=document.createElement('button');add.className='btn cyan';add.textContent='📷 현재 화면 학습';add.disabled=trainingBusy||trainingMutation;add.onclick=()=>trainSample(c.id);
  const batch=document.createElement('button');batch.className='btn cyan';batch.textContent='🎥 연속 '+$('batchCount').value+'장';batch.disabled=trainingBusy||trainingMutation;batch.onclick=()=>trainSample(c.id,Number($('batchCount').value));
  const del=document.createElement('button');del.className='btn secondary';del.textContent='학습 초기화';del.disabled=trainingBusy||trainingMutation;del.onclick=()=>clearClassSamples(c.id);
  row.append(title,add,batch,del);container.appendChild(row);
 }
}
async function clearClassSamples(id){
 if(mutationBlocked())return;
 if(!window.confirm('이 물품의 학습 데이터만 초기화할까요? 물품 목록은 유지됩니다.'))return;
 trainingMutation=true;renderTraining();let previous=null;
 try{await loadCustom();const old=knn.getClassifierDataset()[id];if(old)previous=old.clone();if(old)knn.clearClass(id);await persistTraining();invalidateNeural();const c=classes.find(x=>x.id===id);if(c)c.count=0;else backgroundCount=0;persistClasses();}
 catch(e){if(previous){knn.setClassifierDataset({...knn.getClassifierDataset(),[id]:previous});previous=null}if(knn){const counts=knn.getClassExampleCount();for(const c of classes)c.count=counts[c.id]||0;backgroundCount=counts.__background__||0}alert('초기화 실패: '+e.message)}
 finally{previous?.dispose();trainingMutation=false;renderTraining();renderObjects()}
}
async function trainSample(id,amount=1){
 if(mutationBlocked())return;
 if(!isLiveCamera()){if(!await startCamera()){$('easyStatus').textContent='카메라 연결 실패 · 권한을 확인해 주세요.';return}if(mutationBlocked())return}
 if(performance.now()-lastTrainingFrameAt<400){$('saved').textContent='각도를 바꾸고 잠깐 뒤 다시 촬영해 주세요.';return}
 trainingBusy=true;renderTraining();
 let previous=null,added=false;
 try{
  await loadCustom();
  const c=classes.find(x=>x.id===id);
  if(!c)throw Error('등록되지 않은 물품입니다');
  if(!isLiveCamera())throw Error('카메라 연결이 끊겼습니다');
  const dataset=knn.getClassifierDataset(),old=dataset[id];
  if(((old?.shape[0]||0)+amount)*FEATURE_WIDTH>MAX_CLASS_VALUES||Object.values(dataset).reduce((n,t)=>n+t.shape[0]*FEATURE_WIDTH,0)+amount*FEATURE_WIDTH>MAX_DATA_VALUES)throw Error('학습 저장 한도에 도달했습니다. 백업 후 불필요한 예시를 정리해 주세요.');
  if(old)previous=old.clone();
  let lastFrame=-1,duplicates=0;const collector=DetectiveQuality.collector(FEATURE_WIDTH,amount,old?await old.data():null);
  for(let i=0;i<amount;i++){
   if(!isLiveCamera())throw Error('카메라 연결이 끊겼습니다');
   if(i>0){await sleep(400);const deadline=performance.now()+2500;while($('video').currentTime===lastFrame&&performance.now()<deadline){await sleep(80);if(!isLiveCamera())throw Error('카메라 연결이 끊겼습니다')}if($('video').currentTime===lastFrame)throw Error('카메라 영상이 멈췄습니다')}
   lastFrame=$('video').currentTime;
   const embedding=tf.tidy(()=>mobile.infer($('video'),true));
   try{const raw=await embedding.data();if(raw.length!==FEATURE_WIDTH)throw Error('현재 모델의 학습 특징 규격이 다릅니다');if(collector.add(raw)){knn.addExample(embedding,id);added=true}else duplicates++}finally{embedding.dispose()}
   $('easyStatus').textContent=$('saved').textContent=`${c?.name||'물품'} · ${i+1}/${amount}장 확인 · 중복 ${duplicates}장 제외 · 각도를 바꿔 주세요.`;
  }
  if(!added){$('easyStatus').textContent=$('saved').textContent='새로운 특징이 없습니다. 각도·거리·배경을 바꿔 주세요.';return}
  if(c)c.count=knn.getClassExampleCount()[id]||0;else backgroundCount=knn.getClassExampleCount()[id]||0;
  // Never report success until the entire dataset has been committed to IndexedDB.
  await persistTraining();invalidateNeural();lastTrainingFrameAt=performance.now();
  renderTraining();$('easyStatus').textContent=$('saved').textContent=`학습 ${amount-duplicates}장 저장 · 유사 특징 ${duplicates}장 제외`;
 }catch(e){
  // An IndexedDB quota/security failure must not leave a ghost training sample in memory.
  if(added&&knn){
   knn.clearClass(id);
   if(previous){knn.setClassifierDataset({...knn.getClassifierDataset(),[id]:previous});previous=null}
  }
  if(added&&knn){const counts=knn.getClassExampleCount();for(const c of classes)c.count=counts[c.id]||0;backgroundCount=counts.__background__||0;}
  renderTraining();$('easyStatus').textContent='학습 저장 실패: '+e.message;alert('학습 저장 실패(기존 상태 보존): '+e.message);
 }finally{if(previous)previous.dispose();trainingBusy=false;renderTraining();renderObjects()}
}
async function persistTraining(){if(!knn){persistClasses();return}const dataset=knn.getClassifierDataset();const counts=knn.getClassExampleCount();const save={dataset:{},classes:classes.map(c=>({...c,count:counts[c.id]||0}))};for(const [key,t] of Object.entries(dataset)){const data=await t.data();save.dataset[key]={shape:[...t.shape],data:data instanceof Float32Array?data:Float32Array.from(data)}}validateTraining(save);await replaceTraining(save);for(const c of classes)c.count=counts[c.id]||0;backgroundCount=counts.__background__||0;persistClasses()}
function persistClasses(){try{storage.setItem('detective_event7_classes',JSON.stringify(classes))}catch(e){console.warn('학습 메타데이터 저장 실패',e)}}
function openDb(){return new Promise((resolve,reject)=>{if(!('indexedDB' in window))return reject(Error('브라우저가 IndexedDB 저장소를 지원하지 않습니다'));const req=indexedDB.open('ai-object-detective-event7',1);let blocked=false;req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('data'))req.result.createObjectStore('data')};req.onsuccess=()=>{if(blocked){req.result.close();return}req.result.onversionchange=()=>req.result.close();resolve(req.result)};req.onerror=()=>reject(req.error);req.onblocked=()=>{blocked=true;reject(Error('다른 창의 학습 저장소 연결을 닫아 주세요'))}})}
async function idbTransaction(mode,operation){const db=await openDb();return new Promise((resolve,reject)=>{let tx,request;try{tx=db.transaction('data',mode);request=operation(tx.objectStore('data'));tx.oncomplete=()=>{db.close();resolve(request?.result??null)};tx.onabort=()=>{db.close();reject(tx.error||Error('학습 저장 작업이 취소되었습니다'))};tx.onerror=()=>{ /* abort handler closes the connection */ };}catch(e){try{tx?.abort()}catch{}db.close();reject(e)}})}
function idbGet(key){return idbTransaction('readonly',store=>store.get(key))}
function idbSet(key,value){return idbTransaction('readwrite',store=>store.put(value,key))}
function replaceTraining(value,head=null){if(value?.dataset){for(const o of Object.values(value.dataset))if(Array.isArray(o.data))o.data=Float32Array.from(o.data)}return idbTransaction('readwrite',store=>{store.put(head,'neuralHead');store.put(true,'deploymentInitialized');return store.put(value,'training')})}
function releaseTrainingClassifier(){const old=knn;knn=null;try{old?.dispose()}catch(e){console.warn('이전 분류기 정리 실패',e)}invalidateNeural();invalidatePredictions()}

function updateRecognitionFields(){const selected=normalizeRecognitionMode($('recognitionMode').value);$('recognitionHint').textContent=recognitionHint(selected)+(selected==='balanced'?' 유사도 기준값을 0.05 낮추되 최저 0.15를 유지합니다.':'')+' · 변경 사항은 설정 저장 후 적용됩니다.';}
function updateRecognitionTests(){const text='현재 저장된 판별 방식: '+recognitionLabel()+' · '+recognitionHint();$('testRecognitionHint').textContent=text+' 게임에서는 유지시간과 2회 이상의 판별도 필요합니다.';$('photoRecognitionHint').textContent=text+' 사진 검사는 한 장씩 판정하며 학습에 추가하거나 외부로 전송하지 않습니다. AI 상대 점수는 실제 정답 확률과 다를 수 있습니다.';}
function updateFields(){for(let id of ['mode','clipMode','openModel','duration','hold','rerollCount','classifierMode','recognitionMode'])$(id).value=config[id];$('tts').checked=config.tts;$('sfx').checked=config.sfx;$('sfxVolume').value=config.sfxVolume;$('autoReturn').checked=config.autoReturn;updateRecognitionFields();updateRecognitionTests()}
$('recognitionMode').onchange=updateRecognitionFields;
function commitFields(){if(phase==='playing'||phase==='preparing'){pauseForInferenceError('설정이 변경되어 미션을 중단했어요. 다시 시작해 주세요.')}invalidatePredictions();const oldMode=config.recognitionMode,oldClassifier=config.classifierMode;config.classifierMode=$('classifierMode').value==='similarity'?'similarity':'neural';config.recognitionMode=normalizeRecognitionMode($('recognitionMode').value);if(oldMode!==config.recognitionMode||oldClassifier!==config.classifierMode){clearPhotoPreview();$('photoTestResult').textContent='판별 설정이 변경되었습니다. 사진을 다시 검사해 주세요.';$('testResult').textContent='판별 설정 변경 · 다시 검사해 주세요.';$('liveCheckResult').textContent='판별 설정 변경 · 다시 검사해 주세요.';}updateRecognitionTests();showCandidates([],'relative');$('detected').textContent='아직 없음';const formerModel=config.openModel;config.mode='custom';config.clipMode='off';if(config.openModel!==formerModel||config.mode==='custom'||config.clipMode!=='on'){stopOpenWorker();openFailure=null;}config.duration=Math.min(180,Math.max(15,Math.round(+$('duration').value||60)));config.hold=Math.min(3,Math.max(.2,+$('hold').value||.65));config.rerollCount=Math.min(3,Math.max(0,Math.floor(+$('rerollCount').value||0)));config.tts=$('tts').checked;config.autoReturn=true;saveConfig();remainingRerolls=config.rerollCount;$('saved').textContent='설정 저장 완료';refreshSoundUI();$('clock').textContent=fmt(config.duration);// Settings affecting the detector trigger a single new preload; no per-object downloads.
 if(!localReady)warmupAI();updateButtons()}
function diagnosticReport(){
 const v=$('video'),track=stream?.getVideoTracks()?.[0];
 const d=[
  ['보안 연결',window.isSecureContext?'정상':'HTTPS 필요'],
  ['카메라 API',navigator.mediaDevices?.getUserMedia?'지원':'지원되지 않음'],
  ['웹캠 연결',camReady?'연결됨':'연결 전'],
  ['영상 크기',v.videoWidth?`${v.videoWidth}×${v.videoHeight}`:'없음'],
  ['영상 상태',track?`${track.readyState} / ${track.muted?'음소거됨':'정상'}`:'없음'],
  ['TensorFlow.js',window.tf?`로드됨${tf.getBackend?.()?' / '+tf.getBackend():''}`:'미로드 (미션 시작 시 다운로드)'],
  ['COCO-SSD 스크립트',window.cocoSsd?'로드됨':'미로드'],
  ['전용 모델',localReady?`준비됨 (${localModelManifest?.labels?.length-1}종 / 자체 호스팅)`:'전용 가중치 미포함 · 기존 엔진 사용'],
  ['COCO 모델',model?'준비됨':'아직 준비 안 됨'],
  ['MobileNet·KNN',window.mobilenet&&window.knnClassifier?'스크립트 로드됨':'스크립트 미로드'],
  ['특징 추출 모델 경로',mobileSource],
  ['AI 라이브러리 경로',Object.entries(window.DetectiveVendors?.sources||{}).map(([k,v])=>k+': '+v).join(' / ')||'아직 로드하지 않음'],
  ['물품 분류 방식',classifierLabel()],['사물 인정 기준',recognitionLabel()],
  ['직접학습',knn?`${knn.getNumClasses()}개 분류 준비됨`:'아직 준비 안 됨'],
  ['확장 분류 ('+(OPEN_MODEL_LABELS[config.openModel]||'')+')',clip?'준비됨':openFailure?'실패: '+openFailure.message:openState==='loading'?'다운로드·초기화 중':'아직 준비 안 됨'],
  ['확장 분류 Worker',openWorker?'연결됨':'없음'],
  ['확장 라이브러리','jsDelivr Transformers.js 3.8.1 / MobileCLIP-S0 q8 / 약 55MB' ],
  ['렌더링 FPS(최근 약 1초)',renderFps||'측정 중'],
  ['경량 확장 분류 시간',openPredictionCount?lastOpenInferenceMs+'ms / 마지막 1회':'분석 전'],
  ['최근 인식',lastInferenceAt?`${Math.round((performance.now()-lastInferenceAt)/1000)}초 전`:'없음'],
  ['현재 미션',chosen?.name||'없음']
 ];
 return `AI 사물 탐정 진단\n${new Date().toLocaleString('ko-KR')}\n`+d.map(([k,val])=>`${k}: ${val}`).join('\n');
}
$('storageCheckBtn').onclick=async()=>{
 const btn=$('storageCheckBtn'),out=$('diagResult');btn.disabled=true;
 const key='__storage_probe_'+Date.now()+'_'+Math.random().toString(36).slice(2),value={probe:key,weights:new Float32Array([.25,-.5,1])};
 try{await idbSet(key,value);const read=await idbGet(key);if(read?.probe!==key||!(read.weights instanceof Float32Array)||read.weights.length!==3||!read.weights.every((x,i)=>x===value.weights[i]))throw Error('저장 후 읽은 데이터가 다릅니다');await idbTransaction('readwrite',store=>store.delete(key));if(await idbGet(key)!==null)throw Error('검사 자료 삭제 실패');out.textContent='✅ 저장소 쓰기·읽기·가중치 형식·삭제 검사 성공. 실제 학습 자료는 변경하지 않았습니다.\n※ 페이지 재실행 후 자료가 유지되는지는 다시 열어 확인하세요.'}
 catch(e){try{await idbTransaction('readwrite',store=>store.delete(key))}catch{}out.textContent='❌ 저장소 검사 실패: '+e.message+'\n기존 학습 자료는 변경하지 않았습니다.'}finally{btn.disabled=false}
};
$('diagnoseBtn').onclick=()=>{$('diagResult').textContent=diagnosticReport()};
$('prepareOpenBtn').onclick=async()=>{
 const btn=$('prepareOpenBtn');btn.disabled=true;
 try{if(localPreload)await localPreload;if(localReady){$('testResult').textContent='전용 AI 준비 완료 · 외부 확장 모델 다운로드 불필요';return}stopOpenWorker();openFailure=null;showOpenStatus('확장 AI 재시도 중…');await loadClip();$('testResult').textContent='✅ 경량 확장 AI 준비 완료. 카메라 중앙의 물건을 9종 중에서 분류합니다.';}
 catch(e){$('testResult').textContent='❌ 확장 AI 준비 실패: '+e.message+'\n관리자 설정 → 환경 점검에서 원인을 확인하세요.';}
 finally{btn.disabled=false}
};
$('prepareAiBtn').onclick=async()=>{
 const btn=$('prepareAiBtn');btn.disabled=true;
 $('testResult').textContent='기본 AI를 준비하는 중입니다. 최초에는 모델 다운로드가 필요합니다…';
 try{if(localPreload)await localPreload;if(localReady){$('testResult').textContent='전용 AI 준비 완료 · 외부 기본 모델 다운로드 불필요';return}await loadCoco();$('testResult').textContent='✅ 기본 AI 준비 완료! 카메라를 켜고 인식 테스트를 진행하세요.'}
 catch(e){modelError('기본 AI',e);$('testResult').textContent='❌ '+e.message+'\n네트워크를 확인한 후 다시 눌러주세요.'}
 finally{btn.disabled=false}
};
// End-to-end verification runs the *real* downloaded model against *real* webcam frames.
// No generated/mock labels are used, and camera frames are never uploaded by this code.
let liveCheckBusy=false;
async function verifyRealCameraAndModel(){
 const btn=$('liveCheckBtn'),out=$('liveCheckResult');
 if(mutationBlocked()){out.textContent='진행 중인 미션 또는 다른 AI 분석이 끝난 뒤 검사해 주세요.';return}
 liveCheckBusy=true;btn.disabled=true;
 const lines=[],write=s=>{lines.push(s);out.textContent=lines.join('\n')};
 try{
  write('1/4 · 보안 연결: '+(window.isSecureContext?'정상':'HTTPS 필요'));
  if(!window.isSecureContext)throw Error('GitHub Pages HTTPS에서 접속해 주세요.');
  if(!navigator.mediaDevices?.getUserMedia)throw Error('브라우저에서 카메라 API를 사용할 수 없습니다.');
  write('2/4 · 실제 카메라 권한 및 영상 확인 중…');
  if(!camReady){const ok=await startCamera();if(!ok)throw Error('카메라 권한 또는 연결 실패')}
  const video=$('video'),testSession=cameraSession;
  const checkCamera=()=>{if(testSession!==cameraSession||!isLiveCamera())throw Error('검사 도중 카메라가 변경되거나 연결이 끊어졌습니다')};
  checkCamera();if(!video.videoWidth||video.readyState<2)throw Error('카메라 영상 프레임 없음');
  write(`카메라: ${video.videoWidth}×${video.videoHeight} / ${stream?.getVideoTracks()?.[0]?.readyState||'unknown'}`);
  write('3/4 · 실제 모델 가중치 확인 중…');
  if(localPreload)await localPreload;await loadCustom();requireTrainedClasses();
  write('AI 모델: 실제 로딩 완료 / '+('MobileNet + '+classifierLabel()+' / '+(tf.getBackend?.()||'unknown')));
  if(config.classifierMode==='neural')await ensureNeuralHead();write('판별 기준: '+recognitionLabel());write('4/4 · 실제 영상으로 3회 추론 중…');
  const results=[];
  for(let i=0;i<3;i++){
   checkCamera();await sleep(300);checkCamera();
   const begin=performance.now();
   const ranked=await predictTrained(video);checkCamera();const predictions=ranked.map(p=>({class:displayName(p.classIndex),score:p.confidence}));if(ranked[0])write((i+1)+'차 판정: '+recognitionReason(ranked[0]));
   results.push({ms:Math.round(performance.now()-begin),items:predictions.slice(0,8).map(p=>`${p.class} ${(p.score*100).toFixed(0)}%`)});
  }
  for(let i=0;i<results.length;i++)write(`${i+1}차 ${results[i].ms}ms: ${results[i].items.join(', ')||'감지된 사물 없음'}`);
  write('✅ 카메라 + 실제 AI 가중치 + 영상 추론 성공');
  write('※ 사물이 감지되지 않으면 물건을 카메라 가까이 비춘 뒤 다시 검사하세요. 이 결과는 모든 물품의 인식 정확도를 보장하지 않습니다.');
 }catch(e){
  write('❌ 실제 기기 검사 실패: '+String(e?.message||e));
  write('카메라 권한, HTTPS 주소, 인터넷 연결 및 학교망의 AI 모델/CDN 차단을 확인하세요.');
 }finally{liveCheckBusy=false;btn.disabled=false}
}
// Admin-only real model test on a local photo; no camera permission needed.
// This is intentionally a live model invocation, not a simulated confidence score.
function clearPhotoPreview(){ $('photoPreview').classList.add('hidden');$('photoWinner').textContent='';$('photoScores').replaceChildren();const c=$('photoCanvas');c.width=1;c.height=1; }
function showPhotoScores(paired,compare){
 $('photoWinner').textContent=paired.map(({mode,winner,top})=>`${compare?(mode==='neural'?'신경망: ':'특징 비교: '):'AI 판정: '}${winnerName(winner)} · ${confidenceText(top.confidence)}`).join(' / ');
 const box=$('photoScores');box.replaceChildren();for(const {mode,results} of paired){if(compare){const label=document.createElement('strong');label.textContent=mode==='neural'?'신경망':'특징 비교';box.append(label)}for(const r of results){const row=document.createElement('div');row.className='photo-score';const name=document.createElement('span');name.textContent=displayName(r.classIndex);const meter=document.createElement('progress');meter.max=100;meter.value=r.confidence*100;const score=document.createElement('span');score.textContent=confidenceText(r.confidence);row.append(name,meter,score);box.append(row)}}
}
async function inspectPhotos(compare=false){
 const files=Array.from($('photoInput').files||[]),key=$('photoTarget').value,out=$('photoTestResult');
 if(mutationBlocked()){out.textContent='게임 또는 다른 분석이 끝난 뒤 다시 검사해 주세요.';return}
 clearPhotoPreview();if(!files.length){out.textContent='사진을 선택해 주세요.';return}
 if(files.length>100){out.textContent='한 번에 최대 100장까지 검사할 수 있어요.';return}
 const item=key?classes.find(o=>o.key===key):null;if(key&&!item){out.textContent='정답 물품 선택을 확인해 주세요.';return}
 const controls=['photoInput','photoTarget','photoTestBtn','comparePhotoBtn'];aiBusy=true;for(const id of controls)$(id).disabled=true;
 try{out.textContent='이미지 읽기·모델 준비 중…';if(localPreload)await localPreload;await loadCustom();const counts=requireTrainedClasses();if(item&&(counts[item.id]||0)<MIN_SAMPLES)throw Error('검사할 물품을 먼저 학습해 주세요.');
 const ready=RECOMMENDED.filter(id=>(counts[id]||0)>=MIN_SAMPLES).length;
 const modes=compare?['neural','similarity']:[config.classifierMode];const head=modes.includes('neural')?await ensureNeuralHead():null;let completed=0,errors=0,lines=[],extractMs=0;const stats=Object.fromEntries(modes.map(mode=>[mode,{hits:0,matrix:new Map(),times:[]}]));
 for(const file of files){try{const bitmap=await createImageBitmap(file);let canvas;try{const scale=Math.min(1,640/Math.max(bitmap.width,bitmap.height));canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)}finally{bitmap.close()}
 const begin=performance.now(),raw=await extractTrainedFeature(canvas);const extraction=performance.now()-begin;const paired=[];
 for(const mode of modes){const t=performance.now();const results=await classifyFeature(raw,mode,head);const ms=performance.now()-t;const top=results[0],runner=results[1];if(!top)throw Error('분류 결과 없음');const winner=runner&&top.confidence===runner.confidence?'__tie__':customAccept(results,top.classIndex)?top.classIndex:'__unknown__';paired.push({mode,results,top,winner,ms,ok:!!item&&winner===item.id})}
 completed++;extractMs+=extraction;
 if(files.length===1){const preview=$('photoCanvas');preview.width=canvas.width;preview.height=canvas.height;preview.getContext('2d').drawImage(canvas,0,0);showPhotoScores(paired,compare);$('photoPreview').classList.remove('hidden')}
 for(const {mode,results,top,winner,ms,ok} of paired){const st=stats[mode];st.hits+=Number(ok);st.matrix.set(winner,(st.matrix.get(winner)||0)+1);st.times.push(ms);lines.push(`${compare?(mode==='neural'?'신경망 · ':'특징 비교 · '):''}${item?(ok?'정답 · ':'오답/보류 · '):''}${file.name} · ${winnerName(winner)} ${confidenceText(top.confidence)}${top.accepted?'':' · '+recognitionReason(top)} · ${ms.toFixed(2)}ms`);if(files.length===1)lines.push(...results.map(r=>`${displayName(r.classIndex)} ${confidenceText(r.confidence)}`))}
 }catch(e){errors++;lines.push(`검사 오류 · ${file.name} · ${e.message}`)}out.textContent=`${completed+errors}/${files.length}장 검사 중…`;await sleep(0)}
 const summary=modes.map(mode=>{const st=stats[mode],times=st.times.slice().sort((a,b)=>a-b);return `${mode==='neural'?'신경망 전이학습':'최근접 특징 비교'}${item?' · 목표: '+item.name:''}\n${item?`정답 ${st.hits}/${completed}장 (${completed?(100*st.hits/completed).toFixed(1)+'%':'측정 불가'})`:`분류 완료 ${completed}/${files.length}장`} · 검사 오류 ${errors}장\n분류 결과: ${[...st.matrix].map(([k,n])=>winnerName(k)+' '+n+'장').join(', ')}\n분류층 평균 ${completed?(times.reduce((a,b)=>a+b,0)/completed).toFixed(2)+'ms':'측정 불가'} · p95 ${completed?times[Math.ceil(completed*.95)-1].toFixed(2)+'ms':'측정 불가'}`});
 out.textContent='판별 기준: '+recognitionLabel()+'\n'+(ready<7?`주의: 현재 ${ready}/7종만 학습됨.\n`:'')+summary.join('\n\n')+`\n공통 영상 특징 추출 평균 ${completed?(extractMs/completed).toFixed(2)+'ms':'측정 불가'} (사진 읽기·초기 모델 준비 제외)\n${lines.join('\n')}\n※ 검사 사진은 학습에 추가하지 않습니다. 일부 오류가 있으면 정상 검사한 사진만 정확도 분모에 포함합니다.`;
 }catch(e){clearPhotoPreview();out.textContent='실제 모델 검사 실패: '+String(e?.message||e)}finally{aiBusy=false;for(const id of controls)$(id).disabled=false}
}
$('photoTestBtn').onclick=()=>inspectPhotos(false);$('comparePhotoBtn').onclick=()=>inspectPhotos(true);
$('photoInput').onchange=()=>inspectPhotos(false);
$('photoTarget').onchange=()=>{if($('photoInput').files?.length)inspectPhotos(false)};
$('openPhotoTest').onclick=()=>switchTab('tests');

$('liveCheckBtn').onclick=verifyRealCameraAndModel;
$('copyDiagBtn').onclick=async()=>{const report=diagnosticReport();try{await navigator.clipboard.writeText(report);$('diagResult').textContent=report+'\n\n클립보드 복사 완료'}catch{$('diagResult').textContent=report+'\n\n복사 불가: 위 내용을 직접 복사하세요'}};
$('startBtn').onclick=()=>{unlockSound();return startSelection()};$('rerollBtn').onclick=()=>{unlockSound();if(phase==='selection'&&remainingRerolls>0&&pool().length>1){remainingRerolls--;const before=chosen.key;spin(before)}};$('confirmBtn').onclick=()=>{unlockSound();playSfx('tap',.65);return confirm()};$('checkItemBtn').onclick=checkItem;$('resetBtn').onclick=resetGame;$('resultAgain').onclick=()=>{if(performance.now()<resultReadyAt)return;playSfx('tap');resetGame(true)};
$('cameraChangeBtn').onclick=()=>{if(trainingBusy||trainingMutation||liveCheckBusy)return;playSfx('camera',.55);return startCamera(true)};$('camBtn').onclick=()=>{playSfx('camera',.55);return (camReady||cameraPromise)?stopCamera():startCamera()};$('trainCamBtn').onclick=async()=>{if(trainingBusy||trainingMutation)return;if(camReady||cameraPromise){stopCamera();return}const ok=await startCamera();$('easyStatus').textContent=ok?'카메라 준비 완료 · 물품별 학습 버튼을 누르세요.':'카메라 연결 실패 · 권한을 확인하세요.'};$('settingsBtn').onclick=async()=>{if(localPreload)await localPreload;if(!['idle','finished'].includes(phase))resetGame();updateFields();renderObjects();renderTraining();$('settings').showModal()};$('closeSettings').onclick=()=>$('settings').close();$('settings').addEventListener('close',()=>$('trainPreview').pause());$('saveBtn').onclick=()=>{if(trainingBusy||trainingMutation||aiBusy||liveCheckBusy||inferenceJob){$('saved').textContent='학습 또는 검사 완료 후 저장해 주세요.';return}commitFields();$('settings').close()};document.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>switchTab(b.dataset.tab));$('allOff').onclick=()=>setAllEventEnabled(false);$('allOn').onclick=()=>setAllEventEnabled(true);$('soundBtn').onclick=()=>{unlockSound();const newState=!(config.tts||config.sfx);config.tts=newState;config.sfx=newState;saveConfig();refreshSoundUI();if(!config.tts&&'speechSynthesis'in window)speechSynthesis.cancel();if(newState)playSfx('tap')};$('fullBtn').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.().catch(()=>{})};
function setAllEventEnabled(enabled){return setEventEnabled(RECOMMENDED,enabled)}
$('testBtn').onclick=async()=>{if(mutationBlocked()){$('testResult').textContent='미션 또는 다른 AI 분석이 끝난 후 다시 시험해 주세요.';return}if(!camReady){$('testResult').textContent='카메라를 먼저 켜 주세요.';return}try{aiBusy=true;$('testResult').textContent='경량 AI 모델을 준비하는 중…';if(!localReady){if(config.mode!=='custom')await loadCoco();if(config.mode!=='general')await loadCustom();if(config.clipMode==='on'&&config.mode!=='custom')await loadClip();}const testSession=cameraSession;await doPredict();if(testSession!==cameraSession||!isLiveCamera()||!lastInferenceAt)throw Error('카메라가 변경되었거나 분석이 취소되었습니다. 다시 검사해 주세요.');let lines=[localReady?'전용 학습 AI:':'기존 AI:'];lines.push(...lastLocal.slice(0,6).map(p=>`• ${displayName(p.key)}: 상대점수 ${(p.score*100).toFixed(1)}%`));lines.push(...lastPred.slice(0,8).map(p=>`• ${p.class}: ${(p.score*100).toFixed(1)}%`));lines.push('직접 학습 AI · '+classifierLabel()+' / '+recognitionLabel()+': '+recognitionReason(lastCustom[0]));lines.push(...lastCustom.slice(0,8).map(p=>`• ${classes.find(c=>c.id===p.classIndex)?.name||p.classIndex}: ${(p.confidence*100).toFixed(1)}%`));lines.push('확장 객체 탐지:');lines.push(...lastClip.slice(0,5).map(p=>`• ${p.label}: ${(p.score*100).toFixed(1)}%`));$('testResult').textContent=lines.join('\n')}catch(e){$('testResult').textContent=e.message}finally{aiBusy=false}};

// Teacher PC workflow. Compact export keeps exact Float32 features, no source photos.
const DEPLOY_FORMAT='mobilenet-v2-alpha0.5-f32le-v1';
function encodeF32(values){const buf=new ArrayBuffer(values.length*4),view=new DataView(buf);for(let i=0;i<values.length;i++)view.setFloat32(i*4,values[i],true);const bytes=new Uint8Array(buf);let out='';for(let i=0;i<bytes.length;i+=16384)out+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(out)}
function decodeF32(text,n){if(typeof text!=='string'||!Number.isSafeInteger(n)||n<1||n>MAX_DATA_VALUES||text.length!==4*Math.ceil(n*4/3))throw Error('배포 특징 크기 오류');const raw=atob(text);if(raw.length!==n*4)throw Error('배포 특징 바이트 오류');const buf=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)buf[i]=raw.charCodeAt(i);const view=new DataView(buf.buffer),arr=new Float32Array(n);for(let i=0;i<n;i++)arr[i]=view.getFloat32(i*4,true);return arr}
async function decodeTrainingFile(data){
 if(data?.app!=='ai-object-detective'||!Array.isArray(data.classes))throw Error('올바른 학습 백업 파일이 아닙니다');
 if(data.version===1)return {training:validateTraining({dataset:data.training?.dataset,classes:data.classes}),head:null};
 if(data.version!==2||data.format!==DEPLOY_FORMAT||!data.dataset||typeof data.dataset!=='object'||Array.isArray(data.dataset))throw Error('지원하지 않는 배포 파일입니다');
 const dataset={};let total=0;for(const [id,obj] of Object.entries(data.dataset)){if(id==='__background__')continue;const n=obj?.shape?.[0];if(!isEventLabel(id)||!Array.isArray(obj.shape)||obj.shape.length!==2||obj.shape[1]!==FEATURE_WIDTH||!Number.isSafeInteger(n)||n<1||n*FEATURE_WIDTH>MAX_CLASS_VALUES||(total+=n*FEATURE_WIDTH)>MAX_DATA_VALUES)throw Error('배포 학습 규격 오류');dataset[id]={shape:obj.shape,data:decodeF32(obj.f32,n*FEATURE_WIDTH)}}
 const training=validateTraining({classes:data.classes,dataset});let head=null;
 if(data.head){try{const groups=Object.entries(dataset).filter(([id,o])=>o.shape[0]>=MIN_SAMPLES).sort(([a],[b])=>a.localeCompare(b)).map(([id,o])=>({id,width:FEATURE_WIDTH,rows:o.data}));if(groups.length>=2){const key=await featureFingerprint(groups);const H=32,C=groups.length,m={d:FEATURE_WIDTH,H,C,labels:data.head.labels};for(const [k,n] of [['w',FEATURE_WIDTH*H],['b',H],['v',H*C],['c',C]])m[k]=decodeF32(data.head[k],n);const candidate={key:data.head.key,model:m};if(validCachedHead(candidate,key,groups))head=candidate}}catch(e){console.warn('배포 가중치 검사 실패, 특징 데이터로 재학습',e)}}
 return {training,head};
}
async function loadInitialTraining(){const current=await idbGet('training');if(current||await idbGet('deploymentInitialized')||TRAINER_MODE)return current;try{const res=await fetch('training-data.json',{cache:'no-cache',signal:AbortSignal.timeout(5000)});if(res.status===404)return null;if(!res.ok)throw Error('배포 파일 HTTP '+res.status);const declared=Number(res.headers.get('content-length')||0);if(declared>MAX_BACKUP_BYTES)throw Error('배포 파일이 너무 큽니다');const blob=await res.blob();if(blob.size>MAX_BACKUP_BYTES)throw Error('배포 파일이 너무 큽니다');const incoming=await decodeTrainingFile(JSON.parse(await blob.text()));if(await idbGet('training')||await idbGet('deploymentInitialized'))return await idbGet('training');await replaceTraining(incoming.training,incoming.head);$('easyStatus').textContent='사이트 배포 학습 자료를 가져왔습니다.';return incoming.training}catch(e){console.warn('배포 학습 자료를 읽지 못함',e);$('easyStatus').textContent='배포 학습 자료 오류: '+e.message;return null}}
async function exportDeployment(){if(mutationBlocked())return;trainingMutation=true;renderTraining();try{const saved=validateTraining(await idbGet('training'));if(!RECOMMENDED.every(id=>(saved.dataset[id]?.shape[0]||0)>=MIN_SAMPLES))throw Error('7종을 모두 최소 5장 이상 학습한 후 배포하세요.');$('easyStatus').textContent='배포 파일 준비 · 신경망 학습 중…';await loadCustom();const model=await ensureNeuralHead();const groups=[];for(const [id,t] of headEntries())groups.push({id,width:t.shape[1],rows:await t.data()});const key=await featureFingerprint(groups);const dataset={};for(const [id,o] of Object.entries(saved.dataset))dataset[id]={shape:o.shape,f32:encodeF32(o.data)};const head=key?{key,labels:model.labels,...Object.fromEntries(['w','b','v','c'].map(k=>[k,encodeF32(model[k])]))}:null;const blob=new Blob([JSON.stringify({app:'ai-object-detective',version:2,format:DEPLOY_FORMAT,classes:saved.classes,dataset,head})],{type:'application/json'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='training-data.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);$('easyStatus').textContent=`배포 파일 저장 요청 완료 · ${(blob.size/1048576).toFixed(2)} MiB · index.html 옆에 올려 주세요.`}catch(e){$('easyStatus').textContent='배포 파일 생성 실패: '+e.message}finally{trainingMutation=false;renderTraining()}}
async function trainPhotoFiles(files,id){if(!files.length||mutationBlocked())return;if(!isEventLabel(id)||files.length>100){$('easyStatus').textContent='한 물품의 사진을 최대 100장씩 선택해 주세요.';return}trainingBusy=true;renderTraining();let previous=null,added=false,errors=0,done=0,duplicates=0;const issues=[];
 try{await loadCustom();const dataset=knn.getClassifierDataset(),old=dataset[id];if(((old?.shape[0]||0)+files.length)*FEATURE_WIDTH>MAX_CLASS_VALUES||Object.values(dataset).reduce((n,t)=>n+t.shape[0]*FEATURE_WIDTH,0)+files.length*FEATURE_WIDTH>MAX_DATA_VALUES)throw Error('학습 저장 한도 초과');if(old)previous=old.clone();const collector=DetectiveQuality.collector(FEATURE_WIDTH,files.length,old?await old.data():null);
 for(const file of files){try{const bitmap=await createImageBitmap(file);let canvas;try{const scale=Math.min(1,640/Math.max(bitmap.width,bitmap.height));canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)}finally{bitmap.close()}const raw=await extractTrainedFeature(canvas);if(collector.add(raw)){const tensor=tf.tensor1d(raw);try{knn.addExample(tensor,id);added=true;done++}finally{tensor.dispose()}}else{duplicates++;issues.push(file.name+' (유사 특징)')}}catch(e){errors++;issues.push(file.name+' ('+e.message+')');console.warn('사진 학습 오류',file.name,e)}$('easyStatus').textContent=`사진 학습 ${done+errors+duplicates}/${files.length}장 · 성공 ${done} · 오류 ${errors} · 중복 ${duplicates}`;await sleep(0)}
 if(!done)throw Error('새로 학습할 사진이 없습니다 (오류 '+errors+' / 중복 '+duplicates+')');await persistTraining();invalidateNeural();$('easyStatus').textContent=`사진 ${done}장 저장 완료 · 실패 ${errors}장 · 유사 특징 ${duplicates}장 제외`;
 }catch(e){if(added&&knn){knn.clearClass(id);if(previous){knn.setClassifierDataset({...knn.getClassifierDataset(),[id]:previous});previous=null}const counts=knn.getClassExampleCount();for(const c of classes)c.count=counts[c.id]||0;backgroundCount=counts.__background__||0}$('easyStatus').textContent='사진 학습 실패(기존 자료 보존): '+e.message}finally{$('folderReport').textContent=issues.join('\n');previous?.dispose();trainingBusy=false;renderTraining();renderObjects()}}
// Folder training: one folder selection, seven-class atomic replacement.
let folderGroups=null;
function groupFolderFiles(files){
 const groups=Object.fromEntries(EVENT_ITEMS.map(o=>[o.id,[]]));
 for(const file of files){const parts=(file.webkitRelativePath||'').split('/');if(parts.length<3||!(/\.(jpe?g|png|webp|bmp|gif|avif)$/i.test(file.name)))continue;
 const item=EVENT_ITEMS.find(o=>o.name===parts[1].normalize('NFC'));if(item)groups[item.id].push(file);}
 for(const files of Object.values(groups))files.sort((a,b)=>a.webkitRelativePath.localeCompare(b.webkitRelativePath,'ko',{numeric:true}));
 return groups;
}
function renderFolderSelection(){const busy=trainingBusy||trainingMutation;$('folderInput').disabled=busy;$('folderTrainBtn').disabled=busy||!folderGroups||!EVENT_ITEMS.every(o=>folderGroups[o.id].length>=MIN_SAMPLES&&folderGroups[o.id].length<=200);}
$('folderInput').onchange=e=>{folderGroups=groupFolderFiles(Array.from(e.target.files||[]));e.target.value='';$('folderReport').textContent='';$('folderSummary').textContent=EVENT_ITEMS.map(o=>`${o.name}: ${folderGroups[o.id].length}장`).join(' · ')+' (각 5~200장, 100장 권장)';renderFolderSelection()};
async function folderFeature(file){const bitmap=await createImageBitmap(file);try{const scale=Math.min(1,640/Math.max(bitmap.width,bitmap.height));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);return await extractTrainedFeature(canvas)}finally{bitmap.close()}}
async function trainFolders(groups){if(!groups||mutationBlocked())return;if(!EVENT_ITEMS.every(o=>groups[o.id]?.length>=MIN_SAMPLES&&groups[o.id].length<=200))throw Error('7개 폴더 각각 5~200장의 사진이 필요합니다');if(!window.confirm('7종 폴더 사진으로 새 모델을 학습합니다. 성공할 때만 기존 학습 데이터를 교체합니다.'))return;
 trainingBusy=true;renderTraining();const report=[];let done=0,kept=0,errors=0,duplicates=0;const total=EVENT_ITEMS.reduce((n,o)=>n+groups[o.id].length,0);$('folderReport').textContent='';
 try{await loadCustom();const dataset={};const insufficient=[];
 for(const o of EVENT_ITEMS){const rows=new Float32Array(groups[o.id].length*FEATURE_WIDTH),collector=DetectiveQuality.collector(FEATURE_WIDTH,groups[o.id].length);let n=0,bad=0,dup=0;
  for(const file of groups[o.id]){let raw;try{raw=await folderFeature(file)}catch(e){bad++;errors++;report.push(`${o.name} / ${file.name} · 읽기/특징 오류: ${e.message}`)}
   if(raw){if(collector.add(raw)){rows.set(raw,n*FEATURE_WIDTH);n++;kept++}else{dup++;duplicates++;report.push(`${o.name} / ${file.name} · 유사 특징 제외`)}}
   $('folderSummary').textContent=`특징 추출 ${++done}/${total}장 · ${o.name} · 채택 ${kept} · 오류 ${errors} · 중복 ${duplicates}`;await sleep(0)
  }
  report.push(`${o.name}: 채택 ${n}장 / 오류 ${bad} / 중복 ${dup}`);if(n<MIN_SAMPLES)insufficient.push(`${o.name} ${n}장`);dataset[o.id]={shape:[n,FEATURE_WIDTH],data:n*FEATURE_WIDTH===rows.length?rows:rows.slice(0,n*FEATURE_WIDTH)};
 }
 if(insufficient.length)throw Error('유효한 서로 다른 사진이 부족합니다: '+insufficient.join(', ')+' (각 5장 이상 필요)');
 const saved=validateTraining({dataset,classes:classes.map(c=>({...c,count:dataset[c.id].shape[0]}))});const inputs=Object.entries(dataset).sort(([a],[b])=>a.localeCompare(b)).map(([id,o])=>({id,width:FEATURE_WIDTH,rows:o.data}));
 const model=await DetectiveNeural.train(inputs,{onProgress:({epoch,epochs})=>{$('folderSummary').textContent=`신경망 학습 ${epoch}/${epochs}`}});const key=await featureFingerprint(inputs);await replaceTraining(saved,key?{key,model}:null);releaseTrainingClassifier();syncTrainingCounts(saved);$('folderSummary').textContent=`완료: 7종 ${kept}장 학습 · 오류 ${errors}장 / 유사 특징 ${duplicates}장 제외. GitHub 배포용 파일을 저장하세요.`;headStatus('신경망 7종 학습 완료');
 }catch(e){$('folderSummary').textContent='학습 실패: '+e.message+' · 기존 저장 자료 유지';}finally{$('folderReport').textContent=report.join('\n');trainingBusy=false;renderTraining();renderObjects()}}
$('folderTrainBtn').onclick=()=>trainFolders(folderGroups).catch(e=>{$('folderSummary').textContent=e.message});
$('photoTrainTarget').replaceChildren(...EVENT_ITEMS.map(o=>new Option(o.name,o.id)));
$('photoTrainInput').onchange=async e=>{const files=Array.from(e.target.files||[]),id=$('photoTrainTarget').value;e.target.value='';await trainPhotoFiles(files,id)};
$('batchCount').onchange=renderTraining;$('exportDeploy').onclick=exportDeployment;

$('exportData').onclick=async()=>{try{if(trainingBusy||trainingMutation)return;const saved=await idbGet('training');if(!saved||!Object.keys(saved.dataset||{}).length)throw Error('내보낼 학습 데이터가 없습니다');validateTraining(saved);const legacy={...saved,dataset:Object.fromEntries(Object.entries(saved.dataset).map(([id,o])=>[id,{shape:o.shape,data:Array.from(o.data)}]))};const data={app:'ai-object-detective',version:1,classes,training:legacy};const blob=new Blob([JSON.stringify(data)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='AI_사물탐정_행사7종_학습백업.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}catch(e){alert(e.message)}};
$('importData').onchange=async e=>{
 const f=e.target.files?.[0];if(!f)return;if(mutationBlocked()){e.target.value='';return}trainingMutation=true;renderTraining();renderObjects();
 try{if(f.size>MAX_BACKUP_BYTES)throw Error('백업 파일이 너무 큽니다');const decoded=await decodeTrainingFile(JSON.parse(await f.text()));const incoming=decoded.training;
  if(!window.confirm('기존 학습 데이터를 새 백업으로 대체할까요?'))return;
  const saved={dataset:incoming.dataset,classes:eventClasses(incoming.classes)};await replaceTraining(saved,decoded.head);releaseTrainingClassifier();syncTrainingCounts(saved);alert('가져오기 완료');
 }catch(err){alert('가져오기 실패: '+err.message)}finally{trainingMutation=false;e.target.value='';renderTraining();renderObjects()}
};
$('clearData').onclick=async()=>{if(mutationBlocked())return;if(!window.confirm('7종의 학습 데이터만 삭제할까요? 물품 목록은 유지됩니다.'))return;trainingMutation=true;renderTraining();try{await replaceTraining(null);releaseTrainingClassifier();syncTrainingCounts(null);$('saved').textContent='학습 데이터와 저장된 신경망 삭제 완료'}catch(e){alert('학습 자료 삭제 실패: '+e.message)}finally{trainingMutation=false;renderTraining();renderObjects()}};

$('sfx').checked=config.sfx;$('sfxVolume').value=config.sfxVolume;
$('sfx').onchange=()=>{config.sfx=$('sfx').checked;saveConfig();refreshSoundUI();if(config.sfx)playSfx('tap')};
$('sfxVolume').oninput=()=>{config.sfxVolume=Number($('sfxVolume').value);saveConfig()};
$('sfxTest').onclick=()=>{unlockSound();playSfx('fanfare')};
document.addEventListener('pointerdown',unlockSound,{once:true,passive:true});
$('photoTarget').replaceChildren(new Option('정답 지정 없이 AI 판정만 보기',''),...EVENT_ITEMS.map(o=>new Option(o.name,o.key)));$('photoTarget').value='';
if(LOCAL_ONLY){
 for(const id of ['mode','clipMode','openModel'])$(id).closest('label').hidden=true;
 document.querySelector('[data-tab=training]').hidden=true;
 $('prepareOpenBtn').hidden=true;$('prepareAiBtn').hidden=true;
 $('general').querySelector('.hint').textContent='내장 전용 AI는 같은 사이트에서 한 번만 모델을 로드합니다. 외부 AI 서비스로 영상이나 사진을 보내지 않습니다. 카메라는 HTTPS 또는 localhost에서 허용하세요.';
 $('objects').querySelector('p').textContent='전용 AI가 지원하는 전체 38종 중 행사장에 준비된 물건만 활성화하세요.';
 $('objects').querySelector('.hint').textContent='물건을 화면 중앙에 크게 보여주세요. 실제 물품으로 정확도를 먼저 시험하세요.';
 $('tests').querySelector('p').textContent='카메라 또는 사진으로 내장 전용 AI의 상대 비교 점수를 확인할 수 있습니다.';
 $('tests').lastElementChild.textContent='같은 사이트에 포함된 전용 AI만 사용합니다. 외부 AI 모델로 전환하지 않습니다.';
}
updateFields();resetGame();refreshSoundUI();warmupAI();localPreload=loadInitialTraining().then(saved=>{if(saved){validateTraining(saved);syncTrainingCounts(saved)}else{for(const c of classes)c.count=0;backgroundCount=0;}renderTraining();renderObjects();return false}).catch(e=>{console.warn('학습 저장소 확인 실패',e);$('feedback').textContent='학습 자료 확인 실패 · 관리자 설정에서 정상 백업을 가져오거나 학습 자료를 초기화해 주세요.';$('saved').textContent='학습 자료 확인 실패: '+e.message;return false});if(TRAINER_MODE)localPreload.then(async()=>{await $('settingsBtn').onclick();switchTab('training');document.body.classList.add('trainer-mode')});window.addEventListener('beforeunload',()=>{stopOpenWorker();stopCamera();if('speechSynthesis'in window)speechSynthesis.cancel()});
// 페이지를 열면 카메라 버튼 없이 연결 및 선택을 시작한다. 한 대도 선택 화면에 표시한다.
if(!TRAINER_MODE)setTimeout(()=>{if(!camReady&&!cameraPromise&&cameraSession===0)startCamera().catch(e=>console.warn('자동 카메라 시작 실패',e))},300);
