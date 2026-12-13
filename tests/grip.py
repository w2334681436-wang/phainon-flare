from shots import *
with sync_playwright() as pw:
 b=new(pw);p=load(b,930,610,True)
 for i in range(2):
  for j,yaw in enumerate([0,-1.26,1.38,2.84]):
   g=p.evaluate("""([i,y])=>{const {ui,game,renderer}=test;ui.entry=i+7;ui.click('archive');ui.click('detail');ui.click('front');ui.spin=y;test.frames(1);return renderer.getContext().getError()}""",[i,yaw])
   assert g==0
   print(i,j,'ok',flush=True)
   snap(p,'../check/'+os.getenv('GRIP','grip')+str(i)+str(j))
 b.close()
