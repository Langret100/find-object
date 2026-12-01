/* Feature-only checks. No new output class and no raw image retention. */
(function(root){'use strict';
const DUPLICATE_COSINE=.9995;
function unit(raw){let s=0;for(const v of raw)s+=v*v;if(!Number.isFinite(s)||s<=1e-12)throw Error('유효하지 않은 영상 특징');const inv=1/Math.sqrt(s);return Float32Array.from(raw,v=>v*inv)}
function dot(a,b,offset=0){let s=0;for(let i=0;i<a.length;i++)s+=a[i]*b[offset+i];return Math.max(-1,Math.min(1,s))}
function nearest(q,rows,skip=-1){let best=-1;for(let i=0;i<rows.length;i+=q.length){if(i===skip)continue;best=Math.max(best,dot(q,rows,i))}return best}
function normalizeRows(values,width){const out=new Float32Array(values.length);for(let i=0;i<values.length;i+=width)out.set(unit(values.subarray?values.subarray(i,i+width):values.slice(i,i+width)),i);return out}
// Within-class nearest-neighbor calibration. Deliberately lenient, not an OOD guarantee.
function profile(rows,width){const n=rows.length/width;if(n<5)throw Error('판별 기준 학습 부족');const scores=[];const count=Math.min(32,n);for(let j=0;j<count;j++){const i=Math.floor(j*n/count)*width;scores.push(nearest(rows.subarray(i,i+width),rows,i))}scores.sort((a,b)=>a-b);return Math.max(.15,Math.min(.95,scores[Math.floor((scores.length-1)*.1)]-.12))}
function collector(width,capacity,existing=null){const n=existing?existing.length/width:0;const bank=new Float32Array((n+capacity)*width);if(n)bank.set(normalizeRows(existing,width));let used=n;return {add(raw){if(raw.length!==width)throw Error('학습 특징 규격 오류');const q=unit(raw);if(used&&nearest(q,bank.subarray(0,used*width))>=DUPLICATE_COSINE)return false;if(used>=n+capacity)throw Error('학습 저장 한도 초과');bank.set(q,used++*width);return true}}}
const api={unit,nearest,normalizeRows,profile,collector,DUPLICATE_COSINE};root.DetectiveQuality=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
