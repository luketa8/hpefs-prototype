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
  assert.equal(await page.locator('#main-heading').isVisible(), true);
  assert.ok(await page.locator('.app-frame').evaluate(frame => frame.getBoundingClientRect().width > 0));
}

test('Figma login is the initial screen and matches the desktop frame geometry', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await page.goto(url);
  assert.equal(await page.title(), 'HPE Financial Services Portal');
  assert.equal(await page.locator('#login-view').isVisible(), true);
  assert.equal(await page.locator('#shell').isHidden(), true);
  await page.locator('.login-photo').evaluate(image => image.decode());
  await page.waitForFunction(() => {
    const video = document.querySelector('#login-video');
    return !video.paused && video.readyState >= 2 && video.videoWidth === 744;
  }, null, { timeout: 10000 });
  const result = await page.evaluate(async () => {
    await document.fonts.ready;
    const box = selector => {
      const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
      return { x, y, width, height };
    };
    const textStyle = selector => {
      const style = getComputedStyle(document.querySelector(selector));
      return { fontSize: style.fontSize, lineHeight: style.lineHeight, fontWeight: style.fontWeight };
    };
    const logo = document.querySelector('.login-brand img');
    const photo = document.querySelector('.login-photo');
    const video = document.querySelector('#login-video');
    return {
      logo: { box: box('.login-brand img'), width: logo.naturalWidth, height: logo.naturalHeight, source: new URL(logo.src).pathname },
      photo: { box: box('.login-visual'), width: photo.naturalWidth, height: photo.naturalHeight, source: new URL(photo.src).pathname },
      video: { paused: video.paused, muted: video.muted, loop: video.loop, playsInline: video.playsInline, autoplay: video.autoplay, width: video.videoWidth, height: video.videoHeight, source: new URL(video.currentSrc).pathname },
      main: box('.login-main'),
      gateway: box('.login-gateway'),
      loginActions: box('.login-actions'),
      gatewayTitle: box('#login-gateway-title'),
      description: box('.login-description'),
      continueText: box('.login-actions > p'),
      primaryAction: box('#sign-in'),
      secondaryActions: box('.login-secondary-actions'),
      helpLink: box('.login-help'),
      footer: box('.login-footer'),
      titleFont: getComputedStyle(document.querySelector('#login-heading')).fontFamily,
      titleWeight: getComputedStyle(document.querySelector('#login-heading')).fontWeight,
      gatewayTitleWeight: getComputedStyle(document.querySelector('#login-gateway-title')).fontWeight,
      typography: {
        title: textStyle('#login-heading'),
        tagline: textStyle('.login-tagline'),
        description: textStyle('.login-description'),
        gatewayTitle: textStyle('#login-gateway-title'),
        intro: textStyle('.login-actions > p:not(.login-notice)'),
        button: textStyle('#sign-in'),
        help: textStyle('.login-help'),
        footer: textStyle('.login-footer'),
      },
      secondaryBackground: getComputedStyle(document.querySelector('.login-secondary')).backgroundColor,
    };
  });
  assert.deepEqual(result.logo.box, { x: 48, y: 48, width: 105, height: 30 });
  assert.deepEqual({ width: result.logo.width, height: result.logo.height, source: result.logo.source }, { width: 105, height: 30, source: '/assets/hpe-logo.svg' });
  assert.deepEqual(result.photo.box, { x: 48, y: 143, width: 744, height: 688 });
  assert.deepEqual({ width: result.photo.width, height: result.photo.height, source: result.photo.source }, { width: 816, height: 480, source: '/assets/hpefs-login-photo.png' });
  assert.deepEqual(result.video, { paused: false, muted: true, loop: false, playsInline: true, autoplay: true, width: 744, height: 688, source: '/assets/hpefs-login-video.mp4' });
  assert.deepEqual(result.main, { x: 48, y: 102, width: 1344, height: 770 });
  assert.deepEqual(result.gateway, { x: 840, y: 102, width: 552, height: 770 });
  assert.deepEqual(result.loginActions, { x: 916, y: 353, width: 400, height: 268 });
  assert.deepEqual(result.gatewayTitle, { x: 916, y: 353, width: 400, height: 40 });
  assert.deepEqual(result.description, { x: 96, y: 699, width: 648, height: 84 });
  assert.deepEqual(result.continueText, { x: 916, y: 417, width: 400, height: 24 });
  assert.deepEqual(result.primaryAction, { x: 916, y: 465, width: 400, height: 48 });
  assert.deepEqual(result.secondaryActions, { x: 916, y: 529, width: 400, height: 48 });
  assert.equal(Math.round(result.helpLink.x), 1078);
  assert.equal(result.helpLink.y, 601);
  assert.equal(Math.round(result.helpLink.width), 76);
  assert.equal(result.helpLink.height, 20);
  assert.deepEqual(result.footer, { x: 48, y: 896, width: 1344, height: 48 });
  assert.match(result.titleFont, /"HPE Graphik", Arial, sans-serif/);
  assert.equal(result.titleWeight, '400');
  assert.equal(result.gatewayTitleWeight, '500');
  assert.deepEqual(result.typography, {
    title: { fontSize: '42px', lineHeight: '48px', fontWeight: '400' },
    tagline: { fontSize: '24px', lineHeight: '32px', fontWeight: '500' },
    description: { fontSize: '18px', lineHeight: '28px', fontWeight: '400' },
    gatewayTitle: { fontSize: '32px', lineHeight: '40px', fontWeight: '500' },
    intro: { fontSize: '16px', lineHeight: '24px', fontWeight: '400' },
    button: { fontSize: '18px', lineHeight: '28px', fontWeight: '500' },
    help: { fontSize: '14px', lineHeight: '20px', fontWeight: '500' },
    footer: { fontSize: '12px', lineHeight: '16px', fontWeight: '400' },
  });
  assert.equal(result.secondaryBackground, 'rgba(255, 255, 255, 0.06)');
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
  await page.setViewportSize({ width: 1920, height: 1080 });
  const centeredDesktop = await page.evaluate(() => {
    const box = selector => {
      const { x, width } = document.querySelector(selector).getBoundingClientRect();
      return { x, width };
    };
    return { header: box('.login-header'), main: box('.login-main') };
  });
  assert.deepEqual(centeredDesktop, { header: { x: 192, width: 1536 }, main: { x: 192, width: 1536 } });
  await page.close();
});

