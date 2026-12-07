import { after, before, test } from 'node:test';
import { strict as assert } from 'node:assert';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';

let server;
let browser;
let url;
const demoPassword = 'test-fixture-passphrase';

before(async () => {
  server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: '0', DEMO_PASSWORD: demoPassword }, stdio: ['ignore', 'pipe', 'inherit'] });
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

async function signIn(page) {
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByLabel('Password', { exact: true }).fill(demoPassword);
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await page.locator('#shell').waitFor({ state: 'visible' });
}

async function openShell(page) {
  await signIn(page);
  assert.equal(await page.locator('#shell').isVisible(), true);
  assert.equal(await page.locator('#main-heading').isVisible(), true);
  await page.locator('#shell').evaluate(async shell => {
    await Promise.all(shell.getAnimations().filter(animation => animation.animationName === 'shell-fade-in').map(animation => animation.finished));
  });
  assert.ok(await page.locator('.app-frame').evaluate(frame => frame.getBoundingClientRect().width > 0));
}

test('workspace card primary actions align to the right at desktop and mobile widths', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  for (const width of [1440, 320]) {
    await page.setViewportSize({ width, height: 900 });
    for (const selector of ['#widget-leasing .request-submit', '#widget-support .support-new']) {
      const geometry = await page.locator(selector).evaluate(button => {
        const card = button.closest('.workspace-card');
        const cardRect = card.getBoundingClientRect();
        const buttonRect = button.getBoundingClientRect();
        const paddingRight = parseFloat(getComputedStyle(card).paddingRight);
        return { buttonRight: buttonRect.right, contentRight: cardRect.right - paddingRight, buttonLeft: buttonRect.left, contentLeft: cardRect.left + parseFloat(getComputedStyle(card).paddingLeft) };
      });
      assert.ok(Math.abs(geometry.buttonRight - geometry.contentRight) < 1, `${selector} at ${width}px`);
      assert.ok(geometry.buttonLeft >= geometry.contentLeft - 1, `${selector} fits at ${width}px`);
    }
  }
  await page.close();
});

test('widget actions show the request icon and announce unavailable case creation', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    for (const [selector, size] of [['#widget-leasing .request-submit img', 16], ['#widget-support .support-new img', 14]]) {
      const icon = await page.locator(selector).evaluate(image => ({
        loaded: image.complete && image.naturalWidth > 0 && image.naturalHeight > 0,
        naturalSize: [image.naturalWidth, image.naturalHeight],
        size: [image.getBoundingClientRect().width, image.getBoundingClientRect().height],
        alt: image.alt,
        filter: getComputedStyle(image).filter,
      }));
      assert.deepEqual(icon, { loaded: true, naturalSize: [size, size], size: [size, size], alt: '', filter: theme === 'dark' ? 'invert(1)' : 'none' });
    }
    const button = page.locator('#widget-support .support-new');
    await button.focus();
    await page.keyboard.press('Enter');
    assert.match(await page.locator('#dashboard-status').textContent(), /Starting a new case is not available/);
  }
  await page.close();
});

test('HPE favicons load for browsers and home-screen shortcuts', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  const icons = [
    ['link[rel="icon"][sizes="32x32"]', 'image/x-icon'],
    ['link[rel="icon"][sizes="any"]', 'image/svg+xml'],
    ['link[rel="apple-touch-icon"]', 'image/png'],
  ];
  for (const [selector, type] of icons) {
    const href = await page.locator(selector).getAttribute('href');
    const response = await page.request.get(new URL(href, url).href);
    assert.equal(response.status(), 200);
    assert.equal(response.headers()['content-type'], type);
    assert.ok((await response.body()).length > 0);
    await page.evaluate(async src => {
      const image = new Image();
      image.src = src;
      await image.decode();
    }, href);
  }
  await page.close();
});

test('demo password gate handles invalid input, cancellation and unavailable configuration', async () => {
  const context = await browser.newContext({ viewport: { width: 320, height: 600 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(url);
  const trigger = page.getByRole('button', { name: 'Sign in', exact: true });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Sign in to the demo' });
  const input = dialog.getByLabel('Password', { exact: true });
  assert.equal(await input.evaluate(element => element === document.activeElement), true);
  assert.doesNotMatch(await dialog.textContent(), /does not protect the public site/);
  assert.deepEqual((await new AxeBuilder({ page }).include('#demo-gate').analyze()).violations, []);
  await input.fill('wrong-fixture');
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await page.getByText('Incorrect password. Try again.').waitFor();
  assert.equal(await input.inputValue(), 'wrong-fixture');
  assert.equal(await input.getAttribute('aria-invalid'), 'true');
  assert.equal(await page.locator('#shell').isHidden(), true);
  await page.keyboard.press('Escape');
  assert.equal(await dialog.isHidden(), true);
  assert.equal(await trigger.evaluate(element => element === document.activeElement), true);
  await trigger.click();
  assert.equal(await input.inputValue(), '');
  await page.route('**/demo-gate.json', route => route.fulfill({ status: 503, body: 'Unavailable' }));
  await input.fill(demoPassword);
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await page.getByText('The demo password check is unavailable. Contact the prototype owner.').waitFor();
  assert.equal(await input.inputValue(), demoPassword);
  assert.equal(await page.locator('#shell').isHidden(), true);
  await page.unroute('**/demo-gate.json');
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await page.locator('#shell').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#main-heading').evaluate(element => element === document.activeElement), true);
  assert.equal(await page.locator('#demo-password').inputValue(), '');
  await context.close();
});

test('local bypass opens the workspace directly and preserves keyboard focus', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.route('**/demo-gate.json', route => route.fulfill({ json: { localBypass: true } }));
  await page.goto(url);
  const trigger = page.getByRole('button', { name: 'Sign in', exact: true });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await page.locator('#shell').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#demo-gate').isVisible(), false);
  assert.equal(await page.locator('#main-heading').evaluate(element => element === document.activeElement), true);
  await page.close();
});

test('a remote site never uses the local bypass configuration', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.route('https://prototype.example/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/demo-gate.json') {
      await route.fulfill({ json: { localBypass: true } });
    } else {
      const response = await route.fetch({ url: `${url}${path}` });
      await route.fulfill({ response });
    }
  });
  await page.goto('https://prototype.example/');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  assert.equal(await page.getByRole('dialog', { name: 'Sign in to the demo' }).isVisible(), true);
  assert.equal(await page.locator('#shell').isHidden(), true);
  await page.close();
});

test('avatar User menu supports keyboard navigation, placeholders and light dismissal', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  const trigger = page.getByRole('button', { name: 'User menu', exact: true });
  const menu = page.getByRole('menu', { name: 'User menu' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.querySelector('#user-menu').getAttribute('aria-expanded') === 'true');
  assert.deepEqual(await menu.getByRole('menuitem').allTextContents(), ['View profile', 'Switch profile', 'Sign out']);
  const focused = () => page.evaluate(() => document.activeElement.textContent.trim());
  assert.equal(await focused(), 'View profile');
  await page.keyboard.press('ArrowDown');
  assert.equal(await focused(), 'Switch profile');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  assert.equal(await focused(), 'Sign out');
  await page.keyboard.press('Home');
  assert.equal(await focused(), 'View profile');
  await page.keyboard.press('End');
  assert.equal(await focused(), 'Sign out');
  await page.keyboard.press('Escape');
  assert.equal(await menu.isVisible(), false);
  assert.equal(await trigger.evaluate(button => button === document.activeElement), true);

  await page.keyboard.press('ArrowUp');
  assert.equal(await focused(), 'Sign out');
  await page.keyboard.press('Tab');
  assert.equal(await menu.isVisible(), false);
  assert.equal(await page.locator('#user-menu-popover').evaluate(element => element.contains(document.activeElement)), false);
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await focused(), 'View profile');
  await page.keyboard.press('Enter');
  assert.equal(await menu.isVisible(), false);
  assert.match(await page.locator('#dashboard-status').textContent(), /Profile viewing is not available/);
  assert.equal(await trigger.evaluate(button => button === document.activeElement), true);
  await trigger.click();
  await page.getByRole('menuitem', { name: 'Switch profile' }).click();
  assert.match(await page.locator('#dashboard-status').textContent(), /Switching profiles is not available/);
  assert.equal(await page.locator('#shell').isVisible(), true);
  await trigger.click();
  await page.locator('#main-heading').click();
  assert.equal(await menu.isVisible(), false);
  assert.equal(await page.locator('#main-heading').evaluate(heading => heading === document.activeElement), true);
  await page.setViewportSize({ width: 320, height: 600 });
  await page.locator('.dashboard-rail [data-section="invoices"]').click();
  assert.equal(await page.locator('.app-frame').evaluate(frame => frame.inert), true);
  await trigger.focus();
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => document.querySelector('#local-nav').hidden);
  assert.equal(await page.locator('.app-frame').evaluate(frame => frame.inert), false);
  assert.equal(await focused(), 'View profile');
  await page.keyboard.press('Escape');
  await page.close();
});

test('Sign out confirmation supports keyboard focus, copy and every dismissal', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  const trigger = page.getByRole('button', { name: 'User menu', exact: true });
  const dialog = page.getByRole('dialog', { name: 'Sign out', exact: true });
  const focused = () => page.evaluate(() => document.activeElement.id);
  for (const dismiss of ['remain', 'close', 'escape']) {
    await trigger.focus();
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    assert.equal(await dialog.isVisible(), true);
    assert.equal(await page.locator('#user-menu-popover').isVisible(), false);
    assert.equal(await focused(), 'sign-out-remain');
    assert.equal(await page.locator('dialog[open]').count(), 1);
    assert.equal(await dialog.getAttribute('aria-labelledby'), 'sign-out-title');
    assert.equal(await dialog.getAttribute('aria-describedby'), 'sign-out-description sign-out-portal-description');
    assert.deepEqual(await dialog.locator('p').allTextContents(), [
      'You will return to the sign-in page. Sign in again to access your account.',
      'If you are signed in to Odessa Partner Portal, log out there separately.',
    ]);
    await page.keyboard.press('Tab');
    assert.equal(await focused(), 'sign-out-confirm');
    await page.keyboard.press('Tab');
    assert.equal(await focused(), 'sign-out-close');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await focused(), 'sign-out-confirm');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await focused(), 'sign-out-remain');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await focused(), 'sign-out-close');
    await page.keyboard.press('Tab');
    assert.equal(await focused(), 'sign-out-remain');
    if (dismiss === 'remain') await page.keyboard.press('Enter');
    else if (dismiss === 'close') await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    else await page.keyboard.press('Escape');
    assert.equal(await dialog.isHidden(), true);
    assert.equal(await focused(), 'user-menu');
    assert.equal(await page.locator('#shell').isVisible(), true);
    assert.equal(await page.locator('#login-view').isHidden(), true);
  }
  await page.close();
});

test('Sign out confirmation matches light, dark and mobile geometry without accessibility violations', async () => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(url);
  await openShell(page);
  for (const theme of ['light', 'dark']) {
    await page.setViewportSize({ width: 1440, height: 900 });
    if (theme === 'dark') await page.locator('#theme-toggle').click();
    for (const [width, height] of [[1440, 900], [320, 600], [568, 280]]) {
      await page.setViewportSize({ width, height: Math.max(height, 600) });
      await page.locator('#user-menu').click();
      await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
      await page.setViewportSize({ width, height });
      await page.keyboard.press('Tab');
      await page.keyboard.press('Shift+Tab');
      const geometry = await page.locator('#sign-out-dialog').evaluate(dialog => {
        const box = dialog.getBoundingClientRect();
        const style = getComputedStyle(dialog);
        const panel = getComputedStyle(dialog.firstElementChild);
        const heading = getComputedStyle(dialog.querySelector('h2'));
        const paragraph = getComputedStyle(dialog.querySelector('p'));
        const cancel = getComputedStyle(dialog.querySelector('#sign-out-remain'));
        const icon = dialog.querySelector('.sign-out-dialog__close span');
        return {
          width: box.width, left: box.left, right: box.right, top: box.top, bottom: box.bottom,
          background: style.backgroundColor, padding: panel.padding,
          headingSize: heading.fontSize, paragraphSize: paragraph.fontSize, paragraphLine: paragraph.lineHeight,
          iconWidth: icon.getBoundingClientRect().width, iconHeight: icon.getBoundingClientRect().height,
          iconAsset: getComputedStyle(icon).maskImage,
          cancelBackground: cancel.backgroundColor,
          focusOutlineColor: cancel.outlineColor, headingColor: heading.color,
          focusOutlineStyle: cancel.outlineStyle, focusOutlineWidth: cancel.outlineWidth,
          overflow: document.documentElement.scrollWidth > innerWidth,
        };
      });
      assert.equal(geometry.width, Math.min(560, width - 32));
      assert.ok(geometry.left >= 16 && geometry.right <= width - 16 && geometry.top >= 16 && geometry.bottom <= height - 16);
      assert.equal(geometry.background, theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(29, 31, 39)');
      assert.equal(geometry.padding, '24px');
      assert.equal(geometry.headingSize, '24px');
      assert.equal(geometry.paragraphSize, '14px');
      assert.equal(geometry.paragraphLine, '20px');
      assert.deepEqual([geometry.iconWidth, geometry.iconHeight], [14, 14]);
      assert.match(geometry.iconAsset, /assets\/dashboard\/widgets\/drawer-close\.svg/);
      assert.equal(geometry.cancelBackground, 'rgba(0, 0, 0, 0)');
      assert.equal(geometry.focusOutlineColor, geometry.headingColor);
      assert.equal(geometry.focusOutlineStyle, 'solid');
      assert.ok(parseFloat(geometry.focusOutlineWidth) >= 2);
      assert.equal(geometry.overflow, false);
      assert.deepEqual((await new AxeBuilder({ page }).include('#sign-out-dialog').analyze()).violations, [], `${theme}, ${width}x${height}`);
      await page.locator('#sign-out-remain').click();
    }
  }
  await context.close();
});

