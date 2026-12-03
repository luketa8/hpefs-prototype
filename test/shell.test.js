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
  await page.locator('#shell').evaluate(async shell => {
    await Promise.all(shell.getAnimations().filter(animation => animation.animationName === 'shell-fade-in').map(animation => animation.finished));
  });
  assert.ok(await page.locator('.app-frame').evaluate(frame => frame.getBoundingClientRect().width > 0));
}

test('legacy screenshot destinations fill the viewport and return keyboard focus', async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(url);
  await openShell(page);
  const dashboardTitle = await page.title();
  const destinations = [
    ['#widget-leasing [data-legacy-screen="purchase-requests"]', 'A- Clicks on Purchase - filter button.png'],
    ['#widget-leasing [data-legacy-screen="purchase-details"]', 'B- Purchase lease request.png'],
    ['#widget-contracts .documents-button', 'Widget Contract and Documents - view document.png'],
  ];
  for (const [selector, filename] of destinations) {
    const trigger = page.locator(selector).first();
    await trigger.focus();
    await page.keyboard.press('Enter');
    await page.locator('#legacy-screen-image').evaluate(image => image.decode());
    assert.ok(decodeURI(await page.locator('#legacy-screen-image').getAttribute('src')).endsWith(filename));
    const geometry = await page.locator('#legacy-screen').evaluate(dialog => {
      const rect = dialog.getBoundingClientRect();
      const image = dialog.querySelector('img');
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, fit: getComputedStyle(image).objectFit };
    });
    assert.deepEqual(geometry, { x: 0, y: 0, width: 1440, height: 900, fit: 'contain' });
    assert.equal(await page.locator('#legacy-screen-close').evaluate(button => button === document.activeElement), true);
    await page.keyboard.press('Tab');
    assert.equal(await page.locator('#legacy-screen-close').evaluate(button => button === document.activeElement), true);
    await page.keyboard.press('Shift+Tab');
    assert.equal(await page.locator('#legacy-screen-close').evaluate(button => button === document.activeElement), true);
    assert.deepEqual((await new AxeBuilder({ page }).include('#legacy-screen').analyze()).violations, []);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#legacy-screen').isVisible(), false);
    assert.equal(await trigger.evaluate(button => button === document.activeElement), true);
    assert.equal(await page.title(), dashboardTitle);
  }
  await page.setViewportSize({ width: 320, height: 600 });
  await page.locator('#widget-contracts .documents-button').last().click();
  await page.locator('#legacy-screen-image').evaluate(image => image.decode());
  const mobile = await page.locator('#legacy-screen').evaluate(dialog => ({
    width: dialog.clientWidth,
    height: dialog.clientHeight,
    overflow: dialog.scrollWidth > dialog.clientWidth || dialog.scrollHeight > dialog.clientHeight,
  }));
  assert.deepEqual(mobile, { width: 320, height: 600, overflow: false });
  await page.locator('#legacy-screen-close').click();
  assert.equal(await page.locator('#legacy-screen').isVisible(), false);
  await context.close();
});

test('end-of-lease Purchase opens asset selection and restores the agreement action trigger', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  const trigger = page.locator('#lease-rows .row-action').first();
  await trigger.click();
  await page.keyboard.press('Tab');
  assert.equal(await page.getByRole('button', { name: 'Purchase', exact: true }).evaluate(button => button === document.activeElement), true);
  await page.keyboard.press('Enter');
  await page.locator('#legacy-screen-image').evaluate(image => image.decode());
  assert.ok(decodeURI(await page.locator('#legacy-screen-image').getAttribute('src')).endsWith('Widget Upcoming end of lease purchase.png'));
  await page.keyboard.press('Escape');
  assert.equal(await trigger.evaluate(button => button === document.activeElement), true);
  assert.equal(await page.locator('#lease-actions-popover').evaluate(popover => popover.matches(':popover-open')), false);
  await trigger.click();
  await page.keyboard.press('Tab');
  assert.equal(await page.getByRole('button', { name: 'Purchase', exact: true }).evaluate(button => button === document.activeElement), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#lease-actions-popover').evaluate(popover => popover.matches(':popover-open')), false);
  assert.equal(await trigger.evaluate(button => button === document.activeElement), true);
  await page.close();
});

