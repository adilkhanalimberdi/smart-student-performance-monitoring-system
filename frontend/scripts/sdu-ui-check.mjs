// Dependency-free browser regression checks against the production build and stubbed API.
// Run from frontend: node scripts/sdu-ui-check.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const root = resolve(import.meta.dirname, '..');
const output = resolve(root, 'qa.local');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  try {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = resolve(root, 'dist', path === '/' ? 'index.html' : path.slice(1));
    res.setHeader('Content-Type', ({ '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' })[extname(file)] || 'application/octet-stream');
    res.end(await readFile(file));
  } catch { res.writeHead(404).end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const origin = `http://127.0.0.1:${server.address().port}`;
const profile = await mkdtemp(resolve(tmpdir(), 'qul6-chrome-'));
const chrome = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', 'about:blank'],
  { windowsHide: true, stdio: 'ignore' });
let ws;
const pause = ms => new Promise(r => setTimeout(r, ms));
let sequence = 0;
const pending = new Map();
let scenario = 'expired';
let syncCalls = 0;
let denyDetail = false;
const goodTime = '2026-10-21T03:00:00Z';
const names = ['profile', 'grades', 'attendance', 'schedule', 'transcript', 'curriculum'];
const student = { id: 'student-1', fullName: 'QA Student', sduStudentId: 'QA-001', program: 'Computer Science',
  cumulativeGpa: null, totalCredits: null, totalEcts: null, riskScore: 0, riskLevel: 'LOW', isActive: true, sduStatus: 'CONNECTED' };
