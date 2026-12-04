'use strict';

// Existing preferences survive the redesign; a fresh visit starts in black & white.
const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch {} }
};
const root = document.documentElement;
const colorNames = ['mono', 'amethyst', 'blue', 'teal', 'green', 'indigo', 'gold'];
const appearance = document.querySelector('.appearance');
const modeButton = document.getElementById('theme-toggle');
const motionButton = document.getElementById('motion-toggle');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
let motionEnabled = !reducedMotion.matches && storage.get('portfolio-motion') !== 'off';

function applyColor(color, persist = false) {
  if (!colorNames.includes(color)) color = 'mono';
  root.dataset.themeColor = color;
  document.querySelectorAll('[data-color]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.color === color)));
  if (persist) storage.set('portfolio-theme-color', color);
  document.dispatchEvent(new Event('portfolio:themechange'));
}
function applyMode(light, persist = false) {
  root.dataset.mode = light ? 'light' : 'dark';
  document.body.classList.toggle('light-mode', light);
  modeButton.setAttribute('aria-pressed', String(light));
  modeButton.innerHTML = light ? 'Dark mode <span>☾</span>' : 'Light mode <span>☀</span>';
  if (persist) storage.set('portfolio-theme', light ? 'light' : 'dark');
  document.dispatchEvent(new Event('portfolio:themechange'));
}
function applyMotion() {
  root.dataset.motion = motionEnabled ? 'on' : 'off';
  motionButton.setAttribute('aria-pressed', String(motionEnabled));
  motionButton.disabled = reducedMotion.matches;
  motionButton.querySelector('.motion-status').textContent = reducedMotion.matches ? 'Reduced' : motionEnabled ? 'On' : 'Off';
  if (!motionEnabled) {
    document.querySelectorAll('[data-tilt]').forEach(element => {
      element.style.removeProperty('--tilt-x');
      element.style.removeProperty('--tilt-y');
    });
  }
  document.dispatchEvent(new Event('portfolio:motionchange'));
  updateScroll();
}
applyColor(storage.get('portfolio-theme-color'));
applyMode(storage.get('portfolio-theme') === 'light');
document.querySelectorAll('[data-color]').forEach(button => button.addEventListener('click', () => applyColor(button.dataset.color, true)));
modeButton.addEventListener('click', () => applyMode(root.dataset.mode !== 'light', true));
motionButton.addEventListener('click', () => {
  if (reducedMotion.matches) return;
  motionEnabled = !motionEnabled;
  storage.set('portfolio-motion', motionEnabled ? 'on' : 'off');
  applyMotion();
});
reducedMotion.addEventListener('change', () => {
  motionEnabled = !reducedMotion.matches && storage.get('portfolio-motion') !== 'off';
  applyMotion();
});
document.addEventListener('click', event => { if (!appearance.contains(event.target)) appearance.open = false; });

// Navigation keeps native anchors and scrolling behavior.
const menuButton = document.querySelector('.menu-toggle');
const navigation = document.getElementById('navigation');
function closeMenu() { navigation.classList.remove('open'); menuButton.setAttribute('aria-expanded', 'false'); }
menuButton.addEventListener('click', () => {
  appearance.open = false;
  menuButton.setAttribute('aria-expanded', String(navigation.classList.toggle('open')));
});
appearance.addEventListener('toggle', () => { if (appearance.open) closeMenu(); });
navigation.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape') return;
  if (appearance.open) { appearance.open = false; appearance.querySelector('summary').focus(); }
  if (navigation.classList.contains('open')) { closeMenu(); menuButton.focus(); }
});
matchMedia('(min-width: 601px)').addEventListener('change', event => { if (event.matches) closeMenu(); });

// One real project at a time, with a full nine-project index and keyboard controls.
const projectTabs = [...document.querySelectorAll('.work-tab')];
const projectPanels = [...document.querySelectorAll('.work-panel')];
const projectList = document.querySelector('.work-index');
const mobileIndex = matchMedia('(max-width: 1199px)');
const projectFilters = [...document.querySelectorAll('.work-filter-chip')];
const projectFilterStatus = document.getElementById('work-filter-status');
let activeFilter = 'all';
let currentProject = 0;
let requestedProject = 0;
let requestedDirection = 0;
let orbitFrame = 0;
const orbit = document.querySelector('.work-orbit');
const orbitWindow = orbit.querySelector('.orbit-window');
const replay = orbit.querySelector('.film-control');
const cardTemplate = document.getElementById('orbit-card');
const projectArt = projectPanels.map(panel => ({
  title: panel.querySelector('h3').textContent,
  caption: panel.querySelector('figcaption').textContent,
  film: panel.querySelector('[data-film]').dataset.film
}));
const number = value => String(value).padStart(2, '0');
let cards = [];
let filmFrame = 0;
let filmStep = 0;
let filmColors;