test('missing legacy images expose an error and keep a working return control', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.route('**/assets/legacy/**', route => route.fulfill({ status: 404, body: 'Not found' }));
  await page.goto(url);
  await openShell(page);
  await page.getByRole('button', { name: '4 Purchase requests' }).click();
  await page.locator('#legacy-screen-error').waitFor({ state: 'visible' });
  assert.match(await page.getByRole('alert').textContent(), /could not be loaded/);
  assert.equal(await page.locator('#legacy-screen-image').isVisible(), false);
  await page.locator('#legacy-screen-close').click();
  assert.equal(await page.getByRole('button', { name: '4 Purchase requests' }).evaluate(button => button === document.activeElement), true);
  await page.close();
});

test('Figma login is the initial screen and matches the desktop frame geometry', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await page.goto(url);
  assert.equal(await page.title(), 'HPE Financial Services Portal');
  assert.equal(await page.locator('#login-view').isVisible(), true);
  assert.equal(await page.locator('#shell').isHidden(), true);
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
    const video = document.querySelector('#login-video');
    return {
      logo: { box: box('.login-brand img'), width: logo.naturalWidth, height: logo.naturalHeight, source: new URL(logo.src).pathname },
      visual: box('.login-visual'),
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
  assert.deepEqual(result.visual, { x: 48, y: 143, width: 744, height: 688 });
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
    return { header: box('.login-header'), main: box('.login-main'), visual: box('.login-visual') };
  });
  assert.deepEqual(centeredDesktop, { header: { x: 192, width: 1536 }, main: { x: 192, width: 1536 }, visual: { x: 192, width: 744 } });
  await page.close();
});

test('login keeps its media proportions and all copy visible in short viewports', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  for (const viewport of [
    { width: 1639, height: 593 },
    { width: 1440, height: 480 },
    { width: 1024, height: 600 },
    { width: 768, height: 400 },
    { width: 320, height: 568 },
  ]) {
    await page.setViewportSize(viewport);
    const layout = await page.evaluate(() => {
      const rect = selector => document.querySelector(selector).getBoundingClientRect();
      const visual = rect('.login-visual');
      const copy = rect('.login-copy');
      const video = rect('.login-video');
      return {
        copyFits: copy.top >= visual.top && copy.bottom <= visual.bottom && copy.left >= visual.left && copy.right <= visual.right && rect('.login-description').bottom <= visual.bottom,
        headingFits: rect('#login-heading').top >= visual.top,
        footerAfterContent: rect('.login-footer').top >= Math.max(visual.bottom, rect('.login-actions').bottom),
        videoFits: video.width === visual.width && video.height === visual.height,
        ratio: visual.width / visual.height,
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: document.documentElement.clientWidth,
      };
    });
    assert.equal(layout.copyFits, true, JSON.stringify(viewport));
    assert.equal(layout.headingFits, true, JSON.stringify(viewport));
    assert.equal(layout.footerAfterContent, true, JSON.stringify(viewport));
    assert.equal(layout.videoFits, true, JSON.stringify(viewport));
    assert.ok(layout.scrollWidth <= layout.viewportWidth, JSON.stringify(viewport));
    if (viewport.width >= 1440) assert.ok(Math.abs(layout.ratio - 744 / 688) < 0.001);
    await page.getByRole('button', { name: 'Sign in' }).scrollIntoViewIfNeeded();
    assert.equal(await page.getByRole('button', { name: 'Sign in' }).evaluate(button => {
      const { top, bottom } = button.getBoundingClientRect();
      return top >= 0 && bottom <= window.innerHeight;
    }), true);
    await page.evaluate(() => window.scrollTo(0, 0));
  }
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
    current: button.getAttribute('aria-current'),
    expanded: button.getAttribute('aria-expanded'),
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
  assert.equal(activeStyle.current, 'location');
  assert.equal(activeStyle.expanded, 'false');
  assert.equal(activeStyle.badge, '2');
  assert.equal(activeStyle.badgeHiddenFromAT, 'true');
  assert.deepEqual(activeStyle.badgeBox, { x: 28, y: -2, width: 18, height: 18 });
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('[data-section="contracts-documents"]')).backgroundColor === 'rgba(255, 255, 255, 0.06)');
  await page.waitForFunction(() => [...document.querySelectorAll('[data-theme-asset]')].every(image => image.complete && image.naturalWidth > 0));
  assert.equal(await active.evaluate(button => getComputedStyle(button).backgroundColor), 'rgba(255, 255, 255, 0.06)');
  assert.equal(await page.locator('#theme-toggle').getAttribute('aria-pressed'), 'true');
  assert.match(await page.locator('[data-theme-asset="logo"]').getAttribute('src'), /assets\/dashboard\/dark\/hpe-logo\.svg$/);
  assert.match(await page.locator('#lease-rows .row-action img').first().getAttribute('src'), /assets\/dashboard\/widgets\/more-vertical\.svg$/);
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

