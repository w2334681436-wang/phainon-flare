from playwright.sync_api import sync_playwright
import sys,os,time
from pathlib import Path
cwd=Path(__file__).resolve().parent
def new(p):
 return p.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--enable-unsafe-swiftshader','--enable-webgl','--use-gl=angle','--use-angle=swiftshader','--ignore-gpu-blocklist','--disable-dev-shm-usage'])
def load(b,x=1280,y=720,touch=False,name='test.html'):
 page=b.new_page(viewport={'width':x,'height':y},has_touch=touch,is_mobile=touch)
 page.set_default_timeout(140000)
 page.on("console",lambda m:print(m.type,m.text[:3300]) if m.type!='debug' else None)
 page.on('pageerror',lambda e:print(e.stack))
 if os.getenv('QUICK_UI')=='1':
  page.add_init_script('''if(!localStorage.getItem('phainon.flare.advance.config'))localStorage.setItem('phainon.flare.advance.config',JSON.stringify({quality:1,resolution:74,msaa:false}));''')
 page.goto((cwd.parent/name).as_uri())
 page.wait_for_function("()=>!!window.test",timeout=120000)
 return page
def snap(page,name):
 page.screenshot(path=str(cwd/(name+'.png')),timeout=120000)
if __name__=='__main__':
 with sync_playwright() as p:
  b=new(p); page=load(b)
  snap(page,'scene')
  b.close()
