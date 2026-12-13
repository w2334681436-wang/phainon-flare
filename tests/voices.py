"""Resynthesise nonverbal efforts from the supplied film's isolated cuts.
Only the short-time envelopes and voicing characteristics are reused. All source
excitation, glottal pulses, breath and temporal curves are generated here.
Run from project root with ffmpeg, numpy, scipy installed.
"""
from pathlib import Path
import subprocess as sp
import numpy as np
import scipy.signal as sig
from scipy.ndimage import gaussian_filter, gaussian_filter1d
R = 24000
rng = np.random.default_rng(51)

def render(take, ref, duration, crop, keys, envelope, rasp):
    raw = sp.check_output(['ffmpeg','-v','error','-i',f'sfx/cry{ref}.mp3','-ar',str(R),'-ac','1','-f','f32le','-'])
    source = np.frombuffer(raw, dtype='<f4')
    f, tick, stft = sig.stft(source,R,nperseg=828,noverlap=708,nfft=2048)
    # Recover the vocal envelope through the harmonic comb. No wave segment
    # from the recording is concatenated or stretched into the new rendering.
    mag = np.sqrt(gaussian_filter(np.abs(stft)**2,(16.3,1.65)))
    mag /= np.maximum(1e-5,np.sqrt((mag*mag).sum(axis=0)))
    t = np.arange(round(R*duration))/R
    u = t/duration
    shape = lambda a: np.interp(u,np.linspace(0,1,len(a)),a)
    f0 = gaussian_filter1d(shape(keys),R*.006)
    f0 *= 1.+.011*np.sin(43.7*t)+.0079*np.sin(132*t+.22)
    f0 *= 1.+.024*gaussian_filter1d(rng.normal(0,1,len(t)),8.)*4.
    phase = np.cumsum(f0)*(np.pi*2/R)
    read = shape(crop)
    # Voiced and aspiration components, with varying subharmonic excitation
    # for the coarse onset and creaky release of each effort.
    breath = rng.normal(0,1,t.size)
    ff, tt, bb = sig.stft(breath,R,nperseg=828,noverlap=708,nfft=2048)
    h = mag[:,np.minimum(len(tick)-1,(np.interp(tt,t,read)/.005).astype(int))]
    noise = sig.istft(bb*h*np.minimum(1,ff[:,None]/2000),R,nperseg=828,noverlap=708,nfft=2048)[1][:len(t)]
    noise /= np.std(noise)+1e-9
    x = np.zeros_like(t)
    for k in range(1,21):
        centers=np.arange(0,len(t),36)
        levels = []
        for i in centers:
            j = min(len(tick)-1,round(read[i]/.005))
            levels.append(np.interp(k*f0[i],f,mag[:,j],right=0))
        amp = np.interp(np.arange(len(t)),centers,levels)*np.exp(-k/25)
        amp *= np.clip((7100.-k*f0)/1450.,0.,1.)
        x += amp*(np.sin(phase*k+.18*k**1.27)+rasp*.42*np.sin(phase*(k-.5)+k*.69))
    x /= np.sqrt(gaussian_filter1d(x*x,R*.007)+1e-7)
    grain = gaussian_filter1d(rng.normal(0,1,len(t)),15)
    x *= (1+rasp*(grain*2.12+.27*np.sin(phase*.501)+.143*np.sin(237*t)))
    x += noise*(.28+.17*rasp+.85*np.exp(-u*11)+.54*u**3)
    x = np.tanh(.64*x) * gaussian_filter1d(shape(envelope),R*.004)
    x = sig.sosfilt(sig.butter(3,[108,7140],fs=R,btype='bandpass',output='sos'),x)
    x *= np.clip(t/.008,0,1)*np.clip((duration-t)/.012,0,1)
    z = np.pad(x,(0,round(.082*R)))
    for lag, gain in [(.014,.07),(.035,.063),(.072,.033)]:
        j=round(lag*R)
        z[j:j+len(x)] += x*gain
    z *= .86/max(abs(z))
    assert .105 < np.std(z) < .35
    print(f'effort{take}: {len(z)/R:.3f}s, RMS {np.std(z):.4f}, pitch {f0.min():.0f}..{f0.max():.0f}Hz')
    sp.run(['ffmpeg','-v','error','-y','-ar',str(R),'-ac','1','-f','f32le','-i','-','-map_metadata','-1','-c:a','libmp3lame','-b:a','112k',f'sfx/effort{take}.mp3'],input=z.astype('<f4').tobytes(),check=True)

render(1,1,.216,[.024,.088,.159,.237,.303],[219,254,349,341,277,208,177],[0,.36,.93,1,.81,.55,.21,.064,0],.73)
render(2,3,.294,[.122,.18,.317,.451,.565],[303,392,437,386,342,275,187],[0,.59,1,.92,.64,.48,.23,.055,0],.64)
render(3,2,.263,[.041,.12,.173,.261,.424,.562],[242,282,304,365,397,366,262],[0,.25,.59,.78,1,.83,.42,.13,0],.48)