test('menu flyouts select destinations, dismiss with Escape and isolate mobile content', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await openShell(page);
  await page.getByRole('button', { name: 'Open navigation panel' }).click();
  assert.equal(await page.locator('#local-nav').isVisible(), true);
  assert.equal(await page.getByRole('heading', { name: 'Contracts & documents' }).isVisible(), true);
  assert.equal(await page.getByRole('link', { name: 'View contracts' }).isVisible(), true);
  assert.equal(await page.getByRole('link', { name: 'View documents' }).getAttribute('aria-current'), 'page');
  assert.equal(await page.getByRole('link', { name: 'Sign documents, 2 notifications' }).isVisible(), true);
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'View documents');
  await page.locator('#nav-toggle').click();
  assert.equal(await page.locator('#local-nav').isHidden(), true);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'nav-toggle');
  await page.locator('[data-section="contracts-documents"]').click();
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#local-nav').isHidden(), true);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.section), 'contracts-documents');
  await page.locator('[data-section="invoices"]').click();
  assert.equal(await page.getByRole('heading', { name: 'Invoices', exact: true }).isVisible(), true);
  assert.equal(await page.getByRole('link', { name: 'Open invoices' }).isVisible(), true);
  await page.getByRole('link', { name: 'Invoice management' }).click();
  assert.equal(await page.locator('#local-nav').isHidden(), true);
  assert.equal(await page.locator('#dashboard-status').textContent(), 'Invoice management is not available in this static prototype.');
  assert.equal(await page.evaluate(() => location.hash), '#invoices-management');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main-heading');

  await page.setViewportSize({ width: 320, height: 800 });
  await page.locator('[data-section="contracts-documents"]').click();
  assert.equal(await page.locator('.dashboard-rail').evaluate(rail => rail.getBoundingClientRect().width), 56);
  assert.equal(await page.locator('#local-nav').evaluate(nav => nav.getBoundingClientRect().width), 264);
  assert.equal(await page.locator('.app-frame').evaluate(frame => frame.inert), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.app-frame').evaluate(frame => frame.inert), false);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.section), 'contracts-documents');
  await page.locator('.skip-link').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#local-nav').isHidden(), true);
  assert.equal(await page.locator('.app-frame').evaluate(frame => frame.inert), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main-content');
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
  await page.getByRole('button', { name: 'Open inbox' }).click();
  assert.equal(await page.locator('#side-panel').isVisible(), true);
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  await page.close();
});

test('current-page marker meets non-text contrast in light and dark themes', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await openShell(page);
  await page.locator('#nav-toggle').click();

  const measureMarkerContrast = () => page.locator('#section-nav a[aria-current="page"]').evaluate(link => {
    const rootStyle = getComputedStyle(document.documentElement);
    const marker = rootStyle.getPropertyValue('--dashboard-active-indicator').trim();
    const surface = rootStyle.getPropertyValue('--dashboard-root').trim();
    const luminance = color => {
      const channels = color.match(/[0-9a-f]{2}/gi).map(channel => parseInt(channel, 16) / 255);
      const linear = channels.map(channel => channel <= 0.04045
        ? channel / 12.92
        : ((channel + 0.055) / 1.055) ** 2.4);
      return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
    };
    const [lighter, darker] = [luminance(marker), luminance(surface)].sort((a, b) => b - a);
    return {
      ratio: (lighter + 0.05) / (darker + 0.05),
      marker: getComputedStyle(link).boxShadow,
    };
  });

  const light = await measureMarkerContrast();
  assert.ok(light.ratio >= 3, `Light current-page marker contrast was ${light.ratio}:1`);
  assert.match(light.marker, /3px/);
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  const dark = await measureMarkerContrast();
  assert.ok(dark.ratio >= 3, `Dark current-page marker contrast was ${dark.ratio}:1`);
  assert.match(dark.marker, /3px/);
  await page.close();
});

