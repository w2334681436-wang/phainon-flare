"""Optional re-extraction from the same 1:1 film cut. Run from project root.
The onsets and soundtrack offsets below are cut-specific. The game has no
dependency on the original full-length movie or on this script.
"""
import sys
from pathlib import Path
if len(sys.argv)!=2:raise SystemExit("python3 tools/cuts.py /path/to/film.mp4")
Path('temp').mkdir(exist_ok=True)
import numpy as np,scipy.signal as s,subprocess as sp
R=22050
def load(name):
 return np.frombuffer(sp.check_output(['ffmpeg','-v','error','-i',name,'-vn','-ac','1','-ar',str(R),'-f','f32le','-']),np.float32)
if __name__=='__main__':
 a=load(sys.argv[1]);b=load('media/flare.mp3');np.savez('temp/cg.npz',a=a,b=b)
import numpy as np,scipy.signal as s,scipy.ndimage as im
raw=np.load('temp/cg.npz')
R=22050
a=raw['a'].astype(float);b=raw['b'].astype(float);v=a.copy()
W=1024;P=170
def st(x): return s.stft(x,R,nperseg=W,noverlap=W-P)[2]
def ist(x): return s.istft(x,R,nperseg=W,noverlap=W-P)[1]
def smooth(x,n=55):return im.uniform_filter1d(x,n,axis=-1)
for low,high,off in [(55.27,102.62,55.2412),(102.62,110.25,56.4604),(110.25,115.0,27.2717),(115,201,27.2746),(201,217,14.2565)]:
 i,j=round(low*R),round(high*R);k=i-round(R*off)
 X=st(a[i:j]);Y=st(b[k:k+j-i])
 H=smooth(X*Y.conj())/(np.maximum(0,smooth(abs(Y)**2))+1e-9)
 H*=np.minimum(1,1.5/(abs(H)+1e-9));D=X-H*Y
 sv=abs(D)**2
 D*=np.minimum(1,((sv)/(sv+.99*abs(Y*H)**2+1e-9))**1.1)
 v[i:j]=ist(D)[:j-i]
np.save('temp/res.npy',v)
from pathlib import Path
import numpy as np,scipy.signal as s,scipy.ndimage as im,subprocess as sp
a=np.load('temp/cg.npz')['a'];v=np.load('temp/res.npy');R=22050
def isolate(idx,points,tail,top=5500,wide=1):
 start,end=points[0][0],points[-1][0];i,j=round(start*R),round(end*R)
 src=a[i:j];x=v[i:j];W=646;P=68
 def st(z):return s.stft(z,R,nperseg=W,noverlap=W-P,nfft=1024)
 f,t,H=st(x);p=np.interp(t+start,*zip(*points))
 pitch=np.arange(-50,51,4)[:,None]+p
 freq=np.arange(1,8)[:,None,None]*pitch
 amps=np.abs(H)
 prob=amps[np.rint(freq*1024/R).astype(int),np.arange(len(p))]
 estimate=np.sum(prob**.69,axis=0)*np.exp(-.5*((pitch-p)/40)**2)
 contour=im.gaussian_filter1d(np.take_along_axis(pitch,estimate.argmax(axis=0)[None,:],axis=0)[0],1.4)
 bin=f[:,None];delta=abs(bin-np.maximum(1,np.round(bin/contour))*contour)
 width=(45+bin*.014+np.abs(np.gradient(contour))*3)*wide
 gain=.095+.905*np.exp(-.5*(delta/width)**2)
 floor=np.percentile(amps,19,axis=1,keepdims=True)
 gain*=(.37+.63*amps**2/(amps**2+floor**2*1.6+.00001))
 gain=im.gaussian_filter(gain,(.48,1.45))
 y=s.istft(H*gain,R,nperseg=W,noverlap=W-P,nfft=1024)[1][:len(x)]
 y=s.sosfilt(s.butter(5,[194,top],btype='bandpass',fs=R,output='sos'),y)
 tt=np.arange(len(y))/R
 def fade(u):return np.sin(np.minimum(1,np.maximum(0,u))*np.pi/2)**2
 y*=fade(tt/.021)*fade((tt[-1]-tt)/tail)
 y=np.tanh(.239*y/max(.011,np.std(y)))
 z=np.pad(y,(48,round(R*.104)))
 for k,factor in [(32,.082),(51,.052),(84,.036)]:z[48+int(k*22):48+int(k*22)+len(y)]+=factor*y
 z*=.87/np.max(abs(z))
 print(idx,start,end,'RMS dBFS',round(20*np.log10(np.std(z)),2),'dominant pitch',int(np.median(contour)), 'dB attenuation excluding speech harmonics',round(-10*np.log10(np.sum(abs(H*(delta>width*1.72)*gain)**2)/np.sum(abs(st(src)[2]*(delta>width*1.72))**2)),2))
 sp.run(['ffmpeg','-v','error','-y','-ar',str(R),'-ac','1','-f','f32le','-i','-','-map_metadata','-1','-c:a','libmp3lame','-b:a','96k','sfx/cry%d.mp3'%idx],input=z.astype(np.float32).tobytes(),check=True)
isolate(1,[(105.795,368),(105.87,410),(105.96,493),(106.05,535),(106.12,539),(106.16,512)],.078,4570,.84)
isolate(2,[(121.385,326),(121.47,343),(121.56,418),(121.66,486),(121.75,518),(121.84,531),(121.94,547),(122.05,567),(122.16,564)],.142,5240,.91)
isolate(3,[(181.145,522),(181.21,550),(181.26,539),(181.34,509),(181.43,463),(181.52,441),(181.615,435),(181.71,430),(181.793,424)],.125,4790,.9)
isolate(4,[(28.007,312),(28.05,341),(28.14,407),(28.23,432),(28.32,470),(28.41,499),(28.51,495),(28.6,493),(28.71,482),(28.87,488),(29.14,481),(29.43,475),(29.545,463)],.181,6450,1.14)