test('User menu sign out returns from My Cases to login and protects unsaved widget edits', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  await page.getByRole('link', { name: 'View all support cases' }).click();
  await page.locator('#user-menu').click();
  await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
  assert.equal(await page.locator('#shell').isVisible(), true);
  await page.locator('#sign-out-confirm').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('dialog[open]').count(), 0);
  assert.equal(await page.locator('#shell').isHidden(), true);
  assert.equal(await page.locator('#login-view').isVisible(), true);
  assert.equal(await page.title(), 'HPE Financial Services Portal');
  assert.equal(await page.locator('.skip-link').getAttribute('href'), '#login-main');
  assert.equal(await page.locator('#login-notice').textContent(), 'You have signed out.');
  assert.equal(await page.locator('#login-heading').evaluate(heading => heading === document.activeElement), true);
  assert.equal(await page.evaluate(() => location.hash), '');
  await page.goBack();
  assert.equal(await page.locator('#login-view').isVisible(), true);
  await openShell(page);
  assert.equal(await page.locator('#cases-content').isHidden(), true);
  assert.equal(await page.locator('#login-notice').textContent(), '');
  assert.equal(await page.locator('.dashboard-rail [data-page="home"]').getAttribute('aria-current'), 'page');

  await page.locator('#manage-widgets-trigger').click();
  await page.locator('#widget-toggle-invoicing').uncheck();
  for (const dismiss of ['remain', 'close', 'escape']) {
    await page.locator('#user-menu').click();
    await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
    if (dismiss === 'escape') await page.keyboard.press('Escape');
    else await page.locator(dismiss === 'remain' ? '#sign-out-remain' : '#sign-out-close').click();
    assert.equal(await page.locator('dialog[open]').count(), 0);
    assert.equal(await page.locator('#widget-toggle-invoicing').isChecked(), false);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'user-menu');
  }
  for (const dismiss of ['keep', 'escape']) {
    await page.locator('#user-menu').click();
    await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
    assert.equal(await page.locator('#widget-discard-dialog').isHidden(), true);
    await page.locator('#sign-out-confirm').click();
    assert.equal(await page.locator('#sign-out-dialog').isHidden(), true);
    assert.equal(await page.locator('dialog[open]').count(), 1);
    assert.equal(await page.locator('#widget-discard-dialog').isVisible(), true);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'widget-discard-keep');
    assert.equal(await page.locator('#login-view').isHidden(), true);
    if (dismiss === 'keep') await page.locator('#widget-discard-keep').click();
    else await page.keyboard.press('Escape');
    assert.equal(await page.locator('#widget-toggle-invoicing').isChecked(), false);
    assert.equal(await page.locator('#shell').isVisible(), true);
    assert.equal(await page.evaluate(() => document.activeElement.id), 'user-menu');
    // A later ordinary discard must not resume the canceled sign-out.
    await page.locator('#manage-widgets-close').click();
    await page.locator('#widget-discard-confirm').click();
    assert.equal(await page.locator('#shell').isVisible(), true);
    await page.locator('#manage-widgets-trigger').click();
    await page.locator('#widget-toggle-invoicing').uncheck();
  }
  await page.locator('#user-menu').click();
  await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
  await page.locator('#sign-out-confirm').click();
  await page.locator('#widget-discard-confirm').click();
  assert.equal(await page.locator('#login-view').isVisible(), true);
  assert.equal(await page.locator('#widget-discard-dialog').isVisible(), false);
  assert.equal(await page.locator('#sign-out-dialog').isVisible(), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'login-heading');
  await openShell(page);
  assert.equal(await page.locator('#widget-invoicing').isVisible(), true);
  assert.equal(await page.locator('#manage-widgets-panel').isVisible(), false);
  await page.close();
});

test('User menu stays on screen and uses Figma geometry and icons in both themes and on mobile', async () => {
  const context = await browser.newContext({ reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(url);
  await openShell(page);
  assert.deepEqual(await page.evaluate(async () => Promise.all(['profile-16', 'switch-profile-16', 'sign-out-16'].map(async name => {
    const image = new Image();
    image.src = `./assets/dashboard/user-menu/${name}.svg`;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }))), [[16, 16], [16, 16], [16, 16]]);
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await page.locator('#theme-toggle').click();
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    }
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 600 });
      await page.locator('#user-menu').click();
      await page.waitForFunction(() => document.querySelector('#user-menu').getAttribute('aria-expanded') === 'true');
      const geometry = await page.locator('#user-menu-popover').evaluate(menu => {
        const rect = menu.getBoundingClientRect();
        return {
          left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height,
          icons: [...menu.querySelectorAll('.user-menu-icon')].map(icon => {
            const box = icon.getBoundingClientRect();
            return { width: box.width, height: box.height, asset: getComputedStyle(icon).maskImage };
          }),
        };
      });
      assert.ok(geometry.left >= 8 && geometry.top >= 8 && geometry.right <= width - 8 && geometry.bottom <= 592, `${theme}, ${width}px`);
      assert.deepEqual([geometry.width, geometry.height], [164, 108]);
      assert.equal(geometry.icons.length, 3);
      for (const [index, icon] of geometry.icons.entries()) {
        assert.deepEqual([icon.width, icon.height], [16, 16]);
        assert.ok(icon.asset.endsWith(`/assets/dashboard/user-menu/${['profile-16', 'switch-profile-16', 'sign-out-16'][index]}.svg")`));
      }
      assert.deepEqual((await new AxeBuilder({ page }).include('#user-menu-popover').analyze()).violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], `${theme}, ${width}px`);
      await page.keyboard.press('Escape');
    }
  }
  await context.close();
});

test('legacy screenshot destinations retain the shell and return keyboard focus', async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(url);
  await openShell(page);
  const dashboardTitle = await page.title();
  const destinations = [
    ['[data-legacy-screen="active-contracts"]', 'active-contracts.jpg'],
    ['#widget-leasing [data-legacy-screen="purchase-requests"]', 'A--Clicks-on-Purchase---filter-button.jpg'],
    ['#widget-leasing [data-legacy-screen="purchase-details"]', 'UEOL-request.png'],
    ['#widget-contracts .documents-button', 'Widget-Contract-and-Documents---view-document.jpg'],
    ['#widget-invoicing [data-legacy-screen="invoices"]', 'Invoice-Journey.png'],
  ];
  for (const [selector, filename] of destinations) {
    const trigger = page.locator(selector).first();
    await trigger.focus();
    await page.keyboard.press('Enter');
    await page.locator('#legacy-screen-image').evaluate(image => image.decode());
    assert.ok(decodeURI(await page.locator('#legacy-screen-image').getAttribute('src')).endsWith(filename));
    const geometry = await page.locator('#legacy-screen').evaluate(main => {
      const rect = main.getBoundingClientRect();
      const header = document.querySelector('.dashboard-header').getBoundingClientRect();
      const rail = document.querySelector('.dashboard-rail').getBoundingClientRect();
      return { x: rect.x, y: rect.y, right: rect.right, bottom: rect.bottom, headerBottom: header.bottom, railRight: rail.right, fit: getComputedStyle(main.querySelector('img')).objectFit };
    });
    assert.equal(geometry.x, geometry.railRight);
    assert.equal(geometry.y, geometry.headerBottom);
    assert.equal(geometry.right, 1440);
    assert.equal(geometry.bottom, 900);
    assert.equal(geometry.fit, 'contain');
    assert.equal(await page.locator('#legacy-screen-title').evaluate(heading => heading === document.activeElement), true);
    assert.equal(await page.getByRole('main').count(), 1);
    assert.equal(await page.locator('.skip-link').getAttribute('href'), '#legacy-screen');
    assert.equal(await page.locator('#legacy-screen-close').count(), 0);
    assert.deepEqual((await new AxeBuilder({ page }).include('#legacy-screen').analyze()).violations, []);
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#legacy-screen').isVisible(), false);
    assert.equal(await trigger.evaluate(button => button === document.activeElement), true);
    assert.equal(await page.title(), dashboardTitle);
  }
  await page.setViewportSize({ width: 320, height: 600 });
  await page.locator('#widget-contracts .documents-button').last().click();
  await page.locator('#legacy-screen-image').evaluate(image => image.decode());
  const mobile = await page.locator('#legacy-screen').evaluate(main => ({
    width: main.clientWidth,
    bottom: main.getBoundingClientRect().bottom,
    overflow: main.scrollWidth > main.clientWidth || main.scrollHeight > main.clientHeight,
  }));
  assert.deepEqual(mobile, { width: 264, bottom: 600, overflow: false });
  assert.equal(await page.locator('.dashboard-header').isVisible(), true);
  await page.locator('#home-link').click();
  assert.equal(await page.locator('#legacy-screen').isVisible(), false);
  await context.close();
});

test('sidebar controls return from screenshots without performing their actions', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  const controls = ['#nav-toggle', '[data-section="invoices"]', '#home-link', '[data-page="support"]', '#panel-open', '#theme-toggle', '#user-menu'];
  for (const selector of controls) {
    await page.locator('[data-legacy-screen="active-contracts"]').click();
    await page.locator(`.dashboard-rail ${selector}`).click();
    assert.equal(await page.locator('#legacy-screen').isHidden(), true, selector);
    assert.equal(await page.locator('#main-heading').evaluate(heading => heading === document.activeElement), true, selector);
    assert.equal(await page.locator('#local-nav').isHidden(), true, selector);
    assert.equal(await page.locator('#side-panel').isHidden(), true, selector);
    assert.equal(await page.locator('#cases-content').isHidden(), true, selector);
    assert.equal(await page.locator('#user-menu-popover').evaluate(popover => popover.matches(':popover-open')), false, selector);
    assert.notEqual(await page.locator('html').getAttribute('data-theme'), 'dark', selector);
  }
  await page.locator('[data-legacy-screen="active-contracts"]').click();
  await page.locator('#user-menu').focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await page.locator('#legacy-screen').isHidden(), true);
  assert.equal(await page.locator('#user-menu-popover').evaluate(popover => popover.matches(':popover-open')), false);
  await page.close();
});

test('screenshots preserve header account selection and unsaved widget edits', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  await page.locator('#manage-widgets-trigger').click();
  await page.locator('#widget-toggle-support').uncheck();
  await page.locator('[data-legacy-screen="active-contracts"]').click();
  await page.locator('#account-selector-trigger').click();
  assert.equal(await page.locator('#account-selector-dialog').isVisible(), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#legacy-screen').isVisible(), true);
  await page.locator('#home-link').click();
  assert.equal(await page.locator('#manage-widgets-panel').isVisible(), true);
  assert.equal(await page.locator('#widget-toggle-support').isChecked(), false);
  await page.locator('#manage-widgets-cancel').click();
  assert.equal(await page.locator('#widget-discard-dialog').isVisible(), true);
  await page.locator('#widget-discard-keep').click();
  await page.close();
});

test('disabled buttons remain visible and disabled on hover in both themes', async () => {
  for (const theme of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(url);
    await openShell(page);
    if (theme === 'dark') await page.getByRole('button', { name: 'Switch to dark theme' }).click();

    async function checkHover(button, hoverCursor) {
      await button.scrollIntoViewIfNeeded();
      await page.mouse.move(0, 0);
      assert.equal(await button.isDisabled(), true);
      const before = await button.evaluate(element => ({
        opacity: Number(getComputedStyle(element).opacity),
        background: getComputedStyle(element).backgroundColor,
        cursor: getComputedStyle(element).cursor,
      }));
      await button.hover();
      await page.waitForFunction(([element, opacity]) => Number(getComputedStyle(element).opacity) !== opacity, [await button.elementHandle(), before.opacity]);
      const hovered = await button.evaluate(element => ({
        opacity: Number(getComputedStyle(element).opacity),
        background: getComputedStyle(element).backgroundColor,
        cursor: getComputedStyle(element).cursor,
        hover: element.matches(':hover'),
        disabled: element.disabled,
      }));
      assert.equal(hovered.hover, true);
      assert.equal(hovered.disabled, true);
      const opacityChange = Math.abs(hovered.opacity - before.opacity);
      assert.ok(hovered.opacity > 0 && opacityChange > 0 && opacityChange <= 0.11, `${theme}: ${before.opacity} -> ${hovered.opacity}`);
      assert.equal(hovered.background, before.background);
      assert.equal(hovered.cursor, hoverCursor ?? before.cursor);
      await page.mouse.move(0, 0);
      await page.waitForFunction(([element, opacity]) => Number(getComputedStyle(element).opacity) === opacity, [await button.elementHandle(), before.opacity]);
      assert.equal(Number(await button.evaluate(element => getComputedStyle(element).opacity)), before.opacity);
    }

    await checkHover(page.locator('#support-rows button:disabled').first(), 'not-allowed');
    await page.locator('#manage-widgets-trigger').click();
    await checkHover(page.locator('.widget-order-button:disabled').first());
    await page.locator('#manage-widgets-close').click();
    await page.getByRole('link', { name: 'View all support cases' }).click();
    await checkHover(page.locator('#cases-previous'));
    await page.close();
  }
});