function refreshFilmColors() {
  const style = getComputedStyle(root);
  filmColors = Object.fromEntries(['accent', 'text', 'muted', 'surface', 'bg', 'line', 'raised']
    .map(key => [key, style.getPropertyValue('--' + key).trim()]));
  cards.forEach(card => drawCard(card, card.progress));
}

function drawCard(card, progress) {
  card.progress = progress;
  const ctx = card.context;
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, 360, 130);
  window.drawProjectFilm(ctx, projectArt[card.index].film, progress, filmColors);
}

function addCard(index, slot) {
  const element = cardTemplate.content.firstElementChild.cloneNode(true);
  const art = projectArt[index];
  element.querySelector('strong').textContent = art.title;
  element.querySelector('.orbit-number').textContent = number(index + 1);
  element.querySelector('small').textContent = art.caption;
  const card = { element, index, slot, context: element.querySelector('canvas').getContext('2d') };
  cards.push(card);
  orbitWindow.append(element);
  drawCard(card, 1);
  placeCard(card, slot);
}

// Slot zero is the crown. Translation is relative to the card, so the orbit
// scales with its clipped window without a layout read on each frame.
function placeCard({ element }, slot) {
  const theta = slot * Math.PI / 2.8;
  const distance = Math.min(1, Math.abs(slot));
  const x = 68 * Math.sin(theta);
  const y = 149 * (1 - Math.cos(theta));
  element.style.transform = `translate(${x}%, ${y}%) scale(${1 - .33 * distance})`;
  element.style.opacity = String(1 - .48 * distance);
  element.style.zIndex = String(Math.round(100 * (1 - distance)));
}

function clearCards() {
  cancelAnimationFrame(filmFrame);
  filmStep = 0;
  replay.textContent = motionEnabled ? 'Replay animation' : 'Next step (1/3)';
  orbitWindow.replaceChildren();
  cards = [];
}

function neighbor(list, index, delta) {
  return list[(list.indexOf(index) + delta + list.length) % list.length];
}

function restCards(index, list) {
  clearCards();
  addCard(index, 0);
  if (list.length > 1) {
    addCard(neighbor(list, index, -1), -1);
    addCard(neighbor(list, index, 1), 1);
  }
  if (!motionEnabled) drawCard(cards[0], .25);
}

replay.addEventListener('click', () => {
  const card = cards.find(item => item.slot === 0);
  if (!card) return;
  cancelAnimationFrame(filmFrame);
  if (!motionEnabled) {
    filmStep = (filmStep + 1) % 3;
    drawCard(card, [.25, .6, 1][filmStep]);
    replay.textContent = `Next step (${filmStep + 1}/3)`;
    return;
  }
  const start = performance.now();
  function advance(time) {
    const progress = Math.min(1, Math.max(0, (time - start) / 3600));
    drawCard(card, progress);
    if (progress < 1) filmFrame = requestAnimationFrame(advance);
  }
  advance(start);
});
refreshFilmColors();
document.addEventListener('portfolio:themechange', refreshFilmColors);

function filterMatches(tab) {
  if (activeFilter === 'all') return true;
  return (tab.dataset.tags || '').split(' ').includes(activeFilter);
}

function visibleProjectIndices() {
  return projectTabs.reduce((list, tab, i) => (filterMatches(tab) ? list.concat(i) : list), []);
}

function stepProject(direction) {
  const list = visibleProjectIndices();
  return neighbor(list, requestedProject, direction);
}

function applyProjectFilter(filter) {
  activeFilter = filter;
  projectFilters.forEach(chip => chip.setAttribute('aria-pressed', String(chip.dataset.filter === filter)));
  let firstVisible = -1;
  projectTabs.forEach((tab, i) => {
    const match = filterMatches(tab);
    tab.hidden = !match;
    if (match && firstVisible < 0) firstVisible = i;
  });
  const count = visibleProjectIndices().length;
  if (projectFilterStatus) projectFilterStatus.textContent = `${count} project${count === 1 ? '' : 's'} shown`;
  if (firstVisible >= 0) {
    const index = filterMatches(projectTabs[requestedProject]) ? requestedProject : firstVisible;
    selectProject(index, { instant: true });
  }
}
function showProjectDetails(index, list) {
  const previousPanel = projectPanels[currentProject];
  projectTabs.forEach((tab, i) => {
    const active = i === index;
    tab.setAttribute('aria-selected', String(active)); tab.tabIndex = active ? 0 : -1;
    projectPanels[i].hidden = !active;
  });
  currentProject = index;
  if (projectPanels[index] !== previousPanel && location.hash === '#' + previousPanel.id) {
    history.replaceState(history.state, '', '#' + projectPanels[index].id);
  }
  document.getElementById('project-current').textContent = number(list.indexOf(index) + 1);
  document.getElementById('project-total').textContent = number(list.length);
  for (const arrow of document.querySelectorAll('.work-arrow-button')) arrow.disabled = list.length < 2;
  if (mobileIndex.matches) {
    const tab = projectTabs[index];
    const offset = tab.getBoundingClientRect().left - projectList.getBoundingClientRect().left;
    const center = projectList.scrollLeft + offset - (projectList.clientWidth - tab.clientWidth) / 2;
    projectList.scrollTo({left: center, behavior: motionEnabled ? 'smooth' : 'instant'});
  }
}

