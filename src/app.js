import { sections } from './navigation.js';
import { initializeCases } from './cases.js';

const shell = document.querySelector('#shell');
const loginView = document.querySelector('#login-view');
const skipLink = document.querySelector('.skip-link');
const loginNotice = document.querySelector('#login-notice');
const loginVideo = document.querySelector('#login-video');
const loginVisual = document.querySelector('.login-visual');
const reducedMotionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const nav = document.querySelector('#local-nav');
const navTitle = document.querySelector('#nav-title');
const sectionNav = document.querySelector('#section-nav');
const navToggle = document.querySelector('#nav-toggle');
const sectionButtons = [...document.querySelectorAll('[data-section]')];
const directNavLinks = [...document.querySelectorAll('.dashboard-rail [data-page]')];
const appFrame = document.querySelector('.app-frame');
const panel = document.querySelector('#side-panel');
const panelOpen = document.querySelector('#panel-open');
const dashboardStatus = document.querySelector('#dashboard-status');
const mainHeading = document.querySelector('#main-heading');
const dashboardContent = document.querySelector('#main-content');
const casesContent = document.querySelector('#cases-content');
const invoiceSearch = document.querySelector('#invoice-search');
const themeToggle = document.querySelector('#theme-toggle');
const userMenuTrigger = document.querySelector('#user-menu');
const userMenuPopover = document.querySelector('#user-menu-popover');
const userMenuItems = [...userMenuPopover.querySelectorAll('[role="menuitem"]')];
const signOutDialog = document.querySelector('#sign-out-dialog');
const signOutRemain = document.querySelector('#sign-out-remain');
const accountSelectorTrigger = document.querySelector('#account-selector-trigger');
const accountSelectorDialog = document.querySelector('#account-selector-dialog');
const accountSearch = document.querySelector('#account-search');
const accountOptions = document.querySelector('#account-options');
const accountSelectionCount = document.querySelector('#account-selection-selected-count');
const accountNotification = document.querySelector('#account-notification');
const accountNotificationMessage = document.querySelector('#account-notification-message');
const accountNotificationAnnouncement = document.querySelector('#account-notification-announcement');
const manageWidgetsTrigger = document.querySelector('#manage-widgets-trigger');
const manageWidgetsPanel = document.querySelector('#manage-widgets-panel');
const manageWidgetsTitle = document.querySelector('#manage-widgets-title');
const widgetManagerList = document.querySelector('#widget-manager-list');
const widgetManagerStatus = document.querySelector('#widget-manager-status');
const widgetDiscardDialog = document.querySelector('#widget-discard-dialog');
const widgetDiscardKeep = document.querySelector('#widget-discard-keep');
const workspaceGrid = document.querySelector('.workspace-grid');
const accounts = [
  {
    id: '561957912',
    name: 'KST Data Inc.',
    partyId: '1041021917',
    country: 'United Kingdom',
    customerCode: 'GPO-21001',
    businessUnit: 'Managed services',
    metrics: { active: 50, maturing: 4, expired: 2, pastDue: 12340 },
  },
  {
    id: '561957913',
    name: 'KST Data Inc.',
    partyId: '1041021917',
    country: 'United Kingdom',
    customerCode: 'GPO-21002',
    businessUnit: 'Enterprise infrastructure',
    metrics: { active: 38, maturing: 3, expired: 1, pastDue: 18780 },
  },
  {
    id: '561957917',
    name: 'Hewlett Packard Enterprise / Enduser Entity Name plc',
    partyId: '1041032200',
    country: 'Ireland',
    customerCode: 'GPO-21006',
    businessUnit: 'GreenLake services',
    metrics: { active: 32, maturing: 3, expired: 1, pastDue: 3000 },
  },
  {
    id: '561957914',
    name: 'KST Data Inc. / Kyndryl Switzerland GmbH',
    partyId: '1041021918',
    country: 'Switzerland',
    customerCode: 'GPO-21003',
    businessUnit: 'Cloud operations',
    metrics: { active: 28, maturing: 2, expired: 1, pastDue: 2500 },
  },
  {
    id: '561957915',
    name: 'Apogee Corporation Limited',
    partyId: '1001691869',
    country: 'United Kingdom',
    customerCode: 'GPO-21004',
    metrics: { active: 20, maturing: 2, expired: 1, pastDue: 2060 },
  },
  {
    id: '561957916',
    name: 'Speyer GmbH',
    partyId: '1040378619',
    country: 'Germany',
    customerCode: 'GPO-21005',
    businessUnit: 'AUS / blanket access',
    emphasizeBusinessUnit: true,
    metrics: { active: 16, maturing: 2, expired: 1, pastDue: 4000 },
  },
];
const companyNames = ['Avenor', 'Beriton', 'Caldena', 'Dovelin', 'Eldora', 'Farnell', 'Galvion', 'Heliora', 'Invera', 'Jandor', 'Kestrel', 'Lumerin', 'Meridian', 'Nordhaven', 'Oriento', 'Palisade', 'Quorate', 'Riverton', 'Solara', 'Taverton', 'Umbra', 'Valence', 'Westhaven', 'Xanthe', 'Yarrow', 'Zenith'];
const companyTypes = ['Systems', 'Analytics', 'Networks', 'Technologies', 'Cloud Services', 'Infrastructure', 'Logistics', 'Industries', 'Solutions', 'Holdings'];
const countries = ['United Kingdom', 'Germany', 'France', 'Ireland', 'Switzerland', 'Netherlands', 'Japan', 'Singapore', 'Canada', 'Australia'];
for (let index = 0; index < 944; index++) {
  const name = `${companyNames[index % companyNames.length]} ${companyTypes[Math.floor(index / companyNames.length) % companyTypes.length]} ${['Ltd', 'GmbH', 'Group', 'International'][Math.floor(index / 260) % 4]}`;
  accounts.push({
    id: `700${String(index + 1).padStart(6, '0')}`,
    name,
    partyId: String(1042109101 + index * 10),
    customerCode: `GPO-${21007 + index}`,
    country: countries[index % countries.length],
    metrics: { active: 0, maturing: 0, expired: 0, pastDue: 0 },
  });
}
Object.assign(accounts[906], { name: 'Meridian Global Services Ltd', country: 'United Kingdom' });
Object.assign(accounts[907], { name: 'Meridian Global Services Ltd', country: 'Canada' });
Object.assign(accounts[908], { name: 'Companhia Internacional de Infraestrutura e Serviços Digitais do Atlântico', country: 'Brazil' });
accounts.sort((a, b) => a.name.localeCompare(b.name) || a.partyId.localeCompare(b.partyId));
const initialAccountIds = new Set([
  ...accounts.filter(account => account.id.startsWith('561')).map(account => account.id),
  ...accounts.filter(account => account.id.startsWith('700')).sort((a, b) => a.id.localeCompare(b.id)).slice(0, 28).map(account => account.id),
]);
let menuSection = 'contracts-documents';
let lastMenuSection = 'contracts-documents';
let currentPageSection = 'home';
let currentPage = 'home';
let navOpen = true;
let panelVisible = true;
let widgetManagerOpen = false;
const panelTransitions = new Map();
let loginVideoAttempt = 0;
let accountNotificationFrame;
let lastNavigationTrigger = navToggle;
let appliedAccountIds = new Set(initialAccountIds);
let draftAccountIds = new Set(appliedAccountIds);
let accountVisibleLimit = 100;
let selectedAccountsExpanded = false;
let accountLoadTimer;
let accountSearchTimer;
let appliedWidgetOrder = ['contracts', 'leasing', 'upcoming', 'support', 'invoicing'];
let appliedWidgetVisibility = new Set(appliedWidgetOrder);
let draftWidgetOrder = [...appliedWidgetOrder];
let draftWidgetVisibility = new Set(appliedWidgetVisibility);
let discardReturnFocus = null;
let openInboxAfterWidgetDiscard = false;
let signOutAfterWidgetDiscard = false;
let pendingPageNavigation = null;
let pointerDrag = null;

