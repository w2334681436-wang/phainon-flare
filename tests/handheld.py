"""Use release controls only. No scene or gameplay state overrides."""
from shots import *
with sync_playwright() as pw:
 b=new(pw)
 p=b.new_page(user_agent="Mozilla/5.0 (Linux; Android 13) Chrome/126.0 Mobile Safari/537.36 FlareShell/1",viewport={"width":880,"height":416},is_mobile=True,has_touch=True)
 p.set_default_timeout(160000);p.context.set_offline(True);errors=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text[:140]) if m.type=='error' else None)
 p.goto((cwd.parent/'Flare.html').as_uri())
 p.wait_for_selector('#curtain.alive')
 def tap(k):p.locator('[data-a="'+k+'"]').first.tap()
 snap(p,'../check/mainRelease')
 tap('settings')
 assert p.locator('.patch a').count()==2
 assert p.locator('[data-a=auto]').get_attribute('aria-pressed')=='true'
 assert p.locator('[data-range=shutter]').input_value()=='38'
 tap('preset1');p.locator('[data-range=resolution]').fill('75')
 tap('back');tap('modes');tap('mode3');tap('start')
 assert '焚世试炼' in p.locator('.lessons').inner_text()
 snap(p,'../check/trials')
 tap('play_furnace')
 p.locator('#pause').wait_for()
 tap('pause')
 assert '9 / 10' in p.locator('.fireCount').inner_text()
 tap('resume');p.keyboard.press('r')
 # Trigger the release skill via keyboard on a touch device.
 p.wait_for_timeout(650)
 tap('pause')
 print(p.locator('.fireCount').inner_text(),flush=True)
 assert '焚世' in p.locator('.fireCount').inner_text()
 assert p.evaluate("!localStorage.getItem('phainon.flare.advance.sunrise')")
 tap('home')
 assert not errors,errors
 print('PASS release trial navigation, device switch, clean bank, update links and activation')
 b.close()
