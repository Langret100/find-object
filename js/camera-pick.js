'use strict';
// 카메라가 2대 이상이면 처음 켤 때 각 카메라의 실시간 화면을 보여 주고 고르게 한다.
// 고른 카메라는 이 실행 동안 계속 쓴다. 1대 이하이면 원래 설정 그대로 연다.
// 사용: CameraPick.open(videoConstraints) -> MediaStream (getUserMedia 대신)
(()=>{
 let chosen,pending=null;
 const md=()=>navigator.mediaDevices;
 const listCams=async()=>(await md().enumerateDevices()).filter(d=>d.kind==='videoinput');
 async function choose(){
  if(chosen!==undefined)return chosen;
  if(pending)return pending;
  pending=(async()=>{
   try{
    if(!md()?.enumerateDevices)return chosen=null;
    let cams=await listCams();
    if(!cams.length)return chosen=null;
    // 권한 전에는 장치 id·이름·개수가 숨겨지므로 잠깐 권한을 받아 다시 센다.
    // 웨일 등 일부 브라우저는 권한 전에도 id는 주고 카메라를 1대만 보여 준다 → 이름(label)으로 판단.
    if(cams.some(c=>!c.deviceId||!c.label)){
     let tmp=null;
     try{tmp=await md().getUserMedia({video:true,audio:false})}catch(e){return chosen=null}
     finally{tmp?.getTracks().forEach(t=>t.stop())}
     cams=await listCams();
    }
    if(cams.length<2||cams.some(c=>!c.deviceId))return chosen=null;
    return chosen=await showPicker(cams);
   }catch(e){return chosen=null}
   finally{pending=null}
  })();
  return pending;
 }
 function showPicker(cams){
  return new Promise(resolve=>{
   const box=document.createElement('div'),streams=[];
   box.setAttribute('role','dialog');box.setAttribute('aria-label','카메라 선택');
   box.style.cssText='position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;background:rgba(10,18,28,.88);font-family:inherit;color:#fff';
   const inner=document.createElement('div');inner.style.cssText='width:min(94vw,1100px);max-height:94vh;overflow:auto;text-align:center';
   const title=document.createElement('h2');title.textContent='사용할 카메라를 골라 주세요';title.style.cssText='margin:0 0 6px;font-size:clamp(20px,2.4vw,40px)';
   const tip=document.createElement('p');tip.textContent='화면을 누르면 그 카메라로 시작해요.';tip.style.cssText='margin:0 0 18px;opacity:.85;font-size:clamp(13px,1.2vw,20px)';
   const list=document.createElement('div');list.style.cssText='display:flex;flex-wrap:wrap;gap:16px;justify-content:center';
   const done=id=>{streams.forEach(s=>s.getTracks().forEach(t=>t.stop()));box.remove();resolve(id)};
   cams.forEach((cam,i)=>{
    const tile=document.createElement('button');tile.type='button';
    tile.style.cssText='width:min(44vw,340px);padding:8px;border:3px solid rgba(255,255,255,.35);border-radius:14px;background:#111;color:#fff;cursor:pointer;font:inherit';
    const v=document.createElement('video');v.muted=true;v.playsInline=true;v.autoplay=true;
    v.style.cssText='display:block;width:100%;aspect-ratio:4/3;object-fit:cover;background:#000;border-radius:8px';
    const label=document.createElement('div');label.textContent=cam.label||('카메라 '+(i+1));label.style.cssText='margin-top:8px;font-size:clamp(13px,1.2vw,18px);font-weight:700';
    tile.append(v,label);tile.onclick=()=>done(cam.deviceId);list.append(tile);
    md().getUserMedia({video:{deviceId:{exact:cam.deviceId},width:{ideal:320},height:{ideal:240}},audio:false})
     .then(s=>{if(!box.isConnected){s.getTracks().forEach(t=>t.stop());return}streams.push(s);v.srcObject=s;v.play().catch(()=>{})})
     .catch(()=>{label.textContent+=' (미리보기 불가)'});
   });
   inner.append(title,tip,list);box.append(inner);document.body.append(box);
  });
 }
 async function open(video){
  const id=await choose();
  if(id){
   const v={...(typeof video==='object'&&video?video:{})};delete v.facingMode;v.deviceId={exact:id};
   try{return await md().getUserMedia({video:v,audio:false})}catch(e){}
  }
  return md().getUserMedia({video,audio:false});
 }
 window.CameraPick={choose,open};
})();
