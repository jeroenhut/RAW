import asyncio, sys
from playwright.async_api import async_playwright
TABS = ['overzicht','warmte','rekening','net','zomer','onderbouwing']
async def main():
    pre = sys.argv[1] if len(sys.argv) > 1 else 's'
    setup = sys.argv[2] if len(sys.argv) > 2 else ''
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={'width':1600,'height':1000}, device_scale_factor=1)
        logs=[]
        pg.on('console', lambda m: m.type in ('error','warning') and logs.append(f'{m.type}: {m.text}'))
        pg.on('pageerror', lambda e: logs.append(f'PAGEERROR: {e}'))
        await pg.goto('file://' + __import__('os').path.abspath(__import__('os').path.join(__import__('os').path.dirname(__file__), '..', 'test.html')) + '')
        await pg.evaluate("localStorage.clear()")
        await pg.goto('file://' + __import__('os').path.abspath(__import__('os').path.join(__import__('os').path.dirname(__file__), '..', 'test.html')) + '')
        await pg.wait_for_timeout(1200)
        if setup:
            await pg.evaluate("async () => { const click = s => { const e=document.querySelector(s); if(e) e.click(); else console.warn('niet gevonden '+s); }; const wait = () => new Promise(r=>setTimeout(r,120)); " + setup + " }")
            await pg.wait_for_timeout(800)
        for t in TABS:
            t0 = await pg.evaluate("performance.now()")
            await pg.click(f'#t-{t}')
            await pg.wait_for_timeout(1500)
            await pg.screenshot(path=f'{pre}-{t}.png', full_page=True)
        print('\n'.join(logs) or 'geen fouten')
        await b.close()
asyncio.run(main())