test('rail labels appear on hover and keyboard focus and can be dismissed', async () => {
  const context = await browser.newContext({ viewport: { width: 320, height: 800 } });
  const page = await context.newPage();
  await page.goto(url);
  await openShell(page);
  const home = page.getByRole('link', { name: 'Home', exact: true });
  const tooltip = () => home.evaluate(button => {
    const style = getComputedStyle(button, '::after');
    return { content: style.content, background: style.backgroundColor };
  });
  await home.hover();
  assert.equal((await tooltip()).content, '"Home"');
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  assert.deepEqual(axe.violations.map(({ id }) => id), []);
  await page.keyboard.press('Escape');
  assert.equal((await tooltip()).content, 'none');
  await page.mouse.move(300, 10);
  await home.focus();
  assert.equal((await tooltip()).content, '"Home"');
  await page.keyboard.press('Escape');
  assert.equal((await tooltip()).content, 'none');
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  assert.equal(await page.locator('#theme-toggle').getAttribute('data-tooltip'), 'Switch to light theme');
  await page.mouse.move(300, 10);
  await home.hover();
  assert.equal((await tooltip()).content, '"Home"');
  assert.equal((await tooltip()).background, 'rgb(29, 31, 39)');
  await page.close();
  await context.close();
});

test('sign-in fades in the dashboard unless reduced motion is requested', async () => {
  for (const reducedMotion of ['no-preference', 'reduce']) {
    const page = await browser.newPage({ reducedMotion });
    await page.goto(url);
    await page.getByRole('button', { name: 'Sign in' }).click();
    assert.equal(
      await page.locator('#shell').evaluate(shell => getComputedStyle(shell).animationName),
      reducedMotion === 'reduce' ? 'none' : 'shell-fade-in',
    );
    await page.close();
  }
});

test('account selection updates metrics and composes with searches', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await openShell(page);
  const values = () => page.locator('.kpi-value').allTextContents();
  assert.deepEqual(await values(), ['184', '16', '7', 'USD 42,680.00']);

  const trigger = page.locator('#account-selector-trigger');
  await trigger.click();
  await page.locator('#clear-account-selection').click();
  await page.locator('#account-checkbox-561957912').check();
  await page.locator('#account-checkbox-561957913').check();
  assert.deepEqual(await values(), ['184', '16', '7', 'USD 42,680.00']);
  await page.locator('#apply-account-selection').click();
  assert.deepEqual(await values(), ['88', '7', '3', 'USD 31,120.00']);
  assert.equal(await page.locator('#lease-rows tr:visible').count(), 2);
  assert.equal(await page.locator('#invoice-rows tr:visible').count(), 2);
  assert.equal(await page.locator('#lease-summary').textContent(), 'Ordered by most recent | Showing 2 of 88 agreements');
  await page.waitForFunction(() => document.querySelector('#account-notification-announcement').textContent.includes('Dashboard figures and records updated.'));
  await page.locator('#account-notification-close').click();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'account-selector-trigger');

  await page.locator('#dashboard-search-input').fill('inv');
  await page.locator('#invoice-search').fill('261003');
  assert.equal(await page.locator('#invoice-rows tr:visible').count(), 1);
  await page.locator('#dashboard-search-input').fill('expired');
  assert.equal(await page.locator('#invoice-rows tr:visible').count(), 0);
  assert.equal(await page.locator('#lease-empty').isVisible(), true);
  await page.locator('#dashboard-search-input').fill('');
  assert.equal(await page.locator('#invoice-rows tr:visible').count(), 1);
  await page.locator('#invoice-search').fill('');

  await trigger.click();
  await page.locator('#clear-account-selection').click();
  await page.locator('#apply-account-selection').click();
  assert.deepEqual(await values(), ['0', '0', '0', 'USD 0.00']);
  assert.equal(await page.locator('#lease-rows tr:visible').count(), 0);
  assert.equal(await page.locator('#invoice-empty').isVisible(), true);
  await trigger.click();
  await page.locator('#select-all-accounts').click();
  await page.locator('#cancel-account-selection').click();
  assert.deepEqual(await values(), ['0', '0', '0', 'USD 0.00']);
  await trigger.click();
  await page.locator('#select-all-accounts').click();
  await page.locator('#apply-account-selection').click();
  assert.deepEqual(await values(), ['184', '16', '7', 'USD 42,680.00']);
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
  await page.waitForFunction(() => document.querySelector('#account-notification-announcement').textContent === 'Account selection updated. 5 accounts are now selected. Dashboard figures and records updated.');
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

