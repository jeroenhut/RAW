import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width':1600,'height':1000}, color_scheme='dark')
        pg = await ctx.new_page(); errs=[]
        pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto('file://' + __import__('os').path.abspath(__import__('os').path.join(__import__('os').path.dirname(__file__), '..', 'test.html')) + '#warmte'); await pg.wait_for_timeout(1800)
        await pg.screenshot(path='dark-warmte.png', full_page=False)
        ctx2 = await b.new_context(viewport={'width':390,'height':844}, device_scale_factor=2)
        pg2 = await ctx2.new_page(); pg2.on('pageerror', lambda e: errs.append(str(e)))
        await pg2.goto('file://' + __import__('os').path.abspath(__import__('os').path.join(__import__('os').path.dirname(__file__), '..', 'test.html')) + '#net'); await pg2.wait_for_timeout(1800)
        await pg2.evaluate("document.querySelector('#tabs').scrollIntoView()")
        await pg2.wait_for_timeout(300)
        await pg2.screenshot(path='mobile-net.png', full_page=False)
        print('fouten:', errs or 'geen')
        await b.close()
asyncio.run(main())
