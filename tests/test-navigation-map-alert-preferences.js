'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const app = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const routeFocusStart = app.indexOf('function renderRouteFocus(');
const routeFocus = app.slice(routeFocusStart, routeFocusStart + 1800);
const action = app.slice(app.indexOf('async function runDeliveryAction('), app.indexOf('async function runReturnAction('));
const workNext = app.slice(app.indexOf('function renderWorkNext('), app.indexOf('function platformIcon('));
const foreground = app.slice(app.indexOf("document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'){checkInactivityAlerts()"), app.indexOf('async function restoreSyncSession('));
const focusHelperStart = app.indexOf('function advanceWorkFocusAfterDelivery(');
const focusHelperEnd = app.indexOf('\nasync function runDeliveryAction(', focusHelperStart);
assert(focusHelperStart >= 0 && focusHelperEnd > focusHelperStart, 'focus helper boundary exists');

assert.match(routeFocus, /openNavigationBatch\(state\.settings\.navigationProvider\|\|'osmand'/u,
  'route focus opens the configured navigation provider');
assert.doesNotMatch(routeFocus, /openNavigationBatch\('google'/u,
  'route focus must not force Google Maps');
assert.match(action, /advanceWorkFocusAfterDelivery\(name,focusedBefore,/u,
  'successful delivery calls the work-focus policy');
assert.match(workNext, /if\(workFocusPausedAfterCompletion\)[\s\S]*Ver próxima entrega/u,
  'manual progression offers an explicit next-delivery action when auto-next is off');
assert.doesNotMatch(workNext, /resumeWorkFocus[^\n]*workFocusIndex=0/u, 'manual resume preserves the index of the next route stop');
assert.match(foreground, /checkInactivityAlerts\(\);renewDriverAvailability\(\)/u,
  'inactivity thresholds are re-evaluated when the app returns to foreground');

const context = vm.createContext({state:{settings:{autoNext:false}},workFocusPausedAfterCompletion:false,workFocusIndex:2});
vm.runInContext(app.slice(focusHelperStart,focusHelperEnd),context);
context.advanceWorkFocusAfterDelivery('deliver',true,true);
assert.equal(context.workFocusPausedAfterCompletion,true,'auto-next off pauses focus progression');
assert.equal(context.workFocusIndex,2,'manual progression preserves current index');
context.state.settings.autoNext=true;
context.advanceWorkFocusAfterDelivery('deliver',true,true);
assert.equal(context.workFocusPausedAfterCompletion,false,'auto-next on clears the pause');
assert.equal(context.workFocusIndex,2,'auto-next keeps the index now occupied by the next delivery');
context.workFocusIndex=1;
context.advanceWorkFocusAfterDelivery('fail',true,true);
assert.equal(context.workFocusIndex,1,'non-delivery actions do not change focus');
context.state.settings.autoNext=false;context.advanceWorkFocusAfterDelivery('deliver',true,false);
assert.equal(context.workFocusPausedAfterCompletion,false,'the final delivery does not claim a next stop exists');

console.log('Navigation, map and alert preference runtime: PASS');