function settleProject(index, list) {
  cancelAnimationFrame(orbitFrame);
  orbitFrame = 0;
  for (const panel of projectPanels) {
    panel.style.removeProperty('opacity');
    panel.style.removeProperty('transform');
  }
  restCards(index, list);
  replay.disabled = false;
}

function selectProject(index, { focus = false, direction = 0, instant = false } = {}) {
  requestedProject = index;
  requestedDirection = direction;
  if (focus) projectTabs[index].focus({ preventScroll: true });
  const list = visibleProjectIndices();
  if (instant || !motionEnabled || list.length === 1) {
    showProjectDetails(index, list);
    settleProject(index, list);
    return;
  }
  // Finish the current handoff, then go straight to the latest requested tab.
  if (orbitFrame || index === currentProject) return;
  const from = currentProject;
  const forward = (list.indexOf(index) - list.indexOf(from) + list.length) % list.length;
  direction ||= forward <= list.length / 2 ? 1 : -1;
  clearCards();
  addCard(neighbor(list, from, -direction), -direction);
  addCard(from, 0);
  addCard(index, direction);
  addCard(neighbor(list, index, direction), 2 * direction);
  replay.disabled = true;
  const start = performance.now();
  function advance(time) {
    const t = Math.max(0, Math.min(1, (time - start) / 320));
    const eased = t * t * (3 - 2 * t);
    cards.forEach(card => placeCard(card, card.slot - eased * direction));
    if (t >= .5 && currentProject !== index) showProjectDetails(index, list);
    const opacity = Math.min(1, Math.abs(t - .5) / .23);
    const panel = projectPanels[currentProject];
    panel.style.opacity = String(opacity);
    panel.style.transform = `translateY(${(t < .5 ? -5 : 5) * (1 - opacity)}px)`;
    if (t < 1) orbitFrame = requestAnimationFrame(advance);
    else {
      settleProject(index, list);
      if (requestedProject !== index) selectProject(requestedProject, { direction: requestedDirection });
    }
  }
  orbitFrame = requestAnimationFrame(advance);
}
function moveProject(direction, focus = false) {
  selectProject(stepProject(direction), { direction, focus });
}
projectTabs.forEach((tab, i) => {
  tab.addEventListener('click', () => selectProject(i));
  tab.addEventListener('keydown', event => {
    if (!['ArrowRight','ArrowDown','ArrowLeft','ArrowUp','Home','End'].includes(event.key)) return;
    event.preventDefault();
    if (event.key === 'Home') selectProject(visibleProjectIndices()[0], { focus: true });
    else if (event.key === 'End') selectProject(visibleProjectIndices().at(-1), { focus: true });
    else moveProject(['ArrowRight','ArrowDown'].includes(event.key) ? 1 : -1, true);
  });
});
document.getElementById('project-prev').addEventListener('click', () => moveProject(-1));
document.getElementById('project-next').addEventListener('click', () => moveProject(1));
projectFilters.forEach(chip => chip.addEventListener('click', () => applyProjectFilter(chip.dataset.filter || 'all')));
function orientIndex() { projectList.setAttribute('aria-orientation', mobileIndex.matches ? 'horizontal' : 'vertical'); }
mobileIndex.addEventListener('change', orientIndex); orientIndex();

orbit.hidden = false;
orbit.parentElement.classList.add('orbit-ready');
document.addEventListener('portfolio:motionchange', () => selectProject(requestedProject, { instant: true }));
let swipeStart;
orbit.addEventListener('pointerdown', event => {
  if (!event.isPrimary || event.pointerType === 'mouse' || replay.contains(event.target)) return;
  swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
  orbit.setPointerCapture(event.pointerId);
});
orbit.addEventListener('pointerup', event => {
  if (swipeStart?.id !== event.pointerId) return;
  const dx = event.clientX - swipeStart.x;
  const dy = event.clientY - swipeStart.y;
  swipeStart = null;
  if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.4) moveProject(dx < 0 ? 1 : -1);
});
orbit.addEventListener('lostpointercapture', () => { swipeStart = null; });