test('Start a new case remains visible on hover in both themes', async () => {
  for (const theme of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(url);
    await openShell(page);
    if (theme === 'dark') await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    await page.getByRole('link', { name: 'View all support cases' }).click();
    const button = page.getByRole('button', { name: 'Start a new case' });
    await page.mouse.move(0, 0);
    const before = await button.evaluate(element => ({
      background: getComputedStyle(element).backgroundColor,
      color: getComputedStyle(element).color,
      opacity: Number(getComputedStyle(element).opacity),
    }));
    await button.hover();
    await page.waitForFunction(([element, opacity]) => element.matches(':hover') && Number(getComputedStyle(element).opacity) !== opacity, [await button.elementHandle(), before.opacity], { timeout: 3000 });
    const hover = await button.evaluate(element => ({
      background: getComputedStyle(element).backgroundColor,
      color: getComputedStyle(element).color,
      opacity: Number(getComputedStyle(element).opacity),
      cursor: getComputedStyle(element).cursor,
    }));
    assert.notEqual(before.background, 'rgba(0, 0, 0, 0)', theme);
    assert.equal(hover.background, before.background, theme);
    assert.equal(hover.color, before.color, theme);
    assert.ok(hover.opacity < before.opacity && hover.opacity >= before.opacity - 0.11, `${theme}: ${before.opacity} -> ${hover.opacity}`);
    assert.equal(hover.cursor, 'not-allowed', theme);
    await page.mouse.move(0, 0);
    await page.waitForFunction(([element, opacity]) => Number(getComputedStyle(element).opacity) === opacity, [await button.elementHandle(), before.opacity]);
    await button.click();
    assert.match(await page.locator('#dashboard-status').textContent(), /Starting a new case is not available/);
    await page.close();
  }
});

test('My Cases opens from Support, filters sample cases and paginates without enabling case details', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  assert.equal(await page.locator('#support-rows button:disabled').count(), 5);
  await page.getByRole('link', { name: 'View all support cases' }).click();
  assert.equal(await page.locator('#main-content').isHidden(), true);
  assert.equal(await page.getByRole('main').count(), 1);
  assert.equal(await page.getByRole('heading', { level: 1 }).textContent(), 'My Cases');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'cases-heading');
  assert.equal(await page.title(), 'My Cases | HPE Financial Services Portal');
  assert.equal(await page.locator('.skip-link').getAttribute('href'), '#cases-content');
  assert.equal(await page.locator('.dashboard-rail [data-page="support"]').getAttribute('aria-current'), 'page');
  assert.equal(await page.locator('#cases-rows tr').count(), 10);
  assert.equal(await page.locator('#cases-summary').textContent(), 'Showing 1-10 of 10 items');
  assert.equal(await page.locator('#cases-rows a, #cases-rows button').count(), 0);
  assert.equal(await page.locator('#cases-next').isDisabled(), true);

  await page.getByRole('button', { name: 'Active', exact: true }).click();
  assert.equal(await page.locator('#cases-rows tr').count(), 8);
  assert.equal(await page.getByRole('button', { name: 'Active', exact: true }).getAttribute('aria-pressed'), 'true');
  await page.getByRole('button', { name: 'Closed', exact: true }).click();
  assert.equal(await page.locator('#cases-rows tr').count(), 2);
  assert.deepEqual(await page.locator('#cases-rows td:nth-child(4)').allTextContents(), ['Resolved', 'Closed']);
  assert.deepEqual(await page.locator('.cases-rating .sr-only').allTextContents(), ['Rated 5 out of 5', 'Not yet rated']);
  await page.getByRole('searchbox', { name: 'Search cases' }).fill('northstar');
  assert.equal(await page.locator('#cases-empty').isVisible(), true);
  assert.equal(await page.locator('#cases-summary').textContent(), 'Showing 0-0 of 0 items');
  await page.getByRole('button', { name: 'All', exact: true }).click();
  assert.equal(await page.locator('#cases-rows tr').count(), 2);
  await page.getByRole('searchbox', { name: 'Search cases' }).fill(' cs-104298 ');
  assert.equal(await page.locator('#cases-rows tr').count(), 1);
  await page.waitForFunction(() => document.querySelector('#cases-status').textContent === '1 case found. Showing 1-1 of 1 items.');
  await page.getByRole('searchbox', { name: 'Search cases' }).fill('');
  await page.getByLabel('Items per page').selectOption('5');
  assert.equal(await page.locator('#cases-rows tr').count(), 5);
  assert.equal(await page.locator('#cases-summary').textContent(), 'Showing 1-5 of 10 items');
  await page.getByRole('button', { name: 'Next cases page' }).click();
  assert.equal(await page.locator('#cases-rows th').first().textContent(), 'CS-104312');
  assert.equal(await page.locator('#cases-summary').textContent(), 'Showing 6-10 of 10 items');
  assert.equal(await page.getByRole('button', { name: 'Page 2', exact: true }).evaluate(button => button === document.activeElement), true);
  await page.getByRole('button', { name: 'Previous cases page' }).click();
  assert.equal(await page.getByRole('button', { name: 'Page 1', exact: true }).evaluate(button => button === document.activeElement), true);
  await page.getByRole('button', { name: 'Page 2', exact: true }).focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.getByRole('button', { name: 'Page 2', exact: true }).evaluate(button => button === document.activeElement), true);
  await page.getByRole('button', { name: 'Closed', exact: true }).click();
  assert.equal(await page.locator('#cases-summary').textContent(), 'Showing 1-2 of 2 items');
  await page.getByRole('button', { name: 'Start a new case' }).click();
  assert.match(await page.locator('#dashboard-status').textContent(), /Starting a new case is not available/);
  await page.close();
});

test('My Cases fits results without forcing page scrolling', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 800 }, reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  assert.ok(await page.locator('#shell').evaluate(shell => shell.getBoundingClientRect().height >= 1108));
  await page.locator('.dashboard-rail [data-page="support"]').click();
  const layout = await page.evaluate(() => ({
    pageHeight: document.documentElement.scrollHeight,
    viewportHeight: innerHeight,
    rowHeight: document.querySelector('#cases-rows tr').getBoundingClientRect().height,
    footerBottom: document.querySelector('.cases-footer').getBoundingClientRect().bottom,
  }));
  assert.equal(layout.pageHeight, layout.viewportHeight);
  assert.equal(layout.rowHeight, 42);
  assert.ok(layout.footerBottom <= layout.viewportHeight);

  await page.setViewportSize({ width: 1440, height: 600 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight));
  await page.getByRole('button', { name: 'Closed', exact: true }).click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollHeight), 600);
  await page.locator('.dashboard-rail [data-page="home"]').click();
  assert.ok(await page.locator('#shell').evaluate(shell => shell.getBoundingClientRect().height >= 1108));
  await page.close();
});

test('My Cases sorts filtered data before pagination and keeps sort focus', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  await page.locator('.dashboard-rail [data-page="support"]').click();

  const sortedHeader = () => page.locator('.cases-table thead th[aria-sort]');
  const rowNumbers = () => page.locator('#cases-rows th').allTextContents();
  assert.equal(await sortedHeader().textContent(), 'Last updated');
  assert.equal(await sortedHeader().getAttribute('aria-sort'), 'descending');
  await page.getByLabel('Items per page').selectOption('5');
  await page.getByRole('button', { name: 'Next cases page' }).click();
  const created = page.getByRole('button', { name: 'Created on', exact: true });
  await created.focus();
  await page.keyboard.press('Enter');
  assert.equal(await created.evaluate(button => button === document.activeElement), true);
  assert.equal(await sortedHeader().getAttribute('aria-sort'), 'ascending');
  assert.equal(await page.locator('.cases-table th[aria-sort]').count(), 1);
  assert.equal((await rowNumbers())[0], 'CS-104325');
  assert.equal(await page.locator('#cases-summary').textContent(), 'Showing 1-5 of 10 items');
  assert.match(await page.locator('#cases-status').textContent(), /Sorted by Created on, ascending/);
  await page.keyboard.press('Space');
  assert.equal(await sortedHeader().getAttribute('aria-sort'), 'descending');
  assert.equal((await rowNumbers())[0], 'CS-104298');

  await page.getByRole('button', { name: 'Case number', exact: true }).click();
  assert.deepEqual(await rowNumbers(), ['CS-104298', 'CS-104301', 'CS-104303', 'CS-104305', 'CS-104309']);
  await page.getByRole('button', { name: 'Closed', exact: true }).click();
  assert.deepEqual(await rowNumbers(), ['CS-104322', 'CS-104325']);
  await page.getByRole('button', { name: 'Rate', exact: true }).click();
  assert.deepEqual(await rowNumbers(), ['CS-104322', 'CS-104325']);
  await page.getByRole('button', { name: 'Rate', exact: true }).click();
  assert.deepEqual(await rowNumbers(), ['CS-104322', 'CS-104325']);
  await page.getByRole('searchbox', { name: 'Search cases' }).fill('export');
  assert.deepEqual(await rowNumbers(), ['CS-104325']);
  assert.equal(await sortedHeader().textContent(), 'Rate');
  await page.getByRole('searchbox', { name: 'Search cases' }).fill('');
  await page.getByRole('button', { name: 'All', exact: true }).click();
  await page.getByLabel('Items per page').selectOption('20');
  for (const [heading, first] of [['Case title', 'CS-104325'], ['Account', 'CS-104298'], ['Status', 'CS-104325']]) {
    await page.getByRole('button', { name: heading, exact: true }).click();
    assert.equal((await rowNumbers())[0], first, heading);
  }
  await page.close();
});

test('My Cases navigation preserves dashboard selection and protects unsaved widget changes', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  await page.locator('#account-selector-trigger').click();
  await page.locator('#clear-account-selection').click();
  await page.locator('#account-search').fill('561957916');
  await page.locator('#account-checkbox-561957916').check();
  await page.locator('#apply-account-selection').click();
  await page.getByRole('link', { name: 'View all support cases' }).click();
  await page.locator('.skip-link').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'cases-content');
  await page.locator('.dashboard-rail [data-page="home"]').click();
  assert.equal(await page.locator('#active-contracts-value').textContent(), '16');
  assert.equal(await page.locator('#support-rows tr:visible').count(), 5);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main-heading');
  await page.goBack();
  assert.equal(await page.locator('#cases-content').isVisible(), true);
  await page.goForward();
  assert.equal(await page.locator('#main-content').isVisible(), true);

  await page.locator('#manage-widgets-trigger').click();
  await page.locator('#widget-toggle-invoicing').uncheck();
  await page.locator('.dashboard-rail [data-page="support"]').click();
  assert.equal(await page.locator('#widget-discard-dialog').isVisible(), true);
  assert.equal(await page.locator('#cases-content').isHidden(), true);
  await page.locator('#widget-discard-keep').click();
  assert.equal(await page.locator('#widget-toggle-invoicing').isChecked(), false);
  await page.locator('.dashboard-rail [data-page="support"]').click();
  await page.locator('#widget-discard-confirm').click();
  assert.equal(await page.locator('#cases-content').isVisible(), true);
  assert.equal(await page.locator('#manage-widgets-panel').isVisible(), false);
  await page.getByRole('link', { name: 'HPE Financial Services dashboard' }).click();
  assert.equal(await page.locator('#widget-invoicing').isVisible(), true);
  assert.equal(await page.locator('#active-contracts-value').textContent(), '16');

  await page.locator('#manage-widgets-trigger').click();
  await page.locator('#widget-toggle-invoicing').uncheck();
  await page.goBack();
  assert.equal(await page.locator('#widget-discard-dialog').isVisible(), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.evaluate(() => location.hash), '#home');
  assert.equal(await page.locator('#main-content').isVisible(), true);
  assert.equal(await page.locator('#widget-toggle-invoicing').isChecked(), false);
  await page.locator('.dashboard-rail [data-page="support"]').click();
  await page.locator('#widget-discard-confirm').click();
  await page.getByRole('link', { name: 'HPE Financial Services dashboard' }).click();
  await page.locator('#manage-widgets-trigger').click();
  await page.locator('#widget-toggle-invoicing').uncheck();
  await page.goBack();
  assert.equal(await page.locator('#widget-discard-dialog').isVisible(), true);
  const historyLength = await page.evaluate(() => history.length);
  await page.locator('#widget-discard-confirm').click();
  assert.equal(await page.locator('#cases-content').isVisible(), true);
  assert.equal(await page.evaluate(() => location.hash), '#support');
  assert.equal(await page.evaluate(() => history.length), historyLength);
  await page.close();
});