const dashboardAssetFiles = {
  'open-navigation': 'open-navigation.svg',
  home: 'home.svg',
  contracts: 'contracts.svg',
  invoices: 'invoices.svg',
  reports: 'reports.svg',
  assets: 'assets.svg',
  user: 'user.svg',
  support: 'support.svg',
  settings: 'settings.svg',
  'sidebar-divider': 'sidebar-divider.svg',
  notification: 'app-menu-a.svg',
  'theme-toggle': 'app-menu-b.svg',
  avatar: 'avatar.png',
  logo: 'hpe-logo.svg',
  'header-search': 'header-search.svg',
  'invoice-search': 'search.svg',
  refresh: 'refresh.svg',
  'status-warning': 'status-warning.svg',
  'status-info': 'status-info.svg',
  'status-critical': 'status-critical.svg',
  more: 'more.svg',
  download: 'download.svg',
};
const darkDashboardAssetFiles = {
  'invoice-search': 'header-search.svg',
  more: 'download.svg',
  download: 'kpi-icon-secondary.svg',
};

function updateDashboardAssets(theme) {
  for (const image of document.querySelectorAll('[data-theme-asset]')) {
    const assetName = image.dataset.themeAsset;
    const filename = theme === 'dark'
      ? darkDashboardAssetFiles[assetName] ?? dashboardAssetFiles[assetName]
      : dashboardAssetFiles[assetName];
    image.src = `./assets/dashboard/${theme}/${filename}`;
  }
}

function playLoginVideo() {
  if (reducedMotionPreference.matches || loginView.hidden) {
    stopLoginVideo();
    return;
  }
  const attempt = ++loginVideoAttempt;
  loginVisual.classList.remove('login-visual--video-failed');
  loginVideo.hidden = false;
  loginVideo.preload = 'auto';
  loginVideo.autoplay = true;
  loginVideo.loop = true;
  loginVideo.play().catch(error => {
    if (attempt !== loginVideoAttempt) return;
    console.error('Unable to play the decorative login video.', error);
    stopLoginVideo();
    loginVisual.classList.add('login-visual--video-failed');
  });
}

function stopLoginVideo() {
  loginVideoAttempt++;
  loginVideo.pause();
  loginVideo.autoplay = false;
  loginVideo.loop = false;
  loginVideo.hidden = true;
}

function handleLoginVideoError() {
  if (loginVideo.hidden || reducedMotionPreference.matches || loginView.hidden) return;
  console.error('Unable to load the decorative login video.', loginVideo.error);
  stopLoginVideo();
  loginVisual.classList.add('login-visual--video-failed');
}

loginVideo.addEventListener('error', handleLoginVideoError);
loginVideo.querySelector('source').addEventListener('error', handleLoginVideoError);

reducedMotionPreference.addEventListener('change', () => {
  if (reducedMotionPreference.matches) {
    stopLoginVideo();
    loginVisual.classList.remove('login-visual--video-failed');
  } else playLoginVideo();
});
playLoginVideo();

const demoGate = document.querySelector('#demo-gate');
const demoGateForm = document.querySelector('#demo-gate-form');
const demoPassword = document.querySelector('#demo-password');
const demoGateError = document.querySelector('#demo-gate-error');
const demoGateSubmit = document.querySelector('#demo-gate-submit');
let demoGateAttempt = 0;

document.querySelector('#sign-in').addEventListener('click', async () => {
  if (['localhost', '127.0.0.1'].includes(window.location.hostname)) {
    try {
      const response = await fetch('./demo-gate.json', { cache: 'no-store' });
      if (response.ok && (await response.json()).localBypass === true) {
        if (!loginView.hidden) openDemoWorkspace();
        return;
      }
    } catch (error) {
      console.error('Unable to load the local demo configuration.', error);
    }
  }
  if (!loginView.hidden && !demoGate.open) demoGate.showModal();
});
document.querySelector('#demo-gate-cancel').addEventListener('click', () => demoGate.close());
demoGate.addEventListener('close', () => {
  demoGateAttempt += 1;
  demoGateForm.reset();
  demoPassword.removeAttribute('aria-invalid');
  demoGateError.textContent = '';
  demoGateError.hidden = true;
  demoGateSubmit.disabled = false;
});
demoPassword.addEventListener('input', () => {
  demoPassword.removeAttribute('aria-invalid');
  demoGateError.hidden = true;
  demoGateError.textContent = '';
});

demoGateForm.addEventListener('submit', async event => {
  event.preventDefault();
  const attempt = ++demoGateAttempt;
  const password = demoPassword.value;
  demoGateSubmit.disabled = true;
  demoGateError.hidden = true;
  demoGateError.textContent = '';
  try {
    const response = await fetch('./demo-gate.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('Demo password configuration is unavailable.');
    const config = await response.json();
    if (typeof config.salt !== 'string' || typeof config.verifier !== 'string' || config.iterations !== 210000) {
      throw new Error('Demo password configuration is invalid.');
    }
    const salt = Uint8Array.from(atob(config.salt), character => character.charCodeAt(0));
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: config.iterations }, key, 256);
    if (attempt !== demoGateAttempt || !demoGate.open) return;
    if (password !== demoPassword.value) {
      demoGateError.textContent = 'Password changed. Try again.';
      demoGateError.hidden = false;
      demoPassword.focus();
      return;
    }
    const verifier = btoa(String.fromCharCode(...new Uint8Array(bits)));
    if (verifier !== config.verifier) {
      demoPassword.setAttribute('aria-invalid', 'true');
      demoGateError.textContent = 'Incorrect password. Try again.';
      demoGateError.hidden = false;
      demoPassword.focus();
      return;
    }
    demoGate.close();
    openDemoWorkspace();
  } catch (error) {
    if (attempt !== demoGateAttempt || !demoGate.open) return;
    console.error('Unable to check the demo password.', error);
    demoGateError.textContent = 'The demo password check is unavailable. Contact the prototype owner.';
    demoGateError.hidden = false;
  } finally {
    if (attempt === demoGateAttempt) demoGateSubmit.disabled = false;
  }
});

function openDemoWorkspace() {
  stopLoginVideo();
  loginNotice.textContent = '';
  loginNotice.classList.add('sr-only');
  loginView.hidden = true;
  shell.hidden = false;
  shell.classList.add('dashboard-active');
  shell.classList.add('shell-enter');
  skipLink.href = '#main-content';
  document.title = 'Dashboard | HPE Financial Services Portal';
  menuSection = 'contracts-documents';
  lastMenuSection = 'contracts-documents';
  currentPageSection = 'home';
  currentPage = 'home';
  renderNavigation();
  setNavigation(false);
  setPanel(false);
  document.querySelector('#main-heading').focus();
}

const legacyScreens = {
  'active-contracts': {
    file: 'active-contracts.jpg',
    title: 'Active contracts',
    description: 'Legacy Active Contracts table with contract search, customer and contract numbers, start and maturity dates, status, last rental, billing frequency and pagination.',
  },
  'purchase-requests': {
    file: 'A--Clicks-on-Purchase---filter-button.jpg',
    title: 'Purchase requests',
    description: 'Legacy Requests page with the Purchase tab selected and two submitted purchase requests.',
  },
  'purchase-details': {
    file: 'UEOL-request.png',
    title: 'Purchase request details',
    description: 'Legacy Asset Request Details showing a submitted purchase, its status timeline, asset details and PO number requirements.',
  },
  invoices: {
    file: 'Invoice-Journey.png',
    title: 'Invoices',
    description: 'Legacy invoice dialog with invoice search, customer and contract details, invoice amounts, dates and pagination.',
  },
  documents: {
    file: 'Widget-Contract-and-Documents---view-document.jpg',
    title: 'Contract documents',
    description: 'Legacy documents table filtered to one contract, showing its completed lease agreement and document status.',
  },
  purchase: {
    file: 'Widget Upcoming end of lease purchase.png',
    title: 'Purchase',
    description: 'Legacy Asset Selection screen, step 1 of 3, showing existing leased assets available for purchase.',
  },
};
const legacyScreen = document.querySelector('#legacy-screen');
const legacyScreenTitle = document.querySelector('#legacy-screen-title');
const legacyScreenImage = document.querySelector('#legacy-screen-image');
const legacyScreenError = document.querySelector('#legacy-screen-error');
const leaseActionsPopover = document.querySelector('#lease-actions-popover');
let legacyReturnFocus;
let leaseActionsTrigger;

