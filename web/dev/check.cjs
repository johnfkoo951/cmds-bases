// Browser checks against the local stack: node dev/supabase-local.mjs 54399, then next start.
// usage: node dev/check.cjs [shelf|people]      env: CHROMIUM, PLAYWRIGHT_PATH
const fs = require('fs'), path = require('path'), assert = require('assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
const cache = path.join(process.env.HOME, 'Library/Caches/ms-playwright');
const exe = process.env.CHROMIUM || path.join(cache, fs.readdirSync(cache).filter((n) => /^chromium-\d+$/.test(n)).sort().pop(), 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const WEB = process.env.WEB || 'http://localhost:3210', AUTH = process.env.AUTH || 'http://127.0.0.1:54399';
const errors = [], done = [];
const ok = (name) => { done.push(name); console.log('ok   ' + name); };

async function open(browser, options = {}) {
	const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...options });
	const page = await context.newPage();
	page.setDefaultTimeout(7000);
	page.on('console', (m) => { if (m.type() === 'error' && !/status of 40[014]/.test(m.text())) errors.push(m.text().slice(0, 250)); });
	page.on('pageerror', (e) => errors.push('page error: ' + e.message));
	return page;
}
async function signIn(page, email, name, handle) {
	await page.goto(WEB + '/login'); await page.fill('input[type=email]', email); await page.click('text=로그인 링크 받기'); await page.waitForSelector('text=로그인 링크를 보냈습니다');
	const mail = (await (await fetch(AUTH + '/dev/outbox')).json()).filter((m) => m.to === email).at(-1);
	await page.goto(mail.link); await page.waitForURL((u) => !u.pathname.startsWith('/auth') && !u.port.includes('54399'));
	if (name) { await page.goto(WEB + '/me'); await page.getByLabel('이름', { exact: true }).fill(name); await page.locator('.at input').fill(handle); await page.click('button:has-text("저장")'); await page.waitForSelector('text=저장했습니다'); }
}
const count = (page) => page.locator('.state span[aria-live]').innerText();