test('My Cases is accessible in both themes and scrolls only its table at narrow widths', async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(url);
  await openShell(page);
  await page.locator('.dashboard-rail [data-page="support"]').click();
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    assert.deepEqual((await new AxeBuilder({ page }).analyze()).violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], theme);
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 960 });
      const geometry = await page.evaluate(async () => {
        await document.fonts.ready;
        const table = document.querySelector('.cases-table-scroll');
        return {
          viewport: document.documentElement.clientWidth,
          body: document.documentElement.scrollWidth,
          tableScrollable: table.scrollWidth > table.clientWidth,
          assets: [...document.querySelectorAll('#cases-content img')].map(image => ({
            path: new URL(image.src).pathname,
            decoded: image.complete && image.naturalWidth > 0,
            width: image.getBoundingClientRect().width,
            height: image.getBoundingClientRect().height,
          })),
        };
      });
      assert.equal(geometry.body, geometry.viewport, `${theme}, ${width}px body reflow`);
      if (width === 320) {
        assert.equal(geometry.tableScrollable, true);
        await page.locator('.cases-table-scroll').focus();
        await page.keyboard.press('ArrowRight');
        await page.waitForFunction(() => document.querySelector('.cases-table-scroll').scrollLeft > 0);
      }
      assert.equal(geometry.assets.length, 5);
      for (const asset of geometry.assets) {
        const size = /previous|next/.test(asset.path) ? 14 : 16;
        assert.deepEqual({ decoded: asset.decoded, width: asset.width, height: asset.height }, { decoded: true, width: size, height: size }, asset.path);
      }
    }
    await page.setViewportSize({ width: 1440, height: 960 });
    const clippedCells = await page.locator('.cases-table').evaluate(table => {
      const cells = [...table.querySelectorAll('th, td')];
      cells.forEach(cell => {
        const style = getComputedStyle(cell);
        cell.style.fontSize = `${parseFloat(style.fontSize) * 2}px`;
        cell.style.lineHeight = `${parseFloat(style.lineHeight) * 2}px`;
      });
      const clipped = cells.filter(cell => cell.scrollWidth > cell.clientWidth || cell.scrollHeight > cell.clientHeight).map(cell => cell.textContent);
      cells.forEach(cell => { cell.style.removeProperty('font-size'); cell.style.removeProperty('line-height'); });
      return clipped;
    });
    assert.deepEqual(clippedCells, [], `${theme}, 200% table text remains readable`);
  }
  await context.close();
});

test('end-of-lease Purchase opens its screenshot and restores the agreement action trigger', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  await page.locator('#widget-leasing [data-legacy-screen="purchase-requests"]').click();
  await page.locator('#legacy-screen-image').evaluate(image => image.decode());
  await page.keyboard.press('Escape');
  const trigger = page.locator('#lease-rows .row-action').first();
  await trigger.click();
  await page.keyboard.press('Tab');
  assert.equal(await page.getByRole('button', { name: 'Purchase', exact: true }).evaluate(button => button === document.activeElement), true);
  await page.keyboard.press('Enter');
  await page.locator('#legacy-screen-image').evaluate(image => image.decode());
  assert.equal(await page.locator('#legacy-screen-title').textContent(), 'Purchase');
  assert.ok(decodeURI(await page.locator('#legacy-screen-image').getAttribute('src')).endsWith('/Widget Upcoming end of lease purchase.png'));
  assert.equal(await page.locator('#legacy-screen-image').isVisible(), true);
  assert.equal(await page.locator('#legacy-screen-error').isHidden(), true);
  assert.equal(await page.locator('#legacy-screen-title').evaluate(heading => heading === document.activeElement), true);
  await page.keyboard.press('Escape');
  assert.equal(await trigger.evaluate(button => button === document.activeElement), true);
  assert.equal(await page.locator('#lease-actions-popover').evaluate(popover => popover.matches(':popover-open')), false);
  await trigger.click();
  await page.keyboard.press('Tab');
  assert.equal(await page.getByRole('button', { name: 'Purchase', exact: true }).evaluate(button => button === document.activeElement), true);
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#lease-actions-popover').evaluate(popover => popover.matches(':popover-open')), false);
  assert.equal(await trigger.evaluate(button => button === document.activeElement), true);
  await page.locator('#widget-leasing [data-legacy-screen="purchase-details"]').click();
  await page.locator('#legacy-screen-image').evaluate(image => image.decode());
  assert.equal(await page.locator('#legacy-screen-image').isVisible(), true);
  assert.equal(await page.locator('#legacy-screen-error').isHidden(), true);
  await page.close();
});

test('missing legacy images expose an error and permit returning via the sidebar', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.route('**/assets/legacy/**', route => route.fulfill({ status: 404, body: 'Not found' }));
  await page.goto(url);
  await openShell(page);
  await page.getByRole('button', { name: '1 Purchase request', exact: true }).click();
  await page.locator('#legacy-screen-error').waitFor({ state: 'visible' });
  assert.match(await page.getByRole('alert').textContent(), /could not be loaded/);
  assert.equal(await page.locator('#legacy-screen-image').isVisible(), false);
  await page.locator('#home-link').click();
  assert.equal(await page.locator('#main-heading').evaluate(heading => heading === document.activeElement), true);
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
  assert.deepEqual(result.video, { paused: false, muted: true, loop: true, playsInline: true, autoplay: true, width: 744, height: 688, source: '/assets/hpefs-login-video.mp4' });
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
  await page.setViewportSize({ width: 2560, height: 1080 });
  assert.deepEqual(await page.evaluate(() => {
    const box = selector => {
      const { x, width } = document.querySelector(selector).getBoundingClientRect();
      return { x, width };
    };
    return { header: box('.login-header'), main: box('.login-main'), visual: box('.login-visual') };
  }), { header: { x: 512, width: 1536 }, main: { x: 512, width: 1536 }, visual: { x: 512, width: 744 } });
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
        brandLeft: rect('.login-brand').left,
        visualLeft: visual.left,
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: document.documentElement.clientWidth,
      };
    });
    assert.equal(layout.copyFits, true, JSON.stringify(viewport));
    assert.equal(layout.headingFits, true, JSON.stringify(viewport));
    assert.equal(layout.footerAfterContent, true, JSON.stringify(viewport));
    assert.equal(layout.videoFits, true, JSON.stringify(viewport));
    assert.equal(layout.brandLeft, layout.visualLeft, JSON.stringify(viewport));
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

test('demo sign-in opens the workspace and the active rail badge is gray and accessible', async () => {
  const page = await browser.newPage({ reducedMotion: 'no-preference' });
  await page.goto(url);
  await page.waitForFunction(() => !document.querySelector('#login-video').paused, null, { timeout: 10000 });
  await page.getByRole('button', { name: 'Register' }).click();
  assert.equal(await page.locator('#login-notice').textContent(), 'Registration is not available in this static prototype.');
  await signIn(page);
  assert.equal(await page.locator('#login-view').isHidden(), true);
  assert.equal(await page.locator('#shell').isVisible(), true);
  assert.equal(await page.locator('#login-video').evaluate(video => video.paused), true);
  assert.equal(await page.title(), 'Dashboard | HPE Financial Services Portal');
  assert.equal(await page.locator('.skip-link').getAttribute('href'), '#main-content');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main-heading');
  assert.equal(await page.locator('#home-link').getAttribute('aria-current'), 'page');
  assert.equal(await page.locator('#home-link').evaluate(link => link.classList.contains('is-active')), true);
  assert.equal(await page.locator('.dashboard-rail [aria-current]').count(), 1);
  const titleStyles = await page.evaluate(() => [...document.querySelectorAll('#shell h1, #shell h2, #shell h3, #shell .brand, #shell .eyebrow, #shell .nav-label, .login-tagline')].map(element => ({
    family: getComputedStyle(element).fontFamily,
    weight: getComputedStyle(element).fontWeight,
  })));
  assert.ok(titleStyles.every(style => style.family.startsWith('"HPE Graphik", Arial, sans-serif') && style.weight === '500'));
  const menu = page.getByRole('button', { name: 'Contracts and documents, 2 notifications' });
  const active = page.locator('#home-link');
  assert.equal(await menu.getAttribute('aria-current'), null);
  await menu.click();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#home-link')).backgroundColor === 'rgba(0, 0, 0, 0.04)');
  const menuState = await menu.evaluate(button => ({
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
  const activeStyle = await active.evaluate(button => ({
    background: getComputedStyle(button).backgroundColor,
    shadow: getComputedStyle(button).boxShadow,
    current: button.getAttribute('aria-current')
  }));
  assert.equal(activeStyle.background, 'rgba(0, 0, 0, 0.04)');
  assert.match(activeStyle.shadow, /2px.*inset/);
  assert.equal(activeStyle.current, 'page');
  assert.equal(menuState.current, null);
  assert.equal(menuState.expanded, 'true');
  assert.equal(menuState.badge, '2');
  assert.equal(menuState.badgeHiddenFromAT, 'true');
  assert.deepEqual(menuState.badgeBox, { x: 28, y: -2, width: 18, height: 18 });
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.waitForFunction(() => getComputedStyle(document.querySelector('#home-link')).backgroundColor === 'rgba(255, 255, 255, 0.06)');
  await page.waitForFunction(() => [...document.querySelectorAll('[data-theme-asset]')].every(image => image.complete && image.naturalWidth > 0));
  assert.equal(await active.evaluate(button => getComputedStyle(button).backgroundColor), 'rgba(255, 255, 255, 0.06)');
  assert.equal(await page.locator('#theme-toggle').getAttribute('aria-pressed'), 'true');
  assert.match(await page.locator('[data-theme-asset="logo"]').getAttribute('src'), /assets\/dashboard\/dark\/hpe-logo\.svg$/);
  assert.match(await page.locator('#lease-rows .row-action img').first().getAttribute('src'), /assets\/dashboard\/widgets\/more-vertical\.svg$/);
  assert.match(await page.locator('#invoice-rows [data-theme-asset="download"]').first().getAttribute('src'), /assets\/dashboard\/dark\/kpi-icon-secondary\.svg$/);
  await page.close();
});

test('Figma surface colors distinguish the dark flyout from page content without changing light mode', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await page.locator('#theme-toggle').click();
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    }
    const expected = theme === 'dark'
      ? { rail: 'rgb(54, 58, 70)', flyout: 'rgb(41, 45, 58)', main: 'rgb(29, 31, 39)', card: 'rgb(41, 45, 58)' }
      : { rail: 'rgb(237, 237, 237)', flyout: 'rgb(247, 247, 247)', main: 'rgb(255, 255, 255)', card: 'rgb(247, 247, 247)' };
    for (const width of [1920, 320]) {
      await page.setViewportSize({ width, height: 900 });
      await page.locator('.dashboard-rail [data-section="invoices"]').click();
      const surfaces = await page.evaluate(() => {
        const color = selector => getComputedStyle(document.querySelector(selector)).backgroundColor;
        return {
          rail: color('.dashboard-rail'), flyout: color('#local-nav'),
          main: color('.app-frame'), header: color('.dashboard-header'),
          cards: [...document.querySelectorAll('.kpi-card, .workspace-card')].map(card => getComputedStyle(card).backgroundColor),
        };
      });
      assert.deepEqual(surfaces, {
        rail: expected.rail, flyout: expected.flyout, main: expected.main,
        header: expected.main, cards: Array(9).fill(expected.card),
      }, `${theme}, ${width}px dashboard`);
      await page.locator('.dashboard-rail [data-page="support"]').click();
      await page.locator('.dashboard-rail [data-section="invoices"]').click();
      assert.equal(await page.locator('#cases-content').evaluate(main => getComputedStyle(main).backgroundColor), expected.main);
      assert.equal(await page.locator('#local-nav').evaluate(nav => getComputedStyle(nav).backgroundColor), expected.flyout);
      await page.locator('.dashboard-rail [data-page="home"]').click();
    }
  }
  await page.close();
});

test('full page layout fills the app frame with responsive gutters and fluid grids', async () => {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  await page.goto(url);
  await openShell(page);

  for (const [width, padding, columns] of [[320, 12, 1], [576, 12, 1], [577, 24, 1], [1080, 24, 2], [1081, 48, 2], [1280, 48, 2], [1920, 48, 4], [2560, 48, 4]]) {
    await page.setViewportSize({ width, height: 960 });
    const layout = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const frame = box('.app-frame');
      const header = box('.dashboard-header');
      const content = box('.dashboard-content');
      const brand = box('.dashboard-brand');
      const heading = box('#main-heading');
      const kpi = document.querySelector('.kpi-grid');
      const widgets = document.querySelector('.workspace-grid');
      return {
        frame: { x: frame.x, width: frame.width },
        header: { x: header.x, width: header.width },
        content: { x: content.x, width: content.width },
        brandLeft: brand.left,
        headingLeft: heading.left,
        kpiColumns: getComputedStyle(kpi).gridTemplateColumns.split(' ').length,
        widgetColumns: getComputedStyle(widgets).gridTemplateColumns.split(' ').length,
        pageWidth: document.documentElement.scrollWidth,
        viewportWidth: document.documentElement.clientWidth,
      };
    });
    assert.deepEqual(layout.header, layout.frame, `header at ${width}`);
    assert.deepEqual(layout.content, layout.frame, `content at ${width}`);
    assert.equal(layout.brandLeft, layout.frame.x + padding, `header padding at ${width}`);
    assert.equal(layout.headingLeft, layout.frame.x + padding, `content padding at ${width}`);
    assert.equal(layout.kpiColumns, columns, `KPI columns at ${width}`);
    assert.equal(layout.widgetColumns, Math.min(columns, 2), `widget columns at ${width}`);
    assert.ok(layout.pageWidth <= layout.viewportWidth, `overflow at ${width}`);
    const lease = await page.locator('#lease-rows tr').first().evaluate(row => {
      const status = row.querySelector('.contract-status').getBoundingClientRect();
      const maturity = row.querySelector('time').getBoundingClientRect();
      return status.right <= maturity.left || maturity.right <= status.left || status.bottom <= maturity.top || maturity.bottom <= status.top;
    });
    assert.ok(lease, `lease status and maturity must not overlap at ${width}`);
  }

  await page.setViewportSize({ width: 1920, height: 960 });
  const frameWidth = await page.locator('.app-frame').evaluate(element => element.getBoundingClientRect().width);
  await page.locator('#manage-widgets-trigger').click();
  await page.waitForFunction(() => !document.querySelector('#manage-widgets-panel').inert);
  const pushed = await page.evaluate(() => {
    const frame = document.querySelector('.app-frame').getBoundingClientRect();
    const header = document.querySelector('.dashboard-header').getBoundingClientRect();
    const content = document.querySelector('.dashboard-content').getBoundingClientRect();
    const panel = document.querySelector('#manage-widgets-panel').getBoundingClientRect();
    return { frameWidth: frame.width, headerWidth: header.width, contentWidth: content.width, frameRight: frame.right, panelLeft: panel.left };
  });
  assert.ok(pushed.frameWidth < frameWidth);
  assert.equal(pushed.headerWidth, pushed.frameWidth);
  assert.equal(pushed.contentWidth, pushed.frameWidth);
  assert.ok(pushed.frameRight < pushed.panelLeft);
  await page.close();
});

