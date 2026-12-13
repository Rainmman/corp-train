/* Приёмочный прогон игры в headless Chromium.
   py -3.10 не нужен: node tools\smoke-test.js
*/
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('C:/Users/Алексей/AppData/Roaming/npm/node_modules/playwright');

const INDEX = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const SHOTS = path.join(__dirname, '..', '.shots');
const CHROME = 'C:/Users/Алексей/AppData/Local/ms-playwright/chromium-1169/chrome-win/chrome.exe';

let fails = 0;
let passed = 0;

function check(name, cond, extra) {
  if (cond) { passed++; console.log('  ok   ' + name); }
  else { fails++; console.log('  FAIL ' + name + (extra !== undefined ? '  -> ' + JSON.stringify(extra) : '')); }
}

function eq(name, actual, expected) {
  check(name, JSON.stringify(actual) === JSON.stringify(expected), { actual, expected });
}

async function open(browser, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w || 1920, height: h || 1080 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(INDEX);
  await page.waitForTimeout(200);
  return { ctx, page, errors };
}

const screen = page => page.evaluate(() => document.body.dataset.screen);
const text = async (page, sel) =>
  (await page.locator(sel).first().innerText()).replace(/\s+/g, ' ').trim();
const count = (page, sel) => page.locator(sel).count();

async function click(page, action, wait) {
  await page.click('[data-action="' + action + '"]', { force: true });
  await page.waitForTimeout(wait === undefined ? 120 : wait);
  if (action === 'wagon-done') {
    eq('после вагона — сюжетная вставка', await screen(page), 'episode');
    await page.keyboard.press('Space');
  }
}

