const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..', 'examples', 'community-workshop');
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8' };

function visibleCount(page) {
  return page.locator('.map-node:visible').count();
}

async function main() {
  assert.ok(fs.existsSync(path.join(root, 'index.html')), 'Build the demo before running the UI test.');
  const server = http.createServer((request, response) => {
    const url = new URL(request.url, 'http://127.0.0.1');
    const relative = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const target = path.resolve(root, '.' + relative);
    if (!target.startsWith(root + path.sep) || !fs.existsSync(target)) {
      response.writeHead(404).end('Not found');
      return;
    }
    response.writeHead(200, { 'Content-Type': mime[path.extname(target)] || 'application/octet-stream' });
    fs.createReadStream(target).pipe(response);
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const base = `http://127.0.0.1:${port}`;
  let browser;

  try {
    browser = await chromium.launch({
      headless: true,
      executablePath: process.env.PLAYWRIGHT_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    });
    const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
    const page = await context.newPage();
    const consoleErrors = [];
    page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
    page.on('pageerror', error => consoleErrors.push(error.message));

    await page.goto(base + '/index.html');
    assert.equal(await visibleCount(page), 1, 'Initial view must show only the root.');
    await page.locator('[data-node="root"]').click();
    await page.waitForTimeout(330);
    assert.equal(await visibleCount(page), 3, 'Root expansion must reveal two branches.');
    assert.equal(await page.locator('.edge').count(), 2, 'Root expansion must draw two direct edges.');

    await page.locator('[data-node="demand"]').click();
    await page.waitForTimeout(330);
    assert.equal(await visibleCount(page), 5, 'Demand expansion must preserve the delivery sibling.');

    const demand = page.locator('[data-node="demand"]');
    const before = await demand.boundingBox();
    assert.ok(before);
    await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
    await page.mouse.down();
    await page.mouse.move(before.x + before.width / 2 + 90, before.y + before.height / 2 + 35, { steps: 5 });
    await page.mouse.up();
    const after = await demand.boundingBox();
    assert.ok(after.x > before.x + 40, 'Dragged node must move.');
    await page.reload();
    const restored = await page.locator('[data-node="demand"]').boundingBox();
    assert.ok(restored.x > before.x + 40, 'Dragged position must survive refresh.');

    await page.locator('[data-node="paid-pilot"]').click();
    await page.waitForTimeout(330);
    assert.equal(await page.locator('#loop-panel').isVisible(), true, 'Loop trigger must open the loop module.');
    assert.equal(await page.locator('.loop-stage-button').count(), 5, 'The demo loop must render five stages.');

    const owner = page.locator('[data-checklist="pilot-owner"] [name="owner"]');
    await owner.fill('Program lead');
    await page.reload();
    assert.equal(await page.locator('[data-checklist="pilot-owner"] [name="owner"]').inputValue(), 'Program lead', 'Checklist state must survive refresh.');

    const downloadPromise = page.waitForEvent('download');
    await page.locator('#export-button').click();
    const download = await downloadPromise;
    assert.ok((await download.suggestedFilename()).endsWith('.md'), 'Export must produce Markdown.');

    await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
    assert.equal(await visibleCount(page), 10, 'Print preparation must expand all nodes.');
    assert.ok((await page.locator('#print-summary').textContent()).includes('Community workshop pilot'));
    await page.evaluate(() => window.dispatchEvent(new Event('afterprint')));

    await page.evaluate(() => localStorage.setItem('interactive-mindmap::community-workshop-pilot-v1', '{broken'));
    await page.reload();
    assert.equal(await visibleCount(page), 1, 'Corrupt localStorage must fall back to the initial state.');

    await page.locator('[data-node="root"]').focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(330);
    assert.equal(await visibleCount(page), 3, 'Keyboard activation must expand a node.');

    const standalone = await context.newPage();
    await standalone.addInitScript(() => localStorage.clear());
    await standalone.goto(base + '/mindmap-standalone.html');
    assert.equal(await visibleCount(standalone), 1, 'Standalone export must run without project assets.');
    assert.deepEqual(consoleErrors, [], 'No console or page errors are allowed.');
    await context.close();

    const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobile = await mobileContext.newPage();
    await mobile.goto(base + '/index.html');
    const widthState = await mobile.evaluate(() => ({ scrollWidth: document.documentElement.scrollWidth, clientWidth: document.documentElement.clientWidth }));
    assert.ok(widthState.scrollWidth <= widthState.clientWidth, '390px viewport must not have page-level horizontal scroll.');
    await mobileContext.close();

    const reducedContext = await browser.newContext({ viewport: { width: 900, height: 800 }, reducedMotion: 'reduce' });
    const reduced = await reducedContext.newPage();
    await reduced.goto(base + '/index.html');
    const duration = await reduced.locator('[data-node="root"]').evaluate(element => getComputedStyle(element).animationDuration);
    const durationMs = duration.endsWith('ms') ? Number.parseFloat(duration) : Number.parseFloat(duration) * 1000;
    assert.ok(Number.isFinite(durationMs) && durationMs <= 0.011, `Reduced motion must collapse animation duration; received ${duration}.`);
    await reducedContext.close();

    console.log('UI browser checks: PASS');
  } finally {
    if (browser) await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
}

main().catch(error => {
  console.error(error.stack || error);
  process.exitCode = 1;
});