for (const button of document.querySelectorAll('#widget-contracts .documents-button')) {
  delete button.dataset.prototypeMessage;
  button.dataset.legacyScreen = 'documents';
}
for (const button of document.querySelectorAll('#lease-rows .row-action')) {
  delete button.dataset.prototypeMessage;
  button.setAttribute('popovertarget', 'lease-actions-popover');
  button.addEventListener('click', () => {
    leaseActionsTrigger = button;
    const rect = button.getBoundingClientRect();
    leaseActionsPopover.style.left = `${Math.max(8, Math.min(rect.right - 180, window.innerWidth - 188))}px`;
    leaseActionsPopover.style.top = `${Math.max(8, Math.min(rect.bottom + 4, window.innerHeight - 160))}px`;
  });
}
for (const button of document.querySelectorAll('[data-legacy-screen]')) {
  button.addEventListener('click', () => {
    const screen = legacyScreens[button.dataset.legacyScreen];
    legacyReturnFocus = leaseActionsPopover.matches(':popover-open')
      ? leaseActionsTrigger
      : button;
    if (leaseActionsPopover.matches(':popover-open')) leaseActionsPopover.hidePopover();
    document.title = `${screen.title} - HPE Financial Services Portal`;
    legacyScreenTitle.textContent = screen.title;
    legacyScreenError.hidden = true;
    legacyScreenError.textContent = '';
    legacyScreenImage.hidden = false;
    legacyScreenImage.alt = screen.description;
    legacyScreenImage.src = `./assets/legacy/${screen.file}`;
    dashboardContent.hidden = true;
    casesContent.hidden = true;
    legacyScreen.hidden = false;
    skipLink.href = '#legacy-screen';
    setNavigation(false);
    window.scrollTo(0, 0);
    legacyScreenTitle.focus();
  });
}
legacyScreenImage.addEventListener('error', () => {
  legacyScreenImage.hidden = true;
  legacyScreenError.hidden = false;
  legacyScreenError.textContent = 'This legacy screenshot could not be loaded. Return to the dashboard and check the image in assets/legacy.';
});
document.querySelector('.dashboard-rail').addEventListener('click', event => {
  if (legacyScreen.hidden || !event.target.closest('button, a')) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  navigateToPage('home', 'Home', 'home');
}, true);
document.querySelector('.dashboard-rail').addEventListener('keydown', event => {
  if (legacyScreen.hidden || event.target !== userMenuTrigger || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  navigateToPage('home', 'Home', 'home');
}, true);
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || legacyScreen.hidden || document.querySelector(':modal, :popover-open')) return;
  event.preventDefault();
  navigateToPage('home', 'Home', 'home');
  if (legacyReturnFocus?.getClientRects().length) legacyReturnFocus.focus();
});

for (const button of document.querySelectorAll('[data-prototype-message]')) {
  button.addEventListener('click', () => {
    if (button.closest('#login-view')) {
      loginNotice.classList.remove('sr-only');
      loginNotice.textContent = button.dataset.prototypeMessage;
    } else dashboardStatus.textContent = button.dataset.prototypeMessage;
  });
}

function positionUserMenu() {
  if (!userMenuPopover.matches(':popover-open')) return;
  const trigger = userMenuTrigger.getBoundingClientRect();
  const popover = userMenuPopover.getBoundingClientRect();
  userMenuPopover.style.left = `${Math.max(8, Math.min(trigger.right + 8, window.innerWidth - popover.width - 8))}px`;
  userMenuPopover.style.top = `${Math.max(8, Math.min(trigger.bottom - popover.height, window.innerHeight - popover.height - 8))}px`;
}

function closeUserMenu(restoreFocus = true) {
  if (!userMenuPopover.matches(':popover-open')) return;
  userMenuPopover.hidePopover();
  if (restoreFocus) userMenuTrigger.focus();
}

function completeSignOut() {
  closeUserMenu(false);
  closeWidgetManager(false);
  setNavigation(false);
  panelTransitions.get(manageWidgetsPanel)?.finish();
  panelTransitions.get(nav)?.finish();
  setPanel(false);
  cancelPendingPageNavigation();
  openInboxAfterWidgetDiscard = false;
  signOutAfterWidgetDiscard = false;
  dashboardContent.hidden = false;
  casesContent.hidden = true;
  legacyScreen.hidden = true;
  shell.hidden = true;
  shell.classList.remove('shell-enter');
  loginView.hidden = false;
  skipLink.href = '#login-main';
  document.title = 'HPE Financial Services Portal';
  window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
  loginNotice.textContent = 'You have signed out.';
  loginNotice.classList.remove('sr-only');
  playLoginVideo();
  document.querySelector('#login-heading').focus();
}

userMenuPopover.addEventListener('toggle', event => {
  const open = event.newState === 'open';
  userMenuTrigger.setAttribute('aria-expanded', String(open));
  if (open) {
    if (navOpen) setNavigation(false);
    userMenuTrigger.dataset.tooltipDismissed = '';
    positionUserMenu();
  }
});
userMenuTrigger.addEventListener('keydown', event => {
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  userMenuPopover.showPopover();
  (event.key === 'ArrowUp' ? userMenuItems.at(-1) : userMenuItems[0]).focus();
});
userMenuPopover.addEventListener('keydown', event => {
  if (event.key === 'Escape' || event.key === 'Tab') {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
    }
    closeUserMenu();
  } else if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) {
    event.preventDefault();
    const current = userMenuItems.indexOf(document.activeElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? userMenuItems.length - 1
      : (current + (event.key === 'ArrowDown' ? 1 : -1) + userMenuItems.length) % userMenuItems.length;
    userMenuItems[next].focus();
  }
});
document.addEventListener('focusin', event => {
  if (event.target !== userMenuTrigger && !userMenuPopover.contains(event.target)) closeUserMenu(false);
});
for (const item of userMenuPopover.querySelectorAll('[data-prototype-message]')) {
  item.addEventListener('click', () => closeUserMenu());
}
document.querySelector('#sign-out').addEventListener('click', () => {
  closeUserMenu();
  signOutDialog.showModal();
  signOutRemain.focus();
});
function closeSignOutDialog() {
  signOutDialog.close();
  userMenuTrigger.focus();
}
signOutRemain.addEventListener('click', closeSignOutDialog);
document.querySelector('#sign-out-close').addEventListener('click', closeSignOutDialog);
signOutDialog.addEventListener('cancel', event => {
  event.preventDefault();
  closeSignOutDialog();
});
signOutDialog.addEventListener('keydown', event => {
  if (event.key !== 'Tab') return;
  const first = document.querySelector('#sign-out-close');
  const last = document.querySelector('#sign-out-confirm');
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
});
document.querySelector('#sign-out-confirm').addEventListener('click', () => {
  closeSignOutDialog();
  if (widgetManagerOpen && widgetConfigurationChanged()) {
    signOutAfterWidgetDiscard = true;
    requestCloseWidgetManager(userMenuTrigger);
  } else completeSignOut();
});
window.addEventListener('resize', positionUserMenu);
window.addEventListener('scroll', positionUserMenu, true);

function renderNavigation() {
  const section = sections[menuSection];
  navTitle.textContent = section.label;
  sectionNav.replaceChildren();
  if (section.items.length) {
    const list = document.createElement('ul');
    for (const item of section.items) {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.href = `#${item.id}`;
      link.dataset.page = item.id;
      if (item.id === currentPage) link.setAttribute('aria-current', 'page');
      if (item.badge) link.setAttribute('aria-label', `${item.label}, ${item.badge} notifications`);
      const label = document.createElement('span');
      label.textContent = item.label;
      link.append(label);
      if (item.badge) {
        const badge = document.createElement('span');
        badge.className = 'nav-item-badge';
        badge.setAttribute('aria-hidden', 'true');
        badge.textContent = item.badge;
        link.append(badge);
      }
      li.append(link);
      list.append(li);
    }
    sectionNav.append(list);
  }
}