async function dealWith(browser, n) {
  const { ctx, page } = await open(browser);
  await click(page, 'start');
  await click(page, 'skip-race');
  for (let i = 0; i < n; i++) {
    await page.locator('.person').nth(i).click();
  }
  await page.waitForTimeout(80);
  if (n === 0) {
    const disabled = await page.locator('[data-action="to-draw"]').isDisabled();
    await ctx.close();
    return { disabled: disabled, sizes: null };
  }
  await click(page, 'to-draw');
  await click(page, 'draw-teams', 1800);
  const sizes = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.team')).map(t => t.querySelectorAll('li').length));
  const names = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.team li')).map(li => li.textContent));
  await ctx.close();
  return { disabled: false, sizes: sizes, names: names };
}

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME });
  console.log('\n== скелет, чек-ин, жеребьёвка ==');
  const { ctx, page, errors } = await open(browser);

  eq('стартовый экран', await screen(page), 'start');
  eq('заголовок', await text(page, '.title'), 'Новое дело банды Отчаянных тексторезов');
  await click(page, 'start');
  for (const view of ['ridge', 'bridge', 'platform']) {
    eq('кадр погони ' + view, await page.getAttribute('#land', 'src'),
      'image-variants/start-newyear-' + view + '.png');
    await page.waitForFunction(() => {
      const needle = document.querySelector('.needle').getBoundingClientRect();
      const zone = document.querySelector('.zone').getBoundingClientRect();
      return needle.left > zone.left + 6 && needle.right < zone.right - 6;
    });
    await page.keyboard.press('Space');
  }
  await page.waitForSelector('.view--checkin');
  eq('перешли в чек-ин', await screen(page), 'checkin');
  const total = await count(page, '.person');
  check('кнопки участников: ' + total + ' шт.', total >= 8, total);
  eq('счётчик в нуле', await text(page, '.counter'), 'Пришло 0 из ' + total);

  const order = await page.$$eval('.person__name', els => els.map(e => e.textContent.trim()));
  const surnames = order.map(n => n.split(' ').pop());
  const sortedSurnames = surnames.slice().sort((a, b) => a.localeCompare(b, 'ru'));
  eq('список отсортирован по фамилии', surnames, sortedSurnames);

  const clipped = await page.$$eval('.person__name', els =>
    els.filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent.trim()));
  eq('ни одно имя не обрезано', clipped, []);
  check('«Делим на банды» заблокирована', await page.locator('[data-action="to-draw"]').isDisabled());

  await page.locator('.person').nth(0).click();
  await page.locator('.person').nth(1).click();
  await page.locator('.person').nth(2).click();
  await page.waitForTimeout(80);
  eq('три отметки', await text(page, '.counter'), 'Пришло 3 из ' + total);
  await page.locator('.person').nth(2).click();
  await page.waitForTimeout(80);
  eq('снятие галочки', await text(page, '.counter'), 'Пришло 2 из ' + total);
  await click(page, 'mark-all');
  eq('отметить всех', await text(page, '.counter'), 'Пришло ' + total + ' из ' + total);
  const clippedChecked = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.person__name'))
      .filter(e => e.scrollWidth > e.clientWidth + 1)
      .map(e => e.textContent.trim()));
  eq('с галочками имена не обрезаны', clippedChecked, []);
  await click(page, 'clear-all');
  eq('снять всех', await text(page, '.counter'), 'Пришло 0 из ' + total);
  await click(page, 'mark-all');
  await click(page, 'to-draw');
  eq('экран жеребьёвки', await screen(page), 'draw');
  check('«К поезду» до жеребьёвки заблокирована', await page.locator('[data-action="to-map"]').isDisabled());

  await click(page, 'draw-teams', 1800);
  eq('восемь карточек', await count(page, '.team'), 8);
  const sizesAll = await page.evaluate(() =>
    Array.from(document.querySelectorAll('.team')).map(t => t.querySelectorAll('li').length));
  eq('все пришедшие розданы', sizesAll.reduce((a, b) => a + b, 0), total);
  check('банды отличаются не больше чем на одного',
    Math.max.apply(null, sizesAll) - Math.min.apply(null, sizesAll) <= 1, sizesAll);

  await page.locator('.team-link').first().click({ force: true });
  await page.waitForTimeout(200);
  eq('карточка WANTED открылась', await count(page, '.card:not(.hidden)'), 1);
  check('в карточке есть имя', (await text(page, '#cardName')).length > 3);
  check('в карточке есть факт', (await text(page, '#cardFact')).length > 10);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  eq('Esc закрыл карточку', await count(page, '.card:not(.hidden)'), 0);

  const before = await page.locator('#teams').innerHTML();
  await click(page, 'back');
  eq('назад в чек-ин', await screen(page), 'checkin');
  await click(page, 'to-draw');
  await page.waitForTimeout(300);
  const after = await page.locator('#teams').innerHTML();
  check('повторный вход не перемешивает', before === after);

  await click(page, 'to-map');
  eq('карта поезда', await screen(page), 'map');
  eq('восемь вагонов', await count(page, '.wagon'), 8);
  eq('текущий вагон', await text(page, '.wagon--current .wagon__num'), '1');

  console.log('\n== задание, вагон 1 (сто к одному) ==');
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  eq('пробел с карты открывает вступление', await screen(page), 'story');
  await page.reload();
  eq('F5 сохраняет вступление', await screen(page), 'story');
  await click(page, 'back');
  eq('из вступления назад на карту', await screen(page), 'map');
  await click(page, 'to-story');
  await page.keyboard.press('Space');
  eq('пробел из вступления открывает задание', await screen(page), 'task');
  eq('шесть ячеек', await count(page, '.cell'), 6);
  check('текст задания выводится', (await text(page, '.task__text')).length > 20,
    await text(page, '.task__text'));
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  eq('пробел на задании не листает вагон', await screen(page), 'task');
  await page.locator('.cell').first().click({ force: true });
  await page.waitForTimeout(80);
  check('ячейка открылась', (await count(page, '.cell--open')) === 1);
  eq('очки посчитались', await text(page, '.score'), 'Очки: 34');
  await click(page, 'miss');
  eq('промах посчитан', await text(page, '.misses'), 'Промахи: 1');

  await page.keyboard.press('1');
  await page.waitForTimeout(100);
  const t30 = parseInt(await text(page, '#timer'), 10);
  check('таймер 30', t30 >= 29 && t30 <= 30, t30);
  await page.keyboard.press('2');
  await page.waitForTimeout(100);
  const t60 = parseInt(await text(page, '#timer'), 10);
  check('таймер 60', t60 >= 59 && t60 <= 60, t60);
  await page.keyboard.press('3');
  await page.waitForTimeout(100);
  const t120 = parseInt(await text(page, '#timer'), 10);
  check('таймер 120', t120 >= 119 && t120 <= 120, t120);
  await page.keyboard.press('0');
  await page.waitForTimeout(100);
  eq('сброс таймера', await text(page, '#timer'), '0');

  await page.keyboard.press('1');
  await page.waitForTimeout(21000);
  const warnLeft = parseInt(await text(page, '#timer'), 10);
  eq('последние секунды красные', await count(page, '.timer--warn'), 1);
  check('красный включается на десятке', warnLeft <= 10, warnLeft);
  await page.keyboard.press('0');

  await page.reload();
  await page.waitForTimeout(300);
  eq('F5 на задании оставляет на задании', await screen(page), 'task');
  eq('прогресс игры пережил F5', await count(page, '.cell--open'), 1);
  eq('промахи пережили F5', await text(page, '.misses'), 'Промахи: 1');

  await click(page, 'wagon-done');
  eq('после вставки — карта', await screen(page), 'map');
  eq('вагон 1 пройден', await count(page, '.wagon--done'), 1);
  eq('текущий стал 2', await text(page, '.wagon--current .wagon__num'), '2');

  console.log('\n== вагон 2 (поле чудес) ==');
  await click(page, 'to-story');
  await click(page, 'to-task');
  eq('девять слотов слова', await count(page, '.slot'), 9);
  await page.locator('[data-letter="А"]').click({ force: true });
  await page.waitForTimeout(80);
  eq('промах по букве', await text(page, '.misses'), 'Промахов: 1 из 3');
  for (const l of ['Р', 'Е', 'В', 'О', 'Л', 'Ь']) {
    await page.locator('[data-letter="' + l + '"]').click({ force: true });
    await page.waitForTimeout(40);
  }
  const wonB = await page.locator('[data-action="wagon-done"]').getAttribute('class');
  check('слово открыто — кнопка пульсирует', wonB.indexOf('btn--won') !== -1, wonB);
  await click(page, 'wagon-done');
  eq('вагон 2 пройден', await count(page, '.wagon--done'), 2);

  console.log('\n== вагон 3 (порядок) ==');
  await click(page, 'to-story');
  await click(page, 'to-task');
  eq('шесть карточек порядка', await count(page, '.ord'), 6);
  await page.locator('.ord').nth(0).click({ force: true });
  await page.waitForTimeout(60);
  eq('карточка выделилась', await count(page, '.ord--sel'), 1);
  await page.locator('.ord').nth(1).click({ force: true });
  await page.waitForTimeout(60);
  eq('выделение снялось', await count(page, '.ord--sel'), 0);
  await click(page, 'order-check');
  check('проверка покрасила карточки',
    (await count(page, '.ord--ok')) + (await count(page, '.ord--bad')) === 6);
  await click(page, 'wagon-done');
  eq('вагон 3 пройден', await count(page, '.wagon--done'), 3);

  console.log('\n== вагон 4 (счётчик) ==');
  await click(page, 'to-story');
  await click(page, 'to-task');
  await click(page, 'counter-plus');
  await click(page, 'counter-plus');
  await click(page, 'counter-minus');
  eq('счётчик считает', await text(page, '.scoreboard__num'), '1');
  await click(page, 'wagon-done');
  eq('вагон 4 пройден', await count(page, '.wagon--done'), 4);

  console.log('\n== до финала ==');
  for (let n = 5; n <= 8; n++) {
    await click(page, 'to-story');
    await click(page, 'to-task');
    eq('открылось задание вагона ' + n, await text(page, '.task__no'), 'ВАГОН ' + n);
    await click(page, 'wagon-done');
  }
  eq('после восьмого — финал', await screen(page), 'final');
  check('заголовок финала', (await text(page, '.title')).indexOf('Поезд ограблен') === 0);
  eq('подарков пока нет', await count(page, '.gift'), 0);
  await click(page, 'next-gift');
  eq('первый подарок', await count(page, '.gift'), 1);
  await page.keyboard.press('Space');
  await page.waitForTimeout(120);
  eq('пробел выдаёт следующий подарок', await count(page, '.gift'), 2);

  console.log('\n== сброс ==');
  await click(page, 'reset');
  eq('подтверждение появилось', await count(page, '.modal:not(.hidden)'), 1);
  await click(page, 'modal-cancel');
  eq('отмена оставила в финале', await screen(page), 'final');
  await click(page, 'reset');
  await click(page, 'modal-ok');
  eq('сброс вернул на старт', await screen(page), 'start');
  const stored = await page.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('corp-train-v1')); } catch (e) { return null; }
  });
  check('в хранилище чистый старт',
    !!stored && stored.screen === 'start' && stored.arrived.length === 0 &&
    stored.teams === null && stored.currentWagon === 1 && stored.giftsOpened === 0,
    stored);

  check('ошибок в консоли нет', errors.length === 0, errors.slice(0, 5));

  await page.evaluate(() => localStorage.setItem('corp-train-v1', '{broken json'));
  await page.reload();
  await page.waitForTimeout(300);
  eq('битое хранилище не ломает игру', await screen(page), 'start');
  check('после битого хранилища ошибок нет', errors.length === 0, errors.slice(0, 3));
  await ctx.close();

  console.log('\n== раздача на 0, 1, 7, 24 ==');
  const zero = await dealWith(browser, 0);
  check('0 человек: дальше нельзя', zero.disabled);
  for (const n of [1, 7, 24]) {
    const r = await dealWith(browser, n);
    const sum = r.sizes.reduce((a, b) => a + b, 0);
    const min = Math.min.apply(null, r.sizes);
    const max = Math.max.apply(null, r.sizes);
    eq('  ' + n + ' человек розданы', sum, n);
    check('  ' + n + ' человек: разница не больше одного', max - min <= 1, r.sizes);
    check('  ' + n + ' человек: без повторов', new Set(r.names).size === n, r.names);
  }

  console.log('\n== вёрстка на разных разрешениях ==');
  for (const [w, h] of [[1280, 720], [1920, 1080], [2560, 1440]]) {
    const s = await open(browser, w, h);
    const p = s.page;
    await click(p, 'start');
    await click(p, 'skip-race');
    const overflowX = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(w + 'x' + h + ': нет горизонтальной прокрутки в чек-ине', overflowX <= 0, overflowX);
    await p.screenshot({ path: path.join(SHOTS, 'checkin-' + w + '.png') });
    await click(p, 'mark-all');
    await click(p, 'to-draw');
    await click(p, 'draw-teams', 1800);
    const ofX2 = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(w + 'x' + h + ': нет прокрутки на жеребьёвке', ofX2 <= 0, ofX2);
    await p.screenshot({ path: path.join(SHOTS, 'draw-' + w + '.png') });
    await click(p, 'to-map');
    await p.screenshot({ path: path.join(SHOTS, 'map-' + w + '.png') });
    await click(p, 'to-story');
    await click(p, 'to-task');
    const ofX3 = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(w + 'x' + h + ': нет прокрутки на задании', ofX3 <= 0, ofX3);
    await p.screenshot({ path: path.join(SHOTS, 'task-' + w + '.png') });
    await s.ctx.close();
  }

  await browser.close();
  console.log('\nитого: ' + passed + ' ok, ' + fails + ' fail\n');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
