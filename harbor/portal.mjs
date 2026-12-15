import './browser.mjs';
import { getRelay, saveRelay, forgetKey, portalBase, getBackupRelay, saveBackupRelay, setupLinkResult, useRelayForSession } from './relay-settings.mjs';
import { createGameRelay } from './game-relay.mjs';
const $ = selector => document.querySelector(selector);
let gameFrame = null;
let activeGame = null;
let startingGame = false;
let closingGame = null;
let currentView = 'browser';
const gameURL = new URL('https://cdn.jsdelivr.net/gh/ParrrotVR/tbw-web@eff26e9a2c3d335135c6c62e8745aafc60051df6/index.svg');
if (location.hostname.endsWith('jsdelivr.net')) gameURL.host = location.host;
const games = {
  tbw: { title: 'Tactical Breach Wizards', url: gameURL.href, action: '#game-card-action' },
  gd: { title: 'Geometry Dash', url: new URL('games/geometry-dash.html', portalBase).href, action: '#gd-card-action' },
};
const gameRequest = createGameRelay((text, needsConnection, connection) => {
  if (activeGame !== 'gd') return;
  const message = $('#game-message');
  message.textContent = text;
  message.hidden = !text;
  if (connection) {
    const status = $('#game-network-status');
    status.hidden = false;
    status.textContent = connection.state === 'connected' ? 'Online via Harbor' :
      connection.state === 'connecting' ? 'Connecting via Harbor…' : 'Online request failed';
    status.title = connection.fallback ? 'Connected through Harbor and the game’s public level relay.' : 'Game requests go through your Harbor server.';
  }
  if (needsConnection) openConnection();
});
window.HarborGameNetwork = Object.freeze({
  request(source, input, options) {
    if (activeGame !== 'gd' || source !== gameFrame?.contentWindow) {
      return Promise.reject(new Error('Open Geometry Dash from the Games page to connect its online services.'));
    }
    return gameRequest(input, options);
  },
});
function updateGameCards() {
  for (const [id, game] of Object.entries(games)) {
    $(game.action).textContent = gameFrame && activeGame === id ? 'Resume game ↗' : 'Play game ↗';
  }
}
function gameWindow() {
  const queue = gameFrame ? [gameFrame.contentWindow] : [];
  for (let count = 0; queue.length && count < 6; count++) {
    const candidate = queue.shift();
    try {
      if (candidate.unityInstance?.Module || candidate.HarborGame) return candidate;
      for (let i = 0; i < Math.min(candidate.frames.length, 3); i++) queue.push(candidate.frames[i]);
    } catch {}
  }
  return null;
}
function pauseGame(pause) {
  const target = gameWindow();
  try {
    if (target?.HarborGame) { target.HarborGame.pause(pause); return; }
    const module = target?.unityInstance?.Module;
    if (pause) { module?.pauseMainLoop?.(); target?.dispatchEvent(new Event('blur')); }
    else module?.resumeMainLoop?.();
  } catch {}
}
function view(name) {
  const previousView = currentView;
  currentView = name;
  document.body.dataset.view = name;
  $('#games-view').hidden = name !== 'games';
  $('#game-view').hidden = name !== 'game';
  $('#site-view').hidden = name !== 'site';
  $('#view-browser').setAttribute('aria-current', name === 'browser' ? 'page' : 'false');
  $('#view-games').setAttribute('aria-current', name === 'games' || name === 'game' ? 'page' : 'false');
  pauseGame(name !== 'game');
  if (name === 'browser' && previousView !== 'browser') window.harbor.activateTab(window.harbor.state.activeId);
}
function releaseWebsites() {
  const state = window.harbor.state;
  for (const tab of state.tabs) {
    tab.observers.forEach(observer => observer.disconnect());
    tab.observers = [];
    tab.iframe?.remove();
    tab.iframe = null; tab.frame = null; tab.loaded = false; tab.loading = false;
  }
  if (state.controller) state.controller.frames = [];
  state.frame = null;
}
async function startGame(id) {
  if (startingGame || !games[id]) return;
  startingGame = true;
  try {
    if (closingGame) await closingGame;
    if (gameFrame && activeGame !== id) await closeGame();
    if (!gameFrame) {
      releaseWebsites();
      activeGame = id;
      gameFrame = document.createElement('iframe');
      gameFrame.title = games[id].title;
      gameFrame.allow = 'autoplay; fullscreen; gamepad; clipboard-write';
      gameFrame.allowFullscreen = true;
      gameFrame.addEventListener('load', () => pauseGame(currentView !== 'game'));
      gameFrame.src = games[id].url;
      $('#game-title').textContent = games[id].title;
      $('#game-network-status').hidden = id !== 'gd';
      $('#game-network-status').textContent = 'Online requests use Harbor';
      $('#game-message').hidden = true;
      $('#game-player').append(gameFrame);
      updateGameCards();
    }
    view('game');
    gameFrame.focus();
  } catch (error) {
    view(gameFrame ? 'game' : 'games');
    const message = $('#game-message');
    message.hidden = false; message.textContent = error.message || 'The game could not be opened.';
  } finally { startingGame = false; }
}
function closeGame() {
  if (closingGame) return closingGame;
  if (!gameFrame) return Promise.resolve();
  closingGame = saveAndCloseGame().finally(() => { closingGame = null; });
  return closingGame;
}
async function saveAndCloseGame() {
  const button = $('#game-close');
  button.disabled = true; button.textContent = 'Saving…';
  const message = $('#game-message'); message.hidden = true;
  try {
    const target = gameWindow();
    const module = target?.unityInstance?.Module;
    if (target?.HarborGame) {
      await target.HarborGame.save();
    } else if (module?.calledRun && module.TBWFileSystem) {
      pauseGame(true);
      const saveButton = target.document.getElementById('save-now');
      if (saveButton && !saveButton.disabled) saveButton.click();
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('Saving is taking longer than expected. Keep the game open and try again.')), 20000);
        module.TBWFileSystem.syncfs(false, error => { clearTimeout(timer); if (error) reject(error); else resolve(); });
      });
    }
    gameFrame.remove(); gameFrame = null; activeGame = null;
    updateGameCards();
    document.body.classList.remove('game-expanded');
    view('games');
  } catch (error) {
    message.hidden = false; message.textContent = error.message || 'The save could not be completed. The game is still open.';
    pauseGame(currentView !== 'game');
    throw error;
  } finally { button.disabled = false; button.textContent = 'Save & close'; }
}
// MOVIES: placeholder until the movies site is picked. Put its address here, for example
// 'https://example.com/'; while it is empty, Movies shows a "Movies are on the way" panel.
const MOVIES_URL = 'https://catflix.mov/';
const sites = {
  movies: { title: 'Movies', url: MOVIES_URL },
  gnmath: { title: 'gn-math', url: 'https://unpkg.com/snoopylearning@1.0.0/index.svg' },
  truffled: { title: 'truffled', url: 'https://spanish-class.scottbaptist.com' },
  lucide: { title: 'lucide', url: 'https://s3.amazonaws.com/mathhub/index.html' },
  bull33: { title: 'bull-33', url: 'https://cdn.jsdelivr.net/gh/phtnlol/phtn@main/index.svg?r=g' },
};
function openSite(id) {
  const site = sites[id], frame = $('#site-frame');
  if (!site) return;
  const placeholder = !site.url;
  $('#site-placeholder').hidden = !placeholder;
  frame.hidden = placeholder; $('#site-reload').hidden = placeholder; $('#site-external').hidden = placeholder;
  if (!placeholder && frame.dataset.site !== id) { frame.dataset.site = id; frame.src = site.url; }
  $('#site-title').textContent = site.title;
  if (!placeholder) $('#site-external').href = site.url;
  view('site');
}
// Some launchers measure themselves before the frame has a size and only re-measure
// on resize, so nudge the frame's width once after each load.
$('#site-frame').addEventListener('load', () => {
  const frame = $('#site-frame');
  for (const delay of [50, 600]) setTimeout(() => { frame.style.width = 'calc(100% - 1px)'; requestAnimationFrame(() => requestAnimationFrame(() => { frame.style.width = ''; })); }, delay);
});
document.querySelectorAll('[data-site]').forEach(button => button.addEventListener('click', () => openSite(button.dataset.site)));
$('#site-home').addEventListener('click', () => view('browser'));
$('#site-reload').addEventListener('click', () => { const frame = $('#site-frame'); if (frame.dataset.site) frame.src = sites[frame.dataset.site].url; });
// The four outside sites sit in a dropdown on the rail; it remembers whether it was left open.
{
  const toggle = $('#sites-toggle'), group = $('#rail-sites');
  const setOpen = open => {
    group.classList.toggle('open', open);
    toggle.setAttribute('aria-expanded', String(open));
    group.querySelectorAll('button').forEach(button => { button.tabIndex = open ? 0 : -1; });
    try { localStorage.setItem('harbor:rail-sites', open ? 'open' : 'closed'); } catch {}
  };
  let open = false; try { open = localStorage.getItem('harbor:rail-sites') === 'open'; } catch {}
  setOpen(open);
  toggle.addEventListener('click', () => {
    setOpen(!group.classList.contains('open'));
    // keep the opened list in view when the rail has to scroll (short screens)
    if (group.classList.contains('open')) setTimeout(() => group.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 380);
  });
}
// The status pill can be cut short on small screens, so keep the full text in its tooltip.
{
  const status = $('#engine-status');
  const sync = () => { status.title = status.textContent; };
  sync(); new MutationObserver(sync).observe(status, { childList: true, characterData: true, subtree: true });
}
import('./retire.mjs').then(module => module.retireOldReleases()).catch(() => {});
$('#view-browser').addEventListener('click', () => view('browser'));
$('#view-games').addEventListener('click', () => view('games'));
$('#game-library').addEventListener('click', () => view('games'));
$('#play-tbw').addEventListener('click', () => startGame('tbw'));
$('#play-gd').addEventListener('click', () => startGame('gd'));
$('#game-close').addEventListener('click', () => closeGame().catch(() => {}));
$('#game-fullscreen').addEventListener('click', async () => {
  const element = $('#game-view');
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.webkitFullscreenElement) document.webkitExitFullscreen();
    else if (document.body.classList.contains('game-expanded')) document.body.classList.remove('game-expanded');
    else if (element.requestFullscreen) await element.requestFullscreen();
    else if (element.webkitRequestFullscreen) element.webkitRequestFullscreen();
    else document.body.classList.add('game-expanded');
  } catch { document.body.classList.toggle('game-expanded'); }
  $('#game-fullscreen').textContent = document.fullscreenElement || document.webkitFullscreenElement || document.body.classList.contains('game-expanded') ? 'Exit fullscreen' : 'Fullscreen';
});
const dialog = $('#connection-dialog');
function connectionFields() {
  const wisp = $('#relay-mode').value === 'wisp';
  $('#relay-address-label').textContent = wisp ? 'Wisp address' : 'Harbor server address';
  $('#relay-address').placeholder = wisp ? 'wss://your-relay.example/wisp/' : 'https://your-harbor-server.example';
  $('#relay-key-label').hidden = false;
}
function showActive() {
  const inUse = window.harbor?.state?.relayInUse;
  $('#relay-active-note').hidden = !inUse || !window.harbor.ready;
  $('#relay-retry-main').hidden = !inUse?.backup;
  if (inUse) $('#relay-active-text').textContent = inUse.backup
    ? `Right now Harbor is using the backup (${window.harbor.serverName(inUse)}) because your main server was unavailable: ${inUse.reason}.`
    : `Right now Harbor is connected via ${window.harbor.serverName(inUse)}.`;
}
function showBackup() {
  const backup = getBackupRelay();
  $('#relay-backup-note').hidden = !backup;
  if (backup) $('#relay-backup-text').textContent = `Backup when this server is offline: ${backup.address}`;
}
function openConnection() {
  const relay = getRelay();
  $('#relay-mode').value = relay.mode;
  $('#relay-address').value = relay.address;
  $('#relay-key').value = relay.key;
  $('#connection-status').textContent = relay.address ? 'Update your connection below.' : 'Add a Wisp address or your Harbor server address. Games are ready now.';
  showBackup();
  showActive();
  connectionFields();
  if (!dialog.open) dialog.showModal();
}
$('#connection-button').addEventListener('click', openConnection);
window.addEventListener('harbor:connect-needed', openConnection);
$('#relay-backup-remove').addEventListener('click', () => { saveBackupRelay(null); showBackup(); });
$('#relay-backup-promote').addEventListener('click', async () => {
  const backup = getBackupRelay(); if (!backup) return;
  saveRelay(backup.mode, backup.address, backup.key); saveBackupRelay(null); useRelayForSession(null);
  await closeGame(); location.reload();
});
$('#relay-retry-main').addEventListener('click', async () => { useRelayForSession(null); await closeGame(); location.reload(); });
// A setup link from the Harbor Server launcher was opened: say what happened.
if (setupLinkResult) {
  const message = setupLinkResult.error || `Connected to ${new URL(setupLinkResult.address).hostname}.` + (setupLinkResult.backup ? ' Your previous server is kept as a backup.' : '');
  const toast = $('#notice'); toast.textContent = message; toast.hidden = false; setTimeout(() => { toast.hidden = true; }, 8000);
}
$('#relay-mode').addEventListener('change', connectionFields);
$('#connection-dismiss').addEventListener('click', () => dialog.close());
$('#connection-form').addEventListener('submit', async event => {
  event.preventDefault();
  const previous = getRelay();
  const submit = $('#connection-submit'); const status = $('#connection-status');
  submit.disabled = true; status.textContent = 'Connecting…';
  try {
    saveRelay($('#relay-mode').value, $('#relay-address').value, $('#relay-key').value);
    if (window.harbor.ready) {
      await closeGame();
      location.reload();
      return;
    }
    await window.harbor.ensureEngine();
    $('#connection-dot').classList.add('connected');
    dialog.close();
    const active = window.harbor.state.tabs.find(tab => tab.id === window.harbor.state.activeId);
    if (active?.url) window.harbor.launch(active.url);
  } catch (error) {
    if (previous.address) saveRelay(previous.mode, previous.address, previous.key);
    else { localStorage.removeItem('harbor:relay'); forgetKey(); }
    status.textContent = error.message || 'The connection could not be established.';
  } finally { submit.disabled = false; }
});
if (getRelay().address) $('#connection-dot').classList.add('connected');
view('browser');
// Harbor sits inside two launcher frames sized with 100vh, which iPad Safari can make
// taller than the visible screen (and may not update on rotation). All three pages are
// on the same origin, so size each enclosing frame to the top window directly.
function fitFrames() {
  try {
    const width = top.innerWidth + 'px', height = top.innerHeight + 'px';
    for (let win = window; win !== top; win = win.parent) {
      const frame = win.frameElement;
      if (!frame) return;
      frame.style.setProperty('width', width, 'important');
      frame.style.setProperty('height', height, 'important');
    }
  } catch {}
}
if (window !== top) {
  fitFrames();
  try { top.addEventListener('resize', fitFrames); top.addEventListener('orientationchange', () => setTimeout(fitFrames, 300)); } catch {}
  window.addEventListener('pagehide', () => { try { top.removeEventListener('resize', fitFrames); } catch {} });
}
// Full-page mode switch, read by the launcher. It stays on unless turned off here.
{
  const toggle = $('#full-page');
  try { toggle.checked = localStorage.getItem('harbor:direct') !== 'off' && localStorage.getItem('harbor:direct-works') !== '0'; } catch { toggle.checked = true; }
  toggle.addEventListener('change', () => {
    try {
      if (toggle.checked) {
        localStorage.removeItem('harbor:direct'); localStorage.removeItem('harbor:direct-pending');
        if (localStorage.getItem('harbor:direct-works') === '0') localStorage.removeItem('harbor:direct-works');
      } else localStorage.setItem('harbor:direct', 'off');
    } catch {}
  });
}

