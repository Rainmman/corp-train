/* Быстрые скриншоты экранов для глазной проверки.
   node tools\shots.js            — 1920x1080
   node tools\shots.js 1280 720   — другой размер
*/
const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('C:/Users/Алексей/AppData/Roaming/npm/node_modules/playwright');

const INDEX = pathToFileURL(path.join(__dirname, '..', 'index.html')).href;
const SHOTS = path.join(__dirname, '..', '.shots');
const CHROME = 'C:/Users/Алексей/AppData/Local/ms-playwright/chromium-1169/chrome-win/chrome.exe';

const W = parseInt(process.argv[2], 10) || 1920;
const H = parseInt(process.argv[3], 10) || 1080;

(async () => {
  const browser = await chromium.launch({ executablePath: CHROME });
  const ctx = await browser.newContext({ viewport: { width: W, height: H } });
  const page = await ctx.newPage();
  const tag = W + 'x' + H;

  async function shot(name) {
    await page.locator('#land').evaluate(img => img.decode());
    await page.waitForTimeout(name === 'parrot' ? 1500 : 1350);
    await page.screenshot({ path: path.join(SHOTS, tag + '-' + name + '.png') });
    console.log('  ' + tag + '-' + name + '.png');
  }

  await page.goto(INDEX);
  await page.waitForTimeout(300);
  await shot('1-start');

  await page.click('[data-action="start"]');
  await shot('1-chase');
  await page.click('[data-action="skip-race"]');
  await shot('2-checkin');

  for (let i = 0; i < 17; i++) await page.locator('.person').nth(i).click({ force: true });
  await page.click('[data-action="to-draw"]');
  await page.click('[data-action="draw-teams"]');
  await page.waitForTimeout(1800);
  await shot('3-draw');

  await page.locator('.team-link').first().click({ force: true });
  await page.waitForTimeout(250);
  await shot('3b-card');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);

  await page.click('[data-action="to-map"]');
  await shot('4-map');

  await page.click('[data-action="to-story"]');
  while (await page.locator('.view--story').count()) {
    const id = await page.getAttribute('body', 'data-frame');
    if (id === 'luggage') {
      await page.waitForTimeout(1120);
      await page.screenshot({path:path.join(SHOTS, tag + '-doors.png')});
    }
    await page.locator('.doors.opening').waitFor({state:'hidden'});
    await shot(id);
    if (!await page.locator('.scene-next').count()) break;
    await page.keyboard.press('Space');
    if (await page.locator('.view--lineup').count()) {
      if (id === 'luggage') {
        await shot('lineup');
        await page.click('[data-action="show-posters"]');
        await shot('poster');
        await page.click('[data-action="card-next"]');
        await shot('poster-2');
        await page.keyboard.press('Escape');
      }
      await page.click('[data-action="to-task"]');
    }
    if (await page.locator('[data-action="start-logic"]').count()) await page.click('[data-action="start-logic"]');
    if (await page.locator('[data-action="wagon-done"]').count()) {
      await shot(id + '-task');
      await page.click('[data-action="wagon-done"]');
    }
  }
  await page.keyboard.press('v');
  await shot('menu');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
