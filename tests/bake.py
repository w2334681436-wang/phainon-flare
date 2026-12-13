from shots import *
import base64
with sync_playwright() as pw:
 b=new(pw)
 full='hd' in sys.argv
 for port in [False,True]:
  w,h=(1080,1920) if port else (2048,1152)
  if not full:w//=2;h//=2
  p=load(b,w,h,False,os.getenv('STAGE','test.html'));p.wait_for_timeout(370)
  s=p.evaluate("""port=>{const {game:g}=test;g.cover=true;g.mobs=[];g.t=1.38;Object.assign(g.p,{x:0,y:port?1.21:1.3,z:port?8.1:4.35,yaw:port?0:-.085,pitch:port?0:.242});Object.assign(g.preview,{x:port?-.23:3.36,z:port?-5:-5.27,y:.28,move:null,tell:0,regal:true,face:port?-.055:-.389,preview:true,born:3,seed:1.57});test.draw();return document.getElementById('world').toDataURL('image/webp',.95).split(',')[1]}""",port)
  open(('art' if full else 'check')+('/zenith-v.webp' if port else '/zenith.webp'),'wb').write(base64.b64decode(s))
  p.close()
 b.close()
