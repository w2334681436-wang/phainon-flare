from pathlib import Path
import os
from playwright.sync_api import sync_playwright

def new(pw):
    return pw.chromium.launch(executable_path=os.getenv('CHROMIUM_PATH'),args=['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader', '--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader'])
cwd = Path(__file__).resolve().parent
with sync_playwright() as pw:
    b = new(pw)
    for touch in [True, False]:
        p = b.new_page(viewport={'width': 780 if touch else 960, 'height': 360 if touch else 540}, is_mobile=touch, has_touch=touch)
        p.set_default_navigation_timeout(145000)
        p.set_default_timeout(150000)
        errors = []
        requests = []
        p.on('pageerror', lambda err: errors.append(err.stack))
        p.on('console', lambda m: errors.append(m.text[:750]) if m.type == 'error' else None)
        p.on('request', lambda r: requests.append(r.url))
        p.context.set_offline(True)
        p.goto((cwd.parent / 'Flare.html').as_uri())
        game=p.frame_locator('#wideGame') if touch else p
        game.locator('[data-a=start]').wait_for(state='visible', timeout=120000)

        def tap(sel):
            l = game.locator('[data-a="' + sel + '"]').first
            if touch:
                l.tap(timeout=120000)
            else:
                l.click(timeout=120000)
        print('Offline', touch, 'ready', p.evaluate('typeof window.test'), flush=True)
        tap('modes')
        tap('mode1')
        tap('start')
        game.locator('[data-a=skip]').first.wait_for(state='visible', timeout=120000)
        if touch:
            tap('skip')
        else:
            p.keyboard.press('Enter')
        game.locator('#pause').wait_for(state='visible', timeout=120000)
        if touch:
            p.touchscreen.tap(737, 139)
        else:
            p.keyboard.press('r')
        for k in ['q', 'e', 'f']:
            p.keyboard.press(k)
            p.wait_for_timeout(490)
        if touch:
            p.set_viewport_size({'width': 390, 'height': 844})
            p.frames[1].wait_for_function('innerWidth > innerHeight')
            p.wait_for_timeout(350)
            tap('pause')
        else:
            p.keyboard.press('p')
        game.locator('[data-a=home]').wait_for(timeout=120000)
        tap('home')
        tap('modes')
        tap('mode0')
        tap('start')
        p.keyboard.press('Enter')
        game.locator('#reel').wait_for(state='hidden', timeout=90000)
        p.keyboard.down('w')
        p.keyboard.down('j')
        p.wait_for_timeout(1200)
        p.keyboard.up('j')
        p.keyboard.up('w')
        p.keyboard.press('p')
        tap('home')
        print('reload', p.evaluate('localStorage.length'), flush=True)
        p.reload()
        game.locator('[data-a=continue]').wait_for(state='visible', timeout=120000)
        tap('continue')
        game.locator('#pause').wait_for(state='visible', timeout=120000)
        p.keyboard.press('p')
        game.locator('[data-a=home]').first.wait_for(state='visible')
        print('SAVE', p.evaluate('JSON.parse(localStorage.getItem("phainon.flare.advance.save"))'), flush=True)
        print('errors', errors, 'requests', [x[:22] for x in requests], flush=True)
        assert not errors
        assert all((r.startswith(('file:','blob:','data:','about:srcdoc')) for r in requests))
        p.close()
    b.close()
