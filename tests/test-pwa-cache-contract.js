'use strict';
const assert=require('node:assert/strict');const fs=require('node:fs');
const worker=fs.readFileSync(require.resolve('../service-worker.js'),'utf8');const index=fs.readFileSync(require.resolve('../index.html'),'utf8');const runtime=fs.readFileSync(require.resolve('../map-runtime.js'),'utf8');const manifest=JSON.parse(fs.readFileSync(require.resolve('../manifest.json'),'utf8'));
const assetManifest=require('./helpers/asset-manifest').readAssetManifest();
assert.equal(assetManifest.appId,'motoboy');
assert.match(assetManifest.cacheName,new RegExp(`^${assetManifest.cachePrefix}[a-f0-9]{16}$`,'u'));
assert(worker.includes('self.RotaMotoAssetManifest.cacheName')&&worker.includes('self.RotaMotoAssetManifest.assets'));
assert(assetManifest.assets.includes('./asset-manifest.js'));
for(const path of ['server-update-coordinator.js','app.js','qr-local.js','identity-ui.js','favicon.svg']){
 const asset=assetManifest.assets.find(item=>item.includes(`/${path}?v=`)||item.startsWith(`./${path}?v=`));
 assert(asset,`${path} is versioned from the generated manifest`);assert(index.includes(asset.slice(2))||index.includes(`"${asset.slice(2)}"`),`${path} is loaded by the document`);
}
assert.deepEqual(manifest.icons.map(icon=>icon.src),['icons/icon-192.png','icons/icon-512.png'],'existing PWA install icons stay unchanged');
assert(assetManifest.assets.some(asset=>asset.includes('/pilot-views.css?v=')));
assert(worker.includes('url.origin !== self.location.origin')&&worker.includes('/^\\/api'));
assert(worker.includes('assetURLs.has(url.href'),'only exact full manifest URLs are eligible');
assert(worker.includes('OPTIONAL_ASSETS')&&worker.includes('await Promise.all(ASSETS.map'),'shell assets stage before activation');
assert(!worker.slice(worker.indexOf('const OPTIONAL_ASSETS'),worker.indexOf('const assetURLs')).includes('rotamoto-map-runtime.js'),'map runtime with raster fallback and diagnostics is required in the offline shell');
assert(!worker.includes('skipWaiting')&&worker.includes('await caches.delete(CACHE)'),'new shell waits for the old controlled clients to close; failed staging is removed');
assert(worker.includes('status: 503'));
for(const path of ['styles.css','location-quality.js','rotamoto-map-runtime.js']) assert(assetManifest.assets.some(asset=>asset.includes(`/${path}?v=`)),`${path} has a generated revision`);
assert(index.includes('identity-ui.css')&&index.includes('design-system.css?v='));
for(const asset of ['ocr/normalization.js','ocr/semantic-parser.js','ocr/image-preprocessor.js','ocr/pipeline.js','vendor/tesseract/tesseract.min.js'])assert(assetManifest.assets.some(item=>item.includes(`./${asset}`)),`offline shell includes ${asset}`);
assert(runtime.includes('tile.openstreetmap.org')&&runtime.includes('OpenStreetMap')&&runtime.includes('webgl-context-lost')&&runtime.includes('raster-tiles-unavailable'));
console.log('Motoboy atomic PWA shell contract: PASS');
