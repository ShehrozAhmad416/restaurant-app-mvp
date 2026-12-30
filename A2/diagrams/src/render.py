import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); pg=await b.new_page(device_scale_factor=2)
        svg=open('02_deployment.svg').read()
        await pg.set_content(f'<html><body style="margin:0">{svg}</body></html>')
        await pg.locator('svg').first.screenshot(path='../02_deployment.png'); await b.close()
asyncio.run(main())