test('login uses only video, retains its paused frame and respects reduced motion', async () => {
  const rangeResponse = await fetch(`${url}/assets/hpefs-login-video.mp4`, { headers: { Range: 'bytes=0-1023' } });
  assert.equal(rangeResponse.status, 206);
  assert.match(rangeResponse.headers.get('content-range'), /^bytes 0-1023\/\d+$/);
  assert.equal((await rangeResponse.arrayBuffer()).byteLength, 1024);

  const page = await browser.newPage();
  const imageRequests = [];
  page.on('request', request => {
    if (request.url().includes('hpefs-login-photo.png')) imageRequests.push(request.url());
  });
  await page.goto(url);
  assert.equal(await page.evaluate(() => document.activeElement === document.body), true);
  await page.waitForFunction(() => !document.querySelector('#login-video').paused, null, { timeout: 10000 });
  assert.equal(await page.locator('#video-toggle').count(), 0);
  assert.equal(await page.locator('#login-video').evaluate(video => video.loop), false);
  await page.waitForFunction(() => document.querySelector('#login-video').paused, null, { timeout: 8000 });
  assert.equal(await page.locator('#login-video').isVisible(), true);
  assert.equal(await page.locator('#login-video').evaluate(video => video.currentTime > 0 && video.readyState >= 2), true);
  assert.equal(await page.locator('#login-video').getAttribute('poster'), null);
  assert.equal(await page.locator('.login-visual img').count(), 0);
  assert.deepEqual(imageRequests, []);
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
    controlCount: document.querySelectorAll('#video-toggle').length,
  }));
  assert.deepEqual(reducedState, { paused: true, autoplay: false, videoDisplay: 'none', controlCount: 0 });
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

test('manage widgets is nonmodal, updates immediately, and confirms discards', async () => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(url);
  await openShell(page);

  const trigger = page.locator('#manage-widgets-trigger');
  const panel = page.locator('#manage-widgets-panel');
  const appFrameWidthBeforeOpen = await page.locator('.app-frame').evaluate(frame => frame.getBoundingClientRect().width);
  await trigger.click();
  assert.equal(await panel.isVisible(), true);
  assert.equal(await panel.evaluate(element => element.parentElement.id), 'shell');
  assert.equal(await page.locator('#shell').evaluate(shell => shell.classList.contains('panel-closed')), false);
  assert.equal(await page.locator('.widget-option').count(), 5);
  assert.equal(await page.locator('.widget-checkbox:checked').count(), 5);
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
  assert.equal(await page.locator('#widget-reporting').count(), 0);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'manage-widgets-title');
  let axeResult = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  assert.deepEqual(axeResult.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], 'nonmodal manager');
  await page.locator('#manage-widgets-save').focus();
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.closest('#manage-widgets-panel') === null), true);

  const pushedLayout = await page.evaluate(() => {
    const app = document.querySelector('.app-frame').getBoundingClientRect();
    const header = document.querySelector('.dashboard-header').getBoundingClientRect();
    const main = document.querySelector('#main-content').getBoundingClientRect();
    const drawer = document.querySelector('#manage-widgets-panel').getBoundingClientRect();
    return {
      appLeft: app.left,
      appRight: app.right,
      appWidth: app.width,
      headerLeft: header.left,
      headerWidth: header.width,
      mainLeft: main.left,
      mainRight: main.right,
      mainWidth: main.width,
      drawerLeft: drawer.left,
      drawerWidth: drawer.width,
    };
  });
  assert.ok(pushedLayout.appWidth < appFrameWidthBeforeOpen);
  assert.equal(pushedLayout.headerLeft, pushedLayout.appLeft);
  assert.equal(pushedLayout.headerWidth, pushedLayout.appWidth);
  assert.equal(pushedLayout.mainLeft, pushedLayout.appLeft);
  assert.equal(pushedLayout.mainWidth, pushedLayout.appWidth);
  assert.ok(pushedLayout.mainRight <= pushedLayout.appRight);
  assert.ok(pushedLayout.appRight < pushedLayout.drawerLeft);
  assert.equal(Math.round(pushedLayout.drawerWidth), 384);

  await page.locator('#widget-toggle-support').uncheck();
  assert.equal(await page.locator('#widget-support').isHidden(), true);
  await page.locator('#manage-widgets-cancel').click();
  const discardDialog = page.locator('#widget-discard-dialog');
  assert.equal(await discardDialog.isVisible(), true);
  assert.equal(await panel.isVisible(), true);
  assert.equal(await discardDialog.locator('#widget-discard-description').textContent(), 'Your widget changes have not been saved.');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'widget-discard-keep');
  axeResult = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  assert.deepEqual(axeResult.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], 'discard confirmation');
  await page.keyboard.press('Escape');
  assert.equal(await discardDialog.isVisible(), false);
  assert.equal(await page.locator('#manage-widgets-panel').isVisible(), true);
  assert.equal(await page.locator('#widget-support').isHidden(), true);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'manage-widgets-cancel');

  await page.locator('#manage-widgets-cancel').click();
  await page.locator('#widget-discard-keep').click();
  assert.equal(await discardDialog.isVisible(), false);
  assert.equal(await page.locator('#manage-widgets-cancel').evaluate(button => button === document.activeElement), true);
  assert.equal(await page.locator('#widget-support').isHidden(), true);

  await page.keyboard.press('Escape');
  assert.equal(await discardDialog.isVisible(), true);
  await page.locator('#widget-discard-confirm').click();
  assert.equal(await panel.isVisible(), false);
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator('#widget-support').isVisible(), true);
  assert.equal(await trigger.evaluate(button => button === document.activeElement), true);

  await trigger.click();
  assert.equal(await page.locator('#widget-toggle-support').isChecked(), true);
  await page.locator('#widget-toggle-support').uncheck();
  assert.equal(await page.locator('#widget-support').isHidden(), true);
  await page.locator('#manage-widgets-save').click();
  assert.equal(await panel.isVisible(), false);
  assert.equal(await page.locator('#widget-support').isVisible(), false);
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');

  await trigger.click();
  assert.equal(await page.locator('#widget-toggle-support').isChecked(), false);
  await page.locator('#widget-toggle-support').check();
  await page.locator('#manage-widgets-save').click();
  assert.equal(await page.locator('#widget-support').isVisible(), true);

  await page.locator('#panel-open').click();
  await trigger.click();
  assert.equal(await page.locator('#side-panel').isHidden(), true);
  assert.equal(await panel.isVisible(), true);
  await page.locator('#panel-open').click();
  assert.equal(await panel.isHidden(), true);
  assert.equal(await page.locator('#side-panel').isVisible(), true);
  await context.close();
});

