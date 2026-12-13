from shots import *
from tempfile import TemporaryDirectory
with sync_playwright() as pw:
    b = new(pw)
    for x,y,touch in [(960,540,False),(794,360,True),(390,844,True)]:
        p=load(b,x,y,touch)
        p.set_default_timeout(120000)
        errs=[]
        p.on('pageerror', lambda e:errs.append(str(e)))
        p.on('console', lambda m:errs.append(m.text[:100]) if m.type=='error' else None)
        def action(id):
            p.locator('[data-a="'+id+'"]').first.click()
        def render():
            p.evaluate('test.draw()')
        def state():
            return p.evaluate('letIsNotUsed=>[test.game.p.yaw,test.game.p.pitch, test.game.clock,test.game.p.hp]')
        p.wait_for_timeout(600)
        action('modes');action('mode1');action('start')
        if touch:
            action('skip')
        else:
            p.keyboard.press('Enter')
        p.evaluate('''()=>{test.game.boss.z=test.game.p.z-7;test.frames(48)}''')
        before=state()
        if touch:
            action('pause');action('photo')
        else:
            p.keyboard.press('c')
        render()
        p.wait_for_timeout(300)
        snap(p,'photo'+str(x))
        p.locator('[data-photo=weapon]').click()
        p.locator('[data-lens=zoom]').evaluate('(n)=>{n.value=147;n.dispatchEvent(new Event("input",{bubbles:true}))}')
        p.mouse.move(x*.5,y*.45);p.mouse.down();p.mouse.move(x*.48,y*.421);p.mouse.up()
        p.locator('[data-photo=hide]').click()
        render()
        snap(p,'clean'+str(x))
        p.locator('.finderPad').click()
        if not touch:
            with TemporaryDirectory() as folder:
                with p.expect_download(timeout=120000) as dow:
                    p.locator('[data-photo=save]').click()
                file=Path(folder)/'test.png'
                dow.value.save_as(file)
                assert file.read_bytes()[:4]==b'\x89PNG' and file.stat().st_size>64000
                print('PNG export',file.stat().st_size,flush=True)
        p.evaluate('flareBack()')
        assert p.evaluate('test.ui.page')=='pause'
        assert state()==before
        action('resume')
        p.evaluate('test.frames(15)')
        assert state()!=before
        print(x,before,state(),errs,flush=True)
        assert not errs
        p.close()
    b.close()