test('sign-in is a static transition and the active rail badge is gray and accessible', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await page.waitForFunction(() => !document.querySelector('#login-video').paused, null, { timeout: 10000 });
  await page.getByRole('button', { name: 'Register' }).click();
  assert.equal(await page.locator('#login-notice').textContent(), 'Registration is not available in this static prototype.');
  await page.getByRole('button', { name: 'Sign in' }).click();
  assert.equal(await page.locator('#login-view').isHidden(), true);
  assert.equal(await page.locator('#shell').isVisible(), true);
  assert.equal(await page.locator('#login-video').evaluate(video => video.paused), true);
  assert.equal(await page.title(), 'Dashboard | HPE Financial Services Portal');
  assert.equal(await page.locator('.skip-link').getAttribute('href'), '#main-content');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main-heading');
  const titleStyles = await page.evaluate(() => [...document.querySelectorAll('#shell h1, #shell h2, #shell h3, #shell .brand, #shell .eyebrow, #shell .nav-label, .login-tagline')].map(element => ({
    family: getComputedStyle(element).fontFamily,
    weight: getComputedStyle(element).fontWeight,
  })));
  assert.ok(titleStyles.every(style => style.family.startsWith('"HPE Graphik", Arial, sans-serif') && style.weight === '500'));
  const active = page.getByRole('button', { name: 'Contracts and documents, 2 notifications' });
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
  assert.equal(activeStyle.background, 'rgba(0, 0, 0, 0.04)');
  assert.match(activeStyle.shadow, /2px.*inset/);
  assert.equal(activeStyle.badge, '2');
  assert.equal(activeStyle.badgeHiddenFromAT, 'true');
  assert.deepEqual(activeStyle.badgeBox, { x: 28, y: -2, width: 18, height: 18 });
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-section="workspace"]')).backgroundColor === 'rgba(255, 255, 255, 0.06)');
  await page.waitForFunction(() => [...document.querySelectorAll('[data-theme-asset]')].every(image => image.complete && image.naturalWidth > 0));
  assert.equal(await active.evaluate(button => getComputedStyle(button).backgroundColor), 'rgba(255, 255, 255, 0.06)');
  assert.equal(await page.locator('#theme-toggle').getAttribute('aria-pressed'), 'true');
  assert.match(await page.locator('[data-theme-asset="logo"]').getAttribute('src'), /assets\/dashboard\/dark\/hpe-logo\.svg$/);
  assert.match(await page.locator('#lease-rows [data-theme-asset="more"]').first().getAttribute('src'), /assets\/dashboard\/dark\/download\.svg$/);
  assert.match(await page.locator('#invoice-rows [data-theme-asset="download"]').first().getAttribute('src'), /assets\/dashboard\/dark\/kpi-icon-secondary\.svg$/);
  await page.close();
});

