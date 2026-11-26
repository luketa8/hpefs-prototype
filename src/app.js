import { sections, filterItems } from './navigation.js';

const shell = document.querySelector('#shell');
const loginView = document.querySelector('#login-view');
const skipLink = document.querySelector('.skip-link');
const loginNotice = document.querySelector('#login-notice');
const loginVideo = document.querySelector('#login-video');
const reducedMotionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const nav = document.querySelector('#local-nav');
const navTitle = document.querySelector('#nav-title');
const sectionNav = document.querySelector('#section-nav');
const navToggle = document.querySelector('#nav-toggle');
const sectionButtons = [...document.querySelectorAll('[data-section]')];
const panel = document.querySelector('#side-panel');
const panelOpen = document.querySelector('#panel-open');
const search = document.querySelector('#search');
const searchStatus = document.querySelector('#search-status');
const dashboardStatus = document.querySelector('#dashboard-status');
const dashboardSearch = document.querySelector('#dashboard-search-input');
const invoiceSearch = document.querySelector('#invoice-search');
const themeToggle = document.querySelector('#theme-toggle');
const accountSelectorTrigger = document.querySelector('#account-selector-trigger');
const accountSelectorLabel = document.querySelector('#account-selector-label');
const accountSelectorDialog = document.querySelector('#account-selector-dialog');
const accountSearch = document.querySelector('#account-search');
const accountOptions = document.querySelector('#account-options');
const accountSelectionCount = document.querySelector('#account-selection-selected-count');
const accountNotification = document.querySelector('#account-notification');
const accountNotificationMessage = document.querySelector('#account-notification-message');
const accountNotificationAnnouncement = document.querySelector('#account-notification-announcement');
const accounts = [
  {
    id: '561957912',
    name: 'KST Data Inc.',
    partyId: '1041021917',
    country: 'United Kingdom',
    customerCode: 'GPO-21001',
    businessUnit: 'Managed services',
  },
  {
    id: '561957913',
    name: 'KST Data Inc.',
    partyId: '1041021917',
    country: 'United Kingdom',
    customerCode: 'GPO-21002',
    businessUnit: 'Enterprise infrastructure',
  },
  {
    id: '561957917',
    name: 'Hewlett Packard Enterprise / Enduser Entity Name plc',
    partyId: '1041032200',
    country: 'Ireland',
    customerCode: 'GPO-21006',
    businessUnit: 'GreenLake services',
  },
  {
    id: '561957914',
    name: 'KST Data Inc. / Kyndryl Switzerland GmbH',
    partyId: '1041021918',
    country: 'Switzerland',
    customerCode: 'GPO-21003',
    businessUnit: 'Cloud operations',
  },
  {
    id: '561957915',
    name: 'Apogee Corporation Limited',
    partyId: '1001691869',
    country: 'United Kingdom',
    customerCode: 'GPO-21004',
  },
  {
    id: '561957916',
    name: 'Speyer GmbH',
    partyId: '1040378619',
    country: 'Germany',
    customerCode: 'GPO-21005',
    businessUnit: 'AUS / blanket access',
    emphasizeBusinessUnit: true,
  },
];
let currentSection = 'overview';
let navOpen = true;
let panelVisible = true;
let loginVideoTimeout;
let accountNotificationFrame;
let loginVideoHasPlayed = false;
let lastNavigationQuery = '';
let appliedAccountIds = new Set(accounts.map(account => account.id));
let draftAccountIds = new Set(appliedAccountIds);

const dashboardAssetFiles = {
  'open-navigation': 'open-navigation.svg',
  home: 'home.svg',
  contracts: 'contracts.svg',
  invoices: 'invoices.svg',
  reports: 'reports.svg',
  assets: 'assets.svg',
  support: 'support.svg',
  help: 'help.svg',
  settings: 'settings.svg',
  'sidebar-divider': 'sidebar-divider.svg',
  notification: 'app-menu-a.svg',
  'theme-toggle': 'app-menu-b.svg',
  avatar: 'avatar.png',
  logo: 'hpe-logo.svg',
  'header-search': 'header-search.svg',
  'invoice-search': 'search.svg',
  'account-chevron': 'account-chevron.svg',
  refresh: 'refresh.svg',
  arrow: 'invoice-link.svg',
  'status-warning': 'status-warning.svg',
  'status-info': 'status-info.svg',
  'status-critical': 'status-critical.svg',
  more: 'more.svg',
  download: 'download.svg',
};
const darkDashboardAssetFiles = {
  arrow: 'kpi-icon.svg',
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
  if (reducedMotionPreference.matches || loginVideoHasPlayed) {
    loginVideo.autoplay = false;
    loginVideo.pause();
    loginVideo.hidden = true;
    return;
  }
  loginVideo.hidden = false;
  loginVideo.preload = 'auto';
  loginVideo.autoplay = true;
  loginVideo.play().then(() => {
    if (loginView.hidden || reducedMotionPreference.matches) {
      stopLoginVideo();
      return;
    }
    loginVideoHasPlayed = true;
    loginVideoTimeout = window.setTimeout(() => {
      loginVideo.pause();
      loginVideo.autoplay = false;
      loginVideo.hidden = true;
    }, 5000);
  }).catch(error => {
    loginVideo.autoplay = false;
    loginVideo.hidden = true;
    if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') {
      console.error('Unable to play the decorative login video; its static poster remains available.', error);
    }
  });
}

