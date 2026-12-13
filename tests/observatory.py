from shots import *
with sync_playwright() as pw:
 b=new(pw)
 for w,h in [(960,504),(392,835),(640,340),(750,750)]:
  p=load(b,w,h,True);errs=[]
  p.on('pageerror',lambda e:errs.append(str(e)))
  p.on('console',lambda m:errs.append(m.text[:350]) if m.type=='error' else None)
  for i in ([6,-6,7,8,9,1,2,3,4,5,0] if w in [960,392] else [6,7,9,4]):
   dims=p.evaluate("""i=>{const ui=test.ui;ui.entry=Math.min(8,Math.abs(i));ui.click('archive');if(i===9)ui.click("detail");ui.click('front');ui.spin=i<0?Math.PI:i==6?-.072:.27;
    test.frames(2);let b=document.querySelector('.bookText');
    return [test.renderer.getContext().getError(),b.scrollWidth-b.clientWidth,b.scrollHeight-b.clientHeight,document.querySelector('.bookText h2').innerText]}""",i)
   print(w,i,dims,flush=True)
   assert dims[0]==0 and dims[1]<=1 and not errs
   snap(p,'../check/'+os.getenv('OBS','gal')+str(w)+'_'+str(i))
  p.close()
 b.close()
