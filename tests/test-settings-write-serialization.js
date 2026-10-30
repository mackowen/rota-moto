'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync(require.resolve('../app.js'), 'utf8');
const start = source.indexOf('// settings-write-queue-start');
const end = source.indexOf('// settings-write-queue-end', start);
assert(start >= 0 && end > start, 'production settings write queue must be present');

let nextTimer = 1;
const timers = new Map();
const cleared = new Set();
const scheduledSetTimeout = (callback, delay) => {
  const id = nextTimer++;
  timers.set(id, { callback, delay });
  return id;
};
const scheduledClearTimeout = id => {
  cleared.add(id);
  timers.delete(id);
};
const runNextTimer = async () => {
  const entry = [...timers.entries()].sort((a, b) => a[1].delay - b[1].delay || a[0] - b[0])[0];
  assert(entry, 'expected a pending save timer');
  timers.delete(entry[0]);
  return entry[1].callback();
};

let releaseFirstWrite;
let blockFirstWrite = true;
const writes = [];
const toasts = [];
const context = vm.createContext({
  Object, Number, Math, Promise, clearTimeout: scheduledClearTimeout, setTimeout: scheduledSetTimeout,
  settingsWriteBusy: false, settingsSyncDeferred: false, appearanceSaveDeferred: false,
  autoSettingsTimer: null, appearanceSaveTimer: null, pendingSettingsDraft: {},
  $: () => null, captureSettingsDraft() {}, settingsFormChanges: () => ({ minFee: 5 }),
  clearSettingsDraft() {}, setSettingsWriteControlsDisabled() {}, toast: (...args) => toasts.push(args),
  console: { error() {} },
  commitSettingsCommand: changes => {
    writes.push(structuredClone(changes));
    if (blockFirstWrite) {
      blockFirstWrite = false;
      return new Promise(resolve => { releaseFirstWrite = resolve; });
    }
    return Promise.resolve();
  }
});
vm.runInContext(`${source.slice(start, end)}\nthis.api={scheduleSettingsSync,saveAppearanceSetting};`, context);

(async () => {
  context.api.scheduleSettingsSync(0);
  const firstWrite = runNextTimer();
  await Promise.resolve();
  context.api.saveAppearanceSetting('theme', 'dark', 'theme');
  await runNextTimer(); // The appearance timer expires while the general write owns the queue.
  assert.equal(context.appearanceSaveDeferred, true, 'busy appearance writes are deferred, not discarded');

  releaseFirstWrite();
  await firstWrite;
  assert.equal(timers.size, 1, 'the deferred appearance update is rescheduled after the active write');
  await runNextTimer();
  assert.deepEqual(writes, [{ minFee: 5 }, { theme: 'dark' }]);
  assert.equal(Object.hasOwn(context.pendingSettingsDraft, 'theme'), false, 'ACK clears the saved draft');
  assert.equal(context.settingsWriteBusy, false);

  let failNextWrite = true;
  context.commitSettingsCommand = changes => {
    writes.push(structuredClone(changes));
    if (failNextWrite) {
      failNextWrite = false;
      return Promise.reject(new Error('offline'));
    }
    return Promise.resolve();
  };
  context.api.saveAppearanceSetting('accent', '#123456', 'accent');
  await runNextTimer();
  assert.equal(context.pendingSettingsDraft.accent, '#123456', 'a failed write keeps the unsaved value available');
  assert.equal(context.settingsWriteBusy, false, 'a failed write releases the serialization lock');
  context.api.saveAppearanceSetting('accent', '#654321', 'accent');
  await runNextTimer();
  assert.equal(Object.hasOwn(context.pendingSettingsDraft, 'accent'), false, 'retry ACK clears only the saved draft');

  console.log('Motoboy settings write serialization: autosave/appearance race, deferred retry and draft ACK PASS');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
