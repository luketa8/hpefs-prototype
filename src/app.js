import { sections, filterItems } from './navigation.js';

const shell = document.querySelector('#shell');
const loginView = document.querySelector('#login-view');
const skipLink = document.querySelector('.skip-link');
const loginNotice = document.querySelector('#login-notice');
const loginVideo = document.querySelector('#login-video');
const videoToggle = document.querySelector('#video-toggle');
const videoToggleLabel = document.querySelector('#video-toggle-label');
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
let currentSection = 'overview';
let navOpen = true;
let panelVisible = true;

function updateVideoToggle() {
  if (reducedMotionPreference.matches) {
    videoToggle.hidden = true;
    return;
  }
  videoToggleLabel.textContent = loginVideo.paused ? 'Play background video' : 'Pause background video';
  videoToggle.hidden = false;
}

function playLoginVideo() {
  if (reducedMotionPreference.matches) {
    loginVideo.autoplay = false;
    loginVideo.pause();
    videoToggle.hidden = true;
    return;
  }
  loginVideo.preload = 'auto';
  loginVideo.autoplay = true;
  loginVideo.play().catch(error => {
    loginVideo.autoplay = false;
    updateVideoToggle();
    if (error.name !== 'NotAllowedError' && error.name !== 'AbortError') {
      console.error('Unable to play the decorative login video; its static poster remains available.', error);
    }
  });
}

loginVideo.addEventListener('play', updateVideoToggle);
loginVideo.addEventListener('pause', updateVideoToggle);
videoToggle.addEventListener('click', () => {
  if (loginVideo.paused) playLoginVideo();
  else {
    loginVideo.autoplay = false;
    loginVideo.pause();
    updateVideoToggle();
  }
});
reducedMotionPreference.addEventListener('change', () => {
  if (reducedMotionPreference.matches) {
    loginVideo.autoplay = false;
    loginVideo.pause();
    videoToggle.hidden = true;
  } else playLoginVideo();
});
playLoginVideo();

document.querySelector('#sign-in').addEventListener('click', () => {
  loginVideo.pause();
  loginVideo.autoplay = false;
  videoToggle.hidden = true;
  loginView.hidden = true;
  shell.hidden = false;
  skipLink.href = '#main-content';
  document.title = 'Prototype workspace | HPE Financial Services Portal';
  document.querySelector('#main-heading').focus();
});

for (const button of document.querySelectorAll('[data-prototype-message]')) {
  button.addEventListener('click', () => {
    loginNotice.textContent = button.dataset.prototypeMessage;
    loginNotice.hidden = false;
  });
}

function renderNavigation() {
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
  searchStatus.textContent = search.value.trim() ? `${items.length} navigation ${items.length === 1 ? 'item' : 'items'} found.` : '';
}

function setNavigation(open) {
  navOpen = open;
  nav.hidden = !open;
  shell.classList.toggle('nav-closed', !open);
  navToggle.setAttribute('aria-expanded', String(open));
  for (const button of sectionButtons) {
    const selected = open && button.dataset.section === currentSection;
    button.setAttribute('aria-expanded', String(selected));
    button.classList.toggle('is-active', selected);
  }
}

function setPanel(open) {
  panelVisible = open;
  panel.hidden = !open;
  shell.classList.toggle('panel-closed', !open);
  panelOpen.setAttribute('aria-expanded', String(open));
  panelOpen.setAttribute('aria-label', open ? 'Close side panel' : 'Open side panel');
  panelOpen.classList.toggle('is-active', open);
}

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
document.querySelector('#search-form').addEventListener('submit', event => event.preventDefault());
search.addEventListener('input', () => {
  if (!navOpen) setNavigation(true);
  renderNavigation();
});
document.querySelector('#theme-toggle').addEventListener('click', event => {
  const dark = document.documentElement.dataset.theme !== 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  event.currentTarget.setAttribute('aria-label', `Switch to ${dark ? 'light' : 'dark'} theme`);
  event.currentTarget.querySelector('use').setAttribute('href', dark ? '#icon-sun' : '#icon-moon');
});
renderNavigation();
setNavigation(true);
setPanel(true);
