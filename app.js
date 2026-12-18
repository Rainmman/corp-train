/* =====================================================================
   ОГРАБЛЕНИЕ ПОЕЗДА — одностраничная игра для корпоратива.
   Ничего не собирается, ничего не грузится из сети. Открывается двойным
   кликом по index.html.

   Кадры и задания находятся в rounds.js.
   ===================================================================== */

(function () {
  'use strict';

  /* ------------------------- ДАННЫЕ ------------------------- */

  // Название компании на стартовом экране.
  const COMPANY = 'Продуктовая редакция Яндекс 360';

  // Список участников и данные карточек «РАЗЫСКИВАЕТСЯ» живут в people-data.js.
  // Здесь только разбор строк «Имя Фамилия | факт» и сортировка по фамилии.
  const PEOPLE_LIST = (window.PEOPLE_DATA || []).map(function (line) {
    const parts = String(line).split('|');
    return {
      name: (parts[0] || '').trim(),
      fact: (parts[1] || '').trim()
    };
  }).filter(function (p) { return !!p.name; });

  function surnameOf(person) {
    const words = person.name.split(' ');
    return words.length > 1 ? words[words.length - 1] : person.name;
  }

  PEOPLE_LIST.sort(function (a, b) {
    return surnameOf(a).localeCompare(surnameOf(b), 'ru') ||
      a.name.localeCompare(b.name, 'ru');
  });

  const PEOPLE = PEOPLE_LIST.map(function (p) { return p.name; });
  const PERSON = {};
  PEOPLE_LIST.forEach(function (p) { PERSON[p.name] = p; });

  /* ------------------------- СЛУЖЕБНОЕ ------------------------- */

  const VERSION = 1;
  const KEY = 'corp-train-v' + VERSION;
  const ALPHABET = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'.split('');
  const FALLBACK_BG = 'radial-gradient(120% 95% at 50% 0%, #3b2a17 0%, #1d1610 52%, #120e0a 100%)';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const findFrame = id => FRAMES.find(frame => frame.id === id);
  const firstFrame = n => n && FRAMES.find(frame => frame.wagon === n);
  const frameImage = frame => 'img/story/' + frame.id + '.png';
  const organizerPoster = name => 'img/posters/' + name + '.webp';

  function initialState() {
    return {
      screen: 'start',
      arrived: [],
      teams: null,
      frame: FRAMES[0].id,
      games: {},
      timer: { endsAt: null, remaining: 0 }
    };
  }

  let state = initialState();
  let ride = null;
  const currentFrame = () => findFrame(state.frame);
  const currentWagon = () => currentFrame().wagon || 1;
  // Несохраняемое состояние интерфейса.
  let pendingConfirm = null;
  let liveGame = null;

  /* ------------------------- ХРАНЕНИЕ ------------------------- */

  function save() {
    if (liveGame) return;
    try {
      // После перезагрузки сразу показываем кадр назначения.
      localStorage.setItem(KEY, JSON.stringify({ v: VERSION, ...state, screen: ride ? 'story' : state.screen }));
    } catch (e) { /* приватный режим — играем без сохранения */ }
  }

  function sanitize(data) {
    const s = initialState();
    if (!data || typeof data !== 'object') return s;

    const screens = ['start', 'checkin', 'draw', 'map', 'story', 'team', 'task', 'afterTask'];
    if (screens.indexOf(data.screen) !== -1) s.screen = data.screen;

    function restoreNames(names) {
      if (!Array.isArray(names)) return [];
      const updated = names.map(name => {
        if (name === 'Марина Синдрякова') return 'Марина Карелина';
        if (name === 'Валерия Цабинова') return 'Лера Калугина';
        return name;
      });
      return [...new Set(updated.filter(name => PEOPLE.includes(name)))];
    }
    s.arrived = restoreNames(data.arrived);
    if (Array.isArray(data.teams) && data.teams.length === 8) {
      s.teams = data.teams.map(restoreNames);
      // При двух записях оставляем Леру в команде под новой фамилией.
      if (data.teams.some(team => Array.isArray(team) && team.includes('Лера Калугина'))) {
        s.teams = s.teams.map((team, i) => team.filter(name =>
          name !== 'Лера Калугина' || data.teams[i].includes(name)));
      }
    }
    // Старые сохранения помнят только номер вагона. Оставляем команды и сыгранные раунды.
    let frame = findFrame(data.frame);
    if (!frame) {
      const n = data.currentWagon;
      if (data.screen === 'final' || n === 9) frame = findFrame('goat');
      else if (data.screen === 'task') frame = FRAMES.find(f => f.wagon === n && f.game);
      else if (data.screen === 'episode' && n === 2) frame = findFrame('tidy');
      else if (data.screen === 'episode' && n === 5) frame = findFrame('dining');
      else if (['start','checkin','draw'].includes(data.screen) ||
               (data.screen === 'map' && n === 1)) frame = FRAMES[0];
      frame ??= firstFrame(n) || FRAMES[0];
    }
    s.frame = frame.id;
    if (['episode', 'final'].includes(data.screen) || (['team','task','afterTask'].includes(s.screen) && !frame.game)) s.screen = 'story';
    if (data.games && typeof data.games === 'object' && !Array.isArray(data.games)) {
      s.games = data.games;
      // Переносим сохранённые раунды вместе с играми.
      if (s.games[7]?.type === 'survey') {
        s.games[2] = s.games[7];
        delete s.games[7];
      }
      if (s.games[6]?.type === 'meme') {
        s.games[5] = s.games[6];
        delete s.games[6];
      }
    }
    if (s.screen === 'task' && data.timer && typeof data.timer.endsAt === 'number') {
      const ms = data.timer.endsAt - Date.now();
      if (ms > 0) {
        s.timer.endsAt = data.timer.endsAt;
        s.timer.remaining = Math.ceil(ms / 1000);
      }
    }
    return s;
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const data = JSON.parse(raw);
      if (!data || data.v !== VERSION) return null;
      return sanitize(data);
    } catch (e) {
      return null;
    }
  }

  /* ------------------------- УТИЛИТЫ ------------------------- */

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function uniqueLetters(word) {
    const out = [];
    for (const ch of word.toUpperCase()) {
      if (ch === ' ' || ch === '-') continue;
      if (out.indexOf(ch) === -1) out.push(ch);
    }
    return out;
  }

  function taskForWagon(n) {
    return TASKS.find(task => task.wagon === n);
  }

  /* ------------------------- ИГРЫ: СОСТОЯНИЕ ------------------------- */

  function gameState(task) {
    let game = state.games[task.wagon];
    if (game?.type !== task.type || !Number.isInteger(game.index) || !task.rounds[game.index] || !Array.isArray(game.cards)) {
      game = state.games[task.wagon] = { type: task.type, index: 0, cards: [] };
    }
    const round = task.rounds[game.index];
    const g = game.cards[game.index] ??= {
      misses: 0, guessed: [], opened: round.cells?.map(() => false),
      choice: null, revealed: false
    };
    return { task, game, round, g };
  }

  /* ------------------------- ЭКРАНЫ ------------------------- */

  function bgSource() {
    switch (state.screen) {
      case 'start': return 'image-variants/start-newyear-ridge.png';
      case 'checkin':
      case 'draw': return 'img/saloon.webp';
      case 'map': return currentWagon() < 5 ? 'img/pass.webp' : 'img/midnight.webp';
      case 'story':
      case 'team':
      case 'afterTask':
      case 'task': return frameImage(currentFrame());
      default: return 'img/start.jpg';
    }
  }

  function renderBg(previous) {
    $('#chair')?.remove();
    const src = bgSource();
    const scene = {start:0, checkin:'saloon', draw:'saloon', map:'pass', story:'picture', team:'picture', task:'picture', afterTask:'picture'};
    $('#bg').style.backgroundImage = FALLBACK_BG;
    const winter = state.screen === 'start' ? 'ridge' : null;
    if (state.screen === 'map') {
      // Четыре стадии заката, затем лунный свет от сумерек до полуночи.
      const skies = ['none', 'brightness(.93) hue-rotate(-6deg)', 'brightness(.82) hue-rotate(-14deg)',
        'brightness(.68) hue-rotate(-24deg)', 'brightness(1.24) hue-rotate(15deg)',
        'brightness(1.12) hue-rotate(7deg)', 'none', 'brightness(.86)'];
      $('#landscape').style.setProperty('--sky', skies[currentWagon() - 1]);
    }
    document.body.classList.toggle('winter', !!winter);
    const steam = !!previous && scene[state.screen] !== 'picture';
    effects.show(scene[state.screen], src, steam, winter, currentWagon());
    if (state.screen === 'story' && state.frame === 'parrot' && previous === 'story' && document.body.dataset.frame === 'chair' &&
        !document.body.classList.contains('still') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      const chair = new Image();
      chair.src = frameImage(findFrame('chair'));
      chair.id = 'chair';
      $('#camera').append(chair);
      const turn = chair.animate([{opacity:1}, {opacity:0}], {duration:1400, easing:'ease-in-out'});
      turn.onfinish = () => chair.remove();
    }
  }

  const teamNames = () => state.teams?.[currentWagon() - 1] || [];
  const doors = $('.doors');
  let startTimer = null;
  const whistle = new Audio('audio/whistle.mp3');
  const doorSound = new Audio('audio/doors.mp3');
  const tracks = {
    speech: 'speech', luggage: 'logic', tidy: 'logic', horses: 'mustang',
    press: 'press', show: 'show', dining: 'jazz', hall: 'fortune', fortune: 'fortune',
    chair: 'show', parrot: 'show', cinema: 'cinema', chest: 'chest', letter: 'chest',
    goat: 'jazz', station: 'jazz', farm: 'jazz', library: 'jazz', credits: 'jazz', curtain: 'jazz'
  };
  const players = new Map();
  let currentMusic = null;
  let fadeTimer;
  let muted = false;
  const volume = $('#musicVolume');
  const mute = $('#musicMute');
  const musicKey = 'corp-train-music';
  try {
    const saved = JSON.parse(localStorage.getItem(musicKey));
    if (Number.isFinite(saved?.volume)) volume.value = saved.volume;
    muted = saved?.muted === true;
  } catch {}

  function applyVolume() {
    for (const player of players.values()) {
      player.audio.volume = volume.valueAsNumber / 100 * Math.sqrt(player.power);
      player.audio.muted = muted;
    }
  }

  function updateMusic() {
    applyVolume();
    const silent = muted || !volume.valueAsNumber;
    $('#music').classList.toggle('silent', silent);
    mute.title = silent ? 'Включить музыку' : 'Выключить музыку';
    mute.setAttribute('aria-label', mute.title);
    volume.title = 'Громкость музыки — ' + volume.value + '%';
    try {
      localStorage.setItem(musicKey, JSON.stringify({volume: volume.valueAsNumber, muted}));
    } catch {}
  }
  volume.oninput = () => {
    muted = false;
    updateMusic();
    resumeMusic();
  };
  volume.onpointerup = () => volume.blur();
  mute.onclick = event => {
    if (event.detail) mute.blur();
    if (!volume.valueAsNumber) {
      volume.value = 20;
      muted = false;
    } else muted = !muted;
    updateMusic();
  };
  updateMusic();

  // При быстром переходе продолжаем с текущей громкости каждого трека.
  function fadeMusic(target) {
    clearInterval(fadeTimer);
    const start = performance.now();
    for (const player of players.values()) player.from = player.power;
    fadeTimer = setInterval(() => {
      const progress = Math.min(1, (performance.now() - start) / 2000);
      // Суммарная мощность при смене двух тем остаётся постоянной.
      const mix = (1 - Math.cos(Math.PI * progress)) / 2;
      for (const [track, player] of players) {
        player.power = player.from * (1 - mix) + (player === target ? mix : 0);
        if (progress === 1 && player !== target) {
          player.audio.pause();
          player.audio.remove();
          players.delete(track);
        }
      }
      applyVolume();
      if (progress === 1) clearInterval(fadeTimer);
    }, 25);
  }

  function syncMusic() {
    const track = ['map', 'story', 'team', 'task', 'afterTask'].includes(state.screen) && tracks[state.frame];
    if (track && !players.has(track)) {
      const audio = new Audio('audio/' + track + '.mp3?v=2');
      audio.loop = true;
      $('#music').append(audio);
      players.set(track, {audio, power: 0});
      applyVolume();
    }
    const next = players.get(track) || null;
    if (next === currentMusic) return;
    clearInterval(fadeTimer);
    currentMusic = next;
    if (!next) fadeMusic(null);
    else if (next.audio.paused) resumeMusic();
    else fadeMusic(next);
  }
  // При восстановлении игры браузер может ждать первого действия ведущей.
  function resumeMusic() {
    const player = currentMusic;
    if (!player?.audio.paused) return;
    player.audio.play().then(() => {
      if (player === currentMusic) fadeMusic(player);
    }).catch(error => {
      if (player === currentMusic && error.name !== 'NotAllowedError') {
        currentMusic = null;
        fadeMusic(null);
      }
    });
  }
  document.addEventListener('click', resumeMusic);
  document.addEventListener('keydown', resumeMusic);
  function playSound(sound) {
    if (document.body.classList.contains('still')) return;
    sound.currentTime = 0;
    // Игра продолжится и при запрете воспроизведения в браузере.
    sound.play().catch(() => {});
  }

  $('#pause').addEventListener('click', () => {
    whistle.pause();
    doorSound.pause();
  });
  function finishOpening() {
    doorSound.pause();
    doors.classList.remove('opening');
  }
  doors.addEventListener('animationend', e => {
    if (e.target === doors) {
      finishOpening();
      showControls();
    }
  });

  function motionEnabled() {
    return !document.body.classList.contains('still') && !matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function enterWagon() {
    if (!motionEnabled()) return;
    doors.classList.add('opening');
    playSound(doorSound);
  }

  function travelToWagon() {
    ride = {};
    go('map');
    const train = $('.train');
    train.onanimationend = e => {
      if (e.target === train && e.animationName === 'follow') {
        ride.pause = setTimeout(() => arrive(true), 1000);
      }
    };
    train.onanimationcancel = e => {
      if (e.target === train && e.animationName === 'follow') arrive(false);
    };
  }

  function arrive(openDoors) {
    if (!ride) return;
    clearTimeout(ride.pause);
    ride = null;
    go('story');
    if (openDoors) enterWagon();
  }

  const crew = $('#crew');
  const crewToggle = $('#crewToggle');
  const roster = $('#roster');
  function showCrew(open) {
    roster.hidden = !open;
    crewToggle.setAttribute('aria-expanded', String(open));
  }
  crew.addEventListener('pointerenter', e => {
    if (e.pointerType === 'mouse') showCrew(true);
  });
  crew.addEventListener('pointerleave', e => {
    if (e.pointerType === 'mouse' && !roster.matches(':has(:focus-visible)')) showCrew(false);
  });
  crewToggle.onclick = e => showCrew(e.pointerType === 'mouse' || roster.hidden);
  crew.addEventListener('focusout', e => {
    if (!crew.contains(e.relatedTarget)) showCrew(false);
  });
  document.addEventListener('pointerdown', e => {
    if (!roster.hidden && !crew.contains(e.target)) showCrew(false);
  });

  function renderTopbar() {
    const backable = ['checkin', 'draw', 'map', 'story', 'team', 'task', 'afterTask'].indexOf(state.screen) !== -1;
    $('#backBtn').classList.toggle('hidden', !backable || !!ride);
    crew.hidden = state.screen !== 'task';
    showCrew(false);
    if (crew.hidden) return;
    const n = currentWagon();
    crewToggle.textContent = 'Банда ' + n;
    $('#rosterTitle').textContent = journey.gangName(n);
    const list = $('#rosterNames');
    list.replaceChildren();
    for (const name of teamNames()) {
      const button = document.createElement('button');
      button.dataset.action = 'person-card';
      button.dataset.name = button.textContent = name;
      list.appendChild(document.createElement('li')).append(button);
    }
    if (!list.children.length) {
      list.appendChild(document.createElement('li')).textContent =
        state.teams ? 'В этой банде нет игроков' : 'Жеребьёвка ещё не проведена';
    }
  }

  function render(jump = false) {
    const previous = jump ? null : document.body.dataset.screen;
    document.body.dataset.screen = state.screen;
    const taskType = state.screen === 'task' && taskForWagon(currentWagon()).type;
    document.body.classList.toggle('live', taskType === 'live');
    const changed = previous !== state.screen || document.body.dataset.frame !== state.frame;
    if (changed) {
      finishOpening();
      renderBg(previous);
      document.body.dataset.frame = state.frame;
    }
    if (changed) renderTopbar();
    if (changed) syncMusic();

    const main = $('#screen');
    let html = '';
    switch (state.screen) {
      case 'start': html = viewStart(); break;
      case 'checkin': html = viewCheckin(); break;
      case 'draw': html = viewDraw(); break;
      case 'map': html = viewMap(); break;
      case 'afterTask':
      case 'story': html = viewStory(); break;
      case 'team': html = journey.lineup(currentWagon(), teamNames()); break;
      case 'task': html = viewTask(); break;
      default: html = viewStart();
    }
    main.innerHTML = html;
    if (changed) {
      clearTimeout(hideControls);
      document.body.classList.remove('idle');
      main.firstElementChild?.classList.add('enter');
      if (state.screen === 'story' || taskType === 'live') showControls();
      if (state.screen === 'draw') new Image().src = 'img/pass.webp';
      if (state.screen === 'team' || (state.screen === 'story' && currentFrame().game)) {
        for (const name of teamNames()) {
          const photo = window.PEOPLE_PHOTOS?.[name];
          if (photo) new Image().src = photo;
        }
      }
      if (['map', 'story', 'afterTask'].includes(state.screen)) {
        const next = state.screen === 'map' ? currentFrame() : FRAMES[FRAMES.indexOf(currentFrame()) + 1];
        if (next) new Image().src = frameImage(next);
        for (const name of next?.organizers || []) new Image().src = organizerPoster(name);
      }
    }
    if (state.screen === 'task') updateTimerDisplay();
    save();
  }

  /* ---------- экран 1: старт ---------- */

  function viewStart() {
    return '' +
      '<section class="view view--start">' +
        '<h1 class="title">Новое дело банды Отчаянных тексторезов</h1>' +
        '<div class="start-actions">' +
          '<button class="btn btn--primary btn--big" data-action="start">Начать</button>' +
        '</div>' +
      '</section>';
  }

  /* ---------- экран 2: чек-ин ---------- */

  function viewCheckin() {
    const people = PEOPLE.map(name => {
      const inGame = state.arrived.indexOf(name) !== -1;
      return '<div class="person' + (inGame ? ' person--in' : '') + '" ' +
        'data-action="toggle-person" data-name="' + name + '">' +
        '<span class="person__name">' + name + '</span>' +
        '<button class="person__card" data-action="person-card" data-name="' + name + '" ' +
        'title="Карточка разыскивается">★</button>' +
        '</div>';
    }).join('');

    return '' +
      '<section class="view view--checkin">' +
        '<h2 class="h2">Кто на дело пришёл?</h2>' +
        '<div class="people">' + people + '</div>' +
        '<div class="checkin__bar">' +
          '<div class="counter">Пришло <b>' + state.arrived.length + '</b> из <b>' + PEOPLE.length + '</b></div>' +
          '<div class="row">' +
            '<button class="btn" data-action="mark-all">Отметить всех</button>' +
            '<button class="btn" data-action="clear-all">Снять всех</button>' +
            '<button class="btn btn--primary" data-action="to-draw"' +
              (state.arrived.length ? '' : ' disabled') + '>Делим на банды</button>' +
          '</div>' +
        '</div>' +
      '</section>';
  }

  /* ---------- экран 3: жеребьёвка ---------- */

  function viewDraw() {
    return journey.table(state.arrived.length, state.teams);
  }

  function dealTeams() {
    const pool = shuffle(state.arrived);
    const teams = [[], [], [], [], [], [], [], []];
    pool.forEach((name, i) => teams[i % 8].push(name));
    state.teams = teams;
    render();
    $('.view--draw').classList.add('dealing');
  }

  function viewMap() {
    const n = currentWagon();
    return journey.route(n, state.frame === 'speech', !!ride);
  }

  // Без таймера показа. Кадры меняет только ведущая.
  let hideControls;
  function showControls() {
    if (state.screen !== 'story' && !document.body.classList.contains('live')) return;
    document.body.classList.remove('idle');
    clearTimeout(hideControls);
    hideControls = setTimeout(() => document.body.classList.add('idle'), 2800);
  }
  document.addEventListener('pointermove', showControls);
  document.addEventListener('focusin', showControls);

  function moveFrame(delta) {
    const next = FRAMES[FRAMES.indexOf(currentFrame()) + delta];
    if (!next) {
      if (delta < 0) go('map');
      return;
    }
    const entering = delta > 0 && (next.wagon ? next.wagon !== currentFrame().wagon :
      ['dining', 'goat'].includes(next.id));
    state.frame = next.id;
    if (entering && next.wagon > 1 && motionEnabled()) return travelToWagon();
    go(delta < 0 && next.game ? 'afterTask' : 'story');
    if (entering) enterWagon();
  }

  function viewStory() {
    const frame = currentFrame();
    const next = FRAMES[FRAMES.indexOf(frame) + 1];
    const beforeTask = frame.game && state.screen !== 'afterTask';
    const label = beforeTask ? 'К испытанию' :
      frame.id === 'chest' ? 'Открыть ларец' :
      next?.id === 'dining' || (next?.wagon && frame.wagon !== next.wagon) ? 'В следующий вагон' : 'Дальше';
    const title = frame.id === 'curtain' ? 'С Новым годом, дорогая редакция Яндекс 360 💖' : frame.label;
    return '<section class="view view--story" aria-label="' + title + '">' +
      (frame.organizers ? '<div class="organizers">' + frame.organizers.map(name =>
        `<button data-action="person-card" data-name="${name}" aria-haspopup="dialog">
          <img src="${organizerPoster(name)}" alt="${name}">
        </button>`).join('') + '</div>' : '') +
      (next ? '<button class="btn scene-next" data-action="' + (beforeTask ? 'to-team' : 'next-frame') +
        '">' + label + ' &nbsp; →</button>' : '') + '</section>';
  }

  function viewTask() {
    const task = taskForWagon(currentWagon());
    if (!task) return '<section class="view"><p>Задание не найдено.</p></section>';

    // Попугай и загадка проходят вне сайта. Оставляем иллюстрацию без игрового поля.
    if (task.type === 'live') return `
      <section class="view view--story" aria-label="${task.chapter}">
        <button class="btn scene-next" data-action="wagon-done">Пройдено</button>
      </section>`;
    const { game, round, g } = gameState(task);
    const logic = task.type === 'logic';
    if (logic && task.rounds[game.index + 1]) new Image().src = task.rounds[game.index + 1].image;
    const n = game.index + 1;
    const total = task.rounds.length;
    const mainCount = task.type === 'survey' ? total - 2 : task.type === 'word' ? 3 : total;
    const extra = task.type === 'survey' ? 'Дополнительный' : 'Запасное';
    const count = n > mainCount
      ? `${extra} ${n - mainCount} из ${total - mainCount}`
      : `${n} из ${mainCount}`;
    const nextLabel = n === mainCount && mainCount < total
      ? (task.type === 'survey' ? 'К дополнительным' : 'К запасным')
      : 'Дальше';
    const nav = total > 1 ? `
      <button class="btn btn--small" data-action="previous-round" ${n === 1 ? 'disabled' : ''}>← Предыдущее</button>
      <span>${count}</span>
      <button class="btn btn--small" data-action="next-round" ${n === total ? 'disabled' : ''}>${nextLabel} →</button>` : '';
    return `<section class="view view--task" data-kind="${task.type}">
      ${logic ? `<h2 class="logic-question" aria-live="polite">${g.revealed ? round.answer : task.text}</h2>` :
        `<h2 class="task__no">Вагон ${task.wagon}</h2>
         <p class="task__text">${task.type === 'meme' ? round.question || task.text : task.text}</p>`}
      ${renderGame(task.type, round, g, n)}
      <div class="task__bar">${nav}
        ${logic ? `<button class="btn btn--small" data-action="reveal">${g.revealed ? 'Скрыть ответ' : 'Показать ответ'}</button>` : ''}
        <button class="btn btn--primary" data-action="wagon-done">Пройдено</button>
      </div>
      <div class="timer" id="timer">0</div>
    </section>`;
  }

  function renderGame(type, round, g, n) {
    if (type === 'logic') return `<img class="logic-picture" src="${round.image}" alt="Задание № ${n}">`;
    if (type === 'survey') return surveyBoard(round, g);
    if (type === 'word') return wordBoard(round, g);
    if (type === 'quiz') {
      const options = round.options.map((option, i) => {
        const right = g.revealed && i === round.correct;
        const picked = g.choice === i;
        const status = right ? 'right' : picked ? (g.revealed ? 'wrong' : 'picked') : '';
        return `<button class="option ${status}" data-action="choose" data-idx="${i}" ${g.revealed ? 'disabled' : ''}>
          <b>${'АБВГ'[i]}.</b> ${option} ${right ? '✓' : status === 'wrong' ? '✗' : ''}</button>`;
      }).join('');
      return `<div class="game"><p class="game__q">${round.question}</p>
        <div class="options">${options}</div>
        ${g.revealed ? `<p class="verdict">${g.choice === round.correct ? 'Верно!' : 'Правильный ответ — ' + 'АБВГ'[round.correct] + '.'} ${round.note || ''}</p>` :
          `<button class="btn btn--small" data-action="reveal" ${g.choice === null ? 'disabled' : ''}>Проверить ответ</button>`}
      </div>`;
    }
    if (type === 'intuition') {
      const answer = {left:'Слева', right:'Справа', both:'Оба варианта верны'}[round.correct];
      return `<div class="game intuition">
        <div class="intuition__pair" data-answer="${g.revealed ? round.correct : ''}">
          <img src="${round.image}" alt="${round.service} — два варианта иконки">
        </div>
        <div class="intuition__controls">
          <strong aria-live="polite">${round.service}${g.revealed ? ' · ' + answer : ''}</strong>
          <button class="btn btn--small" data-action="reveal">${g.revealed ? 'Скрыть ответ' : 'Показать ответ'}</button>
        </div>
      </div>`;
    }
    if (type === 'meme') return `<div class="game">
      <img class="meme" src="${g.revealed ? round.answer : round.clue}" alt="${g.revealed ? 'Ответ' : 'Задание'} № ${n}">
      ${g.revealed && round.caption ? `<strong class="meme-caption">${round.caption}</strong>` : ''}
      <button class="btn btn--small" data-action="reveal">${g.revealed ? 'Вернуть задание' : 'Показать ответ'}</button>
    </div>`;
  }

  function surveyBoard(round, g) {
    const cells = round.cells;
    let sum = 0;
    let board = '';
    cells.forEach(function (c, i) {
      if (g.opened[i]) {
        sum += c.points;
        board += '<button class="cell cell--open" data-action="noop">' +
          '<span class="cell__ans">' + c.answer + '</span>' +
          '<span class="cell__pts">' + c.points.toLocaleString("ru-RU") + '</span></button>';
      } else {
        board += '<button class="cell" data-action="open-cell" data-idx="' + i + '">' +
          '<span class="cell__num">' + (i + 1) + '</span></button>';
      }
    });

    return '' +
      '<div class="game game--a">' +
        '<p class="game__q">' + round.question + '</p>' +
        '<div class="cells">' + board + '</div>' +
        '<div class="game__foot">' +
          '<div class="score">Обращений: <b>' + sum.toLocaleString('ru-RU') + '</b></div>' +
          '<button class="btn" data-action="miss">Мимо</button>' +
          '<div class="misses">Промахи: <b>' + g.misses + '</b></div>' +
        '</div>' +
      '</div>';
  }

  function wordBoard(round, g) {
    const word = round.word.toUpperCase();
    const letters = uniqueLetters(word);

    let slots = '';
    for (const ch of word) {
      if (ch === ' ') slots += '<span class="slot slot--space"></span>';
      else slots += '<span class="slot">' + (g.guessed.indexOf(ch) !== -1 ? ch : '') + '</span>';
    }

    let keys = '';
    ALPHABET.forEach(function (l) {
      const guessed = g.guessed.indexOf(l) !== -1;
      const hit = guessed && letters.indexOf(l) !== -1;
      const miss = guessed && letters.indexOf(l) === -1;
      keys += '<button class="key' + (hit ? ' key--hit' : '') + (miss ? ' key--miss' : '') + '" ' +
        'data-action="guess-letter" data-letter="' + l + '"' +
        (guessed ? ' disabled' : '') + '>' + l + '</button>';
    });

    const openedLetters = letters.filter(l => g.guessed.indexOf(l) !== -1).length;

    return '' +
      '<div class="game game--b">' +
        '<article class="paper">' +
          '<header>✦ &nbsp; Поездные ведомости &nbsp; ✦</header>' +
          '<h3>' + round.headline + '</h3>' +
          '<p>' + round.before + '</p>' +
          '<div class="word">' + slots + (round.punctuation || '') + '</div>' +
          '<p>' + round.after + '</p>' +
        '</article>' +
        '<div class="game__foot">' +
          '<div class="misses">Промахов: <b>' + g.misses + '</b></div>' +
          '<div class="muted">Открыто букв: ' + openedLetters + ' из ' + letters.length + '</div>' +
        '</div>' +
        '<div class="alphabet">' + keys + '</div>' +
        (openedLetters === letters.length ? '' : '<button class="btn btn--small" data-action="reveal">Открыть слово</button>') +
      '</div>';
  }

  /* ------------------------- ТАЙМЕР ------------------------- */

  function timerStart(seconds) {
    state.timer.endsAt = Date.now() + seconds * 1000;
    state.timer.remaining = seconds;
    updateTimerDisplay();
    save();
  }

  function timerReset() {
    state.timer.endsAt = null;
    state.timer.remaining = 0;
    updateTimerDisplay();
    save();
  }

  function timerTick() {
    if (host.open || !state.timer.endsAt) return;
    const ms = state.timer.endsAt - Date.now();
    if (ms <= 0) {
      state.timer.endsAt = null;
      state.timer.remaining = 0;
      save();
    } else {
      state.timer.remaining = Math.ceil(ms / 1000);
    }
    updateTimerDisplay();
  }

  function updateTimerDisplay() {
    const el = $('#timer');
    if (!el) return;
    const left = state.timer.remaining || 0;
    el.textContent = left;
    const warn = left > 0 && left <= 10;
    el.classList.toggle('timer--warn', warn);
  }

  /* ------------------------- ДЕЙСТВИЯ ------------------------- */

  const host = $('#host');
  const hostBtn = $('#hostBtn');
  const confirmReset = $('#hostConfirm');
  let openedAt;
  function stageButton(stage, frame, label) {
    return '<button data-stage="' + stage + '" data-frame="' + frame.id + '">' + label + '</button>';
  }

  function hostRow(title, frames, task) {
    const map = task ? stageButton('map', frames[0], 'Карта') : '';
    const buttons = frames.map(frame => stageButton('story', frame, frame.label) +
      (frame.game ? stageButton('team', frame, 'Команда') +
        stageButton('task', frame, 'Игра') : '')).join('');
    return '<div class="host-wagon" role="group" aria-label="' + title + '"><strong>' +
      title + '</strong>' + map + buttons + '</div>';
  }

  $('#hostWagons').innerHTML = hostRow('Головной вагон', [findFrame('speech')]) +
    TASKS.map(task => hostRow(task.wagon + ' · ' + task.chapter, FRAMES.filter(f => f.wagon === task.wagon), task) +
      (task.wagon === 4 ? hostRow('Перерыв', [findFrame('dining')]) : '')).join('') +
    hostRow('Финал', FRAMES.slice(FRAMES.indexOf(findFrame('goat'))));

  function openHost() {
    if (host.open || pendingConfirm || !$('#card').classList.contains('hidden')) return;
    clearTimeout(startTimer);
    startTimer = null;
    whistle.pause();
    showCrew(false);
    if (ride) arrive(false);
    openedAt = Date.now();
    finishOpening();
    for (const button of host.querySelectorAll('[data-stage]')) {
      const active = button.dataset.stage === state.screen &&
        (!button.dataset.frame || button.dataset.frame === state.frame);
      if (active) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    }
    for (const cmd of ['resume','play']) host.querySelector('[data-command="'+cmd+'"]').hidden = !liveGame;
    $('#hostNote').textContent = liveGame
      ? 'Просмотр. Вернитесь к игре или сохраните выбранный этап и продолжайте отсюда.'
      : 'Выберите этап для просмотра. Прогресс игры сохранится.';
    confirmReset.hidden = true;
    host.showModal();
    effects.hold(true);
  }

  function closeHost() {
    if (state.timer.endsAt) state.timer.endsAt += Date.now() - openedAt;
    host.close();
    showControls();
    effects.hold(false);
    save();
  }

  function jumpTo(stage, frame) {
    if (!liveGame) {
      liveGame = { state, at:Date.now() };
      state = structuredClone(state);
    }
    state.timer = initialState().timer;
    state.frame = frame || FRAMES[0].id;
    state.screen = stage;
    if (stage === 'draw' && !state.arrived.length) state.teams = null;
    render(true);
  }

  function endPreview(resume) {
    const saved = liveGame;
    liveGame = null;
    if (resume) {
      state = saved.state;
      if (state.timer.endsAt) state.timer.endsAt += Date.now() - saved.at;
      render(true);
    } else save();
  }

  hostBtn.onclick = openHost;
  host.oncancel = e => {
    e.preventDefault();
    if (!confirmReset.hidden) confirmReset.hidden = true;
    else closeHost();
  };
  host.onclick = e => {
    const button = e.target.closest('button');
    if (!button) return;
    const {command,stage,frame} = button.dataset;
    if (!command && !stage) return;
    if (command === 'cancel') { confirmReset.hidden = true; return; }
    if (command === 'reset' || command === 'history') {
      confirmReset.dataset.kind = command;
      confirmReset.querySelector('p').textContent = command === 'history'
        ? 'Сбросить задания и таймер в основной игре? Участники и банды сохранятся.'
        : 'Стереть весь прогресс основной игры, включая отметки участников и составы банд?';
      confirmReset.hidden = false;
      confirmReset.querySelector('button').focus();
      return;
    }
    closeHost();
    if (stage) jumpTo(stage, frame);
    if (command === 'resume' || command === 'play') endPreview(command === 'resume');
    if (command === 'confirm') {
      const {arrived,teams} = liveGame?.state || state;
      liveGame = null;
      state = initialState();
      if (confirmReset.dataset.kind === 'history') Object.assign(state, {arrived,teams});
      render(true);
    }
    hostBtn.textContent = liveGame ? 'Просмотр · Ведущий' : 'Ведущий';
  };

  function go(screen) {
    if (state.screen === 'task') state.timer = initialState().timer;
    state.screen = screen;
    render();
  }

  function hardReset() {
    state = initialState();
    render();
  }

  let cardPosition = -1;
  let cardOpener;
  function cardNames() {
    if (state.screen === 'team' || state.screen === 'task') return teamNames();
    return state.screen === 'story' ? currentFrame().organizers || [] : [];
  }

  function openCard(name) {
    const names = cardNames();
    const organizer = state.screen === 'story' && names.includes(name);
    const p = organizer ? {name} : PERSON[name];
    if (!p) return;
    $('#cardName').textContent = p.name;
    const portrait = $('#cardPortrait');
    const photo = organizer ? organizerPoster(name) : window.PEOPLE_PHOTOS?.[p.name];
    portrait.classList.toggle('hidden', !photo);
    portrait.alt = photo ? 'Листовка «Разыскивается» — ' + p.name : '';
    portrait.onerror = function () { portrait.classList.add('hidden'); };
    if (photo) portrait.src = photo;
    else portrait.removeAttribute('src');
    const fact = $('#cardFact');
    fact.textContent = p.fact || '';
    fact.classList.toggle('hidden', !p.fact);
    cardPosition = names.indexOf(name);
    const prev = $('[data-action="card-prev"]');
    const next = $('[data-action="card-next"]');
    const counter = $('#cardIndex');
    prev.hidden = next.hidden = counter.hidden = names.length < 2;
    prev.disabled = cardPosition <= 0;
    next.disabled = cardPosition >= names.length - 1;
    counter.textContent = (cardPosition + 1) + ' из ' + names.length;
    if ($('#card').classList.contains('hidden')) {
      cardOpener = crew.contains(document.activeElement) ? crewToggle : document.activeElement;
      showCrew(false);
      $('#app').inert = true;
      $('#card').classList.remove('hidden');
    }
    if (next.hidden || next.disabled) $('[data-action="card-close"]').focus();
    else if (document.activeElement !== prev || prev.disabled) next.focus();
  }

  function flipCard(delta) {
    if (cardPosition < 0) return;
    const name = cardNames()[cardPosition + delta];
    if (name) openCard(name);
  }

  function closeCard() {
    $('#card').classList.add('hidden');
    $('#app').inert = false;
    cardOpener?.focus({preventScroll:true});
    cardPosition = -1;
  }

  function openConfirm(text, action) {
    pendingConfirm = action;
    $('#modalText').textContent = text;
    $('#modal').classList.remove('hidden');
    $('#modalOk').focus();
  }

  function closeConfirm() {
    pendingConfirm = null;
    $('#modal').classList.add('hidden');
  }

  function currentGame() {
    const task = taskForWagon(currentWagon());
    if (state.screen !== 'task' || !task?.rounds) return null;
    return gameState(task);
  }

  function accent(selector) {
    document.querySelectorAll(selector).forEach(node => node.classList.add('accent'));
  }

  function handleAction(action, el) {
    if (action === 'start') {
      if (startTimer !== null) return;
      playSound(whistle);
      startTimer = setTimeout(() => {
        startTimer = null;
        go('checkin');
      }, 2000);
      return;
    }
    // Игры привязаны к текущему вагону.
    const cur = currentGame();

    switch (action) {
      case 'toggle-person': {
        const name = el.dataset.name;
        const i = state.arrived.indexOf(name);
        if (i === -1) state.arrived.push(name);
        else state.arrived.splice(i, 1);
        state.arrived.sort((a, b) => PEOPLE.indexOf(a) - PEOPLE.indexOf(b));
        render();
        accent('.person--in[data-name="' + CSS.escape(name) + '"]');
        break;
      }

      case 'show-posters':
        openCard(teamNames()[0]);
        break;

      case 'card-prev':
      case 'card-next':
        flipCard(action === 'card-prev' ? -1 : 1);
        break;

      case 'person-card':
        openCard(el.dataset.name);
        break;

      case 'card-close':
        closeCard();
        break;

      case 'mark-all':
        state.arrived = PEOPLE.slice();
        render();
        break;

      case 'clear-all':
        state.arrived = [];
        render();
        break;

      case 'to-draw':
        if (!state.arrived.length) return;
        go('draw');
        break;

      case 'draw-teams':
        dealTeams();
        break;

      case 'to-map':
        if (!state.teams) return;
        go('map');
        break;

      case 'skip-ride':
        arrive(false);
        break;

      case 'to-story':
        go('story');
        enterWagon();
        break;

      case 'to-team':
        if (currentFrame().game) go('team');
        break;

      case 'to-task':
        if (currentFrame().game) go('task');
        break;

      case 'wagon-done':
        go('afterTask');
        break;

      case 'next-frame':
        moveFrame(1);
        break;

      case 'to-final':
        openConfirm('Перейти сразу к финалу?', 'final');
        break;

      case 'reset':
        openConfirm(liveGame ? 'Начать просмотр сначала? Основная игра сохранится.' :
          'Начать сначала? Пришедшие, банды и весь прогресс будут стёрты.', 'reset');
        break;

      case 'modal-ok':
        if (pendingConfirm === 'final') { state.frame = 'goat'; go('story'); }
        else if (pendingConfirm === 'reset') hardReset();
        closeConfirm();
        break;

      case 'modal-cancel':
        closeConfirm();
        break;

      case 'previous-round':
      case 'next-round': {
        const index = cur.game.index + (action === 'next-round' ? 1 : -1);
        if (!cur.task.rounds[index]) return;
        cur.game.index = index;
        timerReset();
        render();
        break;
      }

      case 'choose':
        if (cur.g.revealed) return;
        cur.g.choice = Number(el.dataset.idx);
        render();
        break;

      case 'reveal':
        if (cur.task.type === 'word') cur.g.guessed = [...new Set([...cur.g.guessed, ...uniqueLetters(cur.round.word)])];
        else cur.g.revealed = !cur.g.revealed;
        render();
        break;

      case 'back': {
        if (state.screen === 'story') return moveFrame(-1);
        const backTo = { checkin: 'start', draw: 'checkin', map: 'draw', afterTask: 'task', team: 'story', task: 'team' }[state.screen];
        if (backTo) go(backTo);
        break;
      }

      case 'open-cell':
        if (!cur || cur.task.type !== 'survey') return;
        cur.g.opened[Number(el.dataset.idx)] = true;
        render();
        accent('.cell:nth-child(' + (Number(el.dataset.idx) + 1) + ')');
        break;

      case 'miss':
        if (!cur || cur.task.type !== 'survey') return;
        cur.g.misses += 1;
        render();
        break;

      case 'guess-letter': {
        if (!cur || cur.task.type !== 'word') return;
        const letter = el.dataset.letter;
        if (cur.g.guessed.indexOf(letter) !== -1) return;
        cur.g.guessed.push(letter);
        if (uniqueLetters(cur.round.word).indexOf(letter) === -1) {
          cur.g.misses += 1;
        }
        render();
        document.querySelectorAll('.slot').forEach(slot => {
          if (slot.textContent === letter) slot.classList.add('accent');
        });
        break;
      }

      case 'noop':
        break;

      default:
        break;
    }
  }

  /* ------------------------- ГОРЯЧИЕ КЛАВИШИ ------------------------- */

  function pressMain() {
    if (!$('#modal').classList.contains('hidden')) return;
    if (!$('#card').classList.contains('hidden')) return;
    const sel = {
      start: '[data-action="start"]',
      checkin: '[data-action="to-draw"]',
      draw: '[data-action="to-map"]',
      map: '[data-action="to-story"]',
      story: '.scene-next',
      afterTask: '.scene-next',
      team: '[data-action="to-task"]',
      task: '.scene-next' // Не пропускаем игровые раунды.
    }[state.screen];
    if (!sel) return;
    const btn = $(sel);
    if (btn && !btn.disabled) btn.click();
  }

  document.addEventListener('keydown', function (e) {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (t === mute && e.key === ' ' && mute.matches(':focus-visible')) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (host.open) return;
    if (e.code === 'KeyV' && !e.repeat) { openHost(); return; }

    if (e.key === 'Escape') {
      if (!$('#card').classList.contains('hidden')) {
        e.preventDefault();
        closeCard();
        return;
      }
      if (!roster.hidden) {
        if (crew.contains(t)) crewToggle.focus();
        showCrew(false);
        return;
      }
      if (!$('#modal').classList.contains('hidden')) {
        e.preventDefault();
        closeConfirm();
      }
      return;
    }

    if (!$('#card').classList.contains('hidden')) {
      if (['ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
        if (!e.repeat) flipCard(e.key === 'ArrowLeft' ? -1 : 1);
      }
      return;
    }
    if (ride || doors.classList.contains('opening')) {
      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        if (!e.repeat) {
          if (ride) arrive(false);
          else { finishOpening(); showControls(); }
        }
      }
      return;
    }
    if (e.key === ' ' && t.matches('button:focus-visible') &&
        (state.screen === 'team' || crew.contains(t) || t.closest('.organizers'))) return;
    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) pressMain();
      return;
    }

    if ((state.screen === 'story' || state.screen === 'team' || $('.scene-next')) && !pendingConfirm) {
      if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
        e.preventDefault();
        if (!e.repeat) e.key === 'ArrowRight' ? pressMain() : $('#backBtn').click();
      }
    }
    if (!$('#timer')) return;
    if (e.key === '1') { e.preventDefault(); timerStart(30); }
    else if (e.key === '2') { e.preventDefault(); timerStart(60); }
    else if (e.key === '3') { e.preventDefault(); timerStart(120); }
    else if (e.key === '0') { e.preventDefault(); timerReset(); }
  });

  /* ------------------------- СТАРТ ------------------------- */

  document.addEventListener('click', function (e) {
    if (doors.classList.contains('opening')) return;
    if ((state.screen === 'story' || document.body.classList.contains('live')) &&
        e.target.closest('#screen') && !e.target.closest('button')) {
      if (e.detail <= 1) pressMain();
      return;
    }
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    handleAction(el.dataset.action, el);
  });

  const stored = load();
  if (stored) state = stored;

  setInterval(timerTick, 250);
  render();
})();
