import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '..', 'remotion', 'public', 'ui');
const app = process.argv[2] ?? 'http://localhost:5199';
const shells = join(here, '..', 'remotion', 'node_modules', '.remotion', 'chrome-headless-shell');
const version = readdirSync(shells)[0];
const chrome = join(shells, version, 'linux64', 'chrome-headless-shell-linux64', 'chrome-headless-shell');
const port = 9333;
const wide = 430;
const tall = 932;
const scale = 2.5;

mkdirSync(out, { recursive: true });
const browser = spawn(chrome, [`--remote-debugging-port=${port}`, '--no-sandbox', '--hide-scrollbars', '--force-color-profile=srgb', 'about:blank'], { stdio: 'ignore' });
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

async function target() {
  for (let i = 0; i < 50; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await pause(200);
  }
  throw new Error('no browser');
}

const socket = new WebSocket(await target());
await new Promise((r) => socket.addEventListener('open', r, { once: true }));
let next = 0;
const waiting = new Map();
socket.addEventListener('message', ({ data }) => {
  const msg = JSON.parse(data);
  if (msg.id && waiting.has(msg.id)) {
    waiting.get(msg.id)(msg);
    waiting.delete(msg.id);
  }
});
const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = ++next;
    waiting.set(id, (msg) => (msg.error ? reject(new Error(`${method}: ${msg.error.message}`)) : resolve(msg.result)));
    socket.send(JSON.stringify({ id, method, params }));
  });

const run = async (expression) => {
  const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
  return result.value;
};

const go = async (path) => {
  await send('Page.navigate', { url: app + path });
  await pause(1600);
};

const click = async (text, scope = 'button, a, [role=button]') => {
  const ok = await run(`(() => {
    const els = [...document.querySelectorAll(${JSON.stringify(scope)})].filter((e) => e.offsetParent && e.innerText.replace(/\\s+/g, ' ').includes(${JSON.stringify(text)}));
    const el = els.sort((a, b) => a.innerText.length - b.innerText.length)[0];
    if (!el) return false;
    el.click();
    return true;
  })()`);
  if (!ok) throw new Error(`no ${text}`);
  await pause(900);
};

const type = async (selector, text) => {
  await run(`document.querySelector(${JSON.stringify(selector)}).focus()`);
  await send('Input.insertText', { text });
  await pause(300);
};

const shot = async (name, settle = 700) => {
  await pause(settle);
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  writeFileSync(join(out, `${name}.png`), Buffer.from(data, 'base64'));
  console.log('saved', name);
};

const fresh = async () => {
  await go('/');
  await run(`localStorage.clear(); localStorage.setItem('santa-shuffle-guide', '1'); localStorage.setItem('santa-shuffle-tips', JSON.stringify({ sleigh: true, snow: true })); true`);
  await go('/');
};

await send('Page.enable');
await send('Page.addScriptToEvaluateOnNewDocument', {
  source: `(() => {
    const Real = Date;
    const shift = new Real('2026-12-08T10:30:00+05:30').getTime() - Real.now();
    class Shifted extends Real {
      constructor(...a) { a.length ? super(...a) : super(Real.now() + shift); }
      static now() { return Real.now() + shift; }
    }
    globalThis.Date = Shifted;
  })();`,
});
await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: wide, height: tall, deviceScaleFactor: scale, mobile: true });
await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });

let tries = 0;
for (;;) {
  tries++;
  await fresh();
  await type('#email', 'aarav@example.com');
  if (tries === 1) await shot('signin');
  await click('Send my code');
  await type('input', '424242');
  await pause(1500);
  if (tries === 1) {
    await shot('home');
    await go('/new');
    await type('input', "C-Block Batch '24");
    await run(`document.querySelectorAll('input')[1].focus()`);
    await send('Input.insertText', { text: 'Aarav Mehta' });
    await run(`document.querySelectorAll('input')[2].focus()`);
    await send('Input.insertText', { text: 'Jabalpur' });
    await run('document.activeElement.blur()');
    await shot('new');
  }
  await go('/c/c-hostel');
  if (tries === 1) await shot('lobby');
  await click('Draw names');
  if (tries === 1) await shot('confirm');
  await click('Draw and seal');
  await pause(4000);
  await shot('drawn');
  await click('Open', 'button, [role=button]');
  await pause(2500);
  const text = await run('document.body.innerText');
  if (/Santa for\s+Rohan/.test(text) || tries > 30) {
    await shot('opened');
    await go('/c/c-hostel/santa');
    await shot('santa');
    break;
  }
}
console.log('tries', tries);
socket.close();
browser.kill();
