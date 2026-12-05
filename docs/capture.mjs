import puppeteer from 'puppeteer-core';

const out = process.argv[2];
const base = 'http://127.0.0.1:5173';
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/google-chrome',
  args: ['--no-sandbox'],
  defaultViewport: { width: 1200, height: 820 },
});
const page = await browser.newPage();
const shot = (name) => page.screenshot({ path: `${out}/${name}.png` });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function setDate(value) {
  await page.$eval('input[type=date]', (el, v) => {
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    setter.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
  await wait(600);
}

async function addReading(slotLabel, value) {
  await page.select('select', await page.$eval('select', (el, label) => [...el.options].find((o) => o.text === label).value, slotLabel));
  await page.$eval('input[inputmode=numeric]', (el) => (el.value = ''));
  await page.click('input[inputmode=numeric]', { clickCount: 3 });
  if (value) await page.type('input[inputmode=numeric]', String(value));
  await page.click('form.reading-form .btn.primary');
  await wait(600);
}

const dayOffset = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  const pad = (x) => String(x).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

await page.goto(base, { waitUntil: 'networkidle0' });
await shot('01-login');

await page.type('input[type=email]', 'demo@sweety.app');
await page.type('input[type=password]', 'demo1234');
await page.click('form .btn.primary');
await page.waitForSelector('.reading-form');
await wait(800);
await shot('02-readings-today');

await addReading('Morning (fasting)', 105);
await shot('03-error-max-4-per-day');

await setDate(dayOffset(4));
await addReading('After lunch', 125);
await shot('04-error-duplicate-slot');

await addReading('After dinner', '');
await shot('05-error-value-required');

await addReading('After dinner', 700);
await shot('06-error-value-range');

await setDate(dayOffset(4));
await addReading('After dinner', 133);
await shot('07-added-reading');

await page.$eval('input[type=date]', (el) => el.removeAttribute('max'));
await setDate(dayOffset(-3));
await addReading('Morning (fasting)', 100);
await shot('08-error-future-date');

await page.evaluate(() => [...document.querySelectorAll('.tab')].find((b) => b.textContent === 'Reports').click());
await wait(1500);
await shot('09-reports');
await page.screenshot({ path: `${out}/09-reports-full.png`, fullPage: true });

await page.$eval('input[type=date]', (el) => el.removeAttribute('max'));
await setDate('2026-01-15');
await wait(800);
await shot('10-reports-empty-state');

await browser.close();
