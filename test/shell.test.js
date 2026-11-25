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

async function openShell(page) {
  await page.getByRole('button', { name: 'Sign in' }).click();
  assert.equal(await page.locator('#shell').isVisible(), true);
}

test('Figma login is the initial screen and matches the desktop frame geometry', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await page.goto(url);
  assert.equal(await page.title(), 'HPE Financial Services Portal');
  assert.equal(await page.locator('#login-view').isVisible(), true);
  assert.equal(await page.locator('#shell').isHidden(), true);
  await page.locator('.login-photo').evaluate(image => image.decode());
  const result = await page.evaluate(async () => {
    await document.fonts.ready;
    const box = selector => {
      const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
      return { x, y, width, height };
    };
    const logo = document.querySelector('.login-brand img');
    const photo = document.querySelector('.login-photo');
    return {
      logo: { box: box('.login-brand img'), width: logo.naturalWidth, height: logo.naturalHeight, source: new URL(logo.src).pathname },
      photo: { box: box('.login-visual'), width: photo.naturalWidth, height: photo.naturalHeight, source: new URL(photo.src).pathname },
      main: box('.login-main'),
      gateway: box('.login-gateway'),
      loginActions: box('.login-actions'),
      gatewayTitle: box('#login-gateway-title'),
      continueText: box('.login-actions > p'),
      primaryAction: box('#sign-in'),
      secondaryActions: box('.login-secondary-actions'),
      helpLink: box('.login-help'),
      footer: box('.login-footer'),
      titleFont: getComputedStyle(document.querySelector('#login-heading')).fontFamily,
      titleWeight: getComputedStyle(document.querySelector('#login-heading')).fontWeight,
      gatewayTitleWeight: getComputedStyle(document.querySelector('#login-gateway-title')).fontWeight,
    };
  });
  assert.deepEqual(result.logo.box, { x: 48, y: 48, width: 105, height: 30 });
  assert.deepEqual({ width: result.logo.width, height: result.logo.height, source: result.logo.source }, { width: 105, height: 30, source: '/assets/hpe-logo.svg' });
  assert.deepEqual(result.photo.box, { x: 48, y: 143, width: 744, height: 688 });
  assert.deepEqual({ width: result.photo.width, height: result.photo.height, source: result.photo.source }, { width: 816, height: 480, source: '/assets/hpefs-login-photo.png' });
  assert.deepEqual(result.main, { x: 48, y: 102, width: 1344, height: 770 });
  assert.deepEqual(result.gateway, { x: 840, y: 102, width: 552, height: 770 });
  assert.deepEqual(result.loginActions, { x: 916, y: 353, width: 400, height: 268 });
  assert.deepEqual(result.gatewayTitle, { x: 916, y: 353, width: 400, height: 40 });
  assert.deepEqual(result.continueText, { x: 916, y: 417, width: 400, height: 24 });
  assert.deepEqual(result.primaryAction, { x: 916, y: 465, width: 400, height: 48 });
  assert.deepEqual(result.secondaryActions, { x: 916, y: 529, width: 400, height: 48 });
  assert.equal(Math.round(result.helpLink.x), 1078);
  assert.equal(result.helpLink.y, 601);
  assert.equal(Math.round(result.helpLink.width), 76);
  assert.equal(result.helpLink.height, 20);
  assert.deepEqual(result.footer, { x: 48, y: 896, width: 1344, height: 48 });
  assert.match(result.titleFont, /"HPE Graphik", Arial, sans-serif/);
  assert.equal(result.titleWeight, '500');
  assert.equal(result.gatewayTitleWeight, '500');
  await page.setViewportSize({ width: 1280, height: 720 });
  const compactDesktop = await page.evaluate(() => {
    const box = selector => {
      const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
      return { x, y, width, height };
    };
    return { visual: box('.login-visual'), header: box('.login-header'), footer: box('.login-footer') };
  });
  assert.ok(compactDesktop.visual.y >= compactDesktop.header.y + compactDesktop.header.height);
  assert.ok(compactDesktop.visual.y + compactDesktop.visual.height <= compactDesktop.footer.y);
  await page.close();
});