// Patch notes. The newest entry goes first; its id decides whether the notes pop up, so
// give each release a new id. They open once per new id, before any announcement, and
// "thanks" sends the card flying back into the notes button in the home corner.
const PATCH_NOTES = [
  { id: '2026-12-15', date: 'December 15, 2026',
    highlight: { title: 'movies are here', text: 'hit Movies on the side bar', icon: 'rail-movies' },
    items: [
      'cleaned up the home screen',
      'sites are in a dropdown on the side bar now',
      'patch notes',
    ] },
];
let patchGate = Promise.resolve();
{
  const dialog = $('#patch-dialog'), button = $('#patch-notes-button');
  const list = $('#patch-list');
  PATCH_NOTES.forEach((release, index) => {
    if (index === 0 && release.highlight) {
      const big = document.createElement('div'); big.className = 'patch-highlight';
      const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); icon.setAttribute('aria-hidden', 'true');
      const use = document.createElementNS('http://www.w3.org/2000/svg', 'use'); use.setAttribute('href', './icons.svg#' + release.highlight.icon); icon.append(use);
      const copy = document.createElement('div');
      const title = document.createElement('strong'); title.textContent = release.highlight.title;
      const text = document.createElement('span'); text.textContent = release.highlight.text;
      copy.append(title, text); big.append(icon, copy); list.append(big);
    }
    const section = document.createElement('section');
    const heading = document.createElement('h3');
    heading.textContent = index === 0 ? 'This update' : 'Earlier';
    if (index) { const when = document.createElement('small'); when.textContent = release.date; heading.append(when); }
    const items = document.createElement('ul');
    for (const text of release.items) { const item = document.createElement('li'); item.textContent = text; items.append(item); }
    section.append(heading, items); list.append(section);
  });
  $('#patch-date').textContent = 'harbor · ' + PATCH_NOTES[0].date;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const target = () => { const rect = button.getBoundingClientRect(); return rect.width && button.offsetParent ? rect : null; };
  // translate/scale that puts the dialog's box exactly over the notes button
  const intoButton = (from, to) => `translate(${to.left + to.width / 2 - (from.left + from.width / 2)}px, ${to.top + to.height / 2 - (from.top + from.height / 2)}px) scale(${to.width / from.width}, ${to.height / from.height})`;
  let closing = null, release = () => {};
  // One timeline per direction: the card, its contents and the backdrop all share the same
  // clock, and on closing the button takes over the very frame the card lands on it.
  const OPEN_MS = 480, CLOSE_MS = 650;
  const contents = (keyframes, duration) => [...dialog.children].map(el => el.animate(keyframes, { duration, fill: 'forwards' }));
  const backdrop = (visible, duration) => { dialog.style.setProperty('--patch-fade', duration + 'ms'); dialog.classList.toggle('closing', !visible); };
  function open(fromButton) {
    if (dialog.open) return;
    const calmNow = calm();
    if (!calmNow) backdrop(false, 0);
    dialog.showModal();
    if (calmNow) return;
    const from = dialog.getBoundingClientRect(), to = fromButton ? target() : null;
    requestAnimationFrame(() => backdrop(true, OPEN_MS));
    const card = to
      ? dialog.animate([{ transform: intoButton(from, to), borderRadius: '50%' }, { transform: 'none', borderRadius: '22px' }], { duration: OPEN_MS, easing: 'cubic-bezier(.2,.85,.25,1)' })
      : dialog.animate([{ transform: 'translateY(18px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: OPEN_MS, easing: 'cubic-bezier(.2,.85,.25,1)' });
    // text appears only once the card is nearly full size
    const text = contents([{ opacity: 0 }, { opacity: 0, offset: to ? 0.55 : 0.2 }, { opacity: 1 }], OPEN_MS);
    card.finished.then(() => text.forEach(animation => animation.cancel()), () => {});
  }
  function close() {
    if (closing || !dialog.open) return closing;
    try { localStorage.setItem('harbor:patch-seen', PATCH_NOTES[0].id); } catch {}
    closing = (async () => {
      const to = target();
      if (to && !calm()) {
        const from = dialog.getBoundingClientRect(), into = intoButton(from, to);
        const land = Math.round(CLOSE_MS * 0.8);   // when the card reaches the button
        const text = contents([{ opacity: 1 }, { opacity: 0, offset: 0.18 }, { opacity: 0 }], CLOSE_MS);
        backdrop(false, CLOSE_MS);
        // the card flies in, then melts into the button instead of vanishing
        const flight = dialog.animate([
          { transform: 'none', borderRadius: '22px', opacity: 1, easing: 'cubic-bezier(.3,0,.4,1)' },
          { transform: 'translateY(-6px) scale(.97)', borderRadius: '24px', opacity: 1, offset: 0.12, easing: 'cubic-bezier(.55,0,.2,1)' },
          { transform: into, borderRadius: '50%', opacity: 1, offset: 0.8, easing: 'ease-out' },
          { transform: into + ' scale(.55)', borderRadius: '50%', opacity: 0 },
        ], { duration: CLOSE_MS, fill: 'forwards' });
        // started on the same clock as the flight, so the pulse and rings hit exactly on landing
        button.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.18)', offset: 0.35 }, { transform: 'scale(1)' }], { duration: 520, delay: land, easing: 'cubic-bezier(.3,.7,.4,1)' });
        for (const [index, lag] of [0, 110].entries()) {
          const ring = document.createElement('span'); ring.className = 'catch-ring'; button.append(ring);
          ring.animate([{ transform: 'scale(1)', opacity: 0 }, { transform: 'scale(1.25)', opacity: index ? 0.5 : 0.8, offset: 0.15 }, { transform: 'scale(2.3)', opacity: 0 }],
            { duration: 760, delay: land + lag, easing: 'cubic-bezier(.2,.6,.35,1)', fill: 'both' }).finished.finally(() => ring.remove());
        }
        try { await flight.finished; } catch {}
        dialog.close(); flight.cancel(); text.forEach(animation => animation.cancel());
      } else dialog.close();
      dialog.classList.remove('closing');
      closing = null; release();
    })();
    return closing;
  }
  $('#patch-ok').addEventListener('click', close);
  button.addEventListener('click', () => open(true));
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  // a click on the backdrop also flies back into the button (runs before the shared handler)
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) { event.stopImmediatePropagation(); close(); }
  }, true);
  let seen = null; try { seen = localStorage.getItem('harbor:patch-seen'); } catch {}
  if (seen !== PATCH_NOTES[0].id && !new URLSearchParams(location.search).has('target')) {
    patchGate = new Promise(resolve => { release = resolve; });
    // let the home screen settle first so the card has somewhere to fly back to
    setTimeout(() => open(false), 450);
  }
}