function stopLoginVideo() {
  window.clearTimeout(loginVideoTimeout);
  loginVideo.pause();
  loginVideo.autoplay = false;
  loginVideo.hidden = true;
}

reducedMotionPreference.addEventListener('change', () => {
  if (reducedMotionPreference.matches) {
    loginVideoHasPlayed = true;
    stopLoginVideo();
  } else playLoginVideo();
});
playLoginVideo();

document.querySelector('#sign-in').addEventListener('click', () => {
  stopLoginVideo();
  loginView.hidden = true;
  shell.hidden = false;
  shell.classList.add('dashboard-active');
  skipLink.href = '#main-content';
  document.title = 'Dashboard | HPE Financial Services Portal';
  currentSection = 'workspace';
  renderNavigation();
  setNavigation(false);
  setPanel(false);
  document.querySelector('#main-heading').focus();
});

for (const button of document.querySelectorAll('[data-prototype-message]')) {
  button.addEventListener('click', () => {
    if (button.closest('#login-view')) {
      loginNotice.classList.remove('sr-only');
      loginNotice.textContent = button.dataset.prototypeMessage;
    } else dashboardStatus.textContent = button.dataset.prototypeMessage;
  });
}

function renderNavigation(announceAll = false) {
  const section = sections[currentSection];
  const items = filterItems(section.items, search.value);
  navTitle.textContent = section.label;
  sectionNav.replaceChildren();
  const heading = document.createElement('p');
  heading.className = 'nav-label';
  heading.textContent = section.group;
  sectionNav.append(heading);
  if (items.length) {
    const list = document.createElement('ul');
    for (const item of items) {
      const li = document.createElement('li');
      const link = document.createElement('a');
      link.href = '#main-content';
      link.textContent = item;
      li.append(link);
      list.append(li);
    }
    sectionNav.append(list);
  } else {
    const empty = document.createElement('p');
    empty.className = 'nav-empty';
    empty.textContent = 'No matching navigation items.';
    sectionNav.append(empty);
  }
  const query = search.value.trim();
  searchStatus.textContent = query
    ? `${items.length} navigation ${items.length === 1 ? 'item' : 'items'} found.`
    : announceAll ? `Showing all ${section.items.length} navigation items.` : '';
  lastNavigationQuery = query;
}

function setNavigation(open) {
  navOpen = open;
  nav.hidden = !open;
  shell.classList.toggle('nav-closed', !open);
  navToggle.setAttribute('aria-expanded', String(open));
  navToggle.setAttribute('aria-label', open ? 'Close navigation panel' : 'Open navigation panel');
  for (const button of sectionButtons) {
    const selected = button.dataset.section === currentSection;
    button.setAttribute('aria-expanded', String(open && selected));
    button.setAttribute('aria-pressed', String(selected));
    button.classList.toggle('is-active', selected);
  }
}

function setPanel(open) {
  panelVisible = open;
  panel.hidden = !open;
  shell.classList.toggle('panel-closed', !open);
  panelOpen.setAttribute('aria-expanded', String(open));
  panelOpen.setAttribute('aria-label', open ? 'Close notifications' : 'Open notifications');
  panelOpen.classList.toggle('is-active', open);
}

function updateAccountSelectionCount() {
  accountSelectionCount.textContent = String(draftAccountIds.size);
}

function updateAccountSelectorLabel() {
  const count = appliedAccountIds.size;
  accountSelectorLabel.textContent = count === accounts.length
    ? 'All accounts | EUR'
    : `${count} ${count === 1 ? 'account' : 'accounts'} | EUR`;
}