test('dashboard header and content share a centered 1536px max-width container', async () => {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(url);
  await openShell(page);

  const desktop = await page.evaluate(() => {
    const box = selector => {
      const { x, width } = document.querySelector(selector).getBoundingClientRect();
      return { x, width };
    };
    return {
      rail: box('.dashboard-rail'),
      frame: box('.app-frame'),
      header: box('.dashboard-header'),
      content: box('.dashboard-content'),
    };
  });
  assert.equal(desktop.header.width, 1536);
  assert.equal(desktop.content.width, 1536);
  assert.equal(desktop.header.x, desktop.content.x);
  assert.equal(desktop.header.x, desktop.rail.width + (desktop.frame.width - 1536) / 2);

  await page.setViewportSize({ width: 320, height: 800 });
  const mobile = await page.evaluate(() => {
    const header = document.querySelector('.dashboard-header').getBoundingClientRect();
    const content = document.querySelector('.dashboard-content').getBoundingClientRect();
    return {
      header: { x: header.x, width: header.width },
      content: { x: content.x, width: content.width },
      pageWidth: document.documentElement.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
    };
  });
  assert.ok(mobile.header.width < 1536);
  assert.equal(mobile.header.x, mobile.content.x);
  assert.equal(mobile.header.width, mobile.content.width);
  assert.ok(mobile.pageWidth <= mobile.viewportWidth);
  await page.close();
});

test('shell controls update visibility, focus and filtering', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await openShell(page);
  await page.getByRole('button', { name: 'Open navigation panel' }).click();
  assert.equal(await page.locator('#local-nav').isVisible(), true);
  await page.locator('#nav-toggle').click();
  assert.equal(await page.locator('#local-nav').isHidden(), true);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'nav-toggle');
  await page.locator('[data-section="workspace"]').click();
  assert.equal(await page.getByRole('heading', { name: 'Workspace', exact: true }).isVisible(), true);
  await page.locator('#search').fill('items');
  assert.equal(await page.getByRole('link', { name: 'Items', exact: true }).isVisible(), true);
  assert.equal(await page.getByRole('link', { name: 'Projects' }).count(), 0);
  await page.locator('#dashboard-search-input').fill('expired');
  assert.equal(await page.locator('#lease-rows tr:visible').count(), 2);
  assert.equal(await page.locator('#invoice-rows tr:visible').count(), 0);
  assert.equal(await page.locator('#dashboard-status').textContent(), '2 dashboard results found.');
  await page.locator('#dashboard-search-input').fill('');
  assert.equal(await page.locator('#lease-rows tr:visible').count(), 5);
  await page.locator('#invoice-search').fill('INV-261003');
  assert.equal(await page.locator('#invoice-rows tr:visible').count(), 1);
  await page.locator('#invoice-search').fill('');
  assert.equal(await page.locator('#invoice-rows tr:visible').count(), 4);
  await page.locator('#panel-open').click();
  assert.equal(await page.locator('#side-panel').isVisible(), true);
  await page.locator('#panel-close').click();
  assert.equal(await page.locator('#side-panel').isHidden(), true);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'panel-open');
  await page.getByRole('button', { name: 'Open notifications' }).click();
  assert.equal(await page.locator('#side-panel').isVisible(), true);
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await page.close();
});

