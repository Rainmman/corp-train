/* =====================================================================
   ОГРАБЛЕНИЕ ПОЕЗДА — одностраничная игра для корпоратива.
   Ничего не собирается, ничего не грузится из сети. Открывается двойным
   кликом по index.html.

   ВСЁ, ЧТО ВЕДУЩИЙ ПРАВИТ РУКАМИ, — БЛОК CONFIG И СПИСОК TASKS НИЖЕ.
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

  // Подарки в финале. Выдаются по одному клику.
  const GIFTS = [
    'Кофейный набор', 'Плед и книга', 'Настольная игра', 'Термокружка',
    'Коробка конфет', 'Беспроводные наушники', 'Подарочная карта', 'Новогодний бокс'
  ];

  /* Задания по вагонам. Восемь записей — восемь вагонов.
     type: 'a' — сто к одному, 'b' — поле чудес,
           'c' — расставь по порядку, 'd' — счётчик.
     hint (необязательно) — подсказка ведущему, открывается кнопкой. */
  const TASKS = [
    {
      wagon: 1,
      type: 'a',
      title: 'Сто к одному: что в дороге нужно',
      chapter: 'Шесть пустых крючков',
      story: 'Вы стучите в дверь. В ответ кто-то отодвигает засов, но лишь на палец. «Свои? Тогда скажите, что пропало с моих шести крючков. Утром я развесил тут всё, что ковбой берёт в дорогу. Револьвер при мне, его не считайте».',
      text: 'Банда называет версии, ведущий открывает подходящую ячейку. «Мимо» — если версии на табло нет. Очки считаются сами.',
      hint: 'Если банда молчит дольше десяти секунд — подскажите первую букву ответа.',
      game: {
        question: 'Что ковбой берёт в дорогу, кроме револьвера?',
        cells: [
          { answer: 'Шляпа', points: 34 },
          { answer: 'Лошадь', points: 26 },
          { answer: 'Вода', points: 18 },
          { answer: 'Верёвка', points: 12 },
          { answer: 'Виски', points: 7 },
          { answer: 'Библия', points: 3 }
        ]
      }
    },
    {
      wagon: 2,
      type: 'b',
      title: 'Поле чудес: главный аргумент',
      chapter: 'Последнее слово',
      story: 'За дверью спорят о цене билета. Вдруг наступает тишина. Из-под двери выползает билет с девятью дырками. «Ковбой привёл один веский аргумент, — шепчет кондуктор. — Назовёте его по буквам — поедете бесплатно».',
      text: 'Банда называет буквы по одной. Есть буква — открывается, нет — промах и буква зачёркивается.',
      hint: 'Слово начинается с той же буквы, что и «разговор».',
      game: {
        word: 'РЕВОЛЬВЕР',
        hint: 'Главный аргумент ковбоя в споре с кондуктором'
      }
    },
    {
      wagon: 3,
      type: 'c',
      title: 'Порядок: как грабят поезд',
      chapter: 'План на салфетках',
      story: 'Ветер несёт по крыше шесть салфеток. Вы ловите последнюю за самый край и узнаёте почерк главаря. Это же ваш план! Судя по верхней салфетке, вы уже уходите в закат. А добыча всё ещё в поезде. Восстановите порядок событий.',
      text: 'Ведущий читает названия, банда расставляет этапы. Клик по карточке — выбор, клик по другой — обмен местами. «Проверить» красит верное зелёным, ошибки красным.',
      hint: '',
      game: {
        question: 'Расставь этапы ограбления по порядку',
        items: [
          'Выследить поезд',
          'Собрать банду',
          'Договориться с кочегаром',
          'Остановить состав',
          'Вынести добычу',
          'Уйти в закат'
        ]
      }
    },
    {
      wagon: 4,
      type: 'd',
      title: 'Счётчик: фильмы про Дикий Запад',
      chapter: 'Сеанс для призраков',
      story: 'В щели между досками мелькают чёрно-белые кадры. По ту сторону двери сидят призраки в ковбойских шляпах. «Сорок лет смотрим одну и ту же ленту, — вздыхает киномеханик. — Что ещё можно показать про Дикий Запад?» Называйте фильмы по очереди.',
      text: 'Банда называет фильмы по очереди. Ведущий считает кликами. Победы нет — закрываете вручную, когда темп упал.',
      hint: 'Спорные ответы считайте, если банда может назвать год.',
      game: {
        question: 'Кто больше назовёт фильмов про Дикий Запад?'
      }
    },
    {
      wagon: 5,
      type: 'a',
      title: 'Сто к одному: что в сундуке',
      chapter: 'Сундук с характером',
      story: 'За стеной что-то тяжело ворочается. «Да нет же, я не набит золотом под завязку!» — басит чей-то голос. Вы заглядываете в замочную скважину. Говорит сундук. Он обещает открыть крышку, если вы угадаете, что ещё он хранит. У него шесть секретов.',
      text: 'Банда называет версии, ведущий открывает ячейки. Очки складываются внизу табло.',
      hint: 'Самая популярная версия — то, чего в сундуке больше всего.',
      game: {
        question: 'Что находят в сундуке, кроме золота?',
        cells: [
          { answer: 'Пыль', points: 31 },
          { answer: 'Карта', points: 24 },
          { answer: 'Пауки', points: 16 },
          { answer: 'Старые письма', points: 11 },
          { answer: 'Монеты', points: 9 },
          { answer: 'Проклятие', points: 5 }
        ]
      }
    },
    {
      wagon: 6,
      type: 'b',
      title: 'Поле чудес: где ночует ковбой',
      chapter: 'Номер под звёздами',
      story: 'К двери прибита гостиничная книга. Один из гостей вывел в ней: «Спал как убитый. Вместо потолка — звёзды. Утром разбудила лошадь». Дождь размыл название места. Осталось шесть пустых клеток. Восстановите запись по буквам.',
      text: 'Буквы называются по одной. Промахи считаются, но игру это не останавливает.',
      hint: 'Там нет ни одного дерева.',
      game: {
        word: 'ПРЕРИЯ',
        hint: 'Там, где ковбой видит звёзды вместо потолка'
      }
    },
    {
      wagon: 7,
      type: 'c',
      title: 'Порядок: как собран состав',
      chapter: 'Поезд без начала',
      story: 'Вы нащупываете в темноте маленький поезд. Стоит повернуть колёсико, и где-то впереди гудит настоящий гудок. Похоже, игрушка управляет составом. Только кто-то перепутал все вагоны. Соберите их по порядку, от головы до хвоста.',
      text: 'Банда расставляет вагоны от головы состава к хвосту. Затем «Проверить».',
      hint: 'Сразу за паровозом всегда идёт почта.',
      game: {
        question: 'Расставь вагоны от головы состава',
        items: [
          'Паровоз',
          'Почтовый вагон',
          'Багажный вагон',
          'Вагон-ресторан',
          'Спальный вагон',
          'Вагон для скота'
        ]
      }
    },
    {
      wagon: 8,
      type: 'd',
      title: 'Счётчик: города золотой лихорадки',
      chapter: 'Цена последней двери',
      story: 'Из окошка выглядывает старый старатель. На ладони у него горсть самородков. «За каждое место, где люди искали золото, отдам вам по одному». Он подбрасывает первый самородок и ловит его на лету. Какие города и края вы назовёте?',
      text: 'Банда называет города и места, где искали золото. Ведущий считает кликами.',
      hint: 'Принимайте и вымышленные города из вестернов.',
      game: {
        question: 'Кто больше назовёт городов золотой лихорадки?'
      }
    }
  ];

  /* ------------------------- СЛУЖЕБНОЕ ------------------------- */

  const VERSION = 1;
  const KEY = 'corp-train-v' + VERSION;
  const ALPHABET = 'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ'.split('');
  const FALLBACK_BG = 'radial-gradient(120% 95% at 50% 0%, #3b2a17 0%, #1d1610 52%, #120e0a 100%)';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const chaseViews = ['ridge', 'bridge', 'platform'];
  // «Ограбление в полночь». Эпизоды привязаны к пути, а не к мини-играм.
  const episodes = [
    ['Нашли план сейфа!', 'Внутри — новогодние подарки. По ключу в каждом вагоне.'],
    ['Вон он, сейф!', 'В восьмом вагоне, у самого паровоза.'],
    ['За тоннелем — досмотр', 'Если поезд остановят, ограбление сорвётся.'],
    ['Перехватили телеграмму', '«Поезд задержать, нельзя пропустить!»'],
    ['Давайте сюда чернила!', 'Сдвинем запятую на одно слово…'],
    ['«Поезд задержать нельзя<em>,</em> пропустить!»', 'Сработало! Едем без досмотра.'],
    ['Часы бьют полночь!', 'Найдите последний ключ до двенадцатого удара.'],
    ['Восемь щелчков. Сейф открыт!', 'Хватайте подарки! Уходим!']
  ];
  function chaseImage(key) {
    return 'image-variants/start-newyear-' + key + '.png';
  }

  function initialState() {
    return {
      screen: 'start',
      arrived: [],
      teams: null,
      currentWagon: 1,
      games: {},
      giftsOpened: 0,
      timer: { endsAt: null, remaining: 0 }
    };
  }

  let state = initialState();
  // Несохраняемое состояние интерфейса.
  const ui = { hintOpen: false };
  let pendingConfirm = null;
  let liveGame = null;

  /* ------------------------- ХРАНЕНИЕ ------------------------- */

  function save() {
    if (liveGame) return;
    try {
      localStorage.setItem(KEY, JSON.stringify(Object.assign({ v: VERSION }, state)));
    } catch (e) { /* приватный режим — играем без сохранения */ }
  }

  function sanitize(data) {
    const s = initialState();
    if (!data || typeof data !== 'object') return s;

    const screens = ['start', 'checkin', 'draw', 'map', 'story', 'task', 'final'];
    if (screens.indexOf(data.screen) !== -1) s.screen = data.screen;

    if (Array.isArray(data.arrived)) {
      s.arrived = data.arrived.filter(n => PEOPLE.indexOf(n) !== -1);
    }
    if (Array.isArray(data.teams) && data.teams.length === 8) {
      s.teams = data.teams.map(t =>
        Array.isArray(t) ? t.filter(n => PEOPLE.indexOf(n) !== -1) : []
      );
    }
    if (Number.isInteger(data.currentWagon) && data.currentWagon >= 1 && data.currentWagon <= 9) {
      s.currentWagon = data.currentWagon;
    }
    if (data.games && typeof data.games === 'object' && !Array.isArray(data.games)) {
      s.games = data.games;
    }
    if (Number.isInteger(data.giftsOpened)) {
      s.giftsOpened = Math.max(0, Math.min(data.giftsOpened, GIFTS.length));
    }
    if (data.timer && typeof data.timer.endsAt === 'number') {
      const ms = data.timer.endsAt - Date.now();
      if (ms > 0) {
        s.timer.endsAt = data.timer.endsAt;
        s.timer.remaining = Math.ceil(ms / 1000);
      }
    }
    // При обновлении во время вставки продолжить с уже заработанным ключом.
    if (data.screen === 'episode') s.screen = 'map';
    if (['story','task'].includes(s.screen) && s.currentWagon > TASKS.length) s.screen = 'map';
    if (s.screen === 'map' && s.currentWagon > TASKS.length) s.screen = 'final';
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

  function shuffleIdx(n) {
    const idx = Array.from({ length: n }, (_, i) => i);
    if (n < 2) return idx;
    let out = shuffle(idx);
    // Порядок не должен случайно совпасть с правильным.
    let guard = 0;
    while (out.every((v, i) => v === i) && guard++ < 20) out = shuffle(idx);
    return out;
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
    for (let i = 0; i < TASKS.length; i++) {
      if (TASKS[i].wagon === n) return TASKS[i];
    }
    return TASKS[n - 1] || null;
  }

  /* ------------------------- ИГРЫ: СОСТОЯНИЕ ------------------------- */

  function initGame(task) {
    if (task.type === 'a') {
      return { opened: task.game.cells.map(() => false), misses: 0 };
    }
    if (task.type === 'b') {
      return { guessed: [], misses: 0 };
    }
    if (task.type === 'c') {
      return { order: shuffleIdx(task.game.items.length), selected: null, checked: false };
    }
    return { count: 0 };
  }

  function gameShapeOk(task, g) {
    if (!g || typeof g !== 'object') return false;
    if (task.type === 'a') {
      return Array.isArray(g.opened) && g.opened.length === task.game.cells.length;
    }
    if (task.type === 'b') {
      return Array.isArray(g.guessed) && typeof g.misses === 'number';
    }
    if (task.type === 'c') {
      return Array.isArray(g.order) &&
        g.order.length === task.game.items.length &&
        g.order.every(v => Number.isInteger(v) && v >= 0 && v < g.order.length);
    }
    return typeof g.count === 'number';
  }

  function gameState(task) {
    const k = String(task.wagon);
    if (!gameShapeOk(task, state.games[k])) {
      state.games[k] = initGame(task);
    }
    return state.games[k];
  }

  function isWin(task, g) {
    if (task.type === 'a') return g.opened.every(Boolean);
    if (task.type === 'b') {
      const letters = uniqueLetters(task.game.word);
      return letters.every(l => g.guessed.indexOf(l) !== -1);
    }
    if (task.type === 'c') return g.order.every((v, i) => v === i);
    return false;
  }

  /* ------------------------- ЭКРАНЫ ------------------------- */

  function bgSource() {
    switch (state.screen) {
      case 'start': return chaseImage(chaseViews[0]);
      case 'checkin': return 'img/start.jpg';
      case 'draw': return 'img/saloon.webp';
      case 'episode': return episodeImage(state.currentWagon - 1);
      case 'map': return state.currentWagon < 5 ? 'img/pass.webp' : 'img/midnight.webp';
      case 'story':
      case 'task': {
        const n = Math.min(TASKS.length, Math.max(1, state.currentWagon));
        return 'img/wagon' + n + '.jpg';
      }
      case 'final': return 'img/final.jpg';
      default: return 'img/start.jpg';
    }
  }

  function renderBg(previous) {
    const src = bgSource();
    const scene = {start:0, checkin:0, draw:'saloon', map:'pass', story:state.currentWagon + 1, task:state.currentWagon + 1, episode:'episode', final:10};
    $('#bg').style.backgroundImage = FALLBACK_BG;
    const entering = previous === 'story' && state.screen === 'task' && !document.body.classList.contains('still');
    $('.doors').classList.toggle('opening', entering);
    const winter = state.screen === 'start' ? chaseViews[0] : null;
    if (state.screen === 'map') {
      // Четыре стадии заката, затем лунный свет от сумерек до полуночи.
      const skies = ['none', 'brightness(.93) hue-rotate(-6deg)', 'brightness(.82) hue-rotate(-14deg)',
        'brightness(.68) hue-rotate(-24deg)', 'brightness(1.24) hue-rotate(15deg)',
        'brightness(1.12) hue-rotate(7deg)', 'none', 'brightness(.86)'];
      $('#land').style.setProperty('--sky', skies[state.currentWagon - 1]);
    }
    document.body.classList.toggle('winter', !!winter);
    const cut = state.screen === 'episode';
    effects.show(scene[state.screen], src, previous && !entering && !cut, winter, state.currentWagon - (cut ? 1 : 0));
  }

  const crew = $('#crew');
  const crewToggle = $('#crewToggle');
  function showCrew(open) {
    crewToggle.setAttribute('aria-expanded', String(open));
  }
  crew.addEventListener('pointerenter', e => {
    if (state.screen === 'story' && e.pointerType === 'mouse') showCrew(true);
  });
  crew.addEventListener('pointerleave', e => {
    if (e.pointerType !== 'mouse') return;
    if (document.activeElement === crewToggle && !crewToggle.matches(':focus-visible')) crewToggle.blur();
    showCrew(false);
  });
  crewToggle.addEventListener('click', e => {
    const mouse = e.detail && e.pointerType === 'mouse';
    showCrew(mouse || crewToggle.getAttribute('aria-expanded') !== 'true');
  });
  crew.addEventListener('focusout', e => {
    if (!crew.contains(e.relatedTarget)) showCrew(false);
  });
  document.addEventListener('pointerdown', e => {
    if (!crew.contains(e.target)) showCrew(false);
  });

  function renderRoster() {
    const visible = ['map', 'story', 'task'].includes(state.screen);
    crew.classList.toggle('hidden', !visible);
    showCrew(false);
    if (!visible) return;
    const number = state.currentWagon;
    crewToggle.textContent = 'Банда ' + number;
    const names = state.teams?.[number - 1] || [];
    $('#rosterTitle').textContent = 'Банда ' + number;
    const list = $('#rosterNames');
    list.replaceChildren();
    if (!names.length) {
      const item = document.createElement('li');
      item.textContent = 'В этой банде нет игроков';
      list.append(item);
    }
    for (const name of names) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.dataset.action = 'person-card';
      button.dataset.name = name;
      button.textContent = name;
      item.append(button);
      list.append(item);
    }
  }

  function renderTopbar() {
    const backable = ['checkin', 'draw', 'map', 'story', 'task'].indexOf(state.screen) !== -1;
    $('#backBtn').classList.toggle('hidden', !backable);
  }

  function render(jump = false) {
    const previous = jump ? null : document.body.dataset.screen;
    document.body.dataset.screen = state.screen;
    if (previous !== state.screen) {
      renderBg(previous);
      renderRoster();
    }
    renderTopbar();

    const main = $('#screen');
    let html = '';
    switch (state.screen) {
      case 'start': html = viewStart(); break;
      case 'checkin': html = viewCheckin(); break;
      case 'draw': html = viewDraw(); break;
      case 'map': html = viewMap(); break;
      case 'story': html = viewStory(); break;
      case 'task': html = viewTask(); break;
      case 'episode': html = viewEpisode(state.currentWagon - 1); break;
      case 'final': html = viewFinal(); break;
      default: html = viewStart();
    }
    main.innerHTML = html;
    if (previous !== state.screen) main.firstElementChild.classList.add('enter');

    if (state.screen === 'task') {
      updateTimerDisplay();
      if (previous !== 'task') new Image().src = episodeImage(state.currentWagon);
    }
    if (state.screen === 'episode') {
      const line = $('.episode-progress');
      effects.onFrame(age => {
        line.style.transform = 'scaleX(' + Math.min(age / 5, 1) + ')';
        if (age >= 5) finishEpisode();
      });
    }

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
        '<div class="race" hidden>' +
          '<div class="route" aria-hidden="true">' +
            '<svg class="pony" viewBox="0 0 64 46"><path d="M1 27Q4 12 16 20L28 19 23 13 29 6 26 4 34 3 36 0 41 1 42 5 46 7 37 8 35 12 41 15 50 9 52 4 62 15 60 19 52 17 46 27 62 28 63 36 59 36 57 32 42 32 52 43 47 44 35 32 22 32 14 39 2 42 1 39 13 33 17 26 8 25Z"/></svg>' +
            '<svg class="express" viewBox="0 0 94 46"><path d="M0 17H42V38H0ZM47 9H66V22H76V13H73V9H87V13H84V22H89V33L94 38H47Z"/><path fill="#241509" d="M5 21H13V29H5ZM17 21H25V29H17ZM29 21H37V29H29ZM51 13H61V22H51Z"/><circle cx="9" cy="40" r="5"/><circle cx="33" cy="40" r="5"/><circle cx="56" cy="39" r="7"/><circle cx="79" cy="39" r="7"/></svg>' +
          '</div>' +
          '<div class="race-head"><strong aria-live="polite"></strong><span></span></div>' +
          '<div class="race-track"><div class="zone"></div><div class="needle"></div></div>' +
          '<p>Нажмите пробел или кнопку, когда метка окажется в золотой зоне</p>' +
          '<div class="start-actions"><button class="btn btn--primary" data-action="gallop">Рывок</button>' +
          '<button class="pursuit" data-action="skip-race">Пропустить</button></div>' +
        '</div>' +
      '</section>';
  }

  // The chase never changes the saved party or wagon progress.
  let race = null;
  function finishRace() {
    race = null;
    effects.onFrame(null);
    document.body.classList.remove('racing');
  }

  function raceStage() {
    const n = race.stage;
    const panel = $('.race');
    panel.style.setProperty('--progress', [0, 44, 72, 81][n] + '%');
    panel.querySelector('strong').textContent = [
      'Догоните последний вагон', 'Поравняйтесь с площадкой',
      'Хватайтесь за поручень!', 'Вы на борту!'
    ][n];
    panel.querySelector('span').textContent = ['300 м', '12 м', '2 м', 'Поезд догнали'][n];
    if (n === chaseViews.length) {
      panel.classList.add('caught');
      race.arrival = .95;
      effects.onFrame((age, dt) => {
        race.arrival -= dt;
        if (race.arrival <= 0) enterCheckin();
      });
      return;
    }
    if (n > 0) effects.show(0, chaseImage(chaseViews[n]), false, chaseViews[n]);
    race.button.textContent = ['Рывок', 'Ещё рывок', 'Схватиться'][n];
    race.phase = 0;
    race.center = [.62, .38, .71][n];
    race.radius = [.16, .14, .12][n];
    const zone = panel.querySelector('.zone');
    zone.style.left = (race.center - race.radius)*100 + '%';
    zone.style.width = 2*race.radius*100 + '%';
    raceFrame(0, 0, document.body.classList.contains('still'));
  }

  function raceFrame(age, dt, paused) {
    race.phase = (race.phase + dt * (.64 + race.stage*.08)) % 2;
    race.position = 1 - Math.abs(1-race.phase);
    race.needle.style.left = race.position*100 + '%';
    if (race.paused !== paused) {
      race.paused = paused;
      race.button.disabled = paused;
      race.instructions.textContent = paused ? 'Пауза. В меню ведущего нажмите «Продолжить».' :
        'Нажмите пробел или кнопку, когда метка окажется в золотой зоне';
    }
  }

  function enterCheckin() {
    finishRace();
    go('checkin');
  }

  function gallop() {
    if (!race || race.paused || race.arrival) return;
    if (Math.abs(race.position - race.center) > race.radius) {
      $('.race strong').textContent = 'Мимо! Попробуйте ещё раз';
      race.phase = 0;
      raceFrame(0, 0, false);
      return;
    }
    race.stage++;
    raceStage();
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
    const n = state.currentWagon;
    return journey.route(n, taskForWagon(n).chapter);
  }

  /* ---------- экран 5: вступление и задание ---------- */

  function viewStory() {
    const task = taskForWagon(state.currentWagon);
    return '<section class="view view--story">' +
      '<div class="chapter">✦ &nbsp; Вагон ' + task.wagon + ' &nbsp; ✦</div>' +
      '<h2>' + task.chapter + '</h2>' +
      '<p>' + task.story + '</p>' +
      '<button class="btn btn--primary" data-action="to-task">Открыть вагон</button>' +
      '</section>';
  }

  function viewTask() {
    const task = taskForWagon(state.currentWagon);
    if (!task) return '<section class="view"><p>Задание не найдено.</p></section>';

    const g = gameState(task);
    const won = isWin(task, g);

    const hint = task.hint
      ? '<div class="task__hintrow">' +
          '<button class="btn btn--ghost btn--small" data-action="toggle-hint">Подсказка</button>' +
          '<p class="hint' + (ui.hintOpen ? '' : ' hidden') + '">' + task.hint + '</p>' +
        '</div>'
      : '';

    return '' +
      '<section class="view view--task">' +
        '<div class="task__head">' +
          '<div class="task__no">Вагон ' + task.wagon + '</div>' +
          '<h2 class="h2">' + task.title + '</h2>' +
        '</div>' +
        '<p class="task__text">' + task.text + '</p>' +
        hint +
        renderGame(task, g) +
        '<div class="task__bar">' +
          '<button class="btn btn--primary' + (won ? ' btn--won' : '') + '" data-action="wagon-done">Пройдено</button>' +
        '</div>' +
        '<div class="timer" id="timer">0</div>' +
      '</section>';
  }

  function renderGame(task, g) {
    if (task.type === 'a') return gameA(task, g);
    if (task.type === 'b') return gameB(task, g);
    if (task.type === 'c') return gameC(task, g);
    return gameD(task, g);
  }

  function gameA(task, g) {
    const cells = task.game.cells;
    let sum = 0;
    let board = '';
    cells.forEach(function (c, i) {
      if (g.opened[i]) {
        sum += c.points;
        board += '<button class="cell cell--open" data-action="noop">' +
          '<span class="cell__ans">' + c.answer + '</span>' +
          '<span class="cell__pts">' + c.points + '</span></button>';
      } else {
        board += '<button class="cell" data-action="open-cell" data-idx="' + i + '">' +
          '<span class="cell__num">' + (i + 1) + '</span></button>';
      }
    });

    return '' +
      '<div class="game game--a">' +
        '<p class="game__q">' + task.game.question + '</p>' +
        '<div class="cells">' + board + '</div>' +
        '<div class="game__foot">' +
          '<div class="score">Очки: <b>' + sum + '</b></div>' +
          '<button class="btn" data-action="miss">Мимо</button>' +
          '<div class="misses">Промахи: <b>' + g.misses + '</b></div>' +
        '</div>' +
      '</div>';
  }

  function gameB(task, g) {
    const word = task.game.word.toUpperCase();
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
        '<p class="game__q">' + task.game.hint + '</p>' +
        '<div class="word">' + slots + '</div>' +
        '<div class="game__foot">' +
          '<div class="misses">Промахов: <b>' + g.misses + '</b> из 3</div>' +
          '<div class="muted">Открыто букв: ' + openedLetters + ' из ' + letters.length + '</div>' +
        '</div>' +
        '<div class="alphabet">' + keys + '</div>' +
      '</div>';
  }

  function gameC(task, g) {
    const items = task.game.items;
    let cards = '';
    g.order.forEach(function (itemIdx, slot) {
      let cls = 'ord';
      if (g.selected === slot) cls += ' ord--sel';
      if (g.checked) cls += (itemIdx === slot ? ' ord--ok' : ' ord--bad');
      cards += '<button class="' + cls + '" data-action="order-pick" data-slot="' + slot + '">' +
        '<span class="ord__pos">' + (slot + 1) + '</span>' +
        '<span class="ord__txt">' + items[itemIdx] + '</span></button>';
    });

    let verdict = 'Выберите две карточки, чтобы поменять их местами';
    if (g.checked) {
      verdict = g.order.every((v, i) => v === i)
        ? 'Порядок верный'
        : 'Есть ошибки — поправьте и проверьте снова';
    }

    return '' +
      '<div class="game game--c">' +
        '<p class="game__q">' + task.game.question + '</p>' +
        '<div class="order">' + cards + '</div>' +
        '<div class="game__foot">' +
          '<button class="btn" data-action="order-check">Проверить</button>' +
          '<div class="muted">' + verdict + '</div>' +
        '</div>' +
      '</div>';
  }

  function gameD(task, g) {
    return '' +
      '<div class="game game--d">' +
        '<p class="game__q">' + task.game.question + '</p>' +
        '<div class="scoreboard">' +
          '<button class="btn btn--round" data-action="counter-minus">−</button>' +
          '<div class="scoreboard__num">' + g.count + '</div>' +
          '<button class="btn btn--round" data-action="counter-plus">+</button>' +
        '</div>' +
      '</div>';
  }

  /* ---------- сюжетные вставки и финал ---------- */

  function episodeImage(number) {
    return 'img/episode-' + Math.ceil(number / 2) + '.webp';
  }

  function viewEpisode(number) {
    const [headline, caption] = episodes[number - 1];
    const keys = episodes.map((_, i) =>
      '<svg class="' + (i < number ? 'found' : '') + (i === number - 1 ? ' newest' : '') +
      '" viewBox="0 0 40 40"><circle cx="12" cy="12" r="8"/>' +
      '<path d="M18 18L35 35M26 26l5-5M31 31l5-5"/></svg>').join('');
    return `<section class="view episode" aria-live="polite">
      <div class="keyring" role="img" aria-label="Ключей собрано ${number} из ${episodes.length}">${keys}</div>
      <h2>${headline}</h2><p>${caption}</p>
      <button class="btn btn--ghost" data-action="skip-episode">Пропустить</button>
      <div class="episode-progress"></div>
    </section>`;
  }

  function finishEpisode() {
    if (state.screen !== 'episode') return;
    effects.onFrame(null);
    go(state.currentWagon > TASKS.length ? 'final' : 'map');
  }

  function viewFinal() {
    const shown = GIFTS.slice(0, state.giftsOpened);
    const all = state.giftsOpened >= GIFTS.length;

    const list = shown.length
      ? shown.map(g => '<div class="gift">' + g + '</div>').join('')
      : '<p class="muted">Пора делить добычу!</p>';

    return '' +
      '<section class="view view--final">' +
        '<h2 class="title">Поезд ограблен</h2>' +
        '<div class="gifts">' + list + '</div>' +
        '<div class="final__bar">' +
          '<button class="btn btn--primary" data-action="next-gift"' +
            (all ? ' disabled' : '') + '>' + (all ? 'Подарки розданы' : 'Следующий подарок') + '</button>' +
          '<button class="btn btn--danger" data-action="reset">Сначала</button>' +
        '</div>' +
      '</section>';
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
  const stages = {map:'Карта', story:'Вступление', task:'Задание', episode:'Вставка'};
  $('#hostWagons').innerHTML = TASKS.map(({wagon,chapter}) =>
    `<div class="host-wagon" role="group" aria-label="Вагон ${wagon}">
      <strong><b>${wagon}</b>${chapter}</strong>
      ${Object.entries(stages).map(([stage,label]) =>
        `<button data-stage="${stage}" data-wagon="${wagon}">${label}</button>`).join('')}
    </div>`).join('');

  function openHost() {
    if (host.open || pendingConfirm || !$('#card').classList.contains('hidden')) return;
    openedAt = Date.now();
    showCrew(false);
    const stage = race ? 'race' : state.screen;
    const wagon = state.currentWagon - (stage === 'episode' ? 1 : 0);
    for (const button of host.querySelectorAll('[data-stage]')) {
      const active = button.dataset.stage === stage &&
        (!button.dataset.wagon || Number(button.dataset.wagon) === wagon);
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
    effects.hold(false);
    save();
  }

  function leaveScene() {
    if (race) finishRace();
    effects.onFrame(null);
    ui.hintOpen = false;
  }

  function jumpTo(stage, number) {
    if (!liveGame) {
      liveGame = { state, hint:ui.hintOpen, raceStage:race?.stage, at:Date.now() };
      state = structuredClone(state);
    }
    leaveScene();
    state.timer = initialState().timer;
    state.currentWagon = number || Math.min(state.currentWagon, TASKS.length);
    if (stage === 'episode') state.currentWagon++;
    state.screen = stage === 'race' ? 'start' : stage;
    if (stage === 'draw' && !state.arrived.length) state.teams = null;
    render(true);
    if (stage === 'race') handleAction('start');
  }

  function endPreview(resume) {
    const saved = liveGame;
    liveGame = null;
    if (resume) {
      leaveScene();
      state = saved.state;
      if (state.timer.endsAt) state.timer.endsAt += Date.now() - saved.at;
      ui.hintOpen = saved.hint;
      render(true);
      if (saved.raceStage != null) {
        handleAction('start');
        race.stage = saved.raceStage;
        raceStage();
      }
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
    const {command,stage,wagon} = button.dataset;
    if (!command && !stage) return;
    if (command === 'cancel') { confirmReset.hidden = true; return; }
    if (command === 'reset' || command === 'history') {
      confirmReset.dataset.kind = command;
      confirmReset.querySelector('p').textContent = command === 'history'
        ? 'Сбросить задания, ключи, таймер и подарки в основной игре? Участники и банды сохранятся.'
        : 'Стереть весь прогресс основной игры, включая отметки участников и составы банд?';
      confirmReset.hidden = false;
      confirmReset.querySelector('button').focus();
      return;
    }
    closeHost();
    if (stage) jumpTo(stage, Number(wagon));
    if (command === 'resume' || command === 'play') endPreview(command === 'resume');
    if (command === 'confirm') {
      const {arrived,teams} = liveGame?.state || state;
      liveGame = null;
      leaveScene();
      state = initialState();
      if (confirmReset.dataset.kind === 'history') Object.assign(state, {arrived,teams});
      render(true);
    }
    hostBtn.textContent = liveGame ? 'Просмотр · Ведущий' : 'Ведущий';
  };

  function go(screen) {
    state.screen = screen;
    render();
  }

  function hardReset() {
    state = initialState();
    ui.hintOpen = false;
    render();
  }

  function openCard(name) {
    const p = PERSON[name];
    if (!p) return;
    $('#cardName').textContent = p.name;
    const portrait = $('#cardPortrait');
    const photo = (window.PEOPLE_PHOTOS || {})[p.name];
    portrait.classList.toggle('hidden', !photo);
    portrait.alt = photo ? 'Портрет: ' + p.name + ', стилизация WANTED' : '';
    portrait.onerror = function () { portrait.classList.add('hidden'); };
    if (photo) portrait.src = photo;
    else portrait.removeAttribute('src');
    const fact = $('#cardFact');
    fact.textContent = p.fact || '';
    fact.classList.toggle('hidden', !p.fact);
    $('#card').classList.remove('hidden');
  }

  function closeCard() {
    $('#card').classList.add('hidden');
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
    const task = taskForWagon(state.currentWagon);
    if (!task) return null;
    return { task: task, g: gameState(task) };
  }

  function accent(selector) {
    document.querySelectorAll(selector).forEach(node => node.classList.add('accent'));
  }

  function handleAction(action, el) {
    if (action === 'start') {
      if (race) return;
      document.body.classList.add('racing');
      $('.race').hidden = false;
      race = {stage:0, needle:$('.needle'), button:$('[data-action="gallop"]'), instructions:$('.race p')};
      raceStage();
      effects.onFrame(raceFrame);
      return;
    }
    if (action === 'gallop') return gallop();
    if (action === 'skip-race' && race) return enterCheckin();
    if (action === 'skip-episode') return finishEpisode();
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

      case 'to-story':
        go('story');
        break;

      case 'to-task':
        ui.hintOpen = false;
        go('task');
        break;

      case 'wagon-done':
        state.currentWagon += 1;
        ui.hintOpen = false;
        go('episode');
        break;

      case 'to-final':
        openConfirm('Показать итоги и уйти в финал? Вернуться к вагонам будет нельзя.', 'final');
        break;

      case 'next-gift':
        if (state.giftsOpened < GIFTS.length) {
          state.giftsOpened += 1;
          render();
          const gift = $('.gifts').lastElementChild;
          gift.classList.add('unwrapped');
          gift.scrollIntoView({block:'nearest'});
        }
        break;

      case 'reset':
        openConfirm(liveGame ? 'Начать просмотр сначала? Основная игра сохранится.' :
          'Начать сначала? Пришедшие, банды и весь прогресс будут стёрты.', 'reset');
        break;

      case 'modal-ok':
        if (pendingConfirm === 'final') go('final');
        else if (pendingConfirm === 'reset') hardReset();
        closeConfirm();
        break;

      case 'modal-cancel':
        closeConfirm();
        break;

      case 'toggle-hint':
        ui.hintOpen = !ui.hintOpen;
        render();
        break;

      case 'back': {
        const backTo = { checkin: 'start', draw: 'checkin', map: 'draw', story: 'map', task: 'story' }[state.screen];
        if (backTo) go(backTo);
        break;
      }

      case 'open-cell':
        if (!cur || cur.task.type !== 'a') return;
        cur.g.opened[Number(el.dataset.idx)] = true;
        render();
        accent('.cell:nth-child(' + (Number(el.dataset.idx) + 1) + ')');
        break;

      case 'miss':
        if (!cur || cur.task.type !== 'a') return;
        cur.g.misses += 1;
        render();
        break;

      case 'guess-letter': {
        if (!cur || cur.task.type !== 'b') return;
        const letter = el.dataset.letter;
        if (cur.g.guessed.indexOf(letter) !== -1) return;
        cur.g.guessed.push(letter);
        if (uniqueLetters(cur.task.game.word).indexOf(letter) === -1) {
          cur.g.misses += 1;
        }
        render();
        document.querySelectorAll('.slot').forEach(slot => {
          if (slot.textContent === letter) slot.classList.add('accent');
        });
        break;
      }

      case 'order-pick': {
        if (!cur || cur.task.type !== 'c') return;
        const slot = Number(el.dataset.slot);
        if (cur.g.selected === null) {
          cur.g.selected = slot;
        } else if (cur.g.selected === slot) {
          cur.g.selected = null;
        } else {
          const a = cur.g.selected;
          const t = cur.g.order[a];
          cur.g.order[a] = cur.g.order[slot];
          cur.g.order[slot] = t;
          cur.g.selected = null;
          cur.g.checked = false;
          render();
          accent('.ord:nth-child(' + (a+1) + '), .ord:nth-child(' + (slot+1) + ')');
          break;
        }
        render();
        break;
      }

      case 'order-check':
        if (!cur || cur.task.type !== 'c') return;
        cur.g.checked = true;
        cur.g.selected = null;
        render();
        break;

      case 'counter-plus':
        if (!cur || cur.task.type !== 'd') return;
        cur.g.count += 1;
        render();
        accent('.scoreboard__num');
        break;

      case 'counter-minus':
        if (!cur || cur.task.type !== 'd') return;
        cur.g.count = Math.max(0, cur.g.count - 1);
        render();
        accent('.scoreboard__num');
        break;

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
      start: race ? '[data-action="gallop"]' : '[data-action="start"]',
      checkin: '[data-action="to-draw"]',
      draw: '[data-action="to-map"]',
      map: '[data-action="to-story"]',
      story: '[data-action="to-task"]',
      episode: '[data-action="skip-episode"]',
      task: null,           // на экране задания пробел не листает вагон
      final: '[data-action="next-gift"]'
    }[state.screen];
    if (!sel) return;
    const btn = $(sel);
    if (btn && !btn.disabled) btn.click();
  }

  document.addEventListener('keydown', function (e) {
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (host.open) return;
    if (e.code === 'KeyV' && !e.repeat) { openHost(); return; }

    if (e.key === 'Escape') {
      if (state.screen === 'episode') return finishEpisode();
      if (race) {
        finishRace();
        renderBg();
        render();
        return;
      }
      if (!$('#card').classList.contains('hidden')) {
        e.preventDefault();
        closeCard();
        return;
      }
      if (crewToggle.getAttribute('aria-expanded') === 'true') {
        if (crew.contains(document.activeElement)) crewToggle.focus();
        showCrew(false);
        return;
      }
      if (!$('#modal').classList.contains('hidden')) {
        e.preventDefault();
        closeConfirm();
      }
      return;
    }

    if (crew.contains(t) && t.matches(':focus-visible')) return;
    if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) pressMain();
      return;
    }

    if (e.key === '1') { e.preventDefault(); timerStart(30); }
    else if (e.key === '2') { e.preventDefault(); timerStart(60); }
    else if (e.key === '3') { e.preventDefault(); timerStart(120); }
    else if (e.key === '0') { e.preventDefault(); timerReset(); }
  });

  /* ------------------------- СТАРТ ------------------------- */

  document.addEventListener('click', function (e) {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    handleAction(el.dataset.action, el);
  });

  const stored = load();
  if (stored) state = stored;

  setInterval(timerTick, 250);
  render();
})();
