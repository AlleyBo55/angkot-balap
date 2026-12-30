"""Measure matched paint samples in the 739 x 415 Jingga reference and fitted render.
Usage: .venv-art/bin/python tools/panel-check.py <photo5> <render> <report.json>
Only sample statistics are written. Neither of the source images is changed.
"""
import json, sys, subprocess
from pathlib import Path
import numpy as np
def pixels(path):
    w,h=map(int,subprocess.check_output(['magick','identify','-format','%w %h',path]).split())
    assert w*415==h*739
    raw=subprocess.check_output(['magick',path,'-colorspace','sRGB','-depth','8','rgb:-'])
    return np.frombuffer(raw,dtype=np.uint8).reshape(h,w,3).astype(np.float32)
patches={'bonnet':(160,247,270,266),'fender':(260,280,330,298),
         'front door':(353,251,388,281),'rear quarter':(546,215,620,240),
         'roof rail':(450,99,524,109),'rear glass':(558,140,606,158)}
def assess(path):
    pic=pixels(path)
    scale=len(pic)/415
    obj={}
    for patch,roi in patches.items():
        x,y,x1,y1=(round(t*scale) for t in roi)
        rgb=pic[y:y1,x:x1].reshape(-1,3)
        v=rgb.max(axis=1)
        sat=(v-rgb.min(axis=1))/np.maximum(1,v)
        obj[patch]={'meanRGB':[round(float(c),2) for c in rgb.mean(axis=0)],
                    'value95':round(float(np.percentile(v,95)),1),
                    'saturation':round(float(sat.mean()),3)}
    return obj
def score(a,b):
    return round(float(np.mean([np.abs(np.subtract(a[k]['meanRGB'],b[k]['meanRGB'])).mean() for k in patches])),2)
if __name__=='__main__':
    ref,product=map(assess,sys.argv[1:3])
    report={'reference':ref,'render':product,'mean_absolute_channel_error':score(ref,product)}
    Path(sys.argv[3]).write_text(json.dumps(report,indent=2)+'\n')
    print('Average channel difference:',score(ref,product))
    for k in patches:print(k,ref[k]['meanRGB'],product[k]['meanRGB'])