function updateNavigationIsolation() {
  const isolateDashboard = navOpen && window.matchMedia('(max-width: 760px)').matches;
  appFrame.inert = isolateDashboard;
  panel.inert = isolateDashboard;
}

function cancelPanelTransition(element) {
  const pending = panelTransitions.get(element);
  if (!pending) return;
  clearTimeout(pending.timer);
  element.removeEventListener('transitionend', pending.onEnd);
  panelTransitions.delete(element);
}

function waitForPanelTransition(element, callback) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    callback();
    return;
  }
  const finish = () => {
    cancelPanelTransition(element);
    callback();
  };
  const onEnd = event => {
    if (event.target === element && event.propertyName === 'translate') finish();
  };
  const timer = window.setTimeout(finish, 500);
  panelTransitions.set(element, { timer, onEnd, finish });
  element.addEventListener('transitionend', onEnd);
}

function showAnimatedPanel(element, focus, onShow) {
  const wasHidden = element.hidden;
  const wasMoving = panelTransitions.has(element);
  cancelPanelTransition(element);
  element.hidden = false;
  element.inert = wasHidden || wasMoving;
  if (wasHidden) {
    element.classList.add('panel-displaced');
    element.getBoundingClientRect();
  }
  const focusOrigin = document.activeElement;
  onShow();
  element.classList.remove('panel-displaced');
  if (wasHidden || wasMoving) {
    waitForPanelTransition(element, () => {
      element.inert = false;
      if (document.activeElement === focusOrigin) focus?.();
    });
  } else {
    element.inert = false;
    focus?.();
  }
}

function hideAnimatedPanel(element, onHidden) {
  if (element.hidden) {
    onHidden();
    return;
  }
  if (element.classList.contains('panel-displaced') && panelTransitions.has(element)) return;
  cancelPanelTransition(element);
  element.inert = true;
  element.classList.add('panel-displaced');
  waitForPanelTransition(element, () => {
    element.hidden = true;
    element.classList.remove('panel-displaced');
    onHidden();
  });
}

function setNavigation(open, focus = false) {
  if (open && panelVisible) setPanel(false);
  if (open && !widgetManagerOpen) panelTransitions.get(manageWidgetsPanel)?.finish();
  if (open && widgetManagerOpen && window.matchMedia('(max-width: 760px)').matches) {
    if (widgetConfigurationChanged()) {
      requestCloseWidgetManager(navToggle);
      return;
    }
    closeWidgetManager(false);
    panelTransitions.get(manageWidgetsPanel)?.finish();
  }
  navOpen = open;
  if (open) {
    showAnimatedPanel(nav, focus ? focusCurrentNavigationItem : undefined, () => shell.classList.remove('nav-closed'));
  } else {
    shell.classList.add('nav-closed');
    hideAnimatedPanel(nav, () => {});
  }
  navToggle.setAttribute('aria-expanded', String(open));
  navToggle.setAttribute('aria-label', open ? 'Close navigation panel' : 'Open navigation panel');
  navToggle.dataset.tooltip = navToggle.getAttribute('aria-label');
  for (const button of sectionButtons) {
    const sectionId = button.dataset.section;
    const section = sections[sectionId];
    const selectedMenu = sectionId === menuSection;
    const currentPage = sectionId === currentPageSection;
    const badge = section.items.find(item => item.badge)?.badge;
    button.setAttribute('aria-expanded', String(open && selectedMenu));
    button.setAttribute('aria-label', `${section.label.replace('&', 'and')}${badge ? `, ${badge} notifications` : ''}`);
    button.dataset.tooltip = section.label;
    button.classList.toggle('is-active', open ? selectedMenu : currentPage);
    if (currentPage) button.setAttribute('aria-current', 'location');
    else button.removeAttribute('aria-current');
  }
  for (const link of directNavLinks) {
    if (link.dataset.page === currentPage) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
    link.classList.toggle('is-active', link.dataset.page === currentPage);
  }
  updateNavigationIsolation();
}

function focusCurrentNavigationItem() {
  const currentLink = sectionNav.querySelector('a[aria-current="page"]');
  const firstLink = sectionNav.querySelector('a');
  (currentLink || firstLink)?.focus();
}

function navigateToPage(pageId, pageLabel, sectionId, updateHistory = true) {
  if (pageId === 'support' && widgetManagerOpen) {
    if (widgetConfigurationChanged()) {
      pendingPageNavigation = { pageId, pageLabel, sectionId, updateHistory };
      requestCloseWidgetManager(document.activeElement);
      return;
    }
    closeWidgetManager(false);
  }
  const casesOpen = pageId === 'support';
  legacyScreen.hidden = true;
  dashboardContent.hidden = casesOpen;
  casesContent.hidden = !casesOpen;
  skipLink.href = casesOpen ? '#cases-content' : '#main-content';
  document.title = `${casesOpen ? 'My Cases' : 'Dashboard'} | HPE Financial Services Portal`;
  currentPage = pageId;
  currentPageSection = sectionId;
  renderNavigation();
  setNavigation(false);
  if (updateHistory && window.location.hash !== `#${pageId}`) {
    if (casesOpen || pageId === 'home') window.history.pushState(null, '', `#${pageId}`);
    else window.history.replaceState(null, '', `#${pageId}`);
  }
  dashboardStatus.textContent = casesOpen
    ? 'My Cases opened.'
    : pageId === 'home' ? 'Dashboard home is open.' : `${pageLabel} is not available in this static prototype.`;
  (casesOpen ? document.querySelector('#cases-heading') : mainHeading).focus();
}

initializeCases();
document.querySelector('.dashboard-brand').addEventListener('click', event => {
  event.preventDefault();
  navigateToPage('home', 'Home', 'home');
});
document.querySelector('#support-cases-link').addEventListener('click', event => {
  event.preventDefault();
  navigateToPage('support', 'Support', 'support');
});
window.addEventListener('popstate', () => {
  if (shell.hidden) return;
  const pageId = window.location.hash.slice(1) || 'home';
  if (pageId === 'home' || pageId === 'support') navigateToPage(pageId, sections[pageId].label, pageId, false);
});

function setPanel(open) {
  if (open && !widgetManagerOpen) panelTransitions.get(manageWidgetsPanel)?.finish();
  if (open && widgetManagerOpen) {
    if (widgetConfigurationChanged()) {
      openInboxAfterWidgetDiscard = true;
      requestCloseWidgetManager(panelOpen);
      return;
    }
    closeWidgetManager(false);
    panelTransitions.get(manageWidgetsPanel)?.finish();
  }
  panelVisible = open;
  panel.hidden = !open;
  shell.classList.toggle('panel-closed', !open);
  panelOpen.setAttribute('aria-expanded', String(open));
  panelOpen.setAttribute('aria-label', open ? 'Close inbox' : 'Open inbox');
  panelOpen.dataset.tooltip = panelOpen.getAttribute('aria-label');
  panelOpen.classList.toggle('is-active', open);
  updateNavigationIsolation();
}

function updateAccountSelectionCount() {
  accountSelectionCount.textContent = String(draftAccountIds.size);
  document.querySelector('#account-selector-label').textContent = `My Accounts (${appliedAccountIds.size})`;
}