// Announcements: notice.json lives on its own "notice" branch, outside Harbor's releases, so a
// message (for example "the server is running out of data") can change without a new
// version. It pops up once per message id; the chip on the home screen reopens it.
// {"id","title","message","level":"warning|info","until":"YYYY-MM-DD","link":{"label","url"}}
{
  const sources = ['https://cdn.jsdelivr.net/gh/ParrrotVR/tbw-web@notice/notice.json', 'https://raw.githubusercontent.com/ParrrotVR/tbw-web/notice/notice.json'];
  const dialog = $('#announce-dialog');
  const show = () => { if (!dialog.open) dialog.showModal(); };
  $('#announce-chip').addEventListener('click', show);
  $('#announce-ok').addEventListener('click', () => { try { localStorage.setItem('harbor:notice-seen', dialog.dataset.id || ''); } catch {} dialog.close(); });
  (async () => {
    let notice = null;
    for (const url of sources) {
      try { const response = await fetch(url, { cache: 'no-cache', credentials: 'omit' }); if (response.ok) { notice = await response.json(); break; } } catch {}
    }
    if (!notice || !notice.id || !notice.message) return;
    if (notice.until && Date.now() > Date.parse(notice.until + 'T23:59:59')) return;
    dialog.dataset.id = String(notice.id); dialog.dataset.level = notice.level === 'info' ? 'info' : 'warning';
    $('#announce-title').textContent = String(notice.title || 'Notice');
    $('#announce-message').textContent = String(notice.message);
    const link = $('#announce-link');
    if (notice.link?.url && /^https:\/\//.test(notice.link.url)) { link.href = notice.link.url; link.textContent = String(notice.link.label || notice.link.url); link.hidden = false; }
    $('#announce-date').textContent = notice.updated ? 'Updated ' + new Date(notice.updated).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
    $('#announce-chip-text').textContent = String(notice.short || notice.title || 'Notice');
    $('#announce-chip').hidden = false;
    let seen = null; try { seen = localStorage.getItem('harbor:notice-seen'); } catch {}
    if (seen !== String(notice.id)) patchGate.then(show);
  })();
}
