#!/usr/bin/env python3
"""Optional preparation of pinned AI assets. No user data is accessed."""
import json, tempfile, urllib.request, re, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
TAG='detective-mobilenet-v2-050-tfjs4.22.0-v1'
BASE='https://tfhub.dev/google/imagenet/mobilenet_v2_050_224/classification/2/'
LIBS={'tf.min.js':'@tensorflow/tfjs@4.22.0/dist/tf.min.js','mobilenet.min.js':'@tensorflow-models/mobilenet@2.1.1/dist/mobilenet.min.js','knn-classifier.min.js':'@tensorflow-models/knn-classifier@1.2.6/dist/knn-classifier.min.js'}
def get(url,limit=80*1024*1024):
    with urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=45) as r:
        data=r.read(limit+1)
        if not data or len(data)>limit: raise ValueError('empty or oversized download: '+url)
        return data

def prepare(target,download=get):
    target=Path(target);target.parent.mkdir(parents=True,exist_ok=True)
    if target.exists(): raise FileExistsError(f'{target} already exists; move it aside before preparing again')
    with tempfile.TemporaryDirectory(dir=target.parent) as temp:
        folder=Path(temp)/'ai';folder.mkdir();(folder/'model').mkdir()
        for name,rel in LIBS.items():
            print('Downloading',name,flush=True)
            last=None
            for host in ['https://cdn.jsdelivr.net/npm/','https://unpkg.com/']:
                try:
                    data=download(host+rel)
                    if len(data)<1000 or data.lstrip().startswith(b'<'): raise ValueError('not a JS bundle')
                    (folder/name).write_bytes(data);break
                except Exception as e:last=e
            else: raise RuntimeError('Library download failed: '+name) from last
        for package in LIBS.values():
            pkg=package.split('/dist/')[0]
            data=download('https://cdn.jsdelivr.net/npm/'+pkg+'/LICENSE')
            if data.lstrip().startswith(b'<'):raise ValueError('invalid license response')
            (folder/(pkg.replace('/','_')+'.LICENSE.txt')).write_bytes(data)
        raw=download(BASE+'model.json?tfjs-format=file');model=json.loads(raw)
        if not isinstance(model.get('modelTopology'),dict) or not model.get('weightsManifest'):raise ValueError('not a TensorFlow.js graph model')
        nodes=model['modelTopology'].get('node',[])
        if not any(n.get('name')=='module_apply_default/MobilenetV2/Logits/AvgPool' for n in nodes):raise ValueError('wrong MobileNet embedding node')
        paths=set()
        for group in model['weightsManifest']:
            for path in group['paths']:
                if not re.fullmatch(r'[A-Za-z0-9_.-]+\.bin',path) or '..' in path:raise ValueError('unsafe or unsupported weight path')
                paths.add(path)
        if not paths:raise ValueError('missing weights')
        for path in sorted(paths):
            print('Downloading',path,flush=True);data=download(BASE+path+'?tfjs-format=file')
            if data.lstrip().startswith((b'<!DOCTYPE',b'<html')):raise ValueError('weight download returned HTML')
            (folder/'model'/path).write_bytes(data)
        (folder/'model'/'model.json').write_bytes(raw)
        (folder/'ready.json').write_text(json.dumps({'format':TAG,'source':BASE}),encoding='utf-8')
        folder.rename(target)
    print('Ready:',target,flush=True)
if __name__=='__main__':
    try:prepare(ROOT/'vendor'/'ai')
    except Exception as e:print('Preparation failed (no partial pack installed):',e,file=sys.stderr);sys.exit(1)