function renderAccountOptions(focusId = null) {
  window.clearTimeout(accountLoadTimer);
  accountOptions.removeAttribute('aria-busy');
  const list = document.querySelector('.account-selector__list');
  const scrollTop = list.scrollTop;
  const previousCheckbox = focusId ? document.getElementById(`account-checkbox-${focusId}`) : null;
  const previousFocusTop = previousCheckbox?.getBoundingClientRect().top;
  const query = accountSearch.value.trim().toLowerCase();
  const matches = accounts.filter(account => [
    account.name, account.country, account.partyId, account.id, account.customerCode, account.businessUnit,
  ].filter(Boolean).join(' ').toLowerCase().includes(query));
  const selected = matches.filter(account => draftAccountIds.has(account.id));
  const available = matches.filter(account => !draftAccountIds.has(account.id));
  if (focusId && !query && !draftAccountIds.has(focusId)) {
    accountVisibleLimit = Math.max(accountVisibleLimit, available.findIndex(account => account.id === focusId) + 1);
  }
  accountOptions.replaceChildren();

  function makeRow(account) {
    const item = document.createElement('li');
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    const details = document.createElement('span');
    const name = document.createElement('span');
    const numberLine = document.createElement('span');
    const partyNumberLabel = document.createElement('span');
    const partyNumber = document.createElement('span');
    const accountDetails = document.createElement('span');

    label.className = 'account-selector__row';
    checkbox.className = 'account-selector__checkbox';
    checkbox.type = 'checkbox';
    checkbox.id = `account-checkbox-${account.id}`;
    checkbox.dataset.accountId = account.id;
    checkbox.checked = draftAccountIds.has(account.id);
    details.className = 'account-selector__details';
    name.className = 'account-selector__name';
    name.id = `account-name-${account.id}`;
    name.textContent = account.name;
    numberLine.className = 'account-selector__metadata';
    numberLine.id = `account-number-${account.id}`;
    partyNumberLabel.className = 'sr-only';
    partyNumberLabel.textContent = 'Party number ';
    partyNumber.className = 'account-selector__party-number';
    partyNumber.textContent = account.partyId;
    numberLine.append(partyNumberLabel, partyNumber, document.createTextNode(` · ${account.customerCode}`));
    accountDetails.className = 'account-selector__metadata';
    accountDetails.id = `account-location-${account.id}`;
    accountDetails.textContent = account.country;
    details.append(name, numberLine, accountDetails);

    if (account.businessUnit) {
      const businessUnit = document.createElement('span');
      businessUnit.className = account.emphasizeBusinessUnit
        ? 'account-selector__business-unit account-selector__business-unit--emphasis'
        : 'account-selector__business-unit';
      businessUnit.textContent = ` ${account.businessUnit}`;
      numberLine.append(businessUnit);
    }
    checkbox.setAttribute('aria-labelledby', `${name.id} ${numberLine.id}`);
    checkbox.setAttribute('aria-describedby', accountDetails.id);

    label.append(checkbox, details);
    item.append(label);
    return item;
  }

  function addHeading(title, id) {
    const heading = document.createElement('h3');
    heading.id = id;
    heading.textContent = title;
    return heading;
  }
  function addList(items, id, className = '') {
    const result = document.createElement('ul');
    result.setAttribute('aria-labelledby', id);
    result.className = className;
    for (const account of items) result.append(makeRow(account));
    accountOptions.append(result);
    return result;
  }
  function addHelper(text) {
    const helper = document.createElement('p');
    helper.className = 'account-selector__helper';
    helper.textContent = text;
    accountOptions.append(helper);
  }
  function addLoadMore(total, shown, description) {
    addHelper(`${shown} of ${total} ${description} loaded`);
    if (shown >= total) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'account-selector__load';
    button.textContent = 'Load 100 more';
    button.addEventListener('click', () => {
      button.disabled = true;
      button.textContent = 'Loading…';
      accountOptions.setAttribute('aria-busy', 'true');
      announceAccountStatus('Loading more accounts.');
      accountLoadTimer = window.setTimeout(() => {
        accountVisibleLimit += 100;
        accountOptions.removeAttribute('aria-busy');
        renderAccountOptions();
        const rows = [...accountOptions.querySelectorAll('ul:last-of-type input')];
        const firstNewRow = rows[shown] ?? rows.at(-1);
        firstNewRow?.focus({ preventScroll: true });
        firstNewRow?.scrollIntoView({ block: 'nearest' });
        announceAccountStatus(`${Math.min(accountVisibleLimit, total)} of ${total} ${description} loaded.`);
      }, 300);
    });
    accountOptions.append(button);
  }

  if (query) {
    accountOptions.append(addHeading(`Search results · ${matches.length} of ${accounts.length}`, 'account-search-results-heading'));
    addHelper('Search includes all authorized accounts, including unloaded results.');
    addList(matches.slice(0, accountVisibleLimit), 'account-search-results-heading');
    if (!matches.length) addHelper('No accounts found.');
    if (matches.length > accountVisibleLimit) addLoadMore(matches.length, accountVisibleLimit, 'results');
    addHelper(`${draftAccountIds.size} selected overall · ${selected.length} in these results`);
  } else {
    const groupHeading = document.createElement('div');
    groupHeading.className = 'account-selector__group-heading';
    groupHeading.append(addHeading(`Selected (${selected.length})`, 'selected-accounts-heading'));
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'account-selector__text-button';
    toggle.textContent = selectedAccountsExpanded ? 'Show fewer' : 'Show all';
    toggle.setAttribute('aria-expanded', String(selectedAccountsExpanded));
    toggle.setAttribute('aria-controls', 'selected-accounts-more');
    toggle.hidden = selected.length <= 1;
    toggle.addEventListener('click', () => {
      selectedAccountsExpanded = !selectedAccountsExpanded;
      renderAccountOptions();
      accountOptions.querySelector('[aria-controls="selected-accounts-more"]').focus({ preventScroll: true });
    });
    groupHeading.append(toggle);
    accountOptions.append(groupHeading);
    const selectedList = addList(selected.slice(0, 1), 'selected-accounts-heading');
    selectedList.id = 'selected-accounts-list';
    const selectedMore = addList(selected.slice(1), 'selected-accounts-heading');
    selectedMore.id = 'selected-accounts-more';
    selectedMore.hidden = !selectedAccountsExpanded;
    if (selected.length > 1 && !selectedAccountsExpanded) addHelper(`Showing 1 of ${selected.length} selected`);
    accountOptions.append(addHeading(`Available (${available.length})`, 'available-accounts-heading'));
    addList(available.slice(0, accountVisibleLimit), 'available-accounts-heading');
    addLoadMore(available.length, Math.min(accountVisibleLimit, available.length), 'available');
  }
  list.scrollTop = scrollTop;
  if (focusId) {
    const checkbox = document.getElementById(`account-checkbox-${focusId}`);
    const listBounds = list.getBoundingClientRect();
    const visibleCheckboxes = [...accountOptions.querySelectorAll('.account-selector__checkbox')].filter(input => {
      if (input.closest('[hidden]')) return false;
      const bounds = input.getBoundingClientRect();
      return bounds.top >= listBounds.top && bounds.bottom <= listBounds.bottom;
    });
    const focusTarget = visibleCheckboxes.includes(checkbox)
      ? checkbox
      : visibleCheckboxes.reduce((closest, input) => {
        const distance = Math.abs(input.getBoundingClientRect().top - previousFocusTop);
        const closestDistance = closest
          ? Math.abs(closest.getBoundingClientRect().top - previousFocusTop)
          : Infinity;
        return distance < closestDistance ? input : closest;
      }, null);
    (focusTarget ?? list).focus({ preventScroll: true });
  }
}

function announceAccountStatus(message) {
  document.querySelector('#account-selector-status').textContent = message;
}

function filterAccountOptions() {
  window.clearTimeout(accountLoadTimer);
  accountOptions.removeAttribute('aria-busy');
  accountVisibleLimit = 100;
  renderAccountOptions();
  window.clearTimeout(accountSearchTimer);
  accountSearchTimer = window.setTimeout(() => {
    const query = accountSearch.value.trim().toLowerCase();
    const count = accounts.filter(account => [
      account.name, account.country, account.partyId, account.id, account.customerCode, account.businessUnit,
    ].filter(Boolean).join(' ').toLowerCase().includes(query)).length;
    announceAccountStatus(query ? `${count} search results.` : 'Showing all accounts.');
  }, 250);
}

