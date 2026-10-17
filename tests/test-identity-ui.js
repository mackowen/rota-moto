'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const uiPath = path.join(__dirname, '..', 'identity-ui.js');
const htmlPath = path.join(__dirname, '..', 'index.html');
const source = fs.readFileSync(uiPath, 'utf8');
const appSource = fs.readFileSync(path.join(__dirname, '..', 'app.js'), 'utf8');
const html = fs.readFileSync(htmlPath, 'utf8');
const styles = fs.readFileSync(path.join(__dirname, '..', 'identity-ui.css'), 'utf8');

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
assert.match(source, /app\.inert = open \|\| gated/u, 'opening the account dialog makes the background inert');
assert.match(source, /mfaLocked = Boolean\(session && \(session\.mfaEnrollmentRequired \|\| \(session\.mfaRequired && !session\.mfaVerified\)\)\)/u,
  'an enrollment-pending or unverified required-MFA session locks the application root');
assert.match(source, /if \(mfaLocked\) open = true/u, 'closing the account dialog cannot dismiss mandatory MFA setup');
assert.match(source, /if \(mfaLocked\) return;/u, 'background synchronization never starts before MFA confirmation');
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