test('Upcoming End of Lease spacing follows the Figma card rhythm', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await page.goto(url);
  await openShell(page);

  const spacing = await page.evaluate(() => {
    const card = document.querySelector('#widget-upcoming');
    const heading = card.querySelector('.widget-heading');
    const summary = card.querySelector('#lease-summary');
    const table = card.querySelector('.table-scroll');
    const rows = [...card.querySelectorAll('#lease-rows tr')];
    const firstAccount = rows[0].querySelector('td:first-child > span');
    return {
      cardMinHeight: getComputedStyle(card).minHeight,
      contentGap: getComputedStyle(card).rowGap,
      headingSummaryGap: summary.getBoundingClientRect().top - heading.getBoundingClientRect().bottom,
      summaryTableGap: table.getBoundingClientRect().top - summary.getBoundingClientRect().bottom,
      rowHeight: rows[0].getBoundingClientRect().height,
      rowGap: rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().bottom,
      accountFontSize: getComputedStyle(firstAccount).fontSize,
      accountLineHeight: getComputedStyle(firstAccount).lineHeight,
    };
  });
  assert.equal(spacing.cardMinHeight, '416px');
  assert.equal(spacing.contentGap, '24px');
  assert.equal(spacing.headingSummaryGap, 24);
  assert.equal(spacing.summaryTableGap, 24);
  assert.ok(spacing.rowHeight >= 45 && spacing.rowHeight <= 50);
  assert.equal(spacing.rowGap, 4);
  assert.equal(spacing.accountFontSize, '14px');
  assert.equal(spacing.accountLineHeight, '20px');
  await page.close();
});

test('Manage widgets trigger closes or confirms unsaved changes', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await openShell(page);
  const trigger = page.locator('#manage-widgets-trigger');
  const panel = page.locator('#manage-widgets-panel');
  const discardDialog = page.locator('#widget-discard-dialog');

  await trigger.click();
  assert.equal(await panel.isVisible(), true);
  await trigger.focus();
  await page.keyboard.press('Space');
  assert.equal(await panel.isHidden(), true);
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(await trigger.evaluate(button => button === document.activeElement), true);

  await trigger.click();
  await page.locator('#widget-toggle-support').uncheck();
  await trigger.focus();
  await page.keyboard.press('Enter');
  assert.equal(await discardDialog.isVisible(), true);
  assert.equal(await panel.isVisible(), true);
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true');

  await page.locator('#widget-discard-keep').click();
  assert.equal(await discardDialog.isHidden(), true);
  assert.equal(await panel.isVisible(), true);
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
  await page.keyboard.press('Space');
  assert.equal(await discardDialog.isVisible(), true);

  await page.locator('#widget-discard-confirm').click();
  assert.equal(await panel.isHidden(), true);
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator('#widget-support').isVisible(), true);
  assert.equal(await trigger.evaluate(button => button === document.activeElement), true);
  await page.close();
});

