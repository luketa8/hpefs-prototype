import { after, before, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

let server;
let browser;
let url;

before(async () => {
  server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: '0' }, stdio: ['ignore', 'pipe', 'inherit'] });
  url = await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.once('exit', code => reject(new Error(`Server exited before starting: ${code}`)));
    server.stdout.once('data', data => {
      const match = data.toString().match(/http:\/\/127\.0\.0\.1:\d+/);
      if (match) resolve(match[0]);
      else reject(new Error('Server did not report its URL'));
    });
  });
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  server?.kill();
});

test('shell controls update visibility, focus and filtering', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await page.getByRole('button', { name: 'Close navigation panel' }).click();
  assert.equal(await page.locator('#local-nav').isHidden(), true);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'nav-toggle');
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  assert.equal(await page.getByRole('heading', { name: 'Workspace' }).isVisible(), true);
  await page.getByRole('searchbox').fill('items');
  assert.equal(await page.getByRole('link', { name: 'Items', exact: true }).isVisible(), true);
  assert.equal(await page.getByRole('link', { name: 'Projects' }).count(), 0);
  await page.locator('#panel-close').click();
  assert.equal(await page.locator('#side-panel').isHidden(), true);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'panel-open');
  await page.getByRole('button', { name: 'Open side panel' }).click();
  assert.equal(await page.locator('#side-panel').isVisible(), true);
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await page.close();
});

test('skip link and panel controls work from the keyboard', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Skip to main content');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main-content');
  await page.locator('#panel-close').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'panel-open');
  await page.keyboard.press('Space');
  assert.equal(await page.locator('#side-panel').isVisible(), true);
  await page.close();
});

test('hosted HPE Graphik loads for regular and bold text with fallbacks retained', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  const fonts = await page.evaluate(async () => {
    await new Promise(resolve => {
      const link = document.querySelector('link[href*="hpe-hfws-fontface-core"]');
      if (link?.sheet) resolve();
      else link?.addEventListener('load', resolve, { once: true });
    });
    const regular = await document.fonts.load('400 14px "HPE Graphik Regular"');
    const semibold = await document.fonts.load('600 16px "HPE Graphik Semibold"');
    const bold = await document.fonts.load('700 30px "HPE Graphik Bold"');
    return {
      family: getComputedStyle(document.body).fontFamily,
      sectionHeadingFamily: getComputedStyle(document.querySelector('h2')).fontFamily,
      sectionHeadingWeight: getComputedStyle(document.querySelector('h2')).fontWeight,
      regularLoaded: regular.some(font => font.status === 'loaded'),
      semiboldLoaded: semibold.some(font => font.status === 'loaded'),
      boldLoaded: bold.some(font => font.status === 'loaded'),
    };
  });
  assert.match(fonts.family, /"HPE Graphik Regular".*Arial/);
  assert.match(fonts.sectionHeadingFamily, /"HPE Graphik Semibold".*Arial/);
  assert.equal(fonts.sectionHeadingWeight, '600');
  assert.equal(fonts.regularLoaded, true);
  assert.equal(fonts.semiboldLoaded, true);
  assert.equal(fonts.boldLoaded, true);
  await page.close();
});

test('shell reflows at 320px and has no automated WCAG violations in either theme', async () => {
  const context = await browser.newContext({ viewport: { width: 320, height: 800 } });
  const page = await context.newPage();
  await page.goto(url);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    const result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    assert.deepEqual(result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], `${theme} theme`);
  }
  await context.close();
});
