/* Frozen MobileNet feature transfer learning: trainable dense ReLU + softmax head.
 * Local only; class-balanced sampling, Adam mini-batches. No image storage. */
(function(root){
'use strict';
function normalized(raw,d){if(raw.length!==d)throw Error('학습 특징 크기가 다릅니다');let s=0;for(let i=0;i<d;i++)s+=raw[i]*raw[i];if(!Number.isFinite(s)||s<1e-12)throw Error('유효하지 않은 학습 특징');const a=new Float32Array(d),k=8/Math.sqrt(s);for(let i=0;i<d;i++)a[i]=raw[i]*k;return a}
function forward(m,x,h,p){const {d,H,C,w,b,v,c}=m;for(let j=0;j<H;j++){let z=b[j],o=j*d;for(let i=0;i<d;i++)z+=w[o+i]*x[i];h[j]=Math.max(0,z)}let max=-Infinity;for(let k=0;k<C;k++){let z=c[k],o=k*H;for(let j=0;j<H;j++)z+=v[o+j]*h[j];p[k]=z;max=Math.max(max,z)}let sum=0;for(let k=0;k<C;k++){p[k]=Math.exp(p[k]-max);sum+=p[k]}for(let k=0;k<C;k++)p[k]/=sum;return p}
async function train(groups,{onProgress=()=>{},yieldTask=()=>new Promise(r=>setTimeout(r,0)),epochs=36,seed=19357}={}){
 if(groups.length<2)throw Error('물품 2종 이상을 각각 5장 이상 학습해 주세요.');const d=groups[0].width,H=32,C=groups.length;if(!Number.isInteger(d)||d<1||d>4096)throw Error('지원하지 않는 특징 크기');
 let state=seed>>>0;const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
 const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(rand()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
 const data=groups.map(g=>{if(g.width!==d||g.rows.length%d||g.rows.length/d<5)throw Error('학습 데이터 규격 또는 수량 오류');const rows=[];for(let i=0;i<g.rows.length;i+=d)rows.push(normalized(g.rows.subarray(i,i+d),d));return {rows,order:shuffle(rows.map((_,i)=>i)),at:0}});
 const init=(n,s)=>Float32Array.from({length:n},()=> (rand()*2-1)*s);
 const m={d,H,C,labels:groups.map(g=>g.id),w:init(d*H,Math.sqrt(6/d)),b:new Float32Array(H),v:init(H*C,Math.sqrt(6/H)),c:new Float32Array(C)};
 const weights=[m.w,m.b,m.v,m.c],grads=weights.map(a=>new Float32Array(a.length)),first=weights.map(a=>new Float32Array(a.length)),second=weights.map(a=>new Float32Array(a.length));
 const [gw,gb,gv,gc]=grads,h=new Float32Array(H),p=new Float32Array(C),dh=new Float32Array(H);let step=0;
 const sampleCount=Math.min(48,Math.max(12,...data.map(g=>g.rows.length))),batchSize=16;
 for(let epoch=0;epoch<epochs;epoch++){
  const batch=[];for(let k=0;k<C;k++){const g=data[k];for(let n=0;n<sampleCount;n++){if(g.at===g.order.length){shuffle(g.order);g.at=0}batch.push([g.rows[g.order[g.at++]],k])}}shuffle(batch);
  let loss=0,correct=0;
  for(let start=0;start<batch.length;start+=batchSize){const end=Math.min(batch.length,start+batchSize);for(const a of grads)a.fill(0);
   for(let n=start;n<end;n++){const [x,y]=batch[n];forward(m,x,h,p);loss-=Math.log(Math.max(1e-12,p[y]));let top=0;for(let k=1;k<C;k++)if(p[k]>p[top])top=k;correct+=top===y; p[y]-=1;dh.fill(0);
    for(let k=0;k<C;k++){const e=p[k],o=k*H;gc[k]+=e;for(let j=0;j<H;j++){gv[o+j]+=e*h[j];dh[j]+=e*m.v[o+j]}}
    for(let j=0;j<H;j++){if(h[j]<=0)continue;const e=dh[j],o=j*d;gb[j]+=e;for(let i=0;i<d;i++)gw[o+i]+=e*x[i]}
   }
   step++;const rate=.0015*Math.sqrt(1-Math.pow(.999,step))/(1-Math.pow(.9,step)),inv=1/(end-start);
   for(let k=0;k<weights.length;k++){const a=weights[k],g=grads[k],f=first[k],s=second[k];for(let i=0;i<a.length;i++){const z=g[i]*inv+(k===0||k===2?0.0001*a[i]:0);f[i]=.9*f[i]+.1*z;s[i]=.999*s[i]+.001*z*z;a[i]-=rate*f[i]/(Math.sqrt(s[i])+1e-8)}}
  }
  onProgress({epoch:epoch+1,epochs,loss:loss/batch.length,trainingAccuracy:correct/batch.length});await yieldTask();
 }
 return m;
}
function predict(m,raw){const p=forward(m,normalized(raw,m.d),new Float32Array(m.H),new Float32Array(m.C));return m.labels.map((classIndex,i)=>({classIndex,confidence:p[i]})).sort((a,b)=>b.confidence-a.confidence)}
root.DetectiveNeural={train,predict};if(typeof module!=='undefined')module.exports=root.DetectiveNeural;
})(typeof globalThis!=='undefined'?globalThis:this);
