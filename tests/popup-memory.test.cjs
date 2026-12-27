const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const test = require('node:test');

const source = fs.readFileSync(path.join(__dirname, '../popup.js'), 'utf8');

function fixture({ getFails = false, removeFails = false } = {}) {
  const elements = new Map(), pending = [];
  function element(id) {
    if (!elements.has(id)) elements.set(id, {
      textContent: '', innerHTML: '',
      addEventListener(name, callback) { this[name] = callback; },
    });
    return elements.get(id);
  }
  const runtime = {};
  function respond(callback, fails, result) {
    pending.push(() => {
      if (fails) runtime.lastError = { message: 'Synthetic storage failure' };
      try { callback(result); } finally { delete runtime.lastError; }
    });
  }
  const document = {
    addEventListener(name, callback) {
      if (name === 'DOMContentLoaded') callback();
    },
    getElementById: element,
  };
  const chrome = {
    runtime,
    storage: { local: {
      get(_keys, callback) {
        respond(callback, getFails, getFails ? {} : { tickerMemory: { fixtureA: {}, fixtureB: {} } });
      },
      remove(_key, callback) { respond(callback, removeFails); },
    } },
  };
  vm.runInNewContext(source, { document, chrome });
  const flush = () => { while (pending.length) pending.shift()(); };
  flush();
  return { element, flush };
}

function status(f) {
  return f.element('log').textContent || f.element('log').innerHTML;
}

test('failed memory removal never reports successful deletion', () => {
  const f = fixture({ removeFails: true });
  assert.equal(String(f.element('count').textContent), '2');
  f.element('clear').click();
  f.flush();
  assert.equal(String(f.element('count').textContent), '2');
  assert.match(status(f), /could not clear/i);
});

test('failed memory read reports unavailable, not zero stored records', () => {
  const f = fixture({ getFails: true });
  assert.equal(String(f.element('count').textContent), 'Unavailable');
  assert.match(status(f), /could not load/i);
});

test('successful mocked memory removal updates the status and count', () => {
  const f = fixture();
  f.element('clear').click();
  f.flush();
  assert.equal(String(f.element('count').textContent), '0');
  assert.match(status(f), /memory cleared/i);
});
