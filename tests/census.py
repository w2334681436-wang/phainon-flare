from shots import *
with sync_playwright() as pw:
 b=new(pw);p=load(b,800,400,True,sys.argv[1]+'.html');p.wait_for_timeout(520)
 print(p.evaluate("""()=>{let {renderer:r,ui,game:g}=test,fun=r.renderBufferDirect,log={};
 r.renderBufferDirect=function(...args){let [cam,s,g,m,o]=args;let n=(Math.min(g.index?.count??g.attributes.position.count,g.drawRange.count)/3)*(o.count??1);let id=cam.layers.mask+' '+(o.name||m.vertexShader?.substr(0,36)||m.type);let x=log[id]||{sum:0,cnt:0};x.sum+=Math.round(n);x.cnt++;log[id]=x;return fun.apply(this,args)};
 ui.page='play';g.start('story');g.skip();ui.render();for(let i=0;i<136;i++)g.step(1/90,{z:1,run:true});test.recordStep(.0167);return Object.entries(log).sort((a,b)=>b[1].sum-a[1].sum).slice(0,14)}"""),flush=True)
 b.close()