test('opening Inbox after discarding widget changes opens the requested panel', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await openShell(page);
  await page.locator('#manage-widgets-trigger').click();
  await page.locator('#widget-toggle-support').uncheck();

  await page.locator('#panel-open').click();
  assert.equal(await page.locator('#widget-discard-dialog').isVisible(), true);
  assert.equal(await page.locator('#manage-widgets-panel').isVisible(), true);
  assert.equal(await page.locator('#side-panel').isHidden(), true);
  await page.locator('#widget-discard-keep').click();
  assert.equal(await page.locator('#widget-discard-dialog').isHidden(), true);
  assert.equal(await page.locator('#manage-widgets-panel').isVisible(), true);
  assert.equal(await page.locator('#panel-open').getAttribute('aria-expanded'), 'false');

  await page.locator('#panel-open').click();
  assert.equal(await page.locator('#widget-discard-dialog').isVisible(), true);
  await page.locator('#widget-discard-confirm').click();
  assert.equal(await page.locator('#manage-widgets-panel').isHidden(), true);
  assert.equal(await page.locator('#side-panel').isVisible(), true);
  assert.equal(await page.locator('#panel-open').getAttribute('aria-expanded'), 'true');
  assert.equal(await page.locator('#manage-widgets-trigger').getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator('#widget-support').isVisible(), true);
  await page.close();
});

test('widget keyboard reordering retains focus when an edge control becomes disabled', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await openShell(page);
  await page.locator('#manage-widgets-trigger').click();
  await page.locator('#widget-manager-list [data-widget-id="leasing"] [data-widget-move="up"]').click();

  const focusedControl = await page.evaluate(() => ({
    label: document.activeElement.getAttribute('aria-label'),
    disabled: document.activeElement.disabled,
  }));
  assert.equal(focusedControl.label, 'Move Leasing asset requests down');
  assert.equal(focusedControl.disabled, false);
  await page.close();
});

test('manage widgets reflects keyboard and drag ordering immediately', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await page.goto(url);
  await openShell(page);
  await page.locator('#manage-widgets-trigger').click();

  let order;
  await page.evaluate(() => {
    window.widgetPointerCancels = 0;
    document.querySelector('#widget-manager-list').addEventListener('pointercancel', () => window.widgetPointerCancels++);
  });
  const firstHandle = page.locator('[data-widget-id="contracts"] .widget-drag-handle');
  const firstTarget = page.locator('#widget-manager-list [data-widget-id="invoicing"]');
  const firstHandleBox = await firstHandle.boundingBox();
  const firstTargetBox = await firstTarget.boundingBox();
  await page.mouse.move(firstHandleBox.x + firstHandleBox.width / 2, firstHandleBox.y + firstHandleBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(firstHandleBox.x + firstHandleBox.width / 2 + 8, firstHandleBox.y + firstHandleBox.height / 2 + 8, { steps: 2 });
  await page.mouse.move(firstTargetBox.x + firstTargetBox.width / 2, firstTargetBox.y + firstTargetBox.height / 2, { steps: 10 });
  await page.mouse.up();
  assert.equal(await page.evaluate(() => window.widgetPointerCancels), 0);
  order = await page.locator('#widget-manager-list .widget-option').evaluateAll(rows => rows.map(row => row.dataset.widgetId));
  assert.equal(order.indexOf('contracts'), order.length - 2);
  let dashboardOrder = await page.locator('.workspace-grid [data-widget-card]:not([hidden])').evaluateAll(cards => cards.map(card => card.dataset.widgetId));
  assert.deepEqual(dashboardOrder, order);

  await page.locator('#widget-manager-list [data-widget-id="leasing"] [data-widget-move="down"]').click();
  order = await page.locator('#widget-manager-list .widget-option').evaluateAll(rows => rows.map(row => row.dataset.widgetId));
  assert.deepEqual(order.slice(0, 2), ['upcoming', 'leasing']);
  dashboardOrder = await page.locator('.workspace-grid [data-widget-card]:not([hidden])').evaluateAll(cards => cards.map(card => card.dataset.widgetId));
  assert.deepEqual(dashboardOrder, order);

  await page.locator('[data-widget-id="contracts"] .widget-drag-handle').dragTo(
    page.locator('#widget-manager-list [data-widget-id="upcoming"]'),
  );
  order = await page.locator('#widget-manager-list .widget-option').evaluateAll(rows => rows.map(row => row.dataset.widgetId));
  assert.deepEqual(order, ['contracts', 'upcoming', 'leasing', 'support', 'invoicing']);
  const invoiceTarget = page.locator('#widget-manager-list [data-widget-id="invoicing"]');
  const invoiceBox = await invoiceTarget.boundingBox();
  await page.locator('[data-widget-id="contracts"] .widget-drag-handle').dragTo(invoiceTarget, {
    targetPosition: { x: invoiceBox.width / 2, y: invoiceBox.height - 2 },
  });
  order = await page.locator('#widget-manager-list .widget-option').evaluateAll(rows => rows.map(row => row.dataset.widgetId));
  assert.deepEqual(order, ['upcoming', 'leasing', 'support', 'invoicing', 'contracts']);
  dashboardOrder = await page.locator('.workspace-grid [data-widget-card]:not([hidden])').evaluateAll(cards => cards.map(card => card.dataset.widgetId));
  assert.deepEqual(dashboardOrder, order);
  await page.locator('#manage-widgets-save').click();
  await page.close();
});