test('panel content and app frame move together in both directions', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  await page.goto(url);
  await openShell(page);

  for (const [trigger, panel, content] of [
    ['#nav-toggle', '#local-nav', '.local-header'],
    ['#manage-widgets-trigger', '#manage-widgets-panel', '.widget-manager__header'],
  ]) {
    const sampleMidpoint = async () => page.evaluate(async ({ panel, content }) => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const shell = document.querySelector('#shell');
      const element = document.querySelector(panel);
      const animations = [
        shell.getAnimations().find(animation => animation.transitionProperty === 'grid-template-columns'),
        element.getAnimations().find(animation => animation.transitionProperty === 'translate'),
      ];
      if (animations.some(animation => !animation)) throw new Error('Expected simultaneous grid and panel transitions');
      for (const animation of animations) {
        animation.pause();
        animation.currentTime = 225;
      }
      const frame = document.querySelector('.app-frame').getBoundingClientRect();
      const box = element.getBoundingClientRect();
      const child = element.querySelector(content).getBoundingClientRect();
      return { frameLeft: frame.left, frameRight: frame.right, left: box.left, right: box.right, width: box.width, contentOffset: child.left - box.left };
    }, { panel, content });
    const finish = () => page.evaluate(() => document.getAnimations().forEach(animation => animation.finish()));
    const click = () => page.locator(trigger).evaluate(element => { element.focus(); element.click(); });
    await click();
    const opening = await sampleMidpoint();
    await finish();
    await page.waitForFunction(selector => !document.querySelector(selector).inert, panel);
    await click();
    const closing = await sampleMidpoint();
    assert.ok(Math.abs(opening.width - closing.width) < 1, panel);
    assert.ok(Math.abs(opening.contentOffset - closing.contentOffset) < 1, panel);
    if (panel === '#local-nav') {
      assert.ok(opening.frameLeft > 56 && opening.frameLeft < 320);
      assert.ok(Math.abs(opening.right - opening.frameLeft) < 1);
      assert.ok(Math.abs(closing.right - closing.frameLeft) < 1);
    } else {
      assert.ok(opening.frameRight > 1044 && opening.frameRight < 1440);
      assert.ok(opening.left >= opening.frameRight && opening.left - opening.frameRight <= 12);
      assert.ok(closing.left >= closing.frameRight && closing.left - closing.frameRight <= 12);
    }
    await finish();
    await page.locator(panel).waitFor({ state: 'hidden' });
  }
  await page.close();
});

test('KPI rows balance visible cards based on available frame width', async () => {
  const page = await browser.newPage({ viewport: { width: 1920, height: 960 }, reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);

  for (const panelOpen of [false, true]) {
    if (panelOpen) await page.locator('#manage-widgets-trigger').click();
    for (const width of [320, 1280, 1338, 1450, 1600, 1735, 1736, 1920, 2560]) {
      await page.setViewportSize({ width, height: 960 });
      for (const count of [1, 2, 3, 4]) {
        await page.locator('.kpi-card').evaluateAll((cards, visible) => cards.forEach((card, index) => {
          card.hidden = index >= visible;
        }), count);
        const layout = await page.locator('.kpi-grid').evaluate(grid => {
          const rect = grid.getBoundingClientRect();
          const cards = [...grid.querySelectorAll('.kpi-card:not([hidden])')].map(card => {
            const box = card.getBoundingClientRect();
            return { left: box.left, right: box.right, top: box.top, width: box.width };
          });
          return { width: rect.width, left: rect.left, right: rect.right, columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length, cards, overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth };
        });
        const available = layout.width;
        const expectedColumns = count === 4 && available >= 1584 ? 4
          : count === 3 && available >= 1184 ? 3
            : count >= 2 && available >= 784 ? 2 : 1;
        const label = `${count} KPIs at ${width}px, panel ${panelOpen ? 'open' : 'closed'}`;
        assert.equal(layout.columns, expectedColumns, label);
        assert.equal(layout.overflow, false, label);
        const firstRowCount = layout.cards.filter(card => card.top === layout.cards[0].top).length;
        assert.equal(firstRowCount, Math.min(expectedColumns, count), label);
        if (count === 3 && expectedColumns === 2) {
          assert.ok(Math.abs(layout.cards[2].left - layout.left) < 1, label);
          assert.ok(Math.abs(layout.cards[2].right - layout.right) < 1, label);
        }
      }
    }
  }
  await page.setViewportSize({ width: 1920, height: 960 });
  await page.locator('.kpi-card').evaluateAll(cards => cards.forEach((card, index) => {
    card.hidden = index === 1;
  }));
  assert.equal(await page.locator('.kpi-grid').evaluate(grid => getComputedStyle(grid).gridTemplateColumns.split(' ').length), 3);
  await page.close();
});

test('a lone last visible widget fills its row after visibility and ordering changes', async () => {
  const page = await browser.newPage({ viewport: { width: 1920, height: 960 }, reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);

  const assertRows = async expectedCount => {
    const layout = await page.locator('.workspace-grid').evaluate(grid => {
      const bounds = grid.getBoundingClientRect();
      const cards = [...grid.querySelectorAll('.workspace-card:not([hidden])')].map(card => {
        const box = card.getBoundingClientRect();
        return { left: box.left, right: box.right, top: box.top };
      });
      return { left: bounds.left, right: bounds.right, columns: getComputedStyle(grid).gridTemplateColumns.split(' ').length, cards };
    });
    assert.equal(layout.cards.length, expectedCount);
    if (layout.columns === 1 || expectedCount % 2 === 1) {
      const last = layout.cards.at(-1);
      assert.ok(Math.abs(last.left - layout.left) < 1);
      assert.ok(Math.abs(last.right - layout.right) < 1);
    } else {
      assert.equal(layout.cards.at(-1).top, layout.cards.at(-2).top);
      assert.ok(layout.cards.at(-1).left > layout.left);
    }
  };
  for (const width of [320, 1280, 1338, 1450, 1600, 1735, 1736, 1920, 2560]) {
    await page.setViewportSize({ width, height: 960 });
    await assertRows(5);
  }
  await page.setViewportSize({ width: 1920, height: 960 });
  await page.locator('#manage-widgets-trigger').click();
  for (const width of [320, 1280, 1338, 1450, 1600, 1735, 1736, 1920, 2560]) {
    await page.setViewportSize({ width, height: 960 });
    await assertRows(5);
  }
  await page.setViewportSize({ width: 1920, height: 960 });
  await page.locator('#widget-toggle-invoicing').uncheck();
  await assertRows(4);
  await page.locator('#widget-toggle-leasing').uncheck();
  await assertRows(3);
  await page.locator('#widget-manager-list [data-widget-id="support"] [data-widget-move="up"]').click();
  await assertRows(3);
  await page.close();
});

test('submenu and widget manager animate in and out without trapping focus', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' });
  await page.goto(url);
  await openShell(page);

  const nav = page.locator('#local-nav');
  const navTrigger = page.locator('#nav-toggle');
  const manager = page.locator('#manage-widgets-panel');
  const managerTrigger = page.locator('#manage-widgets-trigger');
  const clickFocused = locator => locator.evaluate(element => { element.focus(); element.click(); });
  const waitForTranslate = async locator => page.waitForFunction(element =>
    element.getAnimations().some(animation => animation.transitionProperty === 'translate'), await locator.elementHandle());
  const transition = locator => locator.evaluate(element => ({
    property: getComputedStyle(element).transitionProperty,
    duration: getComputedStyle(element).transitionDuration,
    translate: getComputedStyle(element).translate,
  }));

  await clickFocused(navTrigger);
  await waitForTranslate(nav);
  const opening = await transition(nav);
  assert.equal(opening.property, 'visibility, translate, border-radius');
  assert.equal(opening.duration, '0s, 0.45s, 0.1s');
  assert.notEqual(opening.translate, 'none');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'nav-toggle');
  await page.waitForFunction(() => document.activeElement.textContent === 'View contracts');
  await clickFocused(navTrigger);
  assert.equal(await nav.getAttribute('inert'), '');
  assert.equal(await navTrigger.getAttribute('aria-expanded'), 'false');
  assert.equal(await nav.isVisible(), true);
  await waitForTranslate(nav);
  await nav.waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'nav-toggle');

  await clickFocused(navTrigger);
  await waitForTranslate(nav);
  await page.keyboard.press('Escape');
  assert.equal(await navTrigger.getAttribute('aria-expanded'), 'false');
  await nav.waitFor({ state: 'hidden' });

  await clickFocused(managerTrigger);
  await waitForTranslate(manager);
  assert.equal((await transition(manager)).duration, '0s, 0.45s, 0.1s');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'manage-widgets-trigger');
  await page.waitForFunction(() => document.activeElement.id === 'manage-widgets-title');
  await clickFocused(managerTrigger);
  assert.equal(await manager.getAttribute('inert'), '');
  await waitForTranslate(manager);
  await clickFocused(managerTrigger);
  assert.equal(await managerTrigger.getAttribute('aria-expanded'), 'true');
  await page.waitForFunction(() => document.activeElement.id === 'manage-widgets-title');
  assert.equal(await manager.getAttribute('inert'), null);
  assert.equal(await manager.isVisible(), true);
  await clickFocused(managerTrigger);
  await manager.waitFor({ state: 'hidden' });
  await clickFocused(managerTrigger);
  await waitForTranslate(manager);
  await page.keyboard.press('Escape');
  assert.equal(await managerTrigger.getAttribute('aria-expanded'), 'false');
  await manager.waitFor({ state: 'hidden' });
  await page.close();

  const reduced = await browser.newPage({ reducedMotion: 'reduce' });
  await reduced.goto(url);
  await openShell(reduced);
  await clickFocused(reduced.locator('#manage-widgets-trigger'));
  assert.equal(await reduced.evaluate(() => document.activeElement.id), 'manage-widgets-title');
  await clickFocused(reduced.locator('#manage-widgets-trigger'));
  assert.equal(await reduced.locator('#manage-widgets-panel').isHidden(), true);
  await clickFocused(reduced.locator('#nav-toggle'));
  assert.equal(await reduced.evaluate(() => document.activeElement.textContent), 'View contracts');
  await clickFocused(reduced.locator('#nav-toggle'));
  assert.equal(await reduced.locator('#local-nav').isHidden(), true);
  await reduced.close();
});

test('menu flyouts select destinations, dismiss with Escape and isolate mobile content', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await openShell(page);
  await page.getByRole('button', { name: 'Open navigation panel' }).click();
  await page.waitForFunction(() => document.activeElement.textContent === 'View contracts');
  assert.equal(await page.locator('#local-nav').isVisible(), true);
  assert.equal(await page.getByRole('heading', { name: 'Contracts & documents' }).isVisible(), true);
  assert.equal(await page.getByRole('link', { name: 'View contracts' }).isVisible(), true);
  assert.equal(await page.getByRole('link', { name: 'View documents' }).getAttribute('aria-current'), null);
  assert.equal(await page.getByRole('link', { name: 'Sign documents, 2 notifications' }).isVisible(), true);
  await page.waitForFunction(() => document.activeElement.textContent === 'View contracts');
  await page.locator('#nav-toggle').click();
  await page.locator('#local-nav').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement.id), 'nav-toggle');
  await page.locator('[data-section="contracts-documents"]').click();
  await page.keyboard.press('Escape');
  await page.locator('#local-nav').waitFor({ state: 'hidden' });
  assert.equal(await page.evaluate(() => document.activeElement.dataset.section), 'contracts-documents');
  await page.locator('[data-section="invoices"]').click();
  assert.equal(await page.locator('#local-nav').getByRole('heading', { name: 'Invoices', exact: true }).isVisible(), true);
  assert.equal(await page.getByRole('link', { name: 'Open invoices' }).isVisible(), true);
  await page.getByRole('link', { name: 'Invoice management' }).click();
  await page.locator('#local-nav').waitFor({ state: 'hidden' });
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
  await page.locator('#local-nav').waitFor({ state: 'hidden' });
  assert.equal(await page.locator('.app-frame').evaluate(frame => frame.inert), false);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'main-content');
  assert.equal(await page.locator('#dashboard-search-input').count(), 0);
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
  await page.getByRole('link', { name: 'View documents' }).click();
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
    await signIn(page);
    assert.equal(
      await page.locator('#shell').evaluate(shell => getComputedStyle(shell).animationName),
      reducedMotion === 'reduce' ? 'none' : 'shell-fade-in',
    );
    await page.close();
  }
});

