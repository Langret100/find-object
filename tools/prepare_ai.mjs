// Node version of prepare_ai.py: puts TF.js, MobileNet, KNN and the MobileNet v2 0.5 weights
// into vendor/ai so the game never depends on CDNs that school networks block.
import {mkdir,writeFile,rename,rm} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const ROOT=join(dirname(fileURLToPath(import.meta.url)),'..'),TARGET=join(ROOT,'vendor','ai'),TEMP=TARGET+'.tmp';
const TAG='detective-mobilenet-v2-050-tfjs4.22.0-v1';
const BASE='https://tfhub.dev/google/imagenet/mobilenet_v2_050_224/classification/2/';
const LIBS={'tf.min.js':'@tensorflow/tfjs@4.22.0/dist/tf.min.js','mobilenet.min.js':'@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js','knn-classifier.min.js':'@tensorflow-models/knn-classifier@1.2.6/dist/knn-classifier.min.js'};
const get=async url=>{const r=await fetch(url,{redirect:'follow',headers:{'user-agent':'Mozilla/5.0'}});if(!r.ok)throw Error(r.status+' '+url);return Buffer.from(await r.arrayBuffer());};
if(existsSync(TARGET))throw Error('vendor/ai already exists');
await rm(TEMP,{recursive:true,force:true});await mkdir(join(TEMP,'model'),{recursive:true});
for(const [name,rel] of Object.entries(LIBS)){let ok=false;for(const host of ['https://cdn.jsdelivr.net/npm/','https://unpkg.com/']){try{const d=await get(host+rel);if(d.length<1000||d.toString('utf8',0,20).trimStart().startsWith('<'))throw Error('not JS');await writeFile(join(TEMP,name),d);ok=true;break;}catch(e){console.warn(e.message)}}if(!ok)throw Error('library failed '+name);console.log('lib',name);}
for(const rel of Object.values(LIBS)){const pkg=rel.split('/dist/')[0];let lic=null;for(const f of ['LICENSE','LICENSE.txt','README.md'])try{lic=await get('https://cdn.jsdelivr.net/npm/'+pkg+'/'+f);break;}catch{}await writeFile(join(TEMP,pkg.replace(/\//g,'_')+'.LICENSE.txt'),lic||`${pkg} — Apache License 2.0 (https://www.apache.org/licenses/LICENSE-2.0)`);}
const raw=await get(BASE+'model.json?tfjs-format=file'),model=JSON.parse(raw.toString('utf8'));
if(!model.modelTopology||!model.weightsManifest)throw Error('not a graph model');
if(!(model.modelTopology.node||[]).some(n=>n.name==='module_apply_default/MobilenetV2/Logits/AvgPool'))throw Error('wrong embedding node');
for(const p of new Set(model.weightsManifest.flatMap(g=>g.paths))){if(!/^[A-Za-z0-9_.-]+\.bin$/.test(p))throw Error('bad path');const d=await get(BASE+p+'?tfjs-format=file');if(d.toString('utf8',0,15).startsWith('<'))throw Error('html weight');await writeFile(join(TEMP,'model',p),d);console.log('weight',p,d.length);}
await writeFile(join(TEMP,'model','model.json'),raw);
await writeFile(join(TEMP,'ready.json'),JSON.stringify({format:TAG,source:BASE}));
await rename(TEMP,TARGET);console.log('ready',TARGET);
