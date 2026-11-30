import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import { participantsSection } from '../src/participants.js';

function setup(loadPage, isCurrent = () => true) {
  const { document, window } = parseHTML('<html><body></body></html>');
  globalThis.document = document;
  Object.defineProperty(globalThis, 'navigator', { value: { onLine: true }, configurable: true });
  const section = participantsSection(loadPage, isCurrent);
  document.body.append(section);
  const buttons = section.querySelectorAll('button');
  return {
    section, refresh: buttons[0], more: buttons[1],
    click: button => button.dispatchEvent(new window.Event('click')),
    rows: () => [...section.querySelectorAll('li')],
    status: () => section.querySelector('[role="status"]').textContent,
  };
}
const tick = () => new Promise(resolve => setImmediate(resolve));
const member = email => ({ email, joined_at: '2026-11-30T07:00:00Z' });

test('participant UI loads lazily, blocks double clicks and renders emails as text', async () => {
  let complete, requests = 0;
  const ui = setup(() => { requests++; return new Promise(resolve => { complete = resolve; }); });
  assert.equal(requests, 0);
  ui.click(ui.refresh); ui.click(ui.refresh);
  assert.equal(requests, 1);
  assert.equal(ui.refresh.disabled, true);
  complete({ rows: [member('<img src=x onerror=alert(1)>@example.test')], hasMore: false });
  await tick();
  assert.equal(ui.rows().length, 1);
  assert.ok(ui.rows()[0].textContent.includes('<img src=x onerror=alert(1)>@example.test'));
  assert.equal(ui.section.querySelector('img'), null);
  assert.equal(ui.refresh.disabled, false);
  assert.equal(ui.more.hidden, true);
});

test('next page failure retains rows and retries same offset; refresh replaces the list', async () => {
  const offsets = [];
  let nextAttempt = 0, refreshCount = 0;
  const ui = setup(async offset => {
    offsets.push(offset);
    if (offset === 0) return { rows: refreshCount++ ? [member('updated@example.test')] : [member('a@example.test'), member('b@example.test')], hasMore: refreshCount === 1 };
    if (nextAttempt++ === 0) throw new Error('Temporary server error');
    return { rows: [member('c@example.test')], hasMore: false };
  });
  ui.click(ui.refresh); await tick();
  assert.equal(ui.more.hidden, false);
  ui.click(ui.more); await tick();
  assert.equal(ui.rows().length, 2);
  assert.equal(ui.more.hidden, false);
  assert.ok(ui.status().includes('Temporary server error'));
  ui.click(ui.more); await tick();
  assert.deepEqual(offsets, [0, 2, 2]);
  assert.equal(ui.rows().length, 3);
  ui.click(ui.refresh); await tick();
  assert.equal(ui.rows().length, 1);
  assert.ok(ui.rows()[0].textContent.includes('updated@example.test'));
});

test('initial failure offers retry; empty success is explicit', async () => {
  let attempts = 0;
  const ui = setup(async () => { if (!attempts++) throw new Error('Temporary server error'); return { rows: [], hasMore: false }; });
  ui.click(ui.refresh); await tick();
  assert.equal(ui.refresh.textContent, 'Повторить');
  ui.click(ui.refresh); await tick();
  assert.equal(ui.rows().length, 0);
  assert.equal(ui.status(), 'Пока никто не записался.');
  assert.equal(ui.more.hidden, true);
});

test('closing dialog or changing account discards a pending participant response', async () => {
  let active = true, complete;
  const ui = setup(() => new Promise(resolve => { complete = resolve; }), () => active);
  ui.click(ui.refresh);
  active = false;
  complete({ rows: [member('previous-account@example.test')], hasMore: false });
  await tick();
  assert.equal(ui.rows().length, 0);
  assert.equal(ui.section.textContent.includes('previous-account@example.test'), false);
});

test('inactive dialog cannot start a participant request', () => {
  let requests = 0;
  const ui = setup(() => { requests++; }, () => false);
  ui.click(ui.refresh);
  assert.equal(requests, 0);
});