test('Financial Services branding and expired-first lease order persist across account selection', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.goto(url);
  assert.equal(await page.locator('.login-brand-name').textContent(), 'Financial Services');
  await openShell(page);
  assert.equal(await page.locator('.dashboard-brand span').textContent(), 'Financial Services');
  const statuses = () => page.locator('#lease-rows tr:visible .contract-status').allTextContents();
  assert.deepEqual(await statuses(), ['Expired', 'Expired', 'Expiring soon', 'Expiring soon', 'Expiring soon']);
  await page.locator('#account-selector-trigger').click();
  await page.locator('#clear-account-selection').click();
  await page.locator('#account-search').fill('KST Data');
  await page.locator('#account-checkbox-561957912').check();
  await page.locator('#account-checkbox-561957914').check();
  await page.locator('#apply-account-selection').click();
  assert.deepEqual(await statuses(), ['Expired', 'Expiring soon']);
  assert.equal(await page.locator('#lease-summary').textContent(), 'Expired first | Showing 2 of 78 agreements');
  await page.close();
});

test('account selection updates metrics and composes with invoice search', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await openShell(page);
  const values = () => page.locator('.kpi-value').allTextContents();
  const widgetRows = () => Promise.all(
    ['lease-rows', 'invoice-rows', 'support-rows', 'request-rows', 'contract-document-rows']
      .map(id => page.locator(`#${id} tr:visible`).count()),
  );
  assert.deepEqual(await values(), ['184', '16', '7', 'USD 42,680.00']);
  assert.deepEqual(await widgetRows(), [5, 4, 5, 5, 5]);
  assert.deepEqual(await page.locator('.request-totals > *').allTextContents(), ['Purchase (1)', 'Extension (2)', 'Collection (2)']);
  assert.equal(await page.locator('#invoice-summary').textContent(), 'Ordered by due date | Showing 4 of 4 invoices');
  assert.deepEqual(await page.locator('#invoice-rows td:first-child > span').allTextContents(), ['CT-2026-0184', 'CT-2026-0156', 'CT-2026-0185', 'CT-2026-0168']);

  const trigger = page.locator('#account-selector-trigger');
  await trigger.click();
  await page.locator('#clear-account-selection').click();
  await page.locator('#account-search').fill('KST Data');
  await page.locator('#account-checkbox-561957912').check();
  await page.locator('#account-checkbox-561957913').check();
  assert.deepEqual(await values(), ['184', '16', '7', 'USD 42,680.00']);
  assert.deepEqual(await widgetRows(), [5, 4, 5, 5, 5]);
  await page.locator('#apply-account-selection').click();
  assert.deepEqual(await values(), ['88', '7', '3', 'USD 31,120.00']);
  assert.equal(await page.locator('#lease-rows tr:visible').count(), 2);
  assert.equal(await page.locator('#invoice-rows tr:visible').count(), 2);
  assert.equal(await page.locator('#invoice-summary').textContent(), 'Ordered by due date | Showing 2 of 2 invoices');
  assert.deepEqual(await widgetRows(), [2, 2, 5, 2, 2]);
  assert.deepEqual(await page.locator('.request-totals > *').allTextContents(), ['Purchase (0)', 'Extension (1)', 'Collection (1)']);
  assert.match(await page.locator('#support-summary').textContent(), /Showing 5 of 5 recent cases for your contacts/);
  assert.match(await page.locator('#request-summary').textContent(), /Showing 2 of 2 requests/);
  assert.match(await page.locator('#contracts-summary').textContent(), /Showing 2 of 88 agreements/);
  assert.equal(await page.locator('#lease-summary').textContent(), 'Expired first | Showing 2 of 88 agreements');
  await page.waitForFunction(() => document.querySelector('#account-notification-announcement').textContent.includes('Dashboard figures and records updated.'));
  await page.locator('#account-notification-close').click();
  assert.equal(await page.evaluate(() => document.activeElement.id), 'account-selector-trigger');

  await page.locator('#invoice-search').fill('261003');
  assert.equal(await page.locator('#invoice-rows tr:visible').count(), 1);
  assert.equal(await page.locator('#invoice-summary').textContent(), 'Ordered by due date | Showing 1 of 2 invoices');
  assert.deepEqual(await widgetRows(), [2, 1, 5, 2, 2]);
  await page.locator('#invoice-search').fill('');
  await page.locator('#invoice-search').fill('CT-2026-0156');
  assert.equal(await page.locator('#invoice-rows tr:visible').count(), 1);
  await page.locator('#invoice-search').fill('');

  await trigger.click();
  await page.locator('#clear-account-selection').click();
  await page.locator('#apply-account-selection').click();
  assert.deepEqual(await values(), ['0', '0', '0', 'USD 0.00']);
  assert.equal(await page.locator('#lease-rows tr:visible').count(), 0);
  assert.equal(await page.locator('#invoice-empty').isVisible(), true);
  assert.equal(await page.locator('#invoice-summary').textContent(), 'Ordered by due date | Showing 0 of 0 invoices');
  assert.deepEqual(await widgetRows(), [0, 0, 5, 0, 0]);
  for (const id of ['request-empty', 'contracts-empty']) {
    assert.equal(await page.locator(`#${id}`).isVisible(), true);
  }
  assert.deepEqual(await page.locator('.request-totals > *').allTextContents(), ['Purchase (0)', 'Extension (0)', 'Collection (0)']);
  await trigger.click();
  await page.locator('#select-all-accounts').click();
  await page.locator('#cancel-account-selection').click();
  assert.deepEqual(await values(), ['0', '0', '0', 'USD 0.00']);
  await trigger.click();
  await page.locator('#select-all-accounts').click();
  await page.locator('#apply-account-selection').click();
  assert.deepEqual(await values(), ['184', '16', '7', 'USD 42,680.00']);
  assert.deepEqual(await widgetRows(), [5, 4, 5, 5, 5]);

  await trigger.click();
  await page.locator('#clear-account-selection').click();
  await page.locator('#account-search').fill('561957916');
  await page.locator('#account-checkbox-561957916').check();
  await page.locator('#cancel-account-selection').click();
  assert.deepEqual(await widgetRows(), [5, 4, 5, 5, 5]);
  await trigger.click();
  await page.locator('#clear-account-selection').click();
  await page.locator('#account-search').fill('561957916');
  await page.locator('#account-checkbox-561957916').check();
  await page.locator('#apply-account-selection').click();
  assert.deepEqual(await widgetRows(), [0, 0, 5, 2, 2]);
  assert.deepEqual(await page.locator('.request-totals > *').allTextContents(), ['Purchase (1)', 'Extension (0)', 'Collection (1)']);
  const visibleAccountIds = await page.locator('.workspace-grid tbody:not(#support-rows) tr:visible')
    .evaluateAll(rows => [...new Set(rows.map(row => row.dataset.accountId))]);
  assert.deepEqual(visibleAccountIds, ['561957916']);
  await page.locator('#invoice-search').fill('no matching invoice');
  assert.deepEqual(await widgetRows(), [0, 0, 5, 2, 2]);
  assert.match(await page.locator('#request-summary').textContent(), /Showing 2 of 2 requests/);
  await page.locator('[data-legacy-screen="purchase-details"]').click();
  assert.equal(await page.locator('#legacy-screen').isVisible(), true);
  await page.keyboard.press('Escape');
  assert.deepEqual(await widgetRows(), [0, 0, 5, 2, 2]);
  await page.close();
});

test('all KPI and widget arrows use the shared 24px Figma SVG across themes and viewports', async () => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  const arrowResponse = page.waitForResponse(response => response.url().endsWith('/assets/dashboard/widget-arrow.svg'));
  await page.goto(url);
  await openShell(page);
  const response = await arrowResponse;
  assert.equal(response.status(), 200);
  assert.ok((await response.body()).length > 0);
  assert.deepEqual(await page.evaluate(async () => {
    const image = new Image();
    image.src = './assets/dashboard/widget-arrow.svg';
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }), [24, 24]);
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await page.locator('#theme-toggle').click();
      await page.waitForFunction(() => getComputedStyle(document.querySelector('.widget-arrow')).backgroundColor === 'rgb(5, 204, 147)');
    }
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const arrows = await page.locator('.widget-arrow').evaluateAll(elements => elements.map(element => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return { width: rect.width, height: rect.height, asset: style.maskImage, color: style.backgroundColor, hidden: element.getAttribute('aria-hidden') };
      }));
      assert.equal(arrows.length, 9);
      for (const arrow of arrows) {
        assert.deepEqual([arrow.width, arrow.height], [24, 24], `${theme}, ${width}px`);
        assert.ok(arrow.asset.endsWith('/assets/dashboard/widget-arrow.svg")'));
        assert.equal(arrow.color, theme === 'light' ? 'rgb(0, 103, 80)' : 'rgb(5, 204, 147)');
        assert.equal(arrow.hidden, 'true');
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
  }
  await page.emulateMedia({ forcedColors: 'active' });
  assert.equal(await page.locator('.widget-arrow').first().evaluate(element => getComputedStyle(element).forcedColorAdjust), 'none');
  assert.notEqual(await page.locator('.widget-arrow').first().evaluate(element => getComputedStyle(element).backgroundColor), 'rgba(0, 0, 0, 0)');
  await page.close();
});

test('working journey cues appear only on hover while placeholders stay neutral and keyboard focus stays visible', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await openShell(page);
  const working = page.locator('#widget-leasing [data-legacy-screen]').first();
  const placeholder = page.locator('#widget-contracts .table-link').first();
  const arrow = page.locator('#widget-contracts .kpi-link-icon');
  const supportLink = page.getByRole('link', { name: 'View all support cases' });
  const styles = locator => locator.evaluate(element => {
    const style = getComputedStyle(element);
    return { outline: style.outlineStyle, width: parseFloat(style.outlineWidth), decoration: style.textDecorationLine, cursor: style.cursor, opacity: style.opacity };
  });
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.locator('#theme-toggle').click();
    await page.mouse.move(0, 0);
    const resting = await styles(working);
    assert.equal(resting.outline, 'none');
    await working.hover();
    const hovered = await styles(working);
    assert.equal(hovered.outline, 'solid');
    assert.equal(hovered.width, 1);
    assert.equal(hovered.decoration, 'none');
    await placeholder.hover();
    assert.equal((await styles(placeholder)).cursor, 'not-allowed');
    assert.equal((await styles(placeholder)).decoration, 'none');
    await arrow.hover();
    assert.equal((await styles(arrow)).opacity, '0.45');
    await supportLink.hover();
    assert.equal((await styles(supportLink)).outline, 'solid');
    assert.equal((await styles(supportLink.locator('.widget-arrow'))).opacity, '1');
    await page.mouse.move(0, 0);
    assert.deepEqual(await styles(working), resting);
    await page.keyboard.press('Tab');
    await working.focus();
    assert.equal(await working.evaluate(element => element.matches(':focus-visible')), true);
    assert.ok((await styles(working)).width >= 2);
    await page.locator('#main-heading').focus();
  }
  await page.locator('#lease-rows .row-action').first().click();
  const extend = page.getByRole('button', { name: 'Extend', exact: true });
  await extend.hover();
  assert.equal((await styles(extend)).cursor, 'not-allowed');
  await page.keyboard.press('Escape');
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
  assert.equal(await page.locator('#account-selector-label').evaluate(label => getComputedStyle(label).textDecorationLine), 'none');
  await trigger.click();
  assert.equal(await dialog.isVisible(), true);
  assert.equal(await trigger.getAttribute('aria-expanded'), 'true');
  assert.equal(await dialog.evaluate(element => element.contains(document.activeElement)), true);
  assert.equal(await page.locator('#account-selection-count').textContent(), '34 of 950 selected');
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
  assert.equal(desktopDialog.width, 480);
  assert.equal(desktopDialog.height, 740);
  assert.ok(Math.abs(desktopDialog.right - desktopDialog.triggerRight) < 1);
  assert.ok(Math.abs(desktopDialog.top - desktopDialog.triggerBottom - 8) < 1);
  assert.ok(desktopDialog.left >= 8);
  assert.ok(desktopDialog.bottom <= desktopDialog.viewportHeight - 8);
  let axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  assert.deepEqual(axe.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], 'light account selector dialog');

  await page.locator('#account-search').fill('GPO-21006');
  assert.equal(await page.locator('#account-options li:visible').count(), 1);
  await page.locator('#select-all-accounts').click();
  assert.equal(await page.locator('#account-selection-selected-count').textContent(), '950');
  assert.equal(await page.locator('#account-options li:visible').count(), 1);
  await page.locator('#clear-account-selection').click();
  assert.equal(await page.locator('#account-selection-selected-count').textContent(), '0');
  await page.locator('#cancel-account-selection').click();
  assert.equal(await dialog.isHidden(), true);
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator('#account-selector-label').textContent(), 'My Accounts (34)');
  assert.equal(await page.locator('#account-notification').isHidden(), true);

  await trigger.click();
  await page.locator('#apply-account-selection').click();
  assert.equal(await page.locator('#account-notification').isHidden(), true);
  await trigger.click();
  await page.locator('#account-search').fill('561957916');
  await page.locator('#account-checkbox-561957916').uncheck();
  assert.equal(await page.locator('#account-selection-count').textContent(), '33 of 950 selected');
  await page.locator('#apply-account-selection').click();
  assert.equal(await dialog.isHidden(), true);
  assert.equal(await page.locator('#account-selector-label').textContent(), 'My Accounts (33)');
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'account-selector-trigger');
  assert.equal(await page.locator('#account-notification').isVisible(), true);
  assert.equal(await page.locator('#account-notification-message').textContent(), '33 accounts are now selected.');
  await page.waitForFunction(() => document.querySelector('#account-notification-announcement').textContent === 'Account selection updated. 33 accounts are now selected. Dashboard figures and records updated.');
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
  assert.ok(notice.width > 1536);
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
  await page.locator('#account-search').fill('561957915');
  await page.locator('#account-checkbox-561957915').uncheck();
  await page.keyboard.press('Escape');
  assert.equal(await dialog.isHidden(), true);
  assert.equal(await page.evaluate(() => document.activeElement.id), 'account-selector-trigger');
  assert.equal(await page.locator('#account-selection-selected-count').textContent(), '33');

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
  assert.ok(mobileDialog.listScrollHeight >= mobileDialog.listClientHeight);
  assert.ok(mobileDialog.scrollWidth <= mobileDialog.clientWidth);
  axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  assert.deepEqual(axe.violations.map(({ id, nodes }) => ({ id, targets: nodes.map(node => node.target) })), [], 'mobile account selector dialog');
  await page.locator('#account-search').fill('561957916');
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