test('Recent Support Cases follows the grid and sizes its table to the available width', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await page.goto(url);
  await openShell(page);

  const measure = async () => page.evaluate(() => {
    const grid = document.querySelector('.workspace-grid');
    const card = document.querySelector('#widget-support');
    const scroller = card.querySelector('.support-table-scroll');
    const table = scroller.querySelector('.support-table');
    const gridBox = grid.getBoundingClientRect();
    const cardBox = card.getBoundingClientRect();
    return {
      columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length,
      gridWidth: gridBox.width,
      cardWidth: cardBox.width,
      tableWidth: table.getBoundingClientRect().width,
      scrollWidth: scroller.scrollWidth,
      clientWidth: scroller.clientWidth,
      tableMinWidth: getComputedStyle(table).minWidth,
    };
  });

  const desktop = await measure();
  assert.equal(desktop.columns, 2);
  assert.ok(desktop.cardWidth < desktop.gridWidth * 0.6);
  assert.ok(desktop.tableWidth <= desktop.clientWidth);
  assert.ok(desktop.scrollWidth <= desktop.clientWidth);
  assert.equal(desktop.tableMinWidth, '0px');

  await page.setViewportSize({ width: 900, height: 960 });
  const tablet = await measure();
  assert.equal(tablet.columns, 1);
  assert.ok(tablet.cardWidth >= tablet.gridWidth * 0.9);
  assert.ok(tablet.tableWidth <= tablet.clientWidth);
  assert.ok(tablet.scrollWidth <= tablet.clientWidth);

  await page.setViewportSize({ width: 320, height: 800 });
  const mobile = await measure();
  assert.equal(mobile.columns, 1);
  assert.ok(mobile.tableWidth <= mobile.clientWidth);
  assert.ok(mobile.scrollWidth <= mobile.clientWidth);
  await page.close();
});

test('manage widgets reorder controls remain visible in dark theme', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await openShell(page);
  await page.locator('#manage-widgets-trigger').click();
  await page.locator('#manage-widgets-close').click();
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.locator('#manage-widgets-trigger').click();

  const iconFilter = await page.locator('.widget-order-button img').first().evaluate(image => getComputedStyle(image).filter);
  assert.equal(iconFilter, 'invert(1)');
  await page.close();
});

test('widget manager stacks below the full app frame on a 320px viewport', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 600 } });
  await page.goto(url);
  await openShell(page);
  await page.locator('#manage-widgets-trigger').click();

  const geometry = await page.evaluate(() => {
    const app = document.querySelector('.app-frame').getBoundingClientRect();
    const header = document.querySelector('.dashboard-header').getBoundingClientRect();
    const main = document.querySelector('#main-content').getBoundingClientRect();
    const drawer = document.querySelector('#manage-widgets-panel').getBoundingClientRect();
    return {
      appBottom: app.bottom,
      appWidth: app.width,
      headerWidth: header.width,
      mainWidth: main.width,
      drawerWidth: drawer.width,
      drawerTop: drawer.top,
      drawerRight: drawer.right,
      viewportWidth: document.documentElement.clientWidth,
      pageWidth: document.documentElement.scrollWidth,
    };
  });
  assert.ok(geometry.drawerWidth > 0 && geometry.drawerWidth <= geometry.viewportWidth - 56);
  assert.ok(geometry.drawerRight <= geometry.viewportWidth);
  assert.ok(geometry.drawerTop >= geometry.appBottom);
  assert.equal(geometry.headerWidth, geometry.appWidth);
  assert.equal(geometry.mainWidth, geometry.appWidth);
  assert.equal(geometry.pageWidth <= geometry.viewportWidth, true);
  await page.close();
});
