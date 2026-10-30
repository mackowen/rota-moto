const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const css = fs.readFileSync(path.join(__dirname, '..', 'styles.css'), 'utf8');
const match = css.match(/@media\s*\(orientation:\s*landscape\)\s*and\s*\(min-width:\s*761px\)\s*and\s*\(max-width:\s*960px\)\s*and\s*\(max-height:\s*520px\)\s*\{([\s\S]*?)\n\}/u);
assert(match, 'short landscape phones have a dedicated layout rule');
assert.match(match[1], /\.app\s*\{[^}]*padding-top:\s*calc\(56px\s*\+\s*env\(safe-area-inset-top\)\)/u,
  'the page reserves the fixed header height and top safe area');
assert.match(match[1], /padding-bottom:\s*calc\(72px\s*\+\s*env\(safe-area-inset-bottom\)\)/u,
  'content keeps room for the bottom navigation safe area');
assert.match(match[1], /\.top\s*\{[^}]*position:\s*fixed;[^}]*top:\s*env\(safe-area-inset-top\)/u,
  'short landscape uses a viewport-fixed header anchored below the safe area');
assert.match(match[1], /height:\s*56px;\s*min-height:\s*56px/u,
  'the compact landscape header has a stable height');
assert.match(css, /@media\(max-width:760px\)\{[\s\S]*?\.top\{position:fixed/u,
  'portrait mobile fixed-header behavior remains present');
assert.match(css, /@media\(min-width:761px\) and \(min-height:520px\)\{\.app\{display:flex;height:100dvh/u,
  'tablet and desktop internal-scroll layout remains intact');

console.log('Moto short-landscape topbar breakpoint contract: PASS');