test('sign-in is a static transition and the active rail badge is gray and accessible', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await page.getByRole('button', { name: 'Register' }).click();
  assert.equal(await page.locator('#login-notice').textContent(), 'Registration is not available in this static prototype.');
  await page.getByRole('button', { name: 'Sign in' }).click();
  assert.equal(await page.locator('#login-view').isHidden(), true);
  assert.equal(await page.locator('#shell').isVisible(), true);
  assert.equal(await page.title(), 'Prototype workspace | HPE Financial Services Portal');
  assert.equal(await page.locator('.skip-link').getAttribute('href'), '#main-content');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main-heading');
  const titleStyles = await page.evaluate(() => [...document.querySelectorAll('h1, h2, h3, .brand, .eyebrow, .nav-label, .login-tagline')].map(element => ({
    family: getComputedStyle(element).fontFamily,
    weight: getComputedStyle(element).fontWeight,
  })));
  assert.ok(titleStyles.every(style => style.family.startsWith('"HPE Graphik", Arial, sans-serif') && style.weight === '500'));
  const active = page.getByRole('button', { name: 'Overview, 2 notifications' });
  const activeStyle = await active.evaluate(button => ({
    background: getComputedStyle(button).backgroundColor,
    shadow: getComputedStyle(button).boxShadow,
    badge: button.querySelector('.nav-badge')?.textContent,
    badgeHiddenFromAT: button.querySelector('.nav-badge')?.getAttribute('aria-hidden'),
    badgeBox: (() => {
      const { x, y, width, height } = button.querySelector('.nav-badge').getBoundingClientRect();
      const buttonBox = button.getBoundingClientRect();
      return { x: x - buttonBox.x, y: y - buttonBox.y, width, height };
    })(),
  }));
  assert.equal(activeStyle.background, 'rgb(229, 229, 229)');
  assert.equal(activeStyle.shadow, 'none');
  assert.equal(activeStyle.badge, '2');
  assert.equal(activeStyle.badgeHiddenFromAT, 'true');
  assert.deepEqual(activeStyle.badgeBox, { x: 29, y: -3, width: 20, height: 20 });
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-section="overview"]')).backgroundColor === 'rgb(58, 64, 69)');
  assert.equal(await active.evaluate(button => getComputedStyle(button).backgroundColor), 'rgb(58, 64, 69)');
  await page.close();
});

test('shell controls update visibility, focus and filtering', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await openShell(page);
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
  assert.equal(await page.evaluate(() => document.activeElement.id), 'login-main');
  await page.getByRole('button', { name: 'Sign in' }).click();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main-heading');
  await page.locator('#panel-close').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'panel-open');
  await page.keyboard.press('Space');
  assert.equal(await page.locator('#side-panel').isVisible(), true);
  await page.close();
});

test('hosted HPE Graphik loads for regular and medium text with the requested fallback stack', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  const fonts = await page.evaluate(async () => {
    await new Promise(resolve => {
      const link = document.querySelector('link[href*="hpe-hfws-fontface-core"]');
      if (link?.sheet) resolve();
      else link?.addEventListener('load', resolve, { once: true });
    });
    const regular = await document.fonts.load('400 14px "HPE Graphik"');
    const medium = await document.fonts.load('500 30px "HPE Graphik"');
    return {
      family: getComputedStyle(document.body).fontFamily,
      titleFamily: getComputedStyle(document.querySelector('h1')).fontFamily,
      titleWeight: getComputedStyle(document.querySelector('h1')).fontWeight,
      regularLoaded: regular.some(font => font.status === 'loaded'),
      mediumLoaded: medium.some(font => font.status === 'loaded'),
    };
  });
  assert.match(fonts.family, /"HPE Graphik", Arial, sans-serif/);
  assert.match(fonts.titleFamily, /"HPE Graphik", Arial, sans-serif/);
  assert.equal(fonts.titleWeight, '500');
  assert.equal(fonts.regularLoaded, true);
  assert.equal(fonts.mediumLoaded, true);
  await page.close();
});

test('login and shell reflow at 320px and have no automated WCAG violations', async () => {
  const context = await browser.newContext({ viewport: { width: 320, height: 800 } });
  const page = await context.newPage();
  await page.goto(url);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
  let result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  assert.deepEqual(result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], 'login screen');
  await openShell(page);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), true);
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    result = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    assert.deepEqual(result.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], `${theme} theme`);
  }
  await context.close();
});