function positionAccountSelector() {
  if (!accountSelectorDialog.open) return;

  const triggerRect = accountSelectorTrigger.getBoundingClientRect();
  const viewportWidth = document.documentElement.clientWidth;
  const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
  const margin = 8;
  const gap = 8;
  const panelWidth = Math.max(0, Math.min(480, viewportWidth - margin * 2, triggerRect.right - margin));
  const maxPanelHeight = Math.max(0, Math.min(740, viewportHeight - margin * 2));
  const belowTop = triggerRect.bottom + gap;
  const belowSpace = viewportHeight - belowTop - margin;
  const aboveSpace = triggerRect.top - gap - margin;
  const placeAbove = belowSpace < Math.min(320, maxPanelHeight) && aboveSpace > belowSpace;
  const availableHeight = Math.max(0, Math.min(maxPanelHeight, placeAbove ? aboveSpace : belowSpace));
  const useViewport = availableHeight < Math.min(300, maxPanelHeight);
  const panelHeight = useViewport ? maxPanelHeight : availableHeight;
  const top = useViewport ? margin : placeAbove ? triggerRect.top - gap - panelHeight : belowTop;
  const left = Math.max(
    margin,
    Math.min(triggerRect.right - panelWidth, viewportWidth - panelWidth - margin),
  );

  accountSelectorDialog.style.width = `${panelWidth}px`;
  accountSelectorDialog.style.maxWidth = `${panelWidth}px`;
  accountSelectorDialog.style.height = `${panelHeight}px`;
  accountSelectorDialog.style.maxHeight = `${panelHeight}px`;
  accountSelectorDialog.style.left = `${left}px`;
  accountSelectorDialog.style.top = `${top}px`;
}

function openAccountSelector() {
  if (accountSelectorDialog.open) return;
  draftAccountIds = new Set(appliedAccountIds);
  accountSearch.value = '';
  selectedAccountsExpanded = false;
  filterAccountOptions();
  updateAccountSelectionCount();
  accountSelectorDialog.showModal();
  positionAccountSelector();
  accountSelectorTrigger.setAttribute('aria-expanded', 'true');
}

window.addEventListener('resize', positionAccountSelector);
window.visualViewport?.addEventListener('resize', positionAccountSelector);

function discardAccountSelectionDraft() {
  window.clearTimeout(accountLoadTimer);
  window.clearTimeout(accountSearchTimer);
  accountOptions.removeAttribute('aria-busy');
  draftAccountIds = new Set(appliedAccountIds);
  accountSearch.value = '';
  filterAccountOptions();
  updateAccountSelectionCount();
}

function closeAccountSelector() {
  if (!accountSelectorDialog.open) return;
  accountSelectorTrigger.setAttribute('aria-expanded', 'false');
  discardAccountSelectionDraft();
  accountSelectorDialog.close();
}

function showAccountNotification() {
  const count = appliedAccountIds.size;
  const message = count === 0
    ? 'No accounts are selected.'
    : `${count} ${count === 1 ? 'account is' : 'accounts are'} now selected.`;
  accountNotificationMessage.textContent = message;
  accountNotification.hidden = false;
  window.cancelAnimationFrame(accountNotificationFrame);
  accountNotificationAnnouncement.textContent = '';
  accountNotificationFrame = window.requestAnimationFrame(() => {
    accountNotificationAnnouncement.textContent = `Account selection updated. ${message} Dashboard figures and records updated.`;
  });
}

accountSelectorTrigger.addEventListener('click', openAccountSelector);
accountSelectorDialog.addEventListener('cancel', () => {
  accountSelectorTrigger.setAttribute('aria-expanded', 'false');
  discardAccountSelectionDraft();
});
accountOptions.addEventListener('change', event => {
  if (!(event.target instanceof HTMLInputElement) || !event.target.matches('.account-selector__checkbox')) return;
  const id = event.target.dataset.accountId;
  const checked = event.target.checked;
  if (checked) draftAccountIds.add(id);
  else draftAccountIds.delete(id);
  renderAccountOptions(id);
  updateAccountSelectionCount();
  const account = accounts.find(item => item.id === id);
  announceAccountStatus(`${account.name} ${checked ? 'selected' : 'deselected'}. ${draftAccountIds.size} of ${accounts.length} accounts selected.`);
});
accountSearch.addEventListener('input', filterAccountOptions);
document.querySelector('#select-all-accounts').addEventListener('click', () => {
  draftAccountIds = new Set(accounts.map(account => account.id));
  renderAccountOptions();
  updateAccountSelectionCount();
  announceAccountStatus(`${draftAccountIds.size} of ${accounts.length} accounts selected.`);
});
document.querySelector('#clear-account-selection').addEventListener('click', () => {
  draftAccountIds.clear();
  renderAccountOptions();
  updateAccountSelectionCount();
  announceAccountStatus('No accounts selected.');
});
document.querySelector('#account-selector-close').addEventListener('click', closeAccountSelector);
document.querySelector('#cancel-account-selection').addEventListener('click', closeAccountSelector);
document.querySelector('#apply-account-selection').addEventListener('click', () => {
  const changed = accounts.some(account => appliedAccountIds.has(account.id) !== draftAccountIds.has(account.id));
  if (changed) {
    appliedAccountIds = new Set(draftAccountIds);
    updateDashboard();
  }
  closeAccountSelector();
  if (changed) showAccountNotification();
});
accountSelectorDialog.addEventListener('close', () => {
  accountSelectorTrigger.setAttribute('aria-expanded', 'false');
  discardAccountSelectionDraft();
});
document.querySelector('#account-notification-close').addEventListener('click', () => {
  if (accountNotification.contains(document.activeElement)) accountSelectorTrigger.focus();
  accountNotification.hidden = true;
  window.cancelAnimationFrame(accountNotificationFrame);
  accountNotificationAnnouncement.textContent = '';
});
renderAccountOptions();
updateAccountSelectionCount();

navToggle.addEventListener('click', () => {
  if (navOpen) {
    setNavigation(false);
    return;
  }
  if (!sections[menuSection].items.length) menuSection = lastMenuSection;
  lastNavigationTrigger = navToggle;
  renderNavigation();
  setNavigation(true, true);
});
for (const button of sectionButtons) {
  button.addEventListener('click', () => {
    const sectionId = button.dataset.section;
    if (navOpen && menuSection === sectionId) {
      setNavigation(false);
      return;
    }
    menuSection = sectionId;
    lastMenuSection = sectionId;
    lastNavigationTrigger = button;
    renderNavigation();
    setNavigation(true, true);
  });
}
for (const link of directNavLinks) {
  link.addEventListener('click', event => {
    event.preventDefault();
    const pageId = link.dataset.page;
    navigateToPage(pageId, sections[pageId].label, pageId);
  });
}
sectionNav.addEventListener('click', event => {
  const link = event.target.closest('a[data-page]');
  if (!link) return;
  event.preventDefault();
  const section = sections[menuSection];
  const item = section.items.find(entry => entry.id === link.dataset.page);
  if (item) navigateToPage(item.id, item.label, menuSection);
});
panelOpen.addEventListener('click', () => {
  if (!panelVisible && navOpen) setNavigation(false);
  setPanel(!panelVisible);
});
document.querySelector('#panel-close').addEventListener('click', () => {
  setPanel(false);
  panelOpen.focus();
});
document.querySelector('#invoice-search-form').addEventListener('submit', event => event.preventDefault());

