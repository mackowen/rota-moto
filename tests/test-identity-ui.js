'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const assetManifest = require('./helpers/asset-manifest').readAssetManifest();
const vm = require('node:vm');
const path = require('node:path');
const uiPath = path.join(__dirname, '..', 'identity-ui.js');
const htmlPath = path.join(__dirname, '..', 'index.html');
const source = fs.readFileSync(uiPath, 'utf8');
const appSource = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const locationValidatorSource = appSource.match(/^function validCompanySettingsSnapshot\([^\n]+$/mu)?.[0];
const locationSummarySource = appSource.match(/^function companyOperationalLocationSummary\([^\n]+$/mu)?.[0];
assert(locationValidatorSource && locationSummarySource, 'Company snapshot validation and location presentation helpers exist');
const validCompanySettingsSnapshot = vm.runInNewContext(`${locationValidatorSource}\nvalidCompanySettingsSnapshot`);
const companyOperationalLocationSummary = vm.runInNewContext(`${locationSummarySource}\ncompanyOperationalLocationSummary`);
const companySnapshot = { authority: 'restaurant', companyId: 'company-1', revision: 3, name: 'Synthetic',
  supportPhone: null, timeZone: null, routeGroupingPolicy: 'nearest_extension',
  operationalLocation: { address: 'Rua Sintética 121', latitude: null, longitude: null, provenance: null, version: 2 } };
assert.equal(validCompanySettingsSnapshot(companySnapshot, 'company-1'), true, 'address-only Company snapshots remain valid with unknown coordinates');
assert.equal(validCompanySettingsSnapshot(companySnapshot, 'company-2'), false, 'Company snapshots remain tenant scoped');
assert.equal(validCompanySettingsSnapshot({ ...companySnapshot, operationalLocation: { ...companySnapshot.operationalLocation, longitude: -46.6 } }, 'company-1'), false,
  'one-sided coordinate pairs are rejected');
assert.equal(validCompanySettingsSnapshot({ ...companySnapshot, operationalLocation: { ...companySnapshot.operationalLocation, latitude: -23.5,
  longitude: -46.6, provenance: 'operator_confirmed' } }, 'company-1'), true, 'confirmed coordinate pairs remain valid');
const addressSummary = companyOperationalLocationSummary(companySnapshot.operationalLocation);
assert.match(addressSummary, /Rua Sintética 121/u);
assert.match(addressSummary, /Coordenadas operacionais desconhecidas/u);
assert.match(companyOperationalLocationSummary(null), /Endereço operacional não informado · Coordenadas operacionais desconhecidas/u);
assert.match(appSource, /companyView\.textContent=profile\?[\s\S]{0,500}companyOperationalLocationSummary\(profile\.operationalLocation\)/u,
  'Motoboy renders canonical address and coordinate state in its read-only Company panel');
assert.match(appSource, /async function resumeSyncAfterForeground\(\)[\s\S]{0,360}restoreSyncSession\(\)[\s\S]{0,100}scheduleServerSync\(0\)/u,
  'Motoboy revalidates the session and pulls server changes when a visible page resumes');
assert.match(appSource, /window\.addEventListener\('pageshow',[\s\S]{0,100}resumeSyncAfterForeground/u,
  'Motoboy also reconciles after page restoration');
const html = fs.readFileSync(htmlPath, 'utf8');
const styles = fs.readFileSync(path.join(__dirname, '..', 'identity-ui.css'), 'utf8');

assert.match(html, /<div class="app" inert aria-hidden="true">/u, 'operational screens start inert until identity and Driver authorization are resolved');

assert.match(source, /autocomplete="current-password"/u);
assert.match(source, /autocomplete="one-time-code"/u);
assert.match(source, /credentials: 'include'/u, 'identity uses the protected cookie session');
assert.match(source, /X-CSRF-Token/u);
assert.match(source, /\/identity\/session/u);
assert.match(source, /\/identity\/recovery\/consume/u);
assert.match(source, /data-mfa-confirm/u, 'Motoboy can complete native MFA enrollment');
assert.match(source, /\/identity\/mfa\/enrollment\/confirm/u);
assert.match(source, /applyMailAction/u, 'email links open the corresponding recovery or invitation flow');
assert.match(source, /\/identity\/membership-invitations\/accept/u);
assert.match(source, /\/admin\/memberships/u);
assert.match(source, /\/admin\/roles/u);
assert.match(source, /\/admin\/invitations/u);
assert.match(source, /members\.invite/u, 'invitation controls are gated by the effective permission');
assert.match(source, /canReadMembers/u, 'membership data is fetched only with its read permission');
assert.match(source, /MFA_REQUIRED/u, 'MFA errors remain visible and fail closed');
assert.match(source, /request\('\/identity\/password\/change'[\s\S]*?result\?\.changed!==true/u, 'Motoboy password changes require server acknowledgement');
assert.match(source, /\$\('\[data-password-change\]'\)\.addEventListener\('submit',[\s\S]*?if\(form\.dataset\.saving==='true'\)return/u, 'Motoboy password changes do not share the background synchronization busy flag');
assert.match(source, /function showSession\(session\)\s*\{\s*if \(!session\) clearSensitiveAccountState\(\)/u, 'Motoboy logout and session expiration clear sensitive account state');
assert.match(source, /function clearSensitiveAccountState\(\)[\s\S]*?clearMfaEnrollment\(\)[\s\S]*?recoveryCodes\.hidden = true/u, 'Motoboy clears pending MFA material and recovery codes at session end');
assert.match(source, /currentPassword:form\.elements\.currentPassword\.value,currentMfaCode:form\.elements\.currentMfaCode\.value/u, 'Motoboy authenticator replacement requires current password and TOTP');
assert.match(source, /\/identity\/mfa\/enrollment\/cancel/u, 'Motoboy can cancel a pending authenticator replacement');
assert.match(source, /session\.emailVerified\?'Email confirmado':'Email ainda não confirmado'/u, 'Motoboy presents email verification from the server session');
assert.match(source, /rotamoto:session-expired/u, 'sync session expiry returns the app to authentication');
assert.match(source, /function expireSession/u, 'an HTTP 401 also clears the authenticated UI state');
assert.match(source, /clearSession/u, 'logout clears in-memory sync credentials');
assert.match(source, /LOCAL_MODE_KEY = 'rotaMoto\.motoboy\.local-mode\.v1'/u, 'local mode preference is scoped to the Motoboy app');
assert.match(source, /writeLocalMode\(true\)/u, 'explicit local mode survives a reload');
assert.match(source, /if \(session\) \{ offlineMode = false; writeLocalMode\(false\); \}[\s\S]{0,60}else offlineMode = readLocalMode\(\)/u, 'restored local preference never creates an authenticated session');
assert.match(source, /role="dialog" aria-modal="true"/u, 'account access is exposed as a modal dialog');
assert.match(source, /visibleControls\(\)/u, 'account dialog keeps keyboard focus within visible controls');
assert.match(source, /placeTrigger\(\)/u, 'authenticated account access is attached to the application header');
assert.match(source,/const applicationRoot = \(\) => document\.querySelector\('#app'\) \|\| document\.querySelector\('\.app'\)/u,'identity gating and account placement resolve the Motoboy application root');
assert.match(styles,/\.app \.rm-account-trigger--inline/u,'inline identity trigger styling also covers the Motoboy application root');
assert.match(html, /<div class="app" inert aria-hidden="true">/u, 'operational screens start inert until identity and Driver authorization are resolved');
assert.match(source, /app\.inert = open \|\| gated/u, 'opening the account dialog makes the background inert');
assert.match(source, /mfaLocked = Boolean\(session && \(session\.mfaEnrollmentRequired \|\| \(session\.mfaRequired && !session\.mfaVerified\)\)\)/u,
  'an enrollment-pending or unverified required-MFA session locks the application root');
assert.match(source, /data-mfa-start-status role="alert" aria-live="assertive"/u, 'enrollment errors remain visible outside the hidden confirmation form');
assert.match(source, /CSRF_INVALID: 'A sessão de segurança foi renovada/u, 'failed CSRF refresh has a clear visible recovery instruction');
assert.match(source, /function renderMfaQr\(uri\)/u, 'Motoboy renders enrollment QR locally without exposing the otpauth URI in status text');
assert.match(html, /qr-local\.js\?v=[a-f0-9]{16}[\s\S]*identity-ui\.js\?v=[a-f0-9]{16}/u, 'the local QR encoder and identity UI load before MFA setup with content revisions');
const serviceWorkerSource=fs.readFileSync(path.join(__dirname, '..', 'service-worker.js'), 'utf8');
assert.match(serviceWorkerSource, /self\.RotaMotoAssetManifest\.cacheName/u, 'Motoboy derives its atomic cache key from generated asset revisions');
assert(assetManifest.assets.some(asset=>asset.includes('/identity-ui.js?v=')),'the identity UI is part of the offline shell manifest');
assert.match(source, /if \(mfaLocked \|\| driverLinkRequired\) open = true/u, 'closing the account dialog cannot dismiss MFA or missing-driver authorization gates');
assert.match(source, /if \(mfaLocked \|\| driverLinkRequired\) return;/u, 'background synchronization never starts before MFA and driver authorization');
assert.match(styles, /body\[data-driver-link-required="true"\] #app,[\s\S]*visibility:\s*hidden/u, 'the operational Motoboy interface is hidden without an active link');
assert.match(source, /Ativação do Motoboy pendente/u, 'unlinked identities receive a clear activation state');
assert.doesNotMatch(source, /data-sync/u, 'the identity panel contains no operational sync action');
assert.match(source, /\/motoboy\/domain\/drivers\//u, 'restored linked sessions verify active Driver authorization with the server');
assert.match(source, /driverLinkInactive/u, 'inactive or unverifiable driver links stay blocked with an explanation');
assert.match(appSource, /\/motoboy\/domain\/deliveries\/\$\{encodeURIComponent\(deliveryId\)\}\/proofs\/media/u,
  'Motoboy proof uploads use the server route that requires an active Driver link');
assert.match(appSource, /\/motoboy\/logistics\/routes\/\$\{encodeURIComponent\(snapshot\.id\)\}\/geometry/u,
  'Motoboy route geometry uses the backend surface that requires an active Driver link');
assert.match(appSource, /companyId:syncSession\?\.companyId\|\|null,userId:syncSession\?\.userId\|\|null,driverId:syncSession\?\.driverId\|\|null/u,
  'server-sync timestamps are tagged with their authenticated tenant, user and Driver');
assert.match(appSource, /sameSession=previous\.companyId===syncSession\.companyId&&previous\.userId===syncSession\.userId&&previous\.driverId===syncSession\.driverId/u,
  'restoring another identity cannot inherit a prior remote confirmation');
assert.match(appSource, /pendingOutbox=outboxRows\.filter\(row=>\['pending','pending-media','retry-wait'\]/u,
  'the synchronization indicator checks the persistent outgoing queue before claiming completion');
assert.doesNotMatch(appSource, /\/motoboy\/motoboy\//u, 'Motoboy API paths do not duplicate the environment prefix');
assert.match(source, /document\.querySelector\('#app'\) \|\| document\.querySelector\('\.app'\)/u,
  'the gate targets the Motoboy application root on desktop and mobile');
assert.match(appSource, /document\.addEventListener\('keydown',e=>\{const m=\$\('#modal'\)/u, 'operational modal traps keyboard focus and handles Escape');
assert.match(appSource, /historyPeriod button[\s\S]{0,280}aria-pressed/u, 'history period toggles expose their selected state');
assert.doesNotMatch(appSource, /function syncRaceFilterUI\(\)[\s\S]{0,260}aria-current/u, 'filters use pressed state instead of page-navigation semantics');
assert.match(source, /somente com dados locais/iu, 'offline mode is explicitly distinct from authenticated access');
assert.doesNotMatch(source, /localStorage\.(?:setItem|getItem)\(['"](?:session|csrf|password|token)/iu);
assert.match(html, /identity-ui\.css/u);
assert.match(html, /identity-ui\.js/u);
assert.match(html, /aria-label="Navegação principal"/u, 'primary mobile navigation has an accessible name');
assert.match(html, /id="modal" class="modal" role="dialog" aria-modal="true"/u, 'operational modal declares its dialog semantics');
assert.match(html, /id="raceSearch" aria-label=/u, 'race search has an accessible name');
assert.match(html, /Escopo dos ajustes[\s\S]{0,320}Ganhos canônicos continuam publicados pelo Restaurante/u, 'local earnings settings are distinguished from canonical Restaurante earnings');
assert.equal(fs.existsSync(path.join(__dirname, '..', 'identity-ui.css')), true);
assert.match(styles, /#rmIdentityRoot \[hidden\],[\s\S]*?display:\s*none\s*!important/u,
  'auth form and permission-gated controls honor the hidden state despite component display rules');
assert.match(styles, /z-index:\s*2302/u, 'account dialog appears above fixed application navigation');
assert.match(styles, /body\[data-mfa-locked="true"\] \.rm-identity-panel[\s\S]*?width:\s*100vw/u,
  'the mandatory MFA dialog covers desktop and mobile viewports');
assert.match(styles, /safe-area-inset-bottom/u, 'identity panel respects device safe areas');
assert.match(styles, /prefers-reduced-motion:\s*reduce/u, 'identity panel respects reduced motion');
console.log('identity UI and secure session client contract: OK');
