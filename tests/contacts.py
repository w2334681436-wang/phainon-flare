from shots import *
with sync_playwright() as pw:
 b=new(pw);p=load(b,1152,648)
 p.evaluate("""()=>{window.g=test.game;window.f=test.frames;test.ui.page='play';g.rehearse('still');const b=g.boss;b.x=0;b.z=g.p.z-6.35;g.p.pitch=.14;f(45)}""")
 for n,mode in [('depth1',[3,1,1]),('nodepth',[3,0,1]),('depth2',[3,1,0]),('depth3',[1,1,0]),('depth4',[3,1,1])]:
   report=p.evaluate("""([q,d,ms])=>{Object.assign(test.opt,{quality:q,contact:!!d,msaa:!!ms});test.resize();test.draw();const r=test.renderer;return [r.info.memory,r.getContext().getError()]}""",mode)
   print(n,report,flush=True);assert report[1]==0
   snap(p,n)
 p.evaluate('''()=>{g.start("story");g.skip();f(320);f(12)}''');snap(p,'depth5')
 b.close()
