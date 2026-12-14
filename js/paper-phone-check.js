/* Pair-specific, class-balanced ridge discriminator over the existing frozen features.
 * No new model download, storage, images, output classes or changes to the main head. */
(function(root){'use strict';
const PAPER='custom_event_paper',PHONE='custom_event_phone',RIDGE=.005,MAX_ITER=32;
const pair=id=>id===PAPER||id===PHONE;
function dot(a,b){let v=0;for(let j=0;j<a.length;j++)v+=a[j]*b[j];return v}
function fit(paper,phone,d){
 if(!Number.isInteger(d)||d<1||paper.length%d||phone.length%d||paper.length/d<5||phone.length/d<5)return null;
 const n=[paper.length/d,phone.length/d],banks=[paper,phone],mean=new Float64Array(d),rhs=new Float64Array(d);
 for(let k=0;k<2;k++){const bank=banks[k],scale=.5/n[k],sign=k===0?1:-1;for(let i=0;i<bank.length;i+=d)for(let j=0;j<d;j++){const a=bank[i+j]*scale;mean[j]+=a;rhs[j]+=sign*a}}
 // Solve (class-balanced covariance + ridge I) w = class-mean difference / 2.
 // Matrix-free conjugate gradients, bounded number of iterations, all examples used.
 const w=new Float64Array(d),r=rhs.slice(),p=r.slice(),h=new Float64Array(d);let rr=dot(r,r);
 if(!Number.isFinite(rr)||rr<1e-12)return null;
 for(let it=0;it<MAX_ITER&&rr>1e-12;it++){
  const mp=dot(mean,p);for(let j=0;j<d;j++)h[j]=RIDGE*p[j]-mean[j]*mp;
  for(let k=0;k<2;k++){const bank=banks[k],scale=.5/n[k];for(let i=0;i<bank.length;i+=d){let s=0;for(let j=0;j<d;j++)s+=bank[i+j]*p[j];s*=scale;for(let j=0;j<d;j++)h[j]+=bank[i+j]*s}}
  const ph=dot(p,h);if(!(ph>0)||!Number.isFinite(ph))return null;
  const alpha=rr/ph;for(let j=0;j<d;j++){w[j]+=alpha*p[j];r[j]-=alpha*h[j]}
  const next=dot(r,r);if(!Number.isFinite(next))return null;const beta=next/rr;for(let j=0;j<d;j++)p[j]=r[j]+beta*p[j];rr=next;
 }
 const bias=-dot(mean,w);return Number.isFinite(bias)&&w.every(Number.isFinite)?{w,bias}:null;
}
function support(q,rows){const top=[-1,-1,-1];for(let i=0;i<rows.length;i+=q.length){let s=0;for(let j=0;j<q.length;j++)s+=q[j]*rows[i+j];if(s>top[0]){top[2]=top[1];top[1]=top[0];top[0]=s}else if(s>top[1]){top[2]=top[1];top[1]=s}else if(s>top[2])top[2]=s}return (top[0]+top[1]+top[2])/3}
function review(results,q,model,paperRows,phoneRows){
 const first=results[0];if(!first||!pair(first.classIndex)||!model)return results;
 const score=dot(q,model.w)+model.bias;if(!Number.isFinite(score))return results;
 const preferred=score>=0?PAPER:PHONE,margin=Math.abs(score);
 if(preferred===first.classIndex||margin<.05)return results;
 // A weak conflict asks for another view; do not turn it into an automatic wrong answer.
 const rival=results.find(x=>x.classIndex===preferred);
 if(!rival){return results}
 if(margin>=.35){
  const paperSupport=support(q,paperRows),phoneSupport=support(q,phoneRows);
  const delta=preferred===PAPER?paperSupport-phoneSupport:phoneSupport-paperSupport;
  if(delta>=.015){
   // Preserve combined paper/phone score mass and all other class scores. The
   // replacement is a relative pair score, NOT a calibrated correctness probability.
   const mass=first.confidence+rival.confidence,share=1/(1+Math.exp(-margin/.12));
   const corrected=results.map(x=>x===rival?{...x,confidence:mass*share,pairCorrected:true}:x===first?{...x,confidence:mass*(1-share)}:x).sort((a,b)=>b.confidence-a.confidence);
   if(corrected[0].classIndex===preferred&&corrected[0].confidence>.70)return corrected;
  }
 }
 first.pairConflict=true;return results;
}
const api={PAPER,PHONE,pair,fit,review};root.DetectivePaperPhone=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
