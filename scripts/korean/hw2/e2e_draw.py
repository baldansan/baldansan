import sys, json
from playwright.sync_api import sync_playwright
data=json.load(open(__import__('os').environ.get('E2E','/tmp/hw/e2e.json'))); only=sys.argv[1] if len(sys.argv)>1 else None; shot=len(sys.argv)>2
res=[]; WAIT=2500; LOG=[]
with sync_playwright() as p:
    b=p.chromium.launch(); c=b.new_context(viewport={'width':430,'height':900})
    c.add_init_script("try{localStorage.setItem('buunduu-intro-seen-v1','1')}catch(e){}")
    pg=c.new_page(); pg.on('console',lambda m: LOG.append(m.text) if m.text.startswith('SEG') else None);  pg.goto('http://localhost:3111/korean/toli',wait_until='networkidle',timeout=180000); pg.wait_for_timeout(1500)
    print(pg.url)
    pg.locator('button:has-text("Зурах")').first.click(timeout=8000); pg.wait_for_selector('canvas[aria-label="Үгээ энд зур"]'); pg.wait_for_timeout(1500)
    cv=pg.locator('canvas[aria-label="Үгээ энд зур"]')
    for k,item in enumerate(data):
        if only and item['word']!=only: continue
        box=cv.bounding_box(); sx=box['width']/340; sy=box['height']/200
        for st in item['strokes']:
            pg.mouse.move(box['x']+st[0][0]*sx,box['y']+st[0][1]*sy); pg.mouse.down()
            for x,y in st[1:]: pg.mouse.move(box['x']+x*sx,box['y']+y*sy)
            pg.mouse.up()
        pg.wait_for_timeout(WAIT)
        got=''.join(pg.locator('button[title="Дарвал өөр таамаглал"]').all_inner_texts())
        res.append((item['word'],item['font'][:8],got)); print(item['word'],item['font'][:8],got,'OK' if got==item['word'] else 'X',flush=True)
        if shot: pg.screenshot(path=f'/tmp/shots/draw-{k}.png')
        pg.get_by_role('button',name='🗑 Арилгах').click(); pg.wait_for_timeout(150)
    b.close()
ok=sum(a==g for a,_,g in res); print('TOTAL',ok,'/',len(res))

if len(sys.argv)>3: print('\n'.join(LOG[-int(sys.argv[3]):]))