function renderAccountOptions() {
  accountOptions.replaceChildren();
  for (const account of accounts) {
    const item = document.createElement('li');
    const label = document.createElement('label');
    const checkbox = document.createElement('input');
    const details = document.createElement('span');
    const name = document.createElement('span');
    const metadata = document.createElement('span');
    const accountDetails = document.createElement('span');

    label.className = 'account-selector__row';
    checkbox.className = 'account-selector__checkbox';
    checkbox.type = 'checkbox';
    checkbox.id = `account-checkbox-${account.id}`;
    checkbox.dataset.accountId = account.id;
    checkbox.checked = draftAccountIds.has(account.id);
    checkbox.setAttribute('aria-labelledby', `account-name-${account.id}`);
    details.className = 'account-selector__details';
    metadata.className = 'account-selector__metadata';
    metadata.id = `account-id-details-${account.id}`;
    metadata.textContent = `Party ID ${account.partyId}  |  Account ID ${account.id}`;
    name.className = 'account-selector__name';
    name.id = `account-name-${account.id}`;
    name.textContent = account.name;
    accountDetails.className = 'account-selector__metadata';
    accountDetails.id = `account-location-${account.id}`;
    accountDetails.textContent = `${account.country}  |  Customer code ${account.customerCode}`;
    details.append(name, metadata, accountDetails);
    const descriptionIds = [metadata.id, accountDetails.id];

    if (account.businessUnit) {
      const businessUnit = document.createElement('span');
      businessUnit.className = account.emphasizeBusinessUnit
        ? 'account-selector__business-unit account-selector__business-unit--emphasis'
        : 'account-selector__business-unit';
      businessUnit.id = `account-business-unit-${account.id}`;
      businessUnit.textContent = account.emphasizeBusinessUnit
        ? account.businessUnit
        : `Business unit: ${account.businessUnit}`;
      details.append(businessUnit);
      descriptionIds.push(businessUnit.id);
    }
    checkbox.setAttribute('aria-describedby', descriptionIds.join(' '));

    label.append(checkbox, details);
    item.append(label);
    accountOptions.append(item);
  }
}

function filterAccountOptions() {
  const query = accountSearch.value.trim().toLowerCase();
  for (const item of accountOptions.children) {
    item.hidden = !item.textContent.toLowerCase().includes(query);
  }
}

function positionAccountSelector() {
  if (!accountSelectorDialog.open) return;

  const triggerRect = accountSelectorTrigger.getBoundingClientRect();
  const viewportWidth = document.documentElement.clientWidth;
  const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
  const margin = 8;
  const gap = 8;
  const panelWidth = Math.max(0, Math.min(640, viewportWidth - margin * 2, triggerRect.right - margin));
  const maxPanelHeight = Math.max(0, Math.min(800, viewportHeight - margin * 2));
  const belowTop = triggerRect.bottom + gap;
  const belowSpace = viewportHeight - belowTop - margin;
  const aboveSpace = triggerRect.top - gap - margin;
  const placeAbove = belowSpace < Math.min(320, maxPanelHeight) && aboveSpace > belowSpace;
  const panelHeight = Math.max(0, Math.min(maxPanelHeight, placeAbove ? aboveSpace : belowSpace));
  const top = placeAbove ? triggerRect.top - gap - panelHeight : belowTop;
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
  renderAccountOptions();
  filterAccountOptions();
  updateAccountSelectionCount();
  accountSelectorDialog.showModal();
  positionAccountSelector();
  accountSelectorTrigger.setAttribute('aria-expanded', 'true');
}

window.addEventListener('resize', positionAccountSelector);
window.visualViewport?.addEventListener('resize', positionAccountSelector);

function discardAccountSelectionDraft() {
  draftAccountIds = new Set(appliedAccountIds);
  accountSearch.value = '';
  renderAccountOptions();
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
    accountNotificationAnnouncement.textContent = `Account selection updated. ${message}`;
  });
}

