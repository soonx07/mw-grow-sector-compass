import asyncio,json
from pathlib import Path
from playwright.async_api import async_playwright,expect
from lovable_playwright_defaults import signed_in_context
expect.set_options(timeout=15000)
async def main():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  context=await signed_in_context(browser,viewport={'width':1280,'height':1800})
  page=await context.new_page()
  page.on('pageerror',lambda e: print('PAGEERROR:',e))
  requests=[]
  page.on('request', lambda r: requests.append(r) if '/rest/v1/rpc/get_my_tree' in r.url else None)
  try:
   await page.goto('http://localhost:8080/view-tree',wait_until='domcontentloaded')
   await expect(page.get_by_role('heading',name='View Tree',exact=True)).to_be_visible()
   await expect(page.get_by_role('button',name='Collapse Admin Panel MW100004',exact=True)).to_be_visible()
   await expect(page.get_by_role('link',name='View Tree',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Collapse Admin Panel MW100004',exact=True).hover()
   await expect(page.get_by_text('Approved top-ups',exact=True)).to_have_count(2)
   await page.get_by_label('Search your team by name or Member ID',exact=True).fill('MW100001')
   await page.get_by_role('button',name='Search team',exact=True).click()
   await expect(page.get_by_text('0 matching members in your team',exact=True)).to_be_visible()
   request=requests[0]
   headers={k:v for k,v in (await request.all_headers()).items() if not k.startswith(':') and k not in ['content-length','host']}
   blocked=await context.request.post(request.url,headers=headers,data={'p_parent':'MW100001','p_search':'','p_offset':0})
   assert blocked.ok and (await blocked.json())['total']==0
   print('Live check: own root and details loaded; unrelated search and out-of-team branch requests blocked')
   await page.get_by_label('Search your team by name or Member ID',exact=True).fill('MW100004')
   await page.get_by_role('button',name='Search team',exact=True).click()
   await expect(page.get_by_role('button',name='View subtree Admin Panel MW100004',exact=True)).to_be_visible()
   await page.get_by_role('button',name='View subtree Admin Panel MW100004',exact=True).click()
   await expect(page.get_by_text('Viewing Admin Panel’s subtree',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Zoom in',exact=True).click()
   await page.get_by_role('button',name='Reset view',exact=True).click()
   await page.screenshot(path='/tmp/browser/view-tree/live.png')
   await page.get_by_role('button',name='Back to my tree',exact=True).click()
   # Synthetic network fixture exercises branch UI without altering real accounts.
   root={'member_id':'MW100004','full_name':'Admin Panel','created_at':'2026-12-24T00:00:00Z','activated_at':None,'direct_members':1,'team_members':1,'short_amount':0,'long_amount':0,'topup_amount':0,'team_volume':20}
   child={**root,'member_id':'MW900001','full_name':'Sample Downline','activated_at':'2026-12-24T00:00:00Z','direct_members':0,'team_members':0,'short_amount':10,'long_amount':10,'team_volume':0}
   async def fixture(route):
    body=route.request.post_data_json
    if body.get('p_parent')=='MW100004': nodes=[child]
    elif body.get('p_parent'): nodes=[]
    elif body.get('p_search'): nodes=[child] if 'Sample' in body['p_search'] else []
    else: nodes=[root]
    await route.fulfill(json={'nodes':nodes,'total':len(nodes)})
   await page.route('**/rest/v1/rpc/get_my_tree',fixture)
   await page.reload(wait_until='domcontentloaded')
   await expect(page.get_by_role('button',name='Expand Sample Downline MW900001',exact=True)).to_be_visible()
   await page.get_by_role('button',name='Collapse Admin Panel MW100004',exact=True).click()
   await expect(page.get_by_role('button',name='Expand Sample Downline MW900001',exact=True)).to_have_count(0)
   await page.get_by_role('button',name='Expand Admin Panel MW100004',exact=True).click()
   await page.get_by_role('button',name='Expand Sample Downline MW900001',exact=True).click()
   await expect(page.get_by_role('region',name='Selected member details',exact=True).get_by_role('heading',name='Sample Downline',exact=True)).to_be_visible()
   await page.get_by_label('Search your team by name or Member ID',exact=True).fill('Sample')
   await page.get_by_role('button',name='Search team',exact=True).click()
   await page.get_by_role('button',name='View subtree Sample Downline MW900001',exact=True).click()
   await expect(page.get_by_text('Viewing Sample Downline’s subtree',exact=True)).to_be_visible()
   await page.screenshot(path='/tmp/browser/view-tree/branch.png')
   await page.set_viewport_size({'width':390,'height':844})
   await expect(page.get_by_role('region',name='Genealogy canvas',exact=True)).to_be_visible()
   await page.screenshot(path='/tmp/browser/view-tree/mobile.png')
   assert await page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
   print('Fixture checks: expand/collapse, selected details, search subtree, zoom controls and mobile layout passed')
  except Exception:
   print('FAILED at',page.url); print(await page.locator('body').aria_snapshot()); await page.screenshot(path='/tmp/browser/view-tree/failure.png'); raise
  await browser.close()
asyncio.run(main())