function status() {
  const reconnect = ['expired', 'reconnect'].includes(scenario);
  const fresh = ['empty', 'admin', 'expiring', 'recovered'].includes(scenario);
  const failed = ['partial', 'failed', 'admin'].includes(scenario);
  return { connected: !reconnect, status: scenario === 'expired' ? 'EXPIRED' : scenario === 'reconnect' ? 'RECONNECT_REQUIRED' : 'CONNECTED',
    syncing: scenario === 'pending' || scenario === 'syncing', expiresAt: '2026-10-24T03:00:00Z', expiresSoon: scenario === 'expiring',
    lastSyncAt: scenario === 'pending' ? null : '2026-10-22T03:00:00Z', lastSuccessAt: fresh || scenario === 'partial' ? goodTime : null,
    lastSyncStatus: failed ? scenario === 'failed' ? 'FAILED' : 'PARTIAL' : fresh ? 'SUCCESS' : null,
    failedDatasets: failed ? ['grades', 'transcript'] : [], riskUpToDate: fresh && !failed,
    datasets: names.map(name => ({ name, lastSuccessAt: fresh || scenario === 'partial' ? goodTime : null,
      lastAttemptAt: scenario === 'pending' ? null : '2026-10-22T03:00:00Z', failed: failed && ['grades', 'transcript'].includes(name), errorCode: failed ? 'timeout' : null })) };
}
function dashboard() {
  return { student: { ...student, riskScore: scenario === 'partial' ? 42 : 0, riskLevel: scenario === 'partial' ? 'MEDIUM' : 'LOW' }, sdu: status(), courses: [], alerts: [],
    currentPeriod: null, fetchedAt: null, riskHistory: scenario === 'partial' ? [{ computedAt: goodTime, score: 42, level: 'MEDIUM' }] : [] };
}
function send(method, params = {}) {
  const id = ++sequence;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 15000);
    pending.set(id, { resolve: value => { clearTimeout(timer); resolve(value); }, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
}
async function evaluate(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) throw new Error(JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function waitFor(expression) {
  for (let i = 0; i < 100; i++) { if (await evaluate(expression)) return; await pause(50); }
  throw new Error(`UI condition failed: ${expression}\n${await evaluate('document.body.innerText')}`);
}
async function click(label) {
  await waitFor(`Array.from(document.querySelectorAll('button')).some(b => b.textContent.trim() === ${JSON.stringify(label)})`);
  await evaluate(`Array.from(document.querySelectorAll('button')).find(b => b.textContent.trim() === ${JSON.stringify(label)}).click()`);
}
async function capture(name) {
  await pause(350);
  await evaluate("Promise.all(document.getAnimations().filter(a => a.effect?.getTiming().iterations !== Infinity).map(a => a.finished.catch(() => {})))");
  const { data } = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true });
  await writeFile(resolve(output, `${name}.png`), Buffer.from(data, 'base64'));
}
async function open(next, role = 'STUDENT') {
  scenario = next;
  const jwt = ['header', Buffer.from(JSON.stringify({ sub: 'qa', role, fullName: 'QA User', exp: 4102444800 })).toString('base64url'), 'signature'].join('.');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `localStorage.setItem('sspms_access_token', ${JSON.stringify(jwt)});` });
  await send('Page.navigate', { url: origin });
  await waitFor(`document.body.innerText.includes(${JSON.stringify(role === 'ADMIN' ? 'Overview' : role === 'ADVISOR' ? 'My Students' : 'RISK STATUS')})`);
}
try {
  let port;
  for (let i = 0; i < 150; i++) {
    try { port = (await readFile(resolve(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]; break; } catch { await pause(100); }
  }
  assert.ok(port, 'Chrome started');
  const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  ws = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
  await new Promise((r, reject) => { ws.onopen = r; ws.onerror = reject; });
  ws.onmessage = async event => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const request = pending.get(message.id); pending.delete(message.id);
      if (message.error) request?.reject(new Error(JSON.stringify(message.error))); else request?.resolve(message.result);
    } else if (message.method === 'Fetch.requestPaused') {
      const { requestId, request } = message.params;
      const path = new URL(request.url).pathname.replace('/api/v1', '');
      let data = [];
      let code = 200;
      if (path === '/student/dashboard' || path === '/advisor/students/student-1') data = dashboard();
      else if (path === '/student/sdu' || path === '/admin/students/student-1/sdu') { data = status(); if (denyDetail && path.startsWith('/admin') && request.method !== 'OPTIONS') code = 403; }
      else if (path === '/admin/students' || path === '/advisor/students') data = [{ ...student, ...status(), sduStatus: status().status }];
      else if (path.includes('/sync')) { if (path.startsWith('/admin') && request.method === 'POST') { syncCalls++; scenario = 'syncing'; } data = { status: 'SUCCESS', warnings: [], finishedAt: goodTime }; }
      else if (['grades', 'absences', 'schedule', 'transcript', 'curriculum'].some(n => path.endsWith('/' + n))) data = { items: [], fetchedAt: null };
      else if (path === '/admin/overview') data = {};
      await send('Fetch.fulfillRequest', { requestId, responseCode: code,
        responseHeaders: [{ name: 'Content-Type', value: 'application/json' }, { name: 'Access-Control-Allow-Origin', value: '*' },
          { name: 'Access-Control-Allow-Headers', value: '*' }, { name: 'Access-Control-Allow-Methods', value: '*' }],
        body: Buffer.from(JSON.stringify(code === 403 ? { message: 'Permission denied' } : { success: true, data })).toString('base64') });
    }
  };
  await send('Page.enable');
  await send('Fetch.enable', { patterns: [{ urlPattern: '*localhost:8080*' }] });
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
  for (const state of ['expired', 'reconnect']) {
    await open(state);
    await waitFor("document.body.innerText.includes('Sign in with SDU again')");
    assert.equal(await evaluate("Array.from(document.querySelectorAll('button')).some(b => /Refresh from SDU|Try Again/.test(b.textContent))"), false);
    await capture(`scenario-${state === 'expired' ? '5' : '6'}-${state}`);
  }
  await open('expiring');
  await waitFor("document.body.innerText.includes('Your SDU access expires on')");
  await capture('scenario-11-expiring');
  for (const state of ['pending', 'failed', 'partial', 'empty']) {
    await open(state);
    if (state === 'partial') await waitFor("document.body.innerText.includes('Based on data from')");
    if (state === 'empty') await waitFor("document.body.innerText.includes('No courses this term')");
    if (['pending', 'failed'].includes(state)) {
      assert.equal(await evaluate("document.body.innerText.includes('score 0/100')"), false);
      assert.equal(await evaluate("document.body.innerText.includes('No courses this term')"), false);
    }
    await capture(`scenario-12-${state}`);
    for (const label of ['Grades & Absences', 'Transcript', 'Schedule']) {
      await click(label);
      await pause(150);
      if (state !== 'empty' && !(state === 'partial' && label === 'Schedule')) assert.equal(await evaluate("/No grades for this term|No transcript records|No classes scheduled/.test(document.body.innerText)"), false);
    }
  }
  await open('failed', 'ADVISOR');
  await waitFor("document.body.innerText.includes('QA Student')");
  assert.equal(await evaluate("document.querySelector('tbody tr').innerText.includes('Low')"), false);
  await capture('scenario-12-advisor');
  await click('QA Student');
  await waitFor("document.body.innerText.includes('Not enough data from SDU')");
  await capture('scenario-12-advisor-detail');
  await open('admin', 'ADMIN');
  await click('Students');
  await click('Sync details');
  await waitFor("document.body.innerText.includes('SDU did not answer in time')");
  await capture('scenario-13-admin-partial');
  await click('Sync now');
  await waitFor("document.body.innerText.includes('Sync is already running')");
  assert.equal(syncCalls, 1);
  await capture('scenario-13-admin-syncing');
  await open('expired', 'ADMIN');
  await click('Students'); await click('Sync details');
  await waitFor("document.body.innerText.includes('The student must sign in with SDU again')");
  assert.equal(await evaluate("Array.from(document.querySelectorAll('button')).find(b => b.textContent === 'Sync now').disabled"), true);
  await capture('scenario-13-admin-expired');
  denyDetail = true;
  await open('admin', 'ADMIN'); await click('Students'); await click('Sync details');
  await waitFor("document.body.innerText.includes('Permission denied')");
  await capture('scenario-13-admin-denied');
  denyDetail = false;
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await open('expiring'); await capture('scenario-11-mobile');
  assert.equal(await evaluate('document.documentElement.scrollWidth <= window.innerWidth'), true);
  console.log('PASS: scenarios 5, 6, 11, 12, 13; screenshots in frontend/qa.local');
} finally {
  if (ws?.readyState === WebSocket.OPEN) { await send('Browser.close').catch(() => {}); ws.close(); }
  if (chrome.exitCode === null) chrome.kill();
  server.close();
}
