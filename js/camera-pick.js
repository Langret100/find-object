'use strict';
// Page-session camera selection. Never substitute another camera silently.
(()=>{
 let chosen=null;
 const md=()=>navigator.mediaDevices;
 const stop=s=>s?.getTracks().forEach(t=>t.stop());
 const abortError=()=>new DOMException('카메라 연결을 취소했습니다','AbortError');
 const check=signal=>{if(signal?.aborted)throw abortError()};
 function request(video,signal,timeout=0){
  check(signal);
  return new Promise((resolve,reject)=>{
   let done=false,timer;
   const finish=(err,s)=>{if(done){stop(s);return}done=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);if(err)reject(err);else resolve(s)};
   const cancel=()=>finish(abortError());
   signal?.addEventListener('abort',cancel,{once:true});
   if(timeout)timer=setTimeout(()=>finish(Error('카메라 응답 시간 초과')),timeout);
   Promise.resolve().then(()=>{check(signal);return md().getUserMedia({video,audio:false})}).then(s=>finish(null,s),e=>finish(e));
  });
 }
 function constraints(video,id){const v={...(typeof video==='object'&&video?video:{})};delete v.facingMode;if(id)v.deviceId={exact:id};return v}
 function message(e){switch(e?.name){case 'NotAllowedError':return '카메라 권한이 차단되었습니다. 주소창의 사이트 설정에서 허용해 주세요.';case 'NotFoundError':return '연결된 카메라를 찾지 못했습니다. 연결 후 다시 시도해 주세요.';case 'NotReadableError':return '카메라를 사용할 수 없습니다. 다른 앱에서 사용 중인지 확인해 주세요.';case 'OverconstrainedError':return '선택한 카메라를 사용할 수 없습니다. 다시 선택해 주세요.';default:return e?.message||'카메라 연결 실패';}}
 async function open(video,{signal,force=false}={}){
  check(signal);
  if(!md()?.getUserMedia||!md()?.enumerateDevices)throw Error('HTTPS 또는 localhost에서 카메라를 실행해 주세요.');
  if(chosen&&!force){try{return await request(constraints(video,chosen),signal,10000)}catch(e){check(signal);chosen=null}}
  chosen=null;
  return new Promise((resolve,reject)=>{
   const dialog=document.createElement('dialog');dialog.className='camera-picker';dialog.setAttribute('aria-label','카메라 선택');
   const title=document.createElement('h2');title.textContent='사용할 카메라를 골라 주세요';
   const tip=document.createElement('p');tip.className='camera-picker-tip';tip.setAttribute('role','status');tip.textContent='카메라 접근 권한을 허용해 주세요.';
   const list=document.createElement('div');list.className='camera-picker-list';
   const cancel=document.createElement('button');cancel.type='button';cancel.className='btn secondary';cancel.textContent='취소';
   const retry=document.createElement('button');retry.type='button';retry.className='btn cyan';retry.textContent='다시 검색';retry.hidden=true;
   const footer=document.createElement('div');footer.className='camera-picker-actions';footer.append(retry,cancel);
   dialog.append(title,tip,list,footer);document.body.append(dialog);dialog.showModal();
   let finished=false,round=0,selecting=false,scanController=null;const streams=new Set();
   const release=keep=>{for(const s of streams)if(s!==keep)stop(s);streams.clear()};
   function done(error,s,id){if(finished){stop(s);return}finished=true;++round;scanController?.abort();release(s);signal?.removeEventListener('abort',onAbort);dialog.close();dialog.remove();if(error)reject(error);else{chosen=id||s?.getVideoTracks()[0]?.getSettings().deviceId||null;resolve(s)}}
   const onAbort=()=>done(abortError());
   signal?.addEventListener('abort',onAbort,{once:true});cancel.onclick=onAbort;dialog.addEventListener('cancel',e=>{e.preventDefault();onAbort()});
   async function scan(){
    const token=++round;scanController?.abort();scanController=new AbortController();const scanSignal=scanController.signal;release();list.replaceChildren();retry.hidden=true;selecting=false;
    tip.textContent='카메라 접근 권한을 확인하고 연결된 장치를 검색하는 중…';
    const current=()=>!finished&&token===round&&!scanSignal.aborted;
    let probe;
    try{
     // Even an empty or one-device list may be privacy-filtered before permission.
     // Acquire first, enumerate while the granted stream is still live.
     probe=await request(video,scanSignal);if(!current()){stop(probe);return}streams.add(probe);
     const track=probe.getVideoTracks()[0],probeId=track?.getSettings().deviceId;
     const devices=await md().enumerateDevices();if(!current())return;
     const cams=devices.filter(d=>d.kind==='videoinput');
     if(!cams.length)cams.push({deviceId:probeId||'',label:track?.label||'기본 카메라'});
     const unique=cams.filter((c,i)=>!c.deviceId||cams.findIndex(x=>x.deviceId===c.deviceId)===i);
     const probeIndex=unique.findIndex(c=>probeId&&c.deviceId===probeId);
     const actualIndex=probeIndex>=0?probeIndex:unique.length===1?0:-1;
     if(actualIndex<0){stop(probe);streams.delete(probe)}
     tip.textContent=`카메라 ${unique.length}대 · 사용할 화면을 눌러 주세요.`;
     for(const [i,cam] of unique.entries()){
      const tile=document.createElement('button');tile.type='button';tile.className='camera-picker-tile';
      const v=document.createElement('video');v.muted=true;v.playsInline=true;v.autoplay=true;
      const label=document.createElement('strong');label.textContent=cam.label||`카메라 ${i+1}`;
      const status=document.createElement('span');status.className='camera-picker-status';status.textContent='미리보기 연결 중…';tile.append(v,label,status);list.append(tile);
      let preview=null;
      const attach=s=>{if(!current()||selecting){stop(s);return}preview=s;streams.add(s);v.srcObject=s;v.play().catch(()=>{});v.addEventListener('loadeddata',()=>{if(current()&&!selecting)status.textContent='선택하려면 누르세요'},{once:true});if(v.readyState>=2)status.textContent='선택하려면 누르세요';};
      tile.onclick=async()=>{
       if(selecting||!current())return;selecting=true;retry.hidden=true;list.querySelectorAll('button').forEach(b=>b.disabled=true);tip.textContent='선택한 카메라를 연결하는 중…';
       // Transfer the selected live preview without closing/reopening USB devices.
       if(preview?.getVideoTracks().some(t=>t.readyState==='live'&&!t.muted)&&v.readyState>=2){done(null,preview,cam.deviceId);return}
       // Cameras sharing a driver may not support simultaneous previews. Close the others and explicitly open the selected one.
       scanController.abort();release();scanController=new AbortController();
       try{const s=await request(constraints(video,cam.deviceId),scanController.signal,10000);if(finished){stop(s);return}done(null,s,cam.deviceId)}catch(e){if(finished)return;tip.textContent=message(e);retry.hidden=false;}
      };
      if(i===actualIndex)attach(probe);
      else if(cam.deviceId)request({deviceId:{exact:cam.deviceId},width:{ideal:320},height:{ideal:240},frameRate:{ideal:12}},scanSignal,8000).then(attach,e=>{if(current()&&!selecting)status.textContent='동시 미리보기 불가 · 눌러서 연결'});
      else{status.textContent='브라우저가 장치 정보를 제공하지 않음';tile.disabled=true;}
     }
     retry.hidden=false;
    }catch(e){if(!current())return;release();tip.textContent=message(e);retry.hidden=false;}
   }
   retry.onclick=scan;scan();
  });
 }
 window.CameraPick={open,message,forget:()=>{chosen=null}};
})();