// The skills map is a second, independent controller on the same page.
(() => {
  const atlas = document.querySelector('[data-skills-atlas]');
  if (!atlas) return;
  const board = atlas.querySelector('.skills-board');
  const map = atlas.querySelector('#skills-map');
  const stations = [...atlas.querySelectorAll('.skill-station')];
  const lines = [...atlas.querySelectorAll('.skills-line')];
  const bySkill = new Map(stations.map(station => [station.dataset.skill, station]));
  const routeButtons = [...atlas.querySelectorAll('.skills-route')];
  const replayEntrance = atlas.querySelector('#skills-replay');
  const transport = atlas.querySelector('.skills-transport');
  const playback = atlas.querySelector('#skills-playback');
  const clearButton = atlas.querySelector('#skills-clear');
  const readout = atlas.querySelector('#skills-readout');
  const stepText = atlas.querySelector('#skills-step');
  const note = atlas.querySelector('#skills-note');
  const routeInk = atlas.querySelector('#skills-route-ink');
  const guide = routeInk.querySelector('.skills-guide');
  const lit = routeInk.querySelector('.skills-lit');
  const train = routeInk.querySelector('.skills-train');
  const wideRoutes = matchMedia('(min-width: 1101px)');
  const pad = value => String(value).padStart(2, '0');
  const intro = 'Select a skill, or follow an example route.';
  const noteIntro = 'Every stop is a tool I use; choose one to read its role.';
  const stepTime = 360 + 980;
  const routes = [
    {
      name: 'Sign-in',
      steps: [
        ['React', 'Submit the login form.'],
        ['Fortify', 'Validate credentials and start the session.'],
        ['Laravel 13', 'Run the application logic.'],
        ['Eloquent ORM', 'Resolve the account model.'],
        ['MySQL', 'Read the stored account.']
      ]
    },
    {
      name: 'AI search',
      steps: [
        ['React', 'Send a search query.'],
        ['Laravel AI SDK', 'Request an embedding.'],
        ['Vector Embeddings', 'Represent the query as a vector.'],
        ['PostgreSQL', 'Retrieve matching records.']
      ]
    },
    {
      name: 'Live updates',
      steps: [
        ['Event-Driven Design', 'Emit a domain event.'],
        ['Queues & Jobs', 'Process it in the background.'],
        ['WebSockets', 'Broadcast the update.'],
        ['JavaScript', 'Receive it in the browser.'],
        ['React', 'Refresh the interface.']
      ]
    }
  ];

  let activeRoute = null;
  let elapsed = 0;
  let lastFrame = 0;
  let frame = 0;
  let playing = false;
  let complete = false;
  let geometry = [];
  let totalLength = 0;
  let resizeFrame = 0;

  const animated = () => motionEnabled && !reducedMotion.matches;
  const ease = value => value < .5 ? 4 * value * value * value : 1 - Math.pow(-2 * value + 2, 3) / 2;

  function setNote(name, text) {
    note.replaceChildren();
    const strong = document.createElement('strong');
    strong.textContent = name;
    note.append(strong, ' — ' + text);
  }

  stations.forEach(station => {
    station.setAttribute('aria-pressed', 'false');
    station.addEventListener('click', () => {
      stations.forEach(item => {
        const selected = item === station;
        item.classList.toggle('is-selected', selected);
        item.setAttribute('aria-pressed', String(selected));
      });
      setNote(station.dataset.skill, station.dataset.note);
    });
  });

  function linePath(line) {
    const rail = line.querySelector('.skills-rail');
    const svg = line.querySelector('.skills-geometry');
    const base = line.querySelector('.skills-base');
    const trace = line.querySelector('.skills-trace');
    const bounds = rail.getBoundingClientRect();
    if (!bounds.width) return;
    const points = [...line.querySelectorAll('.skill-dot')].map(dot => {
      const box = dot.getBoundingClientRect();
      return { x: box.left + box.width / 2 - bounds.left, y: box.top + box.height / 2 - bounds.top };
    });
    if (!points.length) return;
    let d = `M 0 ${points[0].y} L ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      const from = points[i - 1];
      const to = points[i];
      const mid = (from.x + to.x) / 2;
      d += ` C ${mid} ${from.y}, ${mid} ${to.y}, ${to.x} ${to.y}`;
    }
    const last = points[points.length - 1];
    d += ` L ${bounds.width} ${last.y}`;
    svg.setAttribute('viewBox', `0 0 ${bounds.width} ${bounds.height}`);
    base.setAttribute('d', d);
    trace.setAttribute('d', d);
  }

  function drawLines() {
    if (!wideRoutes.matches) return;
    for (const line of lines) linePath(line);
  }

  function stopEntrance() {
    for (const line of lines) {
      line.classList.remove('is-tracing');
      line.querySelector('.skills-trace').classList.remove('is-drawing');
    }
  }

  function playEntrance() {
    stopEntrance();
    if (!animated()) return;
    if (!wideRoutes.matches) {
      for (const line of lines) {
        line.style.setProperty('--delay', `${(lines.indexOf(line) * 80)}ms`);
        line.classList.add('is-tracing');
      }
      return;
    }
    drawLines();
    for (const line of lines) {
      line.querySelector('.skills-trace').style.setProperty('--delay', `${(lines.indexOf(line) * 80)}ms`);
    }
    void map.offsetWidth;
    for (const line of lines) line.querySelector('.skills-trace').classList.add('is-drawing');
  }

  function setStatus(index, done = false) {
    if (activeRoute === null) {
      readout.textContent = 'MAP / 02';
      stepText.textContent = intro;
      return;
    }
    const route = routes[activeRoute];
    const [name, caption] = route.steps[index];
    readout.textContent = `${pad(index + 1)} / ${pad(route.steps.length)}`;
    stepText.textContent = `${route.name} · ${name} — ${caption}${done ? ' Route complete.' : ''}`;
  }

  function setArrived(index, done = false) {
    const route = routes[activeRoute];
    const activeName = route.steps[index][0];
    for (const station of stations) {
      let step = 0;
      for (let position = 0; position <= index; position++) {
        if (route.steps[position][0] === station.dataset.skill) step = position + 1;
      }
      const arrived = step > 0;
      station.classList.toggle('is-arrived', arrived);
      station.classList.toggle('is-active-stop', station.dataset.skill === activeName && !done);
      station.querySelector('.skill-dot').textContent = arrived ? String(step) : '';
    }
  }

  function measureRoute() {
    if (activeRoute === null || !wideRoutes.matches) {
      geometry = [];
      routeInk.setAttribute('hidden', '');
      return false;
    }
    const box = map.getBoundingClientRect();
    const route = routes[activeRoute];
    const points = route.steps.map(([name]) => {
      const dot = bySkill.get(name).querySelector('.skill-dot').getBoundingClientRect();
      return { x: dot.left + dot.width / 2 - box.left, y: dot.top + dot.height / 2 - box.top };
    });
    let d = `M ${points[0].x} ${points[0].y}`;
    const segments = [];
    for (let i = 1; i < points.length; i++) {
      const from = points[i - 1];
      const to = points[i];
      const bend = (to.x - from.x) * .45;
      const segment = `C ${from.x + bend} ${from.y}, ${to.x - bend} ${to.y}, ${to.x} ${to.y}`;
      d += ' ' + segment;
      segments.push(`M ${from.x} ${from.y} ${segment}`);
    }
    routeInk.setAttribute('viewBox', `0 0 ${box.width} ${box.height}`);
    guide.setAttribute('d', d);
    lit.setAttribute('d', d);
    const probe = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    routeInk.append(probe);
    let distance = 0;
    geometry = [0];
    for (const segment of segments) {
      probe.setAttribute('d', segment);
      distance += probe.getTotalLength();
      geometry.push(distance);
    }
    probe.remove();
    totalLength = lit.getTotalLength() || distance;
    lit.style.strokeDasharray = String(totalLength);
    routeInk.removeAttribute('hidden');
    return true;
  }

  function paint(index, distance, done) {
    setArrived(index, done);
    setStatus(index, done);
    if (!wideRoutes.matches || !totalLength) return;
    lit.style.strokeDashoffset = String(Math.max(0, totalLength - distance));
    const point = lit.getPointAtLength(Math.min(totalLength, Math.max(0, distance)));
    train.setAttribute('transform', `translate(${point.x} ${point.y})`);
  }

  function renderAt(time) {
    const route = routes[activeRoute];
    const last = route.steps.length - 1;
    const done = time >= last * stepTime + 360;
    let index = Math.min(last, Math.floor(time / stepTime));
    let distance = geometry[index] || 0;
    if (done) {
      index = last;
      distance = geometry[last] || 0;
    } else {
      const local = time - index * stepTime;
      if (local > 360 && index < last) {
        const progress = ease(Math.min(1, (local - 360) / 980));
        distance = geometry[index] + (geometry[index + 1] - geometry[index]) * progress;
      }
    }
    paint(index, distance, done);
    return done;
  }

  function renderFinal() {
    if (activeRoute === null) return;
    measureRoute();
    const last = routes[activeRoute].steps.length - 1;
    elapsed = last * stepTime + 360;
    complete = true;
    playing = false;
    cancelAnimationFrame(frame);
    frame = 0;
    map.classList.add('end');
    playback.textContent = 'Replay';
    paint(last, geometry[last] || totalLength, true);
  }

  function tick(time) {
    frame = 0;
    if (!playing || activeRoute === null) return;
    if (!lastFrame) lastFrame = time;
    elapsed += Math.min(64, time - lastFrame);
    lastFrame = time;
    if (renderAt(elapsed)) {
      complete = true;
      playing = false;
      lastFrame = 0;
      map.classList.add('end');
      playback.textContent = 'Replay';
      return;
    }
    frame = requestAnimationFrame(tick);
  }

  function startRoute(index) {
    cancelAnimationFrame(frame);
    frame = 0;
    stopEntrance();
    map.classList.remove('end');
    note.textContent = noteIntro;
    for (const station of stations) {
      station.classList.remove('is-selected');
      station.setAttribute('aria-pressed', 'false');
    }
    activeRoute = index;
    elapsed = 0;
    lastFrame = 0;
    complete = false;
    playing = true;
    routeButtons.forEach((button, position) => button.setAttribute('aria-pressed', String(position === index)));
    transport.hidden = false;
    playback.textContent = 'Pause';
    for (const station of stations) {
      station.classList.remove('is-arrived', 'is-active-stop');
      station.querySelector('.skill-dot').textContent = '';
    }
    if (!animated()) {
      routeInk.setAttribute('hidden', '');
      renderFinal();
      return;
    }
    measureRoute();
    renderAt(0);
    frame = requestAnimationFrame(tick);
  }

  function clearRoute(focus = false) {
    const previous = activeRoute;
    cancelAnimationFrame(frame);
    frame = 0;
    activeRoute = null;
    elapsed = 0;
    lastFrame = 0;
    playing = false;
    complete = false;
    geometry = [];
    totalLength = 0;
    map.classList.remove('end');
    routeInk.setAttribute('hidden', '');
    train.removeAttribute('transform');
    lit.removeAttribute('style');
    routeButtons.forEach(button => button.setAttribute('aria-pressed', 'false'));
    transport.hidden = true;
    playback.textContent = 'Pause';
    for (const station of stations) {
      station.classList.remove('is-arrived', 'is-active-stop');
      station.querySelector('.skill-dot').textContent = '';
    }
    setStatus(0);
    if (focus && previous !== null) routeButtons[previous].focus({ preventScroll: true });
  }

  routeButtons.forEach((button, index) => {
    button.addEventListener('click', () => startRoute(index));
  });

  playback.addEventListener('click', () => {
    if (activeRoute === null) return;
    if (complete) {
      startRoute(activeRoute);
      return;
    }
    if (playing) {
      playing = false;
      cancelAnimationFrame(frame);
      frame = 0;
      playback.textContent = 'Resume';
    } else {
      playing = true;
      lastFrame = 0;
      playback.textContent = 'Pause';
      frame = requestAnimationFrame(tick);
    }
  });

  clearButton.addEventListener('click', () => clearRoute(true));
  replayEntrance.addEventListener('click', playEntrance);
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && activeRoute !== null) clearRoute(true);
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) {
      playing = false;
      cancelAnimationFrame(frame);
      frame = 0;
      playback.textContent = 'Resume';
    }
  });
  document.addEventListener('portfolio:motionchange', () => {
    stopEntrance();
    if (activeRoute !== null) {
      if (animated()) startRoute(activeRoute);
      else renderFinal();
    }
  });

  function remeasure() {
    resizeFrame = 0;
    drawLines();
    if (activeRoute === null) return;
    measureRoute();
    if (complete) renderFinal();
    else renderAt(elapsed);
  }
  window.addEventListener('resize', () => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(remeasure);
  }, { passive: true });
  wideRoutes.addEventListener('change', remeasure);
  if ('ResizeObserver' in window) new ResizeObserver(() => {
    if (resizeFrame) return;
    resizeFrame = requestAnimationFrame(remeasure);
  }).observe(map);

  drawLines();
  document.fonts?.ready.then(drawLines);
  if ('IntersectionObserver' in window) {
    const entrance = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      entrance.disconnect();
      playEntrance();
    }, { threshold: .16 });
    entrance.observe(board);
  } else {
    playEntrance();
  }
  setStatus(0);
})();

const journeyTabs = [...document.querySelectorAll('.journey-tabs [role=tab]')];
function selectJourney(tab, focus = false) {
  journeyTabs.forEach(item => {
    const active = item === tab;
    item.setAttribute('aria-selected', String(active)); item.tabIndex = active ? 0 : -1;
    document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
  });
  if (focus) tab.focus();
}
journeyTabs.forEach((tab, i) => {
  tab.addEventListener('click', () => selectJourney(tab));
  tab.addEventListener('keydown', event => {
    let next;
    if (event.key === 'ArrowRight') next = (i + 1) % journeyTabs.length;
    if (event.key === 'ArrowLeft') next = (i + journeyTabs.length - 1) % journeyTabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = journeyTabs.length - 1;
    if (next !== undefined) { event.preventDefault(); selectJourney(journeyTabs[next], true); }
  });
});

// Render the reading position without changing native scrolling.
const progressBar = document.getElementById('rail-progress');
const scrollPercent = document.getElementById('scroll-percent');
let scrollScheduled = false;

function updateScroll() {
  scrollScheduled = false;
  const extent = Math.max(1, root.scrollHeight - innerHeight);
  const progress = Math.max(0, Math.min(1, window.scrollY / extent));
  progressBar.style.transform = `scaleY(${progress})`;
  scrollPercent.textContent = String(Math.round(progress * 100)).padStart(2, '0');
}

window.addEventListener('scroll', () => {
  if (scrollScheduled) return;
  scrollScheduled = true;
  requestAnimationFrame(updateScroll);
}, { passive: true });
window.addEventListener('resize', updateScroll, { passive: true });
if ('ResizeObserver' in window) new ResizeObserver(updateScroll).observe(document.body);

if ('IntersectionObserver' in window) {
  const revealObserver = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.dataset.reveal = 'visible';
      revealObserver.unobserve(entry.target);
    }
  }, { threshold: .12 });

  document.querySelectorAll('[data-reveal]').forEach(element => {
    if (element.getBoundingClientRect().top >= innerHeight) revealObserver.observe(element);
  });

  const sectionLinks = [...document.querySelectorAll('#navigation a, .rail-nav a')];
  const sectionObserver = new IntersectionObserver(entries => {
    const activeSection = entries.find(entry => entry.isIntersecting)?.target;
    if (!activeSection) return;
    for (const link of sectionLinks) {
      const active = link.hash === '#' + activeSection.id;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
  }, { rootMargin: '-12% 0px -70% 0px' });
  document.querySelectorAll('main > section[id]').forEach(section => sectionObserver.observe(section));
}

// The three layers form a schematic of the kinds of systems Ahmed builds.
const signal = document.querySelector('.signal-stage');
const signalButtons = [...signal.querySelectorAll('button[data-layer]')];
const signalDescription = document.getElementById('signal-description');
const signalProject = document.getElementById('signal-project');
const signalExamples = {
  interface: { panel: 'work-panel-2', description: 'A React interface brings drafting and semantic search into one publishing workflow.' },
  api: { panel: 'work-panel-5', description: 'An Express API protects pharmacy inventory with JWT authentication.' },
  ai: { panel: 'work-panel-0', description: 'OpenRouter turns a goal into a roadmap and daily tasks through a Laravel API.' }
};

function showLinkedProject() {
  const index = projectPanels.findIndex(panel => '#' + panel.id === location.hash);
  if (index < 0) return;
  if (!filterMatches(projectTabs[index])) applyProjectFilter('all');
  selectProject(index, { instant: true });
  const panel = projectPanels[index];
  panel.tabIndex = -1;
  panel.focus({ preventScroll: true });
  panel.closest('.work-stage').scrollIntoView({ block: 'start' });
}

window.addEventListener('hashchange', showLinkedProject);
showLinkedProject();

function selectLayer(button) {
  signal.dataset.layer = button.dataset.layer;
  for (const option of signalButtons) option.setAttribute('aria-pressed', String(option === button));
  const example = signalExamples[button.dataset.layer];
  signalDescription.textContent = example.description;
  signalProject.hash = example.panel;
  signalProject.textContent = 'View ' + document.getElementById(example.panel).querySelector('h3').textContent;
  signal.dispatchEvent(new Event('signalchange'));
}

signalButtons.forEach((button, index) => {
  button.addEventListener('click', () => selectLayer(button));
  button.addEventListener('keydown', event => {
    let next;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % signalButtons.length;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') next = (index + signalButtons.length - 1) % signalButtons.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = signalButtons.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    signalButtons[next].focus();
    selectLayer(signalButtons[next]);
  });
});

function drawSignal() {
  const canvas = document.getElementById('signal-canvas');
  const context = canvas.getContext('2d');
  if (!context) return;

  const portrait = signal.querySelector('.signal-portrait');
  const introduction = signal.querySelector('.hero-introduction');
  const workLink = signal.querySelector('.hero-link');
  const controlsLabel = document.getElementById('signal-label');
  let width = 0;
  let height = 0;
  let routes = [];
  let color = '';
  let frame = 0;
  let started = null;
  let visible = true;
  let target = 0;
  let drift = 0;

  function measure() {
    const bounds = canvas.getBoundingClientRect();
    const photo = portrait.getBoundingClientRect();
    width = bounds.width;
    height = bounds.height;
    const scale = Math.min(devicePixelRatio || 1, 1.6);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);

    const left = photo.left - bounds.left;
    const right = photo.right - bounds.left;
    const top = photo.top - bounds.top;
    const bottom = photo.bottom - bounds.top;
    const compact = getComputedStyle(signal).getPropertyValue('--signal-columns').trim() === '1';
    const leftStart = introduction.getBoundingClientRect().bottom - bounds.top + 8;
    const leftSpan = Math.max(8, workLink.getBoundingClientRect().top - bounds.top - leftStart - 7);
    const controlTop = controlsLabel.getBoundingClientRect().top - bounds.top;
    const rightStart = Math.max(16, controlTop * .2);
    const rightSpan = Math.max(20, controlTop - rightStart - 33);
    const bend = Math.min(25, left * .055);

    routes = Array.from({ length: compact ? 3 : 9 }, (_, i) => {
      if (compact) {
        const gap = 3 + i * 3;
        return [
          [[left + 19, top + gap], [gap, top + gap], [gap, bottom - 20 + i * 6], [left + 10, bottom - 10 + i * 6]],
          [[right - 19, top + 15 + i * 6], [width - gap, top + 15 + i * 6], [width - gap, bottom - gap], [right - 10, bottom - gap]]
        ];
      }

      const exit = leftStart + i * leftSpan / 8;
      const branch = rightStart + i * rightSpan / 8;
      const rightEdge = width - 22 - i * 4;
      return [
        [[23 + i * 5, exit], [left * .7, exit], [left * .7 + bend, exit - bend], [left + 1, exit - bend]],
        [[right - 1, branch + bend], [right + .25 * (width - right), branch + bend], [right + .25 * (width - right) + bend, branch], [rightEdge, branch]]
      ];
    });
    render();
  }

  function trace(points, active, progress) {
    const positions = points.map(([x, y], index) => [x, index === 0 || index === points.length - 1 ? y : y + drift]);
    context.beginPath();
    context.moveTo(...positions[0]);
    for (let i = 1; i < positions.length; i++) context.lineTo(...positions[i]);
    context.globalAlpha = active ? .85 : .28;
    context.lineWidth = active ? 1.5 : .85;
    context.stroke();

    const endpoint = positions[positions[0][0] < width / 2 ? 0 : positions.length - 1];
    context.beginPath();
    context.arc(...endpoint, active ? 3.5 : 2, 0, Math.PI * 2);
    if (active) context.fill();
    else context.stroke();

    if (!active || progress === null) return;
    const legs = positions.slice(1).map(([x, y], i) => ({
      dx: x - positions[i][0],
      dy: y - positions[i][1]
    }));
    const lengths = legs.map(({ dx, dy }) => Math.hypot(dx, dy));
    let distance = lengths.reduce((sum, length) => sum + length, 0) * progress;
    let segment = 0;
    while (segment < legs.length - 1 && distance > lengths[segment]) distance -= lengths[segment++];
    const ratio = lengths[segment] ? distance / lengths[segment] : 0;
    const x = positions[segment][0] + legs[segment].dx * ratio;
    const y = positions[segment][1] + legs[segment].dy * ratio;
    context.globalAlpha = 1;
    context.beginPath();
    context.arc(x, y, 4, 0, Math.PI * 2);
    context.fill();
  }

  function render(progress = null) {
    context.clearRect(0, 0, width, height);
    context.strokeStyle = color;
    context.fillStyle = color;
    const layer = signalButtons.findIndex(button => button.dataset.layer === signal.dataset.layer);
    const activeIndex = routes.length === 3 ? layer : 1 + layer * 3;
    for (const [index, pair] of routes.entries()) {
      for (const path of pair) trace(path, index === activeIndex, progress);
    }
    context.globalAlpha = 1;
  }

  function animate(time) {
    frame = 0;
    drift += (target - drift) * .24;
    const elapsed = started === null ? 0 : Math.max(0, time - started);
    if (elapsed > 960) started = null;
    render(started === null ? null : elapsed / 960);
    if (started !== null || Math.abs(target - drift) > .12) queue();
  }

  function queue() {
    if (!frame && motionEnabled && finePointer.matches && visible && !document.hidden) {
      frame = requestAnimationFrame(animate);
    }
  }

  function resetMotion() {
    cancelAnimationFrame(frame);
    frame = 0;
    started = null;
    target = 0;
    drift = 0;
    render();
  }

  function refreshColor() {
    color = getComputedStyle(canvas).color;
    render();
  }

  signal.addEventListener('signalchange', () => {
    if (motionEnabled && finePointer.matches && visible && !document.hidden) {
      started = performance.now();
      queue();
    }
    render();
  });
  signal.addEventListener('pointermove', event => {
    if (!motionEnabled || !finePointer.matches || event.pointerType !== 'mouse') return;
    const bounds = signal.getBoundingClientRect();
    target = ((event.clientY - bounds.top) / bounds.height - .5) * 23;
    queue();
  }, { passive: true });
  signal.addEventListener('pointerleave', () => {
    target = 0;
    queue();
  });
  document.addEventListener('portfolio:themechange', refreshColor);
  document.addEventListener('portfolio:motionchange', resetMotion);
  document.addEventListener('visibilitychange', resetMotion);
  finePointer.addEventListener('change', resetMotion);

  if ('ResizeObserver' in window) new ResizeObserver(measure).observe(signal);
  else window.addEventListener('resize', measure, { passive: true });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) resetMotion();
    }).observe(signal);
  }
  refreshColor();
  measure();
  document.fonts?.ready.then(measure);
}
drawSignal();

function updateClock() {
  const clock=document.getElementById('local-clock');
  const now=new Date();
  clock.textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Hebron',hour:'2-digit',minute:'2-digit'}).format(now);
  clock.dateTime=now.toISOString();
}
updateClock();setInterval(updateClock,60000);
applyMotion();