test('login video loops continuously and respects reduced motion', async () => {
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
  await page.waitForFunction(() => !document.querySelector('#login-video').paused && document.querySelector('#login-video').readyState >= 2, null, { timeout: 10000 });
  assert.equal(await page.locator('#video-toggle').count(), 0);
  assert.equal(await page.locator('#login-video').evaluate(video => video.loop), true);
  await page.waitForTimeout(5500);
  assert.equal(await page.locator('#login-video').evaluate(video => !video.paused && video.loop), true);
  await page.locator('#login-video').evaluate(video => { video.currentTime = video.duration - 0.3; });
  await page.waitForFunction(() => {
    const video = document.querySelector('#login-video');
    return !video.paused && video.readyState >= 2 && video.currentTime > 0 && video.currentTime < video.duration - 1;
  }, null, { timeout: 10000 });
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
    loop: document.querySelector('#login-video').loop,
    videoDisplay: getComputedStyle(document.querySelector('#login-video')).display,
    controlCount: document.querySelectorAll('#video-toggle').length,
  }));
  assert.deepEqual(reducedState, { paused: true, autoplay: false, loop: false, videoDisplay: 'none', controlCount: 0 });
  await reducedPage.emulateMedia({ reducedMotion: 'no-preference' });
  await reducedPage.waitForFunction(() => !document.querySelector('#login-video').paused && document.querySelector('#login-video').loop, null, { timeout: 10000 });
  await reducedPage.emulateMedia({ reducedMotion: 'reduce' });
  await reducedPage.waitForFunction(() => document.querySelector('#login-video').paused && !document.querySelector('#login-video').loop);
  await reducedContext.close();
});

test('login video failures display the still-image fallback', async () => {
  for (const failure of ['network', 'play']) {
    const page = await browser.newPage({ reducedMotion: 'no-preference' });
    if (failure === 'network') {
      await page.route('**/assets/hpefs-login-video.mp4', route => route.abort());
    } else {
      await page.addInitScript(() => {
        HTMLMediaElement.prototype.play = function () {
          return Promise.reject(new DOMException('Playback blocked', 'NotAllowedError'));
        };
      });
    }
    await page.goto(url);
    await page.locator('.login-visual--video-failed').waitFor();
    assert.equal(await page.locator('#login-video').isHidden(), true, failure);
    const background = await page.locator('.login-visual').evaluate(element => getComputedStyle(element).backgroundImage);
    assert.match(background, /hpefs-login-photo\.png/, failure);
    await page.evaluate(async () => {
      const image = new Image();
      image.src = './assets/hpefs-login-photo.png';
      await image.decode();
    });
    assert.equal(await page.locator('#login-heading').isVisible(), true, failure);
    assert.equal(await page.locator('#video-toggle').count(), 0, failure);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => !document.querySelector('.login-visual').classList.contains('login-visual--video-failed'));
    assert.equal(await page.locator('#login-video').isHidden(), true, failure);
    await page.close();
  }
});

test('skip link and panel controls work from the keyboard', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Skip to main content');
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'login-main');
  await signIn(page);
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
  await page.waitForFunction(() => document.activeElement.id === 'manage-widgets-title');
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
  await panel.waitFor({ state: 'hidden' });
  assert.equal(await trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(await page.locator('#widget-support').isVisible(), true);
  assert.equal(await trigger.evaluate(button => button === document.activeElement), true);

  await trigger.click();
  assert.equal(await page.locator('#widget-toggle-support').isChecked(), true);
  await page.locator('#widget-toggle-support').uncheck();
  assert.equal(await page.locator('#widget-support').isHidden(), true);
  await page.locator('#manage-widgets-save').click();
  await panel.waitFor({ state: 'hidden' });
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
  await panel.waitFor({ state: 'hidden' });
  assert.equal(await page.locator('#side-panel').isVisible(), true);
  await context.close();
});

test('contract status displays its icon before its text', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 960 } });
  await page.goto(url);
  await openShell(page);

  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await page.getByRole('button', { name: 'Switch to dark theme' }).click();
    const statuses = await page.locator('#lease-rows .contract-status').evaluateAll(elements => elements.map(element => {
      const icon = element.querySelector('img');
      const text = [...element.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
      const range = document.createRange();
      range.selectNodeContents(text);
      return {
        firstChildIsIcon: element.firstChild === icon,
        iconBeforeText: icon.getBoundingClientRect().right <= range.getBoundingClientRect().left,
        label: text.textContent.trim(),
        alt: icon.getAttribute('alt'),
      };
    }));
    assert.equal(statuses.length, 5);
    for (const status of statuses) {
      assert.equal(status.firstChildIsIcon, true);
      assert.equal(status.iconBeforeText, true);
      assert.ok(['Expiring soon', 'Expired'].includes(status.label));
      assert.equal(status.alt, '');
    }
  }
  await page.close();
});

test('My Cases uses 42px rows and preserves status typography', async () => {
  const page = await browser.newPage({ viewport: { width: 3200, height: 960 }, reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  await page.locator('.dashboard-rail [data-page="support"]').click();
  assert.deepEqual(await page.locator('#cases-rows tr').evaluateAll(rows => rows.map(row => row.getBoundingClientRect().height)), Array(10).fill(42));
  assert.equal(await page.locator('.cases-table thead tr').evaluate(row => row.getBoundingClientRect().height), 42);
  assert.deepEqual(await page.locator('#cases-rows td:nth-child(4)').first().evaluate(element => {
    const style = getComputedStyle(element);
    return [style.fontSize, style.lineHeight, style.fontWeight];
  }), ['16px', '24px', '400']);
  await page.locator('#cases-rows tr').first().locator('td:nth-child(2)').evaluate(element => {
    element.textContent = 'A long support case title '.repeat(30);
  });
  assert.ok(await page.locator('#cases-rows tr').first().evaluate(row => row.getBoundingClientRect().height > 42));
  await page.close();
});

test('widget tables use consistent spacing and typography across desktop and narrow layouts', async () => {
  const page = await browser.newPage({ viewport: { width: 3200, height: 960 } });
  await page.goto(url);
  await openShell(page);

  const tables = await page.evaluate(() => [...document.querySelectorAll('.workspace-card table')].map(table => {
    const row = table.tBodies[0].rows[0];
    const cell = row.cells[0];
    const secondary = row.querySelector('.case-account') || cell.querySelector(':scope > span');
    const primary = secondary.closest('td, th').querySelector('.table-link, .case-title');
    const secondaryStyle = getComputedStyle(secondary);
    const cellStyle = getComputedStyle(cell);
    return {
      id: table.closest('.workspace-card').id,
      paddingTop: cellStyle.paddingTop,
      paddingBottom: cellStyle.paddingBottom,
      fontSize: cellStyle.fontSize,
      lineHeight: cellStyle.lineHeight,
      secondarySize: secondaryStyle.fontSize,
      secondaryLineHeight: secondaryStyle.lineHeight,
      textGap: secondary.getBoundingClientRect().top + parseFloat(secondaryStyle.paddingTop) - primary.getBoundingClientRect().bottom,
    };
  }));
  assert.equal(tables.length, 5);
  for (const table of tables) {
    assert.deepEqual(
      { paddingTop: table.paddingTop, paddingBottom: table.paddingBottom, fontSize: table.fontSize, lineHeight: table.lineHeight, secondarySize: table.secondarySize, secondaryLineHeight: table.secondaryLineHeight, textGap: table.textGap },
      { paddingTop: '12px', paddingBottom: '12px', fontSize: '14px', lineHeight: '20px', secondarySize: '12px', secondaryLineHeight: '16px', textGap: 4 },
      table.id,
    );
  }
  const statuses = await page.locator('.contract-status, .invoice-status').evaluateAll(elements => elements.map(element => {
    const style = getComputedStyle(element);
    return [style.fontSize, style.lineHeight];
  }));
  assert.ok(statuses.length > 0);
  for (const status of statuses) assert.deepEqual(status, ['14px', '20px']);

  await page.setViewportSize({ width: 320, height: 960 });
  const narrow = await page.evaluate(() => {
    const stackedRows = [...document.querySelectorAll('.dashboard-table tbody tr')].filter(row => row.getBoundingClientRect().height > 0);
    return {
      pageFits: document.documentElement.scrollWidth <= innerWidth,
      rows: stackedRows.map(row => ({
        padding: getComputedStyle(row).paddingBlock,
        cellPadding: getComputedStyle(row.cells[0]).paddingBlock,
        secondarySize: getComputedStyle(row.cells[0].querySelector(':scope > span')).fontSize,
      })),
    };
  });
  assert.equal(narrow.pageFits, true);
  assert.ok(narrow.rows.length > 0);
  for (const row of narrow.rows) {
    assert.deepEqual(row, { padding: '12px', cellPadding: '0px', secondarySize: '12px' });
  }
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
  await panel.waitFor({ state: 'hidden' });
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
  await panel.waitFor({ state: 'hidden' });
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

  await page.waitForFunction(() => !document.querySelector('#manage-widgets-panel').inert);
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

test('contract document actions fit desktop and remain reachable in narrow scroll regions', async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto(url);
  await openShell(page);
  const scroller = page.getByRole('region', { name: 'Contracts and documents table' });
  for (const width of [1920, 1440, 1280, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    const dimensions = await scroller.evaluate(element => ({
      clientWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
      buttonsVisible: [...element.querySelectorAll('.documents-button')].every(button => {
        const bounds = button.getBoundingClientRect();
        const scrollBounds = element.getBoundingClientRect();
        return bounds.left >= scrollBounds.left && bounds.right <= scrollBounds.right;
      }),
    }));
    assert.ok(dimensions.scrollWidth <= dimensions.clientWidth, `${width}px`);
    assert.equal(dimensions.buttonsVisible, true, `${width}px`);
  }
  await page.setViewportSize({ width: 320, height: 900 });
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  assert.equal(await page.locator('#contracts-scroll-hint').isVisible(), true);
  assert.ok(await scroller.evaluate(element => element.scrollWidth > element.clientWidth));
  await scroller.focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelector('#widget-contracts [role="region"]').scrollLeft > 0);
  assert.deepEqual((await new AxeBuilder({ page }).include('#widget-contracts').analyze()).violations, []);
  const button = page.locator('#widget-contracts .documents-button').first();
  await button.click();
  await page.locator('#legacy-screen-image').evaluate(image => image.decode());
  assert.ok(decodeURI(await page.locator('#legacy-screen-image').getAttribute('src')).endsWith('/Widget-Contract-and-Documents---view-document.jpg'));
  await page.keyboard.press('Escape');
  assert.equal(await button.evaluate(element => element === document.activeElement), true);
  await context.close();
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
      scrollerWidth: scroller.getBoundingClientRect().width,
      scrollWidth: scroller.scrollWidth,
      clientWidth: scroller.clientWidth,
      tableMinWidth: getComputedStyle(table).minWidth,
    };
  });

  const desktop = await measure();
  assert.equal(desktop.columns, 2);
  assert.ok(desktop.cardWidth < desktop.gridWidth * 0.6);
  assert.ok(desktop.tableWidth <= desktop.scrollerWidth);
  assert.ok(desktop.scrollWidth <= desktop.clientWidth);
  assert.equal(desktop.tableMinWidth, '0px');

  await page.setViewportSize({ width: 900, height: 960 });
  const tablet = await measure();
  assert.equal(tablet.columns, 2);
  assert.ok(tablet.cardWidth < tablet.gridWidth * 0.6);
  assert.ok(tablet.tableWidth <= tablet.scrollerWidth);
  assert.ok(tablet.scrollWidth <= tablet.clientWidth);

  await page.setViewportSize({ width: 320, height: 800 });
  const mobile = await measure();
  assert.equal(mobile.columns, 1);
  assert.ok(mobile.tableWidth <= mobile.scrollerWidth);
  assert.ok(mobile.scrollWidth <= mobile.clientWidth);
  await page.close();
});

