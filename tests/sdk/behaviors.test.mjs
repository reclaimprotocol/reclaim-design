import assert from 'node:assert/strict';
import test from 'node:test';
import {runInNewContext} from 'node:vm';
import {
  filterOptionText,
  getCopyValue,
  isActivationKey,
  nextTheme,
  normalizeTheme,
} from '../../dist/behaviors/core.js';
import {
  createThemeController,
  milliseconds,
  themeInitScript,
} from '../../dist/behaviors/index.js';

test('theme helpers only accept supported themes', () => {
  assert.equal(normalizeTheme('dark'), 'dark');
  assert.equal(normalizeTheme('unknown', 'dark'), 'dark');
  assert.equal(nextTheme('light'), 'dark');
  assert.equal(nextTheme('dark'), 'light');
});

test('combobox filtering is case-insensitive and data-safe', () => {
  assert.deepEqual(filterOptionText([{text: 'Europe'}, {text: 'Asia'}], 'EU'), [
    {text: 'Europe'},
  ]);
  assert.equal(filterOptionText(['Asia'], '').length, 1);
});

test('copy and keyboard helpers keep behavior deterministic', () => {
  assert.equal(getCopyValue({text: '  proof  '}), 'proof');
  assert.equal(getCopyValue({sourceText: ' value '}), 'value');
  assert.equal(isActivationKey('Enter'), true);
  assert.equal(isActivationKey('Escape'), false);
});

test('loading timing accepts the token duration syntax', () => {
  assert.equal(milliseconds('300ms'), 300);
  assert.equal(milliseconds('0.5s'), 500);
});

// Just enough of an element for the theme controller.
const fakeElement = () => {
  const attributes = new Map();
  const classes = new Set();
  const events = [];
  return {
    events,
    dataset: new Proxy(
      {},
      {
        get: (_, key) => attributes.get(`data-${String(key)}`),
        set: (_, key, value) => {
          attributes.set(`data-${String(key)}`, String(value));
          return true;
        },
      },
    ),
    getAttribute: name => attributes.get(name) ?? null,
    classList: {
      contains: name => classes.has(name),
      toggle: (name, on) => (on ? classes.add(name) : classes.delete(name)),
    },
    style: {},
    dispatchEvent: event => events.push(event),
  };
};
const fakeRoot = target => ({
  querySelector: () => target,
  querySelectorAll: () => [],
  addEventListener() {},
  removeEventListener() {},
});

test('theme controller follows the system theme until a theme is saved', () => {
  const target = fakeElement();
  const root = fakeRoot(target);
  const listeners = [];
  const query = {
    matches: true,
    addEventListener: (_, listener) => listeners.push(listener),
    removeEventListener() {},
  };
  const original = globalThis.matchMedia;
  globalThis.matchMedia = () => query;
  try {
    const saved = {getItem: () => 'light', setItem() {}};
    createThemeController(root, {storage: saved, followSystem: true});
    assert.equal(target.dataset.theme, 'light');

    const controller = createThemeController(root, {
      storage: {getItem: () => null, setItem() {}},
      followSystem: true,
    });
    assert.equal(target.dataset.theme, 'dark');
    query.matches = false;
    listeners.forEach(listener => listener());
    assert.equal(target.dataset.theme, 'light');
    controller.destroy();
  } finally {
    globalThis.matchMedia = original;
  }
});

test('theme controller can write a class, sets color-scheme and announces changes', () => {
  const target = fakeElement();
  const controller = createThemeController(fakeRoot(target), {
    storage: {getItem: () => null, setItem() {}},
    attribute: 'class',
  });
  controller.apply('dark');
  assert.equal(target.classList.contains('dark'), true);
  assert.equal(target.dataset.theme, undefined);
  assert.equal(target.style.colorScheme, 'dark');
  assert.equal(target.events.at(-1).type, 'reclaim:themechange');
  assert.deepEqual(target.events.at(-1).detail, {theme: 'dark'});
  controller.apply('dark');
  assert.equal(target.events.length, 1, 'no event when nothing changed');
  controller.destroy();
});

test('theme controller survives storage that throws', () => {
  const target = fakeElement();
  const throwing = {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('blocked');
    },
  };
  const controller = createThemeController(fakeRoot(target), {
    storage: throwing,
  });
  assert.equal(controller.apply('dark'), 'dark');
  controller.destroy();
});

test('the early theme script applies the saved or system theme', () => {
  const script = themeInitScript({followSystem: true, attribute: 'both'});
  const html = fakeElement();
  html.setAttribute = (name, value) => (html.dataset.theme = value);
  runInNewContext(script, {
    document: {currentScript: null, documentElement: html},
    localStorage: {getItem: () => null},
    matchMedia: () => ({matches: true}),
  });
  assert.equal(html.dataset.theme, 'dark');
  assert.equal(html.classList.contains('dark'), true);
  assert.equal(html.style.colorScheme, 'dark');
  assert.match(themeInitScript(), /"reclaim-theme"/);
});
