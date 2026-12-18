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

}

async function dealWith(browser, n) {
  const { ctx, page } = await open(browser);
  await click(page, 'start');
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
  await click(page, 'start', 1500);
  eq('во время гудка остаёмся на старте', await screen(page), 'start');
  await page.keyboard.press('Space');
  await page.waitForSelector('.view--checkin', { timeout: 1500 });
  eq('зелёный стол при отметке участников', await page.getAttribute('#land', 'src'), 'img/saloon.webp');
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
  eq('зелёный стол при жеребьёвке', await page.getAttribute('#land', 'src'), 'img/saloon.webp');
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

  await page.evaluate(() => {
    const old = JSON.parse(localStorage.getItem('corp-train-v1'));
    // Участники, которых исключили после жеребьёвки, не должны вернуться из сохранения.
    old.arrived.push('Бывший участник');
    old.teams[0].push('Бывший участник');
    delete old.frame;
    old.currentWagon = 1;
    localStorage.setItem('corp-train-v1', JSON.stringify(old));
  });
  await page.reload();
  eq('прежняя жеребьёвка сохранена', await page.locator('#teams').innerHTML(), before);
  await click(page, 'to-map');
  eq('карта поезда', await screen(page), 'map');
  eq('восемь вагонов', await count(page, '.wagon'), 8);
  eq('текущий вагон', await text(page, '.wagon--current .wagon__num'), '1');

  console.log('\n== кадры и задания ==');
  const finishTask = async () => {
    const background = await page.getAttribute('#land', 'src');
    await click(page, 'wagon-done');
    eq('пауза для ведущего', await screen(page), 'afterTask');
    eq('остался фон задания', await page.getAttribute('#land', 'src'), background);
    await click(page, 'next-frame');
  };
  const frame = async name => {
    await page.locator('[data-action="skip-ride"]').waitFor({state:'hidden'});
    eq('кадр ' + name, await page.getAttribute('#land', 'src'), 'img/story/' + name + '.png');
    await page.locator('#land').evaluate(img => img.decode());
    await page.locator('.doors.opening').waitFor({state:'hidden'});
    if (['luggage','cinema','press','show','parrot','fortune','horses','chest'].includes(name) &&
        await screen(page) === 'story') {
      eq('кнопка перед командой', await text(page, '.scene-next'), 'К испытанию →');
      await click(page, 'to-team');
      eq('отдельный экран команды', await screen(page), 'team');
      const wagon = await page.evaluate(() => FRAMES.find(f => f.id === document.body.dataset.frame).wagon);
      eq('состав команды ' + name, await count(page, '.lineup__names button'), sizesAll[wagon - 1]);
    }
  };
  await page.keyboard.press('Space');
  await page.reload();
  await frame('speech');
  await click(page, 'back');
  eq('из головного вагона назад на карту', await screen(page), 'map');
  await click(page, 'to-story');
  await page.locator('.doors.opening').waitFor({state:'hidden'});
  await page.mouse.click(960, 540);
  eq('оба ковбоя открывают вагон', await count(page, '.doors.opening use[href="#rider"]'), 2);
  await frame('luggage');
  await page.reload();
  eq('после F5 остаётся команда', await screen(page), 'team');
  const players = await page.locator('.lineup__names button').allTextContents();
  await click(page, 'show-posters');
  eq('первая листовка', await text(page, '#cardName'), players[0]);
  await click(page, 'card-next');
  eq('вторая листовка', await text(page, '#cardName'), players[1]);
  await page.keyboard.press('ArrowLeft');
  eq('назад по листовкам', await text(page, '#cardName'), players[0]);
  await page.keyboard.press('Escape');
  await page.locator('.lineup__names button').last().click();
  eq('листовка по имени', await text(page, '#cardName'), players.at(-1));
  await click(page, 'card-close');
  await click(page, 'to-task');
  eq('сразу открывается первое задание', await text(page, '.logic-question'), 'Какое слово или выражение зашифровано на картинке?');
  await click(page, 'reveal');
  eq('ответ на первую картинку', await text(page, '.logic-question'), 'Агент');
  await click(page, 'next-round');
  eq('следующая картинка без ответа', await text(page, '[data-action="reveal"]'), 'Показать ответ');
  await finishTask();
  await frame('tidy');
  await click(page, 'next-frame');
  eq('номер без названия задания', await text(page, '.map__head p'), 'Вагон 2');
  eq('поезд переходит ко второму вагону', await text(page, '.wagon--current .wagon__num'), '2');
  await page.keyboard.press('Space');
  eq('пробел пропускает поезд и двери', await count(page, '.doors.opening'), 0);
  await frame('horses');
  await click(page, 'to-task');
  eq('шесть ячеек', await count(page, '.cell'), 6);
  check('текст задания выводится', (await text(page, '.task__text')).length > 20,
    await text(page, '.task__text'));
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  eq('пробел на задании не листает вагон', await screen(page), 'task');
  await page.locator('.cell').first().click({ force: true });
  await page.waitForTimeout(80);
  check('ячейка открылась', (await count(page, '.cell--open')) === 1);
  eq('число обращений', await text(page, '.score'), 'Обращений: 551 017');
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
  await click(page, 'next-round');
  await click(page, 'next-round');
  eq('три основных вопроса', await text(page, '.task__bar > span'), '3 из 3');
  eq('переход к дополнительным', await text(page, '[data-action="next-round"]'), 'К дополнительным →');
  for (const [i, product] of ['Почты', 'Телемоста'].entries()) {
    await click(page, 'next-round');
    eq('счётчик дополнительных', await text(page, '.task__bar > span'), `Дополнительный ${i + 1} из 2`);
    check('вопрос про поддержку ' + product, (await text(page, '.game__q')).includes(product));
  }
  await click(page, 'previous-round');
  await click(page, 'previous-round');
  eq('возврат к основным', await text(page, '.task__bar > span'), '3 из 3');

  await finishTask();
  await frame('press');
  await click(page, 'to-task');
  eq('восемь слотов в газете', await count(page, '.paper .slot'), 8);
  await page.locator('[data-letter="А"]').click();
  eq('промах по букве', await text(page, '.misses'), 'Промахов: 1');
  await click(page, 'reveal');
  eq('слово открыто', await page.locator('.word').textContent(), 'ЭВФЕМИЗМ');
  for (const word of ['ИНТЕРЛИНЬЯЖ', 'ПЕДАНТ', 'АЛЬМАНАХ', 'ЛИТОТА']) {
    await click(page, 'next-round');
    await click(page, 'reveal');
    eq('слово в заметке', (await page.locator('.slot').allTextContents()).join(''), word);
  }
  await finishTask();
  await frame('show');
  await click(page, 'to-task');
  await click(page, 'choose');
  await click(page, 'reveal');
  eq('верный вариант', await count(page, '.option.right'), 1);
  await finishTask();
  await frame('dining');
  await click(page, 'next-frame');
  await frame('hall');
  await click(page, 'next-frame');
  await frame('fortune');
  await click(page, 'to-task');
  await click(page, 'reveal');
  eq('ответ на мем', await page.getAttribute('.meme','src'), 'img/memes/1-answer.jpeg');
  await finishTask();
  await frame('chair');
  await click(page, 'next-frame');
  eq('между креслом и попугаем нет дверей', await count(page, '.doors.opening'), 0);
  await frame('parrot');
  await click(page, 'to-task');
  eq('попугай без игрового поля', await count(page, '.live .view--story'), 1);
  await finishTask();
  await frame('cinema');
  await click(page, 'to-task');
  for (const answer of ['left','right','left','right','left','left','both']) {
    await page.locator('.intuition img').evaluate(img => img.decode());
    eq('ответ скрыт', await page.getAttribute('.intuition__pair','data-answer'), '');
    await click(page, 'reveal');
    eq('верная иконка', await page.getAttribute('.intuition__pair','data-answer'), answer);
    if (answer !== 'both') await click(page, 'next-round');
  }
  await click(page, 'reveal');
  eq('ответ снова скрыт', await page.getAttribute('.intuition__pair','data-answer'), '');
  await finishTask();
  await frame('chest');
  await click(page, 'to-task');
  await finishTask();
  await page.reload();
  await frame('letter');
  await page.keyboard.press('ArrowLeft');
  await frame('chest');
  await page.keyboard.press('ArrowRight');
  for (const id of ['goat','station','farm','library','credits','curtain']) {
    await page.keyboard.press('Space');
    await frame(id);
  }
  await page.keyboard.press('Space');
  await frame('curtain');
  await page.keyboard.press('v');
  await page.click('[data-stage="task"][data-frame="horses"]');
  eq('просмотр с последнего сыгранного вопроса', await text(page, '.task__bar > span'), '3 из 3');
  await click(page, 'previous-round');
  await click(page, 'previous-round');
  eq('просмотр сыгранного задания', await count(page, '.cell--open'), 1);
  await page.keyboard.press('v');
  await page.click('[data-command="resume"]');
  await frame('curtain');

  console.log('\n== сброс ==');
  await page.keyboard.press('v');
  await page.click('[data-command="reset"]');
  await page.click('[data-command="cancel"]');
  await frame('curtain');
  await page.click('[data-command="reset"]');
  await page.click('[data-command="confirm"]');
  eq('сброс вернул на старт', await screen(page), 'start');
  const stored = await page.evaluate(() => {
    try { return JSON.parse(localStorage.getItem('corp-train-v1')); } catch (e) { return null; }
  });
  check('в хранилище чистый старт',
    !!stored && stored.screen === 'start' && stored.arrived.length === 0 &&
    stored.teams === null && stored.frame === 'speech' && Object.keys(stored.games).length === 0,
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
    await p.waitForSelector('.view--checkin');
    await p.waitForTimeout(1000);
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
    await p.keyboard.press('v');
    await p.click('[data-stage="team"][data-frame="press"]');
    await p.screenshot({path:path.join(SHOTS, 'lineup-' + w + '.png'), animations:'disabled'});
    await click(p, 'to-task');
    await click(p, 'next-round');
    await click(p, 'reveal');
    const ofX3 = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(w + 'x' + h + ': нет прокрутки на задании', ofX3 <= 0, ofX3);
    await p.screenshot({ path: path.join(SHOTS, 'task-' + w + '.png') });
    await s.ctx.close();
  }

  await browser.close();
  console.log('\nитого: ' + passed + ' ok, ' + fails + ' fail\n');
  process.exit(fails ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