test('rounded frame corners blend into the adjacent rail or flyout in both themes', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  const sampleCorner = async () => {
    const screenshot = await page.screenshot({ animations: 'disabled' });
    return page.evaluate(async data => {
      const image = new Image();
      image.src = `data:image/png;base64,${data}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d');
      context.drawImage(image, 0, 0);
      const x = Math.round(document.querySelector('.app-frame').getBoundingClientRect().left);
      const pixel = x => [...context.getImageData(x, 1, 1, 1).data].slice(0, 3);
      return { corner: pixel(x + 1), adjacent: pixel(x - 1) };
    }, screenshot.toString('base64'));
  };
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await page.locator('#theme-toggle').click();
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    }
    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 900 });
      const expected = theme === 'dark' ? [54, 58, 70] : [237, 237, 237];
      assert.deepEqual(await sampleCorner(), { corner: expected, adjacent: expected }, `${theme}, ${width}px rail corner`);
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.locator('#nav-toggle').click();
    const expected = theme === 'dark' ? [41, 45, 58] : [247, 247, 247];
    assert.deepEqual(await sampleCorner(), { corner: expected, adjacent: expected }, `${theme} flyout corner`);
    await page.locator('#nav-toggle').click();
    await page.locator('#local-nav').waitFor({ state: 'hidden' });
  }
  await page.close();
});

test('right panel has a contrasting gutter and rounded edges in both themes and short windows', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(url);
  await openShell(page);
  await page.locator('#manage-widgets-trigger').click();
  await page.waitForFunction(() => !document.querySelector('#manage-widgets-panel').inert);
  await page.locator('#shell').evaluate(async shell => {
    await Promise.all(shell.getAnimations().map(animation => animation.finished));
  });
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') {
      await page.locator('#theme-toggle').click();
      await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
    }
    for (const height of [900, 600]) {
      await page.setViewportSize({ width: 1440, height });
      await page.waitForFunction(() =>
        document.querySelector('.widget-manager__panel').getBoundingClientRect().height === window.innerHeight - 24);
      const actual = await page.evaluate(() => {
        const shell = document.querySelector('#shell');
        const frame = document.querySelector('.app-frame').getBoundingClientRect();
        const panel = document.querySelector('#manage-widgets-panel');
        const bounds = panel.getBoundingClientRect();
        const footer = document.querySelector('.widget-manager__footer').getBoundingClientRect();
        return {
          backdrop: getComputedStyle(shell).backgroundColor,
          panel: getComputedStyle(panel).backgroundColor,
          content: getComputedStyle(document.querySelector('.widget-manager__panel')).backgroundColor,
          radius: getComputedStyle(panel).borderTopLeftRadius,
          gap: bounds.left - frame.right,
          gutterOwner: document.elementFromPoint(frame.right + 6, 100).id,
          cornerOwner: document.elementFromPoint(bounds.left + 1, 1).id,
          footerVisible: footer.top >= 0 && footer.bottom <= window.innerHeight,
          rightEdge: bounds.right,
        };
      });
      const surface = theme === 'dark' ? 'rgb(29, 31, 39)' : 'rgb(255, 255, 255)';
      assert.deepEqual(actual, {
        backdrop: theme === 'dark' ? 'rgb(41, 45, 58)' : 'rgb(247, 247, 247)',
        panel: surface, content: surface, radius: '24px', gap: 12,
        gutterOwner: 'shell', cornerOwner: 'shell', footerVisible: true, rightEdge: 1440,
      }, `${theme}, ${height}px tall`);
    }
  }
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

test('account selector keeps its controls fixed around one scrolling list', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(url);
  await openShell(page);
  await page.locator('#account-selector-trigger').click();
  for (const viewport of [{ width: 1440, height: 900 }, { width: 320, height: 480 }]) {
    await page.setViewportSize(viewport);
    const geometry = await page.evaluate(() => {
      const dialog = document.querySelector('#account-selector-dialog');
      const list = dialog.querySelector('.account-selector__list');
      const header = dialog.querySelector('.account-selector__header');
      const footer = dialog.querySelector('.account-selector__footer');
      const before = [header.getBoundingClientRect().top, footer.getBoundingClientRect().top];
      list.scrollTop = 500;
      return {
        before,
        after: [header.getBoundingClientRect().top, footer.getBoundingClientRect().top],
        scrollTop: list.scrollTop,
        dialogScrollTop: dialog.scrollTop,
        dialogOverflow: getComputedStyle(dialog).overflowY,
        listHeight: list.clientHeight,
        nestedScrollers: [...list.querySelectorAll('*')].filter(element => {
          const overflow = getComputedStyle(element).overflowY;
          return (overflow === 'auto' || overflow === 'scroll') && element.scrollHeight > element.clientHeight;
        }).length,
        footerBottom: footer.getBoundingClientRect().bottom,
        dialogBottom: dialog.getBoundingClientRect().bottom,
      };
    });
    assert.deepEqual(geometry.after, geometry.before);
    assert.ok(geometry.scrollTop > 0);
    assert.equal(geometry.dialogScrollTop, 0);
    assert.equal(geometry.dialogOverflow, 'clip');
    assert.ok(geometry.listHeight > 0);
    assert.equal(geometry.nestedScrollers, 0);
    assert.ok(geometry.footerBottom <= geometry.dialogBottom);
  }
  await page.close();
});

test('regrouping accounts keeps the current list position and visible focus', async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(url);
  await openShell(page);
  await page.locator('#account-selector-trigger').click();
  const list = page.locator('.account-selector__list');

  async function toggleWithoutJump(checkbox) {
    await checkbox.scrollIntoViewIfNeeded();
    await checkbox.focus();
    const before = await list.evaluate(element => element.scrollTop);
    await page.keyboard.press('Space');
    const state = await list.evaluate(element => {
      const focused = document.activeElement;
      const bounds = element.getBoundingClientRect();
      const focusBounds = focused.getBoundingClientRect();
      return {
        scrollTop: element.scrollTop,
        focusInList: element.contains(focused),
        focusVisible: focusBounds.top >= bounds.top && focusBounds.bottom <= bounds.bottom,
      };
    });
    assert.ok(before > 300);
    assert.ok(Math.abs(state.scrollTop - before) <= 1, `${before} -> ${state.scrollTop}`);
    assert.equal(state.focusInList, true);
    assert.equal(state.focusVisible, true);
  }

  await toggleWithoutJump(page.locator('#available-accounts-heading + ul input').nth(50));
  assert.equal(await page.locator('#account-selection-selected-count').textContent(), '35');
  assert.equal(await page.locator('#selected-accounts-more').isHidden(), true);
  await page.getByRole('button', { name: 'Show all', exact: true }).click();
  await toggleWithoutJump(page.locator('#selected-accounts-more input').nth(15));
  assert.equal(await page.locator('#account-selection-selected-count').textContent(), '34');

  await page.getByRole('button', { name: 'Show fewer', exact: true }).click();
  const pointerAccount = page.locator('#available-accounts-heading + ul input').nth(70);
  await pointerAccount.scrollIntoViewIfNeeded();
  const beforeClick = await list.evaluate(element => element.scrollTop);
  await pointerAccount.click();
  assert.ok(Math.abs(await list.evaluate(element => element.scrollTop) - beforeClick) <= 1);
  assert.equal(await page.locator('#account-selection-selected-count').textContent(), '35');
  assert.equal(await page.locator('#selected-accounts-more').isHidden(), true);

  await page.locator('#account-search').fill('GPO');
  const searchAccount = page.locator('#account-options input').nth(50);
  await searchAccount.scrollIntoViewIfNeeded();
  await searchAccount.focus();
  const searchId = await searchAccount.getAttribute('id');
  const beforeSearchToggle = await list.evaluate(element => element.scrollTop);
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(() => document.activeElement.id), searchId);
  assert.ok(Math.abs(await list.evaluate(element => element.scrollTop) - beforeSearchToggle) <= 1);
  await page.keyboard.press('Tab');
  assert.notEqual(await page.evaluate(() => document.activeElement.id), searchId);
  await page.close();
});

test('scalable account selection searches, loads and preserves draft focus', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await openShell(page);
  const trigger = page.locator('#account-selector-trigger');
  await trigger.click();
  assert.equal(await page.locator('#account-selection-count').textContent(), '34 of 950 selected');
  assert.equal(await page.locator('#available-accounts-heading').innerText(), 'Available (916)');
  assert.equal(await page.locator('#available-accounts-heading + ul input').count(), 100);
  const selected = page.locator('#selected-accounts-list input').first();
  const id = await selected.getAttribute('id');
  await selected.focus();
  await page.keyboard.press('Space');
  assert.equal(await page.evaluate(() => document.activeElement.id), id);
  assert.equal(await page.locator('#available-accounts-heading').innerText(), 'Available (917)');
  assert.equal(await trigger.innerText(), 'My Accounts (34)');
  await page.locator('#cancel-account-selection').click();
  await trigger.click();
  assert.equal(await page.locator('#account-selection-count').textContent(), '34 of 950 selected');
  await page.getByRole('button', { name: 'Load 100 more' }).click();
  await page.getByText('200 of 916 available loaded', { exact: true }).waitFor();
  assert.equal(await page.locator('#available-accounts-heading + ul input').count(), 200);
  await page.locator('#account-search').fill('GPO');
  assert.equal(await page.locator('#account-options input').count(), 100);
  await page.getByRole('button', { name: 'Load 100 more' }).click();
  await page.getByText('200 of 950 results loaded', { exact: true }).waitFor();
  assert.equal(await page.locator('#account-options input').count(), 200);
  await page.locator('#account-search').fill('Meridian Global Services Ltd');
  assert.equal(await page.locator('#account-options input').count(), 2);
  assert.match(await page.locator('#account-options').innerText(), /United Kingdom/);
  assert.match(await page.locator('#account-options').innerText(), /Canada/);
  await page.locator('#account-search').fill('GPO-21950');
  assert.equal(await page.locator('#account-options input').count(), 1);
  await page.locator('#account-options input').check();
  await page.locator('#apply-account-selection').click();
  assert.equal(await trigger.innerText(), 'My Accounts (35)');
  await trigger.click();
  await page.locator('#account-search').fill('GPO-21950');
  assert.equal(await page.locator('#account-options input').isChecked(), true);
  await page.locator('#cancel-account-selection').click();
  await page.close();
});

test('account selector simplifies row details while preserving accessible names and searchable account data', async () => {
  const page = await browser.newPage();
  await page.goto(url);
  await openShell(page);
  await page.locator('#account-selector-trigger').click();

  assert.equal(await page.locator('#account-search').getAttribute('placeholder'), 'Search name, country or number');
  assert.equal(await page.locator('#account-options li').count(), 134);
  await page.getByRole('button', { name: 'Show all', exact: true }).click();
  assert.equal(await page.locator('#account-options').innerText().then(text => /Party ID|Account ID|Customer code|Business unit:/.test(text)), false);
  assert.equal(await page.locator('#account-options').innerText().then(text => text.includes('AUS / blanket access')), true);

  const firstKst = page.locator('#account-checkbox-561957912');
  const secondKst = page.locator('#account-checkbox-561957913');
  assert.match(await firstKst.getAttribute('aria-labelledby'), /account-name-561957912 account-number-561957912/);
  assert.match(await secondKst.getAttribute('aria-labelledby'), /account-name-561957913 account-number-561957913/);
  assert.equal(await page.getByRole('checkbox', { name: /KST Data Inc\..*1041021917.*Managed services/ }).count(), 1);
  assert.equal(await page.getByRole('checkbox', { name: /KST Data Inc\..*1041021917.*Enterprise infrastructure/ }).count(), 1);
  assert.equal(await firstKst.getAttribute('aria-describedby'), 'account-location-561957912');
  assert.equal(await page.locator('#account-location-561957912').textContent(), 'United Kingdom');

  const searchResults = [
    ['KST Data', ['561957912', '561957913', '561957914']],
    ['1041032200', ['561957917']],
    ['561957917', ['561957917']],
    ['GPO-21006', ['561957917']],
    ['GreenLake services', ['561957917']],
    ['AUS / blanket access', ['561957916']],
  ];
  for (const [query, expectedIds] of searchResults) {
    await page.locator('#account-search').fill(query);
    assert.deepEqual(
      await page.locator('#account-options li:visible input').evaluateAll(inputs => inputs.map(input => input.dataset.accountId)),
      expectedIds,
      `search results for ${query}`,
    );
  }

  await page.locator('#account-search').fill('GPO-21002');
  await secondKst.uncheck();
  assert.equal(await page.locator('#account-selection-selected-count').textContent(), '33');
  assert.equal(await secondKst.isChecked(), false);
  await page.locator('#cancel-account-selection').click();
  assert.equal(await secondKst.isChecked(), true, 'cancelling restores the applied selection');
  await page.close();
});

test('widget manager stacks below the full app frame on a 320px viewport', async () => {
  const page = await browser.newPage({ viewport: { width: 320, height: 600 } });
  await page.goto(url);
  await openShell(page);
  await page.locator('#manage-widgets-trigger').click();

  await page.waitForFunction(() => getComputedStyle(document.querySelector('#manage-widgets-panel')).translate === 'none');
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