test('account selector filters drafts and shows an in-flow full-width notification', async () => {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  await page.goto(url);
  await openShell(page);

  const trigger = page.locator('#account-selector-trigger');
  const dialog = page.locator('#account-selector-dialog');
  await trigger.hover();
  assert.equal(await page.locator('#account-selector-label').evaluate(label => getComputedStyle(label).textDecorationLine), 'underline');
  await trigger.click();
  assert.equal(await dialog.isVisible(), true);
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
  assert.equal(await dialog.evaluate(element => element.contains(document.activeElement)), true);
  assert.equal(await page.locator('#account-selection-count').textContent(), '6 of 6 selected');
  const desktopDialog = await dialog.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const triggerRect = document.querySelector('#account-selector-trigger').getBoundingClientRect();
    return {
      width: rect.width,
      height: rect.height,
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      triggerRight: triggerRect.right,
      triggerBottom: triggerRect.bottom,
      viewportHeight: window.visualViewport?.height ?? window.innerHeight,
    };
  });
  assert.equal(desktopDialog.width, 640);
  assert.equal(desktopDialog.height, 800);
  assert.ok(Math.abs(desktopDialog.right - desktopDialog.triggerRight) < 1);
  assert.ok(Math.abs(desktopDialog.top - desktopDialog.triggerBottom - 8) < 1);
  assert.ok(desktopDialog.left >= 8);
  assert.ok(desktopDialog.bottom <= desktopDialog.viewportHeight - 8);
  let axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  assert.deepEqual(axe.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], 'light account selector dialog');

  await page.locator('#account-search').fill('GPO-21006');
  assert.equal(await page.locator('#account-options li:visible').count(), 1);
  await page.locator('#select-all-accounts').click();
  assert.equal(await page.locator('#account-selection-selected-count').textContent(), '6');
  assert.equal(await page.locator('#account-options li:visible').count(), 1);
  await page.locator('#clear-account-selection').click();
  assert.equal(await page.locator('#account-selection-selected-count').textContent(), '0');
  await page.locator('#cancel-account-selection').click();
  assert.equal(await dialog.isHidden(), true);
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator('#account-selector-label').textContent(), 'All accounts | EUR');
  assert.equal(await page.locator('#account-notification').isHidden(), true);

  await trigger.click();
  await page.locator('#apply-account-selection').click();
  assert.equal(await page.locator('#account-notification').isHidden(), true);
  await trigger.click();
  await page.locator('#account-checkbox-561957916').uncheck();
  assert.equal(await page.locator('#account-selection-count').textContent(), '5 of 6 selected');
  await page.locator('#apply-account-selection').click();
  assert.equal(await dialog.isHidden(), true);
  assert.equal(await page.locator('#account-selector-label').textContent(), '5 accounts | EUR');
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'account-selector-trigger');
  assert.equal(await page.locator('#account-notification').isVisible(), true);
  assert.equal(await page.locator('#account-notification-message').textContent(), '5 accounts are now selected.');
  await page.waitForFunction(() => document.querySelector('#account-notification-announcement').textContent === 'Account selection updated. 5 accounts are now selected.');
  const notice = await page.locator('#account-notification').evaluate(element => {
    const rect = element.getBoundingClientRect();
    const header = document.querySelector('.dashboard-header').getBoundingClientRect();
    const content = document.querySelector('.dashboard-content').getBoundingClientRect();
    return {
      x: rect.x,
      width: rect.width,
      height: rect.height,
      top: rect.top,
      bottom: rect.bottom,
      header: { x: header.x, width: header.width, bottom: header.bottom },
      content: { x: content.x, width: content.width, top: content.top },
      position: getComputedStyle(element).position,
      parent: element.parentElement.className,
    };
  });
  assert.equal(notice.x, notice.header.x);
  assert.equal(notice.width, 1536);
  assert.equal(notice.header.width, notice.width);
  assert.equal(notice.content.x, notice.x);
  assert.equal(notice.content.width, notice.width);
  assert.equal(notice.top, notice.header.bottom);
  assert.ok(notice.bottom <= notice.content.top);
  assert.equal(notice.position, 'static');
  assert.equal(notice.parent, 'app-frame');
  const assets = await page.locator('#account-notification img').evaluateAll(images => images.map(image => ({
    width: image.naturalWidth,
    height: image.naturalHeight,
    loaded: image.complete && image.naturalWidth > 0,
  })));
  assert.deepEqual(assets, [
    { width: 16, height: 16, loaded: true },
    { width: 12, height: 12, loaded: true },
  ]);
  axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  assert.deepEqual(axe.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], 'light account notification');
  await page.locator('#account-notification-close').click();
  assert.equal(await page.locator('#account-notification').isHidden(), true);

  await trigger.focus();
  await page.keyboard.press('Enter');
  assert.equal(await dialog.isVisible(), true);
  await page.locator('#account-checkbox-561957915').uncheck();
  await page.keyboard.press('Escape');
  assert.equal(await dialog.isHidden(), true);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'account-selector-trigger');
  assert.equal(await page.locator('#account-selection-selected-count').textContent(), '5');

  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await trigger.click();
  axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  assert.deepEqual(axe.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], 'dark account selector dialog');
  await page.locator('#select-all-accounts').click();
  await page.locator('#apply-account-selection').click();
  axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  assert.deepEqual(axe.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], 'dark account notification');
  await page.locator('#account-notification-close').click();

  await trigger.click();
  await page.setViewportSize({ width: 320, height: 700 });
  await page.waitForFunction(() => {
    const triggerRect = document.querySelector('#account-selector-trigger').getBoundingClientRect();
    const dialogRect = document.querySelector('#account-selector-dialog').getBoundingClientRect();
    return Math.abs(dialogRect.right - triggerRect.right) < 1
      && dialogRect.top >= triggerRect.bottom
      && dialogRect.bottom <= (window.visualViewport?.height ?? window.innerHeight) - 8;
  });
  const mobileDialog = await dialog.evaluate(element => {
    const rect = element.getBoundingClientRect();
    const triggerRect = document.querySelector('#account-selector-trigger').getBoundingClientRect();
    const list = element.querySelector('.account-selector__list');
    return {
      width: rect.width,
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      triggerRight: triggerRect.right,
      triggerBottom: triggerRect.bottom,
      viewportWidth: document.documentElement.clientWidth,
      viewportHeight: window.visualViewport?.height ?? window.innerHeight,
      listScrollHeight: list.scrollHeight,
      listClientHeight: list.clientHeight,
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    };
  });
  assert.ok(Math.abs(mobileDialog.right - mobileDialog.triggerRight) < 1);
  assert.ok(mobileDialog.width <= mobileDialog.viewportWidth - 16);
  assert.ok(mobileDialog.left >= 8);
  assert.ok(mobileDialog.top >= mobileDialog.triggerBottom);
  assert.ok(mobileDialog.bottom <= mobileDialog.viewportHeight - 8);
  assert.ok(mobileDialog.listScrollHeight > mobileDialog.listClientHeight);
  assert.ok(mobileDialog.scrollWidth <= mobileDialog.clientWidth);
  axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  assert.deepEqual(axe.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], 'mobile account selector dialog');
  await page.locator('#account-checkbox-561957916').uncheck();
  await page.locator('#apply-account-selection').click();
  const mobileNotice = await page.locator('#account-notification').evaluate(element => ({
    x: element.getBoundingClientRect().x,
    width: element.getBoundingClientRect().width,
    bottom: element.getBoundingClientRect().bottom,
    position: getComputedStyle(element).position,
    header: document.querySelector('.dashboard-header').getBoundingClientRect().toJSON(),
    content: document.querySelector('.dashboard-content').getBoundingClientRect().toJSON(),
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  assert.equal(mobileNotice.x, mobileNotice.header.x);
  assert.equal(mobileNotice.width, mobileNotice.header.width);
  assert.ok(mobileNotice.width < 1536);
  assert.ok(mobileNotice.bottom <= mobileNotice.content.top);
  assert.equal(mobileNotice.position, 'static');
  assert.ok(mobileNotice.scrollWidth <= mobileNotice.clientWidth);
  axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  assert.deepEqual(axe.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], 'mobile account notification');
  await page.close();
  await context.close();
});

