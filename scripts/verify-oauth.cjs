const assert = require('node:assert/strict');
const http = require('node:http');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

(async () => {
  let enabled = false;
  const upstream = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ external: { google: enabled, github: enabled } }));
  });
  await new Promise(resolve => upstream.listen(0, '127.0.0.1', resolve));
  const supabaseURL = `http://127.0.0.1:${upstream.address().port}`;
  const base = 'http://localhost:3107';
  const server = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '3107'], {
    env: { ...process.env, SUPABASE_URL: supabaseURL, SUPABASE_PUBLISHABLE_KEY: 'test-publishable', APP_URL: 'https://nomi.example' },
    stdio: 'ignore',
  });
  let browser;
  try {
    for (let i = 0; i < 100; i++) {
      try { if ((await fetch(base + '/api/member/oauth')).ok) break; } catch {}
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    const post = (data, origin = base) => fetch(base + '/api/member/oauth', {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    });
    assert.equal((await post({ provider: 'google' }, 'https://attacker.example')).status, 403);
    assert.equal((await post({ provider: 'unknown' })).status, 400);
    assert.equal((await post({ provider: 'google' })).status, 503);
    browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox'] });
    const page = await browser.newPage({viewport: {width: 390, height: 844}});
    await page.goto(base + '/account');
    await page.getByText('Unavailable providers are awaiting setup.', {exact: false}).waitFor();
    for (const provider of ['Google', 'GitHub'])
      assert.ok(await page.getByRole('button', {name: `Continue with ${provider}`}).isDisabled());
    enabled = true;
    await page.reload();
    await page.waitForFunction(() => [...document.querySelectorAll('button')].some(b => b.textContent.includes('Continue with Google') && !b.disabled));
    for (const provider of ['google', 'github']) {
      const result = await post({ provider, next: 'https://attacker.example' });
      assert.equal(result.status, 200);
      const url = new URL((await result.json()).url);
      assert.equal(url.origin, supabaseURL);
      assert.equal(url.searchParams.get('provider'), provider);
      assert.equal(url.searchParams.get('redirect_to'), 'https://nomi.example/auth/callback');
      assert.equal(url.searchParams.get('code_challenge_method'), 's256');
      assert.ok(url.searchParams.get('code_challenge'));
      const cookie = result.headers.get('set-cookie');
      assert.match(cookie, /code-verifier/);
      assert.match(cookie, /HttpOnly/i);
      assert.match(cookie, /Secure/i);
    }
    await page.route('**/api/member/oauth', route => route.request().method() === 'POST'
      ? route.fulfill({status:503, contentType:'application/json', body:JSON.stringify({error:'Unable to start sign-in. Please try again.'})})
      : route.continue());
    await page.getByRole('button', {name:'Continue with Google'}).click();
    await page.getByRole('alert').filter({hasText:'Unable to start sign-in'}).waitFor();
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    const callback = await fetch(base + '/auth/callback?error=access_denied', {redirect:'manual'});
    assert.equal(callback.headers.get('location'), 'https://nomi.example/account?authError=1');
    console.log('PASS: provider gating, mobile buttons, failure recovery, origin protection, PKCE cookies, fixed callback and cancellation. Provider settings mocked; real consent requires OAuth credentials.');
  } finally {
    await browser?.close();
    server.kill();
    upstream.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
