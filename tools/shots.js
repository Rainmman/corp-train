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
    // Wait for the steam, sliding doors and opening titles to clear.
    await page.waitForTimeout(name.includes('task') ? 2350 : 1350);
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

  for (let n = 1; n <= 8; n++) {
    await page.click('[data-action="to-story"]');
    await shot('story-' + n);
    await page.click('[data-action="to-task"]');
    if (n === 1) {
      await page.waitForTimeout(710);
      await page.screenshot({ path: path.join(SHOTS, tag + '-cowboys.png') });
    }
    if (n <= 4) await shot((4 + n) + '-task-' + 'abcd'[n-1]);
    await page.click('[data-action="wagon-done"]');
    await shot('episode-' + n);
    await page.keyboard.press('Space');
  }
  await page.click('[data-action="next-gift"]', { force: true });
  await page.click('[data-action="next-gift"]', { force: true });
  await shot('9-final');

  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