test('login video has no control, stops after five seconds and respects reduced motion', async () => {
  const rangeResponse = await fetch(`${url}/assets/hpefs-login-video.mp4`, { headers: { Range: 'bytes=0-1023' } });
  assert.equal(rangeResponse.status, 206);
  assert.match(rangeResponse.headers.get('content-range'), /^bytes 0-1023\/\d+$/);
  assert.equal((await rangeResponse.arrayBuffer()).byteLength, 1024);

  const page = await browser.newPage();
  await page.goto(url);
  assert.equal(await page.evaluate(() => document.activeElement === document.body), true);
  await page.waitForFunction(() => !document.querySelector('#login-video').paused, null, { timeout: 10000 });
  assert.equal(await page.locator('#video-toggle').count(), 0);
  assert.equal(await page.locator('#login-video').evaluate(video => video.loop), false);
  await page.waitForFunction(() => document.querySelector('#login-video').paused, null, { timeout: 8000 });
  assert.equal(await page.locator('#login-video').evaluate(video => video.hidden), true);
  assert.equal(await page.locator('.login-photo').isVisible(), true);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.classList.contains('skip-link')), true);
  await page.close();

  const reducedContext = await browser.newContext({ reducedMotion: 'reduce' });
  const reducedPage = await reducedContext.newPage();
  await reducedPage.goto(url);
  const reducedState = await reducedPage.evaluate(() => ({
    paused: document.querySelector('#login-video').paused,
    autoplay: document.querySelector('#login-video').autoplay,
    videoDisplay: getComputedStyle(document.querySelector('#login-video')).display,
    posterDisplay: getComputedStyle(document.querySelector('.login-photo')).display,
    controlCount: document.querySelectorAll('#video-toggle').length,
  }));
  assert.deepEqual(reducedState, { paused: true, autoplay: false, videoDisplay: 'none', posterDisplay: 'block', controlCount: 0 });
  await reducedPage.locator('.login-photo').evaluate(image => image.decode());
  await reducedPage.emulateMedia({ reducedMotion: 'no-preference' });
  await reducedPage.waitForFunction(() => !document.querySelector('#login-video').paused, null, { timeout: 10000 });
  await reducedPage.emulateMedia({ reducedMotion: 'reduce' });
  await reducedPage.waitForFunction(() => document.querySelector('#login-video').paused);
  await reducedContext.close();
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
  await page.locator('#panel-open').click();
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
      shellTitleWeight: getComputedStyle(document.querySelector('#main-heading')).fontWeight,
      regularLoaded: regular.some(font => font.status === 'loaded'),
      mediumLoaded: medium.some(font => font.status === 'loaded'),
    };
  });
  assert.match(fonts.family, /"HPE Graphik", Arial, sans-serif/);
  assert.match(fonts.titleFamily, /"HPE Graphik", Arial, sans-serif/);
  assert.equal(fonts.titleWeight, '400');
  assert.equal(fonts.shellTitleWeight, '500');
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