const leaseRows = [...document.querySelectorAll('#lease-rows tr')];
const invoiceRows = [...document.querySelectorAll('#invoice-rows tr')];
const supportRows = [...document.querySelectorAll('#support-rows tr')];
const requestRows = [...document.querySelectorAll('#request-rows tr')];
const contractRows = [...document.querySelectorAll('#contract-document-rows tr')];
const dashboardRows = [...leaseRows, ...invoiceRows, ...requestRows, ...contractRows];
const numberFormat = new Intl.NumberFormat('en-US');
const currencyFormat = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function updateDashboard() {
  const totals = accounts.reduce((result, account) => {
    if (appliedAccountIds.has(account.id)) {
      for (const key of Object.keys(result)) result[key] += account.metrics[key];
    }
    return result;
  }, { active: 0, maturing: 0, expired: 0, pastDue: 0 });
  document.querySelector('#active-contracts-value').textContent = numberFormat.format(totals.active);
  document.querySelector('#maturing-contracts-value').textContent = numberFormat.format(totals.maturing);
  document.querySelector('#expired-contracts-value').textContent = numberFormat.format(totals.expired);
  document.querySelector('#past-due-value').textContent = `USD ${currencyFormat.format(totals.pastDue)}`;

  const invoiceQuery = invoiceSearch.value.trim().toLowerCase();
  for (const row of dashboardRows) {
    const searchText = (row.dataset.searchText ?? row.textContent).toLowerCase();
    row.hidden = !appliedAccountIds.has(row.dataset.accountId)
      || (invoiceRows.includes(row) && !searchText.includes(invoiceQuery));
  }
  const visibleLeases = leaseRows.filter(row => !row.hidden).length;
  const visibleInvoices = invoiceRows.filter(row => !row.hidden).length;
  const selectedInvoices = invoiceRows.filter(row => appliedAccountIds.has(row.dataset.accountId)).length;
  document.querySelector('#lease-summary').textContent = `Expired first | Showing ${visibleLeases} of ${numberFormat.format(totals.active)} agreements`;
  document.querySelector('#lease-empty').hidden = visibleLeases > 0;
  document.querySelector('#invoice-summary').textContent = `Ordered by due date | Showing ${visibleInvoices} of ${selectedInvoices} invoices`;
  document.querySelector('#invoice-empty').hidden = visibleInvoices > 0;

  const selectedRequests = requestRows.filter(row => appliedAccountIds.has(row.dataset.accountId));
  for (const control of document.querySelectorAll('.request-totals [data-request-type]')) {
    const type = control.dataset.requestType;
    const count = selectedRequests.filter(row => row.dataset.requestType === type).length;
    control.textContent = `${type} (${count})`;
    if (control.matches('button')) {
      control.setAttribute('aria-label', `${count} ${type} ${count === 1 ? 'request' : 'requests'}`);
    }
  }
  const visibleRequests = requestRows.filter(row => !row.hidden).length;
  document.querySelector('#request-summary').textContent = `Ordered by most recently updated | Showing ${visibleRequests} of ${selectedRequests.length} requests`;
  document.querySelector('#request-empty').hidden = visibleRequests > 0;

  const visibleCases = supportRows.filter(row => !row.hidden).length;
  document.querySelector('#support-summary').textContent = `Showing ${visibleCases} of ${supportRows.length} recent cases for your contacts.`;
  document.querySelector('#support-empty').hidden = visibleCases > 0;

  const visibleContracts = contractRows.filter(row => !row.hidden).length;
  document.querySelector('#contracts-summary').textContent = `Ordered by most recent | Showing ${visibleContracts} of ${numberFormat.format(totals.active)} agreements`;
  document.querySelector('#contracts-empty').hidden = visibleContracts > 0;
}

function updateWidgetManager() {
  const rows = new Map([...widgetManagerList.querySelectorAll('.widget-option')].map(row => [row.dataset.widgetId, row]));
  for (const widgetId of draftWidgetOrder) {
    const row = rows.get(widgetId);
    if (!row) throw new Error(`Missing widget manager row: ${widgetId}`);
    widgetManagerList.append(row);
  }
  const orderedRows = [...widgetManagerList.querySelectorAll('.widget-option')];
  orderedRows.forEach((row, index) => {
    const widgetId = row.dataset.widgetId;
    row.querySelector('.widget-checkbox').checked = draftWidgetVisibility.has(widgetId);
    row.querySelector('[data-widget-move="up"]').disabled = index === 0;
    row.querySelector('[data-widget-move="down"]').disabled = index === orderedRows.length - 1;
  });
}

function announceWidgetPosition(widgetId) {
  const row = widgetManagerList.querySelector(`[data-widget-id="${widgetId}"]`);
  const label = row.querySelector('label').textContent.trim();
  const message = `${label} moved to position ${draftWidgetOrder.indexOf(widgetId) + 1} of ${draftWidgetOrder.length}.`;
  widgetManagerStatus.textContent = message;
}

function moveWidget(widgetId, targetIndex) {
  const sourceIndex = draftWidgetOrder.indexOf(widgetId);
  if (sourceIndex < 0 || targetIndex < 0 || targetIndex >= draftWidgetOrder.length || sourceIndex === targetIndex) return;
  draftWidgetOrder.splice(sourceIndex, 1);
  draftWidgetOrder.splice(targetIndex, 0, widgetId);
  updateWidgetManager();
  applyWidgetConfiguration(draftWidgetOrder, draftWidgetVisibility);
  announceWidgetPosition(widgetId);
}

function applyWidgetConfiguration(order = draftWidgetOrder, visibility = draftWidgetVisibility) {
  for (const widgetId of order) {
    const card = workspaceGrid.querySelector(`[data-widget-id="${widgetId}"]`);
    if (!card) throw new Error(`Missing dashboard widget: ${widgetId}`);
    card.hidden = !visibility.has(widgetId);
    workspaceGrid.append(card);
  }
}

function widgetConfigurationChanged() {
  return appliedWidgetOrder.some((widgetId, index) => draftWidgetOrder[index] !== widgetId)
    || draftWidgetVisibility.size !== appliedWidgetVisibility.size
    || [...draftWidgetVisibility].some(widgetId => !appliedWidgetVisibility.has(widgetId));
}

function openWidgetManager() {
  if (widgetManagerOpen) {
    requestCloseWidgetManager(manageWidgetsTrigger);
    return;
  }
  if (panelVisible) setPanel(false);
  draftWidgetOrder = [...appliedWidgetOrder];
  draftWidgetVisibility = new Set(appliedWidgetVisibility);
  widgetManagerStatus.textContent = '';
  updateWidgetManager();
  applyWidgetConfiguration(draftWidgetOrder, draftWidgetVisibility);
  if (!navOpen) panelTransitions.get(nav)?.finish();
  widgetManagerOpen = true;
  shell.classList.add('widget-manager-open');
  manageWidgetsTrigger.setAttribute('aria-expanded', 'true');
  showAnimatedPanel(manageWidgetsPanel, () => manageWidgetsTitle.focus(), () => shell.classList.remove('panel-closed'));
}

function closeWidgetManager(restoreFocus = true) {
  if (!widgetManagerOpen) return;
  widgetManagerOpen = false;
  manageWidgetsTrigger.setAttribute('aria-expanded', 'false');
  if (restoreFocus) manageWidgetsTrigger.focus();
  shell.classList.add('panel-closed');
  hideAnimatedPanel(manageWidgetsPanel, () => {
    shell.classList.remove('widget-manager-open');
  });
}

function requestCloseWidgetManager(returnFocus = document.activeElement) {
  if (!widgetManagerOpen) return;
  if (!widgetConfigurationChanged()) {
    closeWidgetManager();
    return;
  }
  discardReturnFocus = returnFocus instanceof HTMLElement ? returnFocus : manageWidgetsTrigger;
  widgetDiscardDialog.showModal();
  widgetDiscardKeep.focus();
}

function closeWidgetDiscardDialog(restoreFocus = true) {
  if (widgetDiscardDialog.open) widgetDiscardDialog.close();
  if (restoreFocus && discardReturnFocus?.isConnected) discardReturnFocus.focus();
  discardReturnFocus = null;
}

function cancelPendingPageNavigation() {
  if (pendingPageNavigation && !pendingPageNavigation.updateHistory) {
    window.history.replaceState(null, '', `#${currentPage}`);
  }
  pendingPageNavigation = null;
}

