import asyncio, time
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(viewport={'width':1400,'height':900})
        errs=[]
        pg.on('pageerror', lambda e: errs.append('PAGEERROR ' + str(e)))
        pg.on('console', lambda m: (m.type=='error' and errs.append(m.text)) or (m.text.startswith('TEGEL') and print(m.text)))
        await pg.goto('file://' + __import__('os').path.abspath(__import__('os').path.join(__import__('os').path.dirname(__file__), '..', 'test.html')) + ''); await pg.evaluate("localStorage.clear()"); await pg.goto('file://' + __import__('os').path.abspath(__import__('os').path.join(__import__('os').path.dirname(__file__), '..', 'test.html')) + ''); await pg.wait_for_timeout(1200)
        t0 = time.time()
        res = await pg.evaluate("""async () => {
          const click = s => { const e=document.querySelector(s); if(e) e.click(); else console.error('niet gevonden: '+s); };
          const wait = (ms) => new Promise(r=>setTimeout(r, ms || 60));
          const tabs = ['overzicht','warmte','rekening','net','zomer','onderbouwing'];
          const allTabs = async () => { for (const t of tabs) { click('#t-'+t); await wait(350); } };
          const times = [];
          const timed = async (f) => { const t0 = performance.now(); f(); await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))); times.push(performance.now()-t0); };
          for (const t of ['vrijstaand','hoek','tussen','maisonnette','galerij','portiek','twee1kap']) { click(`.typecard[data-t="${t}"]`); await wait();
            for (const s of ['cv','hybride','ae_bodem','ae_lucht']) { await timed(() => click(`#system [data-v="${s}"]`)); await wait(); } }
          await allTabs();
          click('#t-overzicht'); await wait();
          for (const a of ['bestaand','modern','groter','lt','vvbeneden','vv']) { click(`#afgifte [data-v="${a}"]`); await wait(); }
          for (const v of ['14','16','18','20']) { click(`#tslaap [data-v="${v}"]`); await wait(); }
          for (const v of ['0','3','6','9','auto']) { click(`#elkw [data-v="${v}"]`); await wait(); }
          for (const v of ['-5','0','tekort']) { click(`#elon [data-v="${v}"]`); await wait(); }
          document.querySelector('#hpauto').click(); await wait(); const hk = document.querySelector('#hpkw'); hk.value = 4; hk.dispatchEvent(new Event('input')); await wait(200);
          document.querySelector('#bat').click(); await wait(200);
          for (const m of ['dyn','piek','nom']) { click(`#batmode [data-v="${m}"]`); await wait(); click('#t-rekening'); await wait(500); click('#t-net'); await wait(500); }
          document.querySelector('#koel').click(); await wait(); click('#afgifte [data-v="vv"]'); await wait();
          for (const z of ['binnen','buiten','geen']) { click(`#zonw [data-v="${z}"]`); await wait(); }
          for (const z of ['dicht','slim','normaal']) { click(`#zvent [data-v="${z}"]`); await wait(); }
          await allTabs();
          document.querySelector('#ev').click(); await wait(); click('#evmode [data-v="slim"]'); await wait(); document.querySelector('#slim').click(); await wait();
          for (const v of ['condens','geen','warmtepomp']) { click(`#droger [data-v="${v}"]`); await wait(); }
          click('#wasm [data-v="warmwater"]'); await wait(); click('#appgedrag [data-v="prijs"]'); await wait(); document.querySelector('#vaat').click(); await wait();
          document.querySelector('#airco').click(); await wait(); document.querySelector('#aircoverw').click(); await wait(); const ak = document.querySelector('#aircokw'); ak.value = 6; ak.dispatchEvent(new Event('input')); await wait(200);
          await allTabs();
          click('#elkw [data-v="0"]'); await wait(); click('#t-net'); await wait(500);
          for (const v of ['gezin','werkend','thuiswerk','pensioen','gemiddeld','gezin']) { click(`#profiel [data-v="${v}"]`); await wait(250); }
          await allTabs();
          click('#system [data-v="ae_lucht"]'); await wait();
          for (const r of ['oostwest','zuid','oostwest']) { click(`#pvrichting [data-v="${r}"]`); await wait(); }
          for (const t of ['wpboiler','eboiler','wpvat','wpboiler']) { click(`#tapwater [data-v="${t}"]`); await wait();
            for (const st of ['zon','prijs','tijd','comfort','tijd']) { click(`#boilerst [data-v="${st}"]`); await wait(); } }
          const bt = document.querySelector('#btijd'); bt.value = 9; bt.dispatchEvent(new Event('input')); await wait(200); click('#boilerst [data-v="zon"]'); await wait();
          const wb = document.querySelector('#wpbkw'); wb.value = 1.2; wb.dispatchEvent(new Event('input')); await wait(200);
          click('#t-net'); await wait(2500); click('#t-overzicht'); await wait(400);
          const tileTxt = [...document.querySelectorAll('#tiles .tile')].map(t => t.textContent).find(t => t.includes('uit eigen zon')) || 'GEEN TEGEL';
          console.log('TEGEL ' + tileTxt); console.log('TEGEL paneel: ' + (document.querySelector('#dhwzon-kpi') || {}).textContent);
          await allTabs();
          click('#scen [data-v="p2025"]'); await wait(); click('#dayview [data-v="zomer"]'); await wait(); click('#secte [data-v="0"]'); await wait();
          click('#pin'); await wait(); click('#periods [data-v="2021+"]'); await wait(); click('#periods [data-v="tot1945"]'); await wait();
          click('.typecard[data-t="galerij"]'); await wait(); click('#positie [data-v="boven"]'); await wait(); click('#presets [data-v="streef"]'); await wait();
          await allTabs();
          click('.typecard[data-t="tussen"]'); await wait(); click('#system [data-v="hybride"]'); await wait(); await allTabs();
          click('#system [data-v="cv"]'); await wait(); await allTabs();
          const pv = document.querySelector('#pv'); pv.value = 0; pv.dispatchEvent(new Event('input')); await wait(200); await allTabs();
          return { n: times.length, avg: times.reduce((a,b)=>a+b,0)/times.length, max: Math.max(...times) };
        }""")
        await pg.wait_for_timeout(800)
        print('tijd', round(time.time()-t0,1), 's; update na klik (ms):', {k: round(v) for k, v in res.items()})
        print('fouten:', errs or 'geen')
        await b.close()
asyncio.run(main())