accountSelectorTrigger.addEventListener('click', openAccountSelector);
accountSelectorDialog.addEventListener('cancel', () => {
  accountSelectorTrigger.setAttribute('aria-expanded', 'false');
  discardAccountSelectionDraft();
});
accountOptions.addEventListener('change', event => {
  if (!(event.target instanceof HTMLInputElement) || !event.target.matches('.account-selector__checkbox')) return;
  if (event.target.checked) draftAccountIds.add(event.target.dataset.accountId);
  else draftAccountIds.delete(event.target.dataset.accountId);
  updateAccountSelectionCount();
});
accountSearch.addEventListener('input', filterAccountOptions);
document.querySelector('#select-all-accounts').addEventListener('click', () => {
  draftAccountIds = new Set(accounts.map(account => account.id));
  renderAccountOptions();
  filterAccountOptions();
  updateAccountSelectionCount();
});
document.querySelector('#clear-account-selection').addEventListener('click', () => {
  draftAccountIds.clear();
  renderAccountOptions();
  filterAccountOptions();
  updateAccountSelectionCount();
});
document.querySelector('#account-selector-close').addEventListener('click', closeAccountSelector);
document.querySelector('#cancel-account-selection').addEventListener('click', closeAccountSelector);
document.querySelector('#apply-account-selection').addEventListener('click', () => {
  const changed = accounts.some(account => appliedAccountIds.has(account.id) !== draftAccountIds.has(account.id));
  if (changed) {
    appliedAccountIds = new Set(draftAccountIds);
    updateAccountSelectorLabel();
  }
  closeAccountSelector();
  if (changed) showAccountNotification();
});
accountSelectorDialog.addEventListener('close', () => {
  accountSelectorTrigger.setAttribute('aria-expanded', 'false');
  discardAccountSelectionDraft();
});
document.querySelector('#account-notification-close').addEventListener('click', () => {
  accountNotification.hidden = true;
  window.cancelAnimationFrame(accountNotificationFrame);
  accountNotificationAnnouncement.textContent = '';
});
updateAccountSelectorLabel();
renderAccountOptions();
updateAccountSelectionCount();

navToggle.addEventListener('click', () => setNavigation(!navOpen));
document.querySelector('#nav-close').addEventListener('click', () => {
  setNavigation(false);
  navToggle.focus();
});
for (const button of sectionButtons) {
  button.addEventListener('click', () => {
    if (navOpen && currentSection === button.dataset.section) {
      setNavigation(false);
      return;
    }
    currentSection = button.dataset.section;
    search.value = '';
    renderNavigation();
    setNavigation(true);
  });
}
panelOpen.addEventListener('click', () => setPanel(!panelVisible));
document.querySelector('#panel-close').addEventListener('click', () => {
  setPanel(false);
  panelOpen.focus();
});
search.addEventListener('input', () => {
  if (!navOpen) setNavigation(true);
  renderNavigation(Boolean(lastNavigationQuery) && !search.value.trim());
});
document.querySelector('#search-form').addEventListener('submit', event => event.preventDefault());
document.querySelector('#dashboard-search-form').addEventListener('submit', event => event.preventDefault());
document.querySelector('#invoice-search-form').addEventListener('submit', event => event.preventDefault());

function filterRows(input, rows, label) {
  const query = input.value.trim().toLowerCase();
  let visibleCount = 0;
  for (const row of rows) {
    const visible = !query || row.dataset.searchText.includes(query);
    row.hidden = !visible;
    if (visible) visibleCount += 1;
  }
  dashboardStatus.textContent = query
    ? `${visibleCount} ${label} ${visibleCount === 1 ? 'result' : 'results'} found.`
    : `Showing all ${visibleCount} ${label}.`;
}

const leaseRows = [...document.querySelectorAll('#lease-rows tr')];
const invoiceRows = [...document.querySelectorAll('#invoice-rows tr')];
dashboardSearch.addEventListener('input', () => {
  filterRows(dashboardSearch, [...leaseRows, ...invoiceRows], 'dashboard');
});
invoiceSearch.addEventListener('input', () => filterRows(invoiceSearch, invoiceRows, 'invoice'));
document.querySelector('#dashboard-refresh').addEventListener('click', () => {
  dashboardStatus.textContent = 'This prototype is showing the latest static sample data.';
});
themeToggle.addEventListener('click', () => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  const theme = dark ? 'dark' : 'light';
  document.documentElement.dataset.theme = theme;
  themeToggle.setAttribute('aria-pressed', String(dark));
  themeToggle.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
  updateDashboardAssets(theme);
});
renderNavigation();
setDashboardThemeInitial();

function setDashboardThemeInitial() {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  themeToggle.setAttribute('aria-pressed', String(theme === 'dark'));
  themeToggle.setAttribute('aria-label', `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`);
  updateDashboardAssets(theme);
}

setNavigation(false);
setPanel(false);