applyWidgetConfiguration();
manageWidgetsTrigger.addEventListener('click', openWidgetManager);
document.querySelector('#manage-widgets-close').addEventListener('click', event => requestCloseWidgetManager(event.currentTarget));
document.querySelector('#manage-widgets-cancel').addEventListener('click', event => requestCloseWidgetManager(event.currentTarget));
document.querySelector('#manage-widgets-save').addEventListener('click', () => {
  appliedWidgetOrder = [...draftWidgetOrder];
  appliedWidgetVisibility = new Set(draftWidgetVisibility);
  dashboardStatus.textContent = 'Dashboard widgets saved.';
  closeWidgetManager();
});
document.querySelector('#widget-discard-confirm').addEventListener('click', () => {
  const shouldOpenInbox = openInboxAfterWidgetDiscard;
  const shouldSignOut = signOutAfterWidgetDiscard;
  signOutAfterWidgetDiscard = false;
  const navigation = pendingPageNavigation;
  pendingPageNavigation = null;
  openInboxAfterWidgetDiscard = false;
  closeWidgetDiscardDialog(false);
  draftWidgetOrder = [...appliedWidgetOrder];
  draftWidgetVisibility = new Set(appliedWidgetVisibility);
  updateWidgetManager();
  applyWidgetConfiguration(draftWidgetOrder, draftWidgetVisibility);
  dashboardStatus.textContent = 'Widget changes discarded.';
  closeWidgetManager(!shouldOpenInbox && !navigation && !shouldSignOut);
  if (shouldSignOut) completeSignOut();
  else {
    if (shouldOpenInbox) setPanel(true);
    if (navigation) navigateToPage(navigation.pageId, navigation.pageLabel, navigation.sectionId, navigation.updateHistory);
  }
});
widgetDiscardKeep.addEventListener('click', () => {
  signOutAfterWidgetDiscard = false;
  cancelPendingPageNavigation();
  openInboxAfterWidgetDiscard = false;
  closeWidgetDiscardDialog();
});
widgetDiscardDialog.addEventListener('cancel', event => {
  event.preventDefault();
  signOutAfterWidgetDiscard = false;
  cancelPendingPageNavigation();
  openInboxAfterWidgetDiscard = false;
  closeWidgetDiscardDialog();
});
manageWidgetsPanel.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  event.preventDefault();
  requestCloseWidgetManager(event.target);
});
widgetManagerList.addEventListener('change', event => {
  const checkbox = event.target.closest('.widget-checkbox');
  if (!checkbox) return;
  const row = checkbox.closest('.widget-option');
  const widgetId = row.dataset.widgetId;
  if (checkbox.checked) draftWidgetVisibility.add(widgetId);
  else draftWidgetVisibility.delete(widgetId);
  const message = `${row.querySelector('label').textContent.trim()} ${checkbox.checked ? 'added to' : 'removed from'} the dashboard.`;
  applyWidgetConfiguration(draftWidgetOrder, draftWidgetVisibility);
  widgetManagerStatus.textContent = message;
});
widgetManagerList.addEventListener('click', event => {
  const button = event.target.closest('[data-widget-move]');
  if (!button || button.disabled) return;
  const row = button.closest('.widget-option');
  const index = draftWidgetOrder.indexOf(row.dataset.widgetId);
  const targetIndex = index + (button.dataset.widgetMove === 'up' ? -1 : 1);
  moveWidget(row.dataset.widgetId, targetIndex);
  (button.disabled ? row.querySelector('.widget-order-button:not(:disabled)') : button)?.focus();
});
widgetManagerList.addEventListener('pointerdown', event => {
  const handle = event.target.closest('.widget-drag-handle');
  if (!handle || event.button !== 0 || !event.isPrimary) return;
  pointerDrag = {
    widgetId: handle.closest('.widget-option').dataset.widgetId,
    startX: event.clientX,
    startY: event.clientY,
    active: false,
    dropIndex: null,
  };
  handle.setPointerCapture(event.pointerId);
});
function updateWidgetDropTarget(event) {
  if (!pointerDrag) return;
  const targetRow = document.elementFromPoint(event.clientX, event.clientY)?.closest('.widget-option');
  if (!targetRow || targetRow.dataset.widgetId === pointerDrag.widgetId) {
    pointerDrag.dropIndex = null;
    widgetManagerList.querySelectorAll('.is-drop-target').forEach(row => row.classList.remove('is-drop-target'));
    return;
  }
  const remaining = draftWidgetOrder.filter(widgetId => widgetId !== pointerDrag.widgetId);
  const targetIndex = remaining.indexOf(targetRow.dataset.widgetId);
  if (targetIndex < 0) {
    pointerDrag.dropIndex = null;
    return;
  }
  const targetRect = targetRow.getBoundingClientRect();
  pointerDrag.dropIndex = targetIndex + Number(event.clientY > targetRect.top + targetRect.height / 2);
  widgetManagerList.querySelectorAll('.is-drop-target').forEach(row => row.classList.remove('is-drop-target'));
  targetRow.classList.add('is-drop-target');
}
widgetManagerList.addEventListener('pointermove', event => {
  if (!pointerDrag) return;
  if (!pointerDrag.active) {
    if (Math.hypot(event.clientX - pointerDrag.startX, event.clientY - pointerDrag.startY) < 6) return;
    pointerDrag.active = true;
    widgetManagerList.querySelector(`[data-widget-id="${pointerDrag.widgetId}"]`).classList.add('is-dragging');
  }
  updateWidgetDropTarget(event);
});
widgetManagerList.addEventListener('pointerup', event => {
  if (!pointerDrag) return;
  if (pointerDrag.active) {
    updateWidgetDropTarget(event);
    const { widgetId, dropIndex } = pointerDrag;
    if (dropIndex !== null) moveWidget(widgetId, dropIndex);
  }
  finishWidgetPointerDrag();
});
function finishWidgetPointerDrag() {
  widgetManagerList.querySelectorAll('.is-dragging, .is-drop-target').forEach(row => row.classList.remove('is-dragging', 'is-drop-target'));
  pointerDrag = null;
}
widgetManagerList.addEventListener('pointercancel', finishWidgetPointerDrag);
widgetManagerList.addEventListener('lostpointercapture', finishWidgetPointerDrag);

invoiceSearch.addEventListener('input', () => {
  updateDashboard();
  const count = invoiceRows.filter(row => !row.hidden).length;
  dashboardStatus.textContent = invoiceSearch.value.trim()
    ? `${count} invoice ${count === 1 ? 'result' : 'results'} found.`
    : `Showing all ${count} invoice.`;
});
updateDashboard();
document.querySelector('#dashboard-refresh').addEventListener('click', () => {
  dashboardStatus.textContent = 'This prototype is showing the latest static sample data.';
});
themeToggle.addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  const theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  themeToggle.setAttribute('aria-pressed', String(dark));
  themeToggle.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
  themeToggle.dataset.tooltip = themeToggle.getAttribute('aria-label');
  updateDashboardAssets(theme);
});
renderNavigation();
setDashboardThemeInitial();

function setDashboardThemeInitial() {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
  themeToggle.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`);
  themeToggle.dataset.tooltip = themeToggle.getAttribute('aria-label');
  updateDashboardAssets(theme);
}

setNavigation(false);
setPanel(false);
window.addEventListener('resize', updateNavigationIsolation);
skipLink.addEventListener('click', event => {
  event.preventDefault();
  if (navOpen) setNavigation(false);
  document.querySelector(skipLink.getAttribute('href')).focus();
});

for (const button of document.querySelectorAll('.dashboard-rail [data-tooltip]')) {
  const resetTooltip = () => {
    if (!button.matches(':hover, :focus-visible')) delete button.dataset.tooltipDismissed;
  };
  button.addEventListener('pointerleave', resetTooltip);
  button.addEventListener('blur', resetTooltip);
}
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  for (const button of document.querySelectorAll('.dashboard-rail [data-tooltip]:hover, .dashboard-rail [data-tooltip]:focus-visible')) {
    button.dataset.tooltipDismissed = '';
  }
  if (navOpen && (nav.contains(document.activeElement)
    || (panelTransitions.has(nav) && document.activeElement === lastNavigationTrigger))) {
    event.preventDefault();
    setNavigation(false);
    lastNavigationTrigger.focus();
  } else if (widgetManagerOpen && panelTransitions.has(manageWidgetsPanel)
    && document.activeElement === manageWidgetsTrigger) {
    event.preventDefault();
    requestCloseWidgetManager(manageWidgetsTrigger);
  }
});