const parts = {
	async shelf(browser) {
		const page = await open(browser); await page.goto(WEB); await page.waitForSelector('.cbs-spine img');
		const total = await page.locator('.cbs-slot[data-key]').count(); assert.ok(total > 200);
		assert.equal(await page.locator('[data-key="9791189782900"] .cbs-spine').evaluate((el) => el.offsetHeight), 188); ok('a spine stands at its real height, one pixel to the millimetre');

		const cdp = await page.context().newCDPSession(page);
		// Photos keep their own proportions: scroll the whole wall so every one loads, then compare drawn with natural.
		await page.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 60)); } scrollTo(0, 0); });
		await page.waitForFunction(() => [...document.querySelectorAll('.cbs-spine img')].filter((i) => i.complete && i.naturalWidth).length > 150);
		const off = await page.evaluate(() => [...document.querySelectorAll('.cbs-spine img')].filter((i) => i.naturalWidth).map((i) => ({ k: i.closest('[data-key]').dataset.key, x: (i.getBoundingClientRect().width / i.getBoundingClientRect().height) / (i.naturalWidth / i.naturalHeight), n: i.naturalWidth })).filter((r) => Math.abs(r.x - 1) > 0.02 + 1 / r.n));
		assert.deepEqual(off, []); ok('no spine photo is stretched');
		await page.keyboard.press('/'); assert.equal(await page.evaluate(() => document.activeElement.type), 'search');
		for (const text of ['ㅇ', '여', '역', '역ㅅ', '역서', '역설']) await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length });
		await page.waitForTimeout(150); assert.match(await count(page), new RegExp(`${total}권 가운데 [1-9]\\d?권`)); ok('search answers while Hangul is still being composed');
		await cdp.send('Input.insertText', { text: '역설' }); await page.keyboard.press('Escape'); assert.equal(await count(page), `${total}권`);

		await page.keyboard.press('3'); await page.waitForSelector('#facet-panel');
		const first = page.locator('#facet-panel .values button').first(); const who = (await first.innerText()).replace(/\s*\d+$/, ''); await first.click(); const some = await count(page); assert.notEqual(some, `${total}권`);
		assert.equal(new URL(page.url()).searchParams.get('recommender'), who); await page.reload(); await page.waitForSelector('.picked'); assert.equal(await count(page), some); ok('a filter survives a reload through the address');
		await page.click('text=모두 지우기'); await page.keyboard.press('Escape');
		await page.getByLabel('칸 나누기').selectOption('color'); await page.waitForSelector('.cbs-group-name');
		const shelves = await page.locator('.cbs-group-name').evaluateAll((els) => els.map((el) => el.firstChild.textContent));
		const rainbow = ['빨강', '주황', '노랑', '초록', '청록', '파랑', '보라', '분홍', '갈색', '베이지', '흰색', '회색', '검정', '표지 색 없음'];
		assert.ok(shelves.length > 5); assert.deepEqual(shelves, rainbow.filter((n) => shelves.includes(n))); assert.equal(await page.locator('.cbs-slot[data-key]').count(), total); assert.match(page.url(), /group=color/);
		await page.evaluate(() => document.activeElement.blur()); await page.keyboard.press('0'); await page.waitForSelector('#facet-panel .dot'); await page.locator('#facet-panel button', { hasText: '파랑' }).click();
		assert.deepEqual(await page.locator('.cbs-group-name').evaluateAll((els) => els.map((el) => el.firstChild.textContent)), ['파랑']); ok('cover colours make shelves in rainbow order, and filter');
		await page.click('text=모두 지우기'); await page.keyboard.press('Escape'); await page.getByLabel('칸 나누기').selectOption('');

		const book = page.locator('[data-key="9791189782900"]'); await book.focus(); await page.keyboard.press('Enter'); await page.waitForSelector('dialog.book[open]');
		assert.match(await page.locator('dialog.book dl').innerText(), /128 × 188 × 21 mm, 370 g/); await page.waitForSelector('dialog.book .summary');
		await page.keyboard.press('Escape'); await page.waitForSelector('dialog.book', { state: 'detached' });
		assert.equal(await page.evaluate(() => document.activeElement.dataset.key), '9791189782900'); assert.equal(page.url(), WEB + '/'); ok('Enter pulls a book out, Esc puts it back and returns to its place');
		await book.click(); await page.waitForSelector('dialog.book[open]'); await page.goBack(); await page.waitForSelector('dialog.book', { state: 'detached' }); ok("the browser's back button puts the book back");
		await book.click(); await page.locator('dialog.book .chip', { hasText: '십자가' }).click(); await page.waitForSelector('dialog.book', { state: 'detached' }); assert.match(page.url(), /keyword=/); ok('a keyword inside a book filters the shelf');

		for (const url of ['/shelves', '/@yohan', '/b/9791189782900', '/privacy', '/login', '/me', '/sitemap.xml']) assert.equal((await page.goto(WEB + url)).status(), 200, url); ok('every page answers');
		assert.equal((await page.goto(WEB + '/@nobody')).status(), 404);
		const phone = await open(browser, { viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
		for (const url of ['/', '/?group=topic', '/?group=color', '/shelves', '/b/9791189782900', '/login', '/privacy']) { await phone.goto(WEB + url); await phone.waitForTimeout(250); const over = await phone.evaluate(() => document.documentElement.scrollWidth - innerWidth); assert.ok(over <= 0, url + ' overflows by ' + over); } ok('nothing runs off a 360px screen');
	},
	async people(browser) {
		const stamp = Date.now().toString(36), a = await open(browser), b = await open(browser);
		await signIn(a, `a${stamp}@example.com`, '가람', 'a-' + stamp); ok('sign in by mail link and choose a name');
		assert.doesNotMatch(await a.locator('main').innerText(), /example\.com/);
		const key = '9791192372730', words = '의견 ' + stamp;
		await a.goto(`${WEB}/b/${key}`); await a.getByLabel('의견', { exact: true }).last().fill(words + ' <img src=x onerror=alert(1)>'); await a.locator('.stars label').nth(4).click(); await a.click('text=의견 쓰기'); await a.waitForSelector('text=' + words);
		assert.equal(await a.locator('.comment img').count(), 0); ok('a comment appears, and markup in it stays text');
		await signIn(b, `b${stamp}@example.com`); assert.match(b.url(), /\/me$/, 'a new person is asked for a name first');
		await b.goto(`${WEB}/b/${key}`); await b.waitForSelector('text=이름을 먼저 정해 주세요'); ok('no name, no comment');
		const mine = b.locator('.comment', { hasText: words }); assert.equal(await mine.locator('button', { hasText: '지우기' }).count(), 0);
		await mine.locator('button', { hasText: '신고' }).click(); await mine.locator('button', { hasText: '신고하기' }).click(); await b.waitForSelector('text=신고했습니다'); ok('others can report but not delete');
		const own = a.locator('.comment', { hasText: words }); await own.locator('button', { hasText: '지우기' }).click(); await own.locator('button', { hasText: '정말 지우기' }).click(); await a.waitForSelector('text=' + words, { state: 'detached' }); ok('deleting takes two presses');
		await b.goto(`${WEB}/auth/callback?code=made-up`); await b.waitForSelector('text=다시 로그인'); ok('a stale sign-in link says so');
		await a.goto(WEB + '/me'); await a.click('text=새 열쇠 만들기'); const secret = await a.locator('.key pre').innerText(); assert.match(secret, /^cbs_[0-9a-f]{64}$/); await a.reload(); await a.waitForSelector('.keys li'); assert.equal(await a.locator('.key pre').count(), 0); ok('a key is shown once');
		const send = (books, token = secret) => fetch(WEB + '/api/publish', { method: 'POST', headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' }, body: JSON.stringify({ format: 'cmds-shelf', version: 1, books }) });
		assert.equal((await send([{ key, title: '위버멘쉬', authors: [], note: '내가 읽은 기록' }])).status, 200); assert.equal((await send([], 'cbs_' + '0'.repeat(64))).status, 401);
		await b.goto(`${WEB}/@a-${stamp}`); await b.waitForSelector(`[data-key="${key}"]`); await b.goto(`${WEB}/b/${key}`); await b.waitForSelector('text=내가 읽은 기록'); ok('a second shelf is published and shows on the book page at once');
		await a.reload(); await a.locator('button', { hasText: /^탈퇴$/ }).click(); await a.click('text=모두 지우고 탈퇴하기'); await a.waitForURL(WEB + '/'); assert.equal(await (await fetch(`${WEB}/@a-${stamp}/shelf.json`)).status, 404); ok('leaving removes the shelf');
		for (const next of ['//evil.example', '/\\evil.example', 'https://evil.example']) { await b.goto(`${WEB}/login?next=${encodeURIComponent(next)}`); await b.evaluate(() => localStorage.clear()); await b.reload(); await b.fill('input[type=email]', 'c@example.com'); await b.click('text=로그인 링크 받기'); await b.waitForSelector('text=로그인 링크를 보냈습니다'); const mail = (await (await fetch(AUTH + '/dev/outbox')).json()).at(-1); assert.doesNotMatch(decodeURIComponent(decodeURIComponent(mail.link)), /evil/); } ok('sign-in only returns to this site');
	},
};

(async () => {
	const browser = await chromium.launch({ executablePath: exe });
	const names = process.argv[2] ? [process.argv[2]] : Object.keys(parts);
	await Promise.all(names.map((n) => parts[n](browser)));
	await browser.close();
	if (errors.length) { console.log('console errors:', [...new Set(errors)]); process.exit(1); }
	console.log(done.length + ' checks passed');
})().catch((e) => { console.error('FAILED after "' + (done.at(-1) ?? 'start') + '":', e.message.slice(0, 700)); process.exit(1); });
