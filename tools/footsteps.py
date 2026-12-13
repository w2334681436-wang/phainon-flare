"""Transcode the boot and gravel layers of the credited OpenGameArt pack.
Use python3 tools/footsteps.py /path/to/footsteps_0.zip. Requires FFmpeg + SciPy.
"""
import hashlib,sys,zipfile,subprocess as sp
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt,resample_poly
pack=Path(sys.argv[1]);assert hashlib.sha256(pack.read_bytes()).hexdigest()=='542564e7f6b3a0b89a0d08542438e030e77a46303855fe5bf1644a48185861e9'
source=zipfile.ZipFile(pack);fs=44100
def take(kind,index,ratio):
 raw=source.read(f'footsteps/{kind}/{index}.ogg')
 x=np.frombuffer(sp.check_output(['ffmpeg','-loglevel','error','-i','pipe:0','-ac','1','-ar',str(fs),'-f','f32le','-'],input=raw),'<f4')
 x=resample_poly(x,100,ratio)
 x=sosfilt(butter(2,[43,7950],btype='bandpass',fs=fs,output='sos'),x)
 return x/(np.sqrt(np.mean(x*x))+.00001)
def add(x,delay,vol):
 i=round(fs*delay);out[i:i+len(x)]+=x*vol
for n in range(8):
 out=np.zeros(round(.472*fs))
 heavy=n==7
 boot=take('boots',[0,3,2,6,8,5,4,1][n], [87,91,84,89,92,87,101,71][n])
 rubble=take('gravel',[0,5,6,3,4,2,8,7][n],[95,89,99,88,97,88,103,83][n])
 add(boot,0,.66 if n!=6 else .27)
 add(rubble,.009 if n%2 else .016,.43 if n!=6 else .58)
 # Thick leather and heel compression. A low-passed, time-stretched take
 # provides a dull body below the gravel. Keep the outsole attack dry.
 body=sosfilt(butter(2,235,fs=fs,output='sos'),resample_poly(boot,4,3))
 add(body,.005,.77 if not heavy else 1.12)
 if heavy:add(take('gravel',9,83),.081,.36)
 # Short diffuse bounce off the floor instead of an indoor room echo.
 out[1664:]+=out[:-1664]*.115
 out=np.tanh(out*.31)
 out[0:60]*=np.linspace(0,1,60)
 out[-500:]*=np.linspace(1,0,500)
 out=out[:min(len(out),np.nonzero(abs(out)>.0004)[0][-1]+320)]
 out=out*.80/np.max(abs(out))
 sp.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(fs),'-ac','1','-i','pipe:0','-b:a','128k','-map_metadata','-1','-write_xing','1',f'sfx/stone{n}.mp3'],input=out.astype('<f4').tobytes(),check=True)
 print(n,round(len(out)/fs,3),round(np.sqrt(np.mean(out*out)),3))
