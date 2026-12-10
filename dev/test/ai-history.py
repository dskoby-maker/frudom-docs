"""«Помощник»: история разговоров и новая кнопка «Отправить» (10.12.2026). PH=1 — не нужен, проверяет ПК и телефон."""
import asyncio,json
from playwright.async_api import async_playwright
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch()
    for W,H,n in [(1300,860,'pc'),(390,820,'ph')]:
      pg=await b.new_page(viewport={'width':W,'height':H}); errs=[]
      pg.on('pageerror',lambda e:errs.append(str(e)))
      await pg.goto('http://localhost:8787/page'); await pg.click('#fd-who [data-who="Даниил"]'); await pg.fill('#fd-pass','1111'); await pg.click('#fd-enter'); await pg.wait_for_timeout(2500)
      # заготовим историю
      await pg.evaluate('''(()=>{const u="Даниил"; const now=Date.now(); const mk=(id,t,ago)=>({id,t,at:now-ago,c0:now-ago,n:1,view:[{r:"u",t},{r:"a",t:"Ответ на: "+t}]});
        localStorage.setItem("frudom-acl:"+u, JSON.stringify([mk("c1","Кто сколько мне должен?",3600e3),mk("c2","Куда уходила картошка 12 числа?",30*3600e3),mk("c3","Сколько заработали в ноябре по МГУ и цирку вместе",5*86400e3)]));})()''')
      await pg.evaluate("document.querySelector('[data-tab=ai]').click()"); await pg.wait_for_timeout(1200)
      await pg.screenshot(path=f'/tmp/h-{n}-0.png')
      await pg.fill('#ac-in','Привет'); await pg.wait_for_timeout(200)
      await pg.screenshot(path=f'/tmp/h-{n}-1.png')
      await pg.fill('#ac-in','')
      await pg.click('.ach0 [data-achist]'); await pg.wait_for_timeout(500)
      await pg.screenshot(path=f'/tmp/h-{n}-2.png')
      await pg.click('[data-ahopen="c2"]'); await pg.wait_for_timeout(500)
      st=await pg.evaluate('''({...__acH.st(), open:document.getElementById("ac-pan").classList.contains("ahon"), txt:document.getElementById("ac-list").innerText.slice(0,80)})''')
      print(n, st)
      await pg.screenshot(path=f'/tmp/h-{n}-3.png')
      # удаление
      await pg.click('.ach0 [data-achist]'); await pg.wait_for_timeout(400)
      await pg.click('[data-ahdel="c3"]'); await pg.click('[data-ahdel="c3"]'); await pg.wait_for_timeout(200)
      print(n,'left', await pg.evaluate('__acH.list().map(c=>c.id)'))
      await pg.keyboard.press('Escape'); await pg.wait_for_timeout(300)
      assert st['cid']=='c2' and st['m']==['user','assistant'] and not st['open']
      print(n,'closed', not await pg.evaluate('document.getElementById("ac-pan").classList.contains("ahon")'), errs, await pg.evaluate('document.documentElement.scrollWidth'))
    await b.close()
asyncio.run(main())
