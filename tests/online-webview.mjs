import assert from 'node:assert/strict';
import fs from 'node:fs';

const activity=fs.readFileSync('android/app/src/main/java/dev/isackdevs/formula6/MainActivity.java','utf8');
const gradle=fs.readFileSync('android/app/build.gradle','utf8');
const manifest=fs.readFileSync('android/app/src/main/AndroidManifest.xml','utf8');
const app=fs.readFileSync('src/App.jsx','utf8');
const vite=fs.readFileSync('vite.config.js','utf8');
assert.match(activity,/https:\/\/formula-6\.pages\.dev\//,'APK opens the live game website');
assert.match(activity,/\?launch=.*System\.currentTimeMillis\(\)/,'APK fetches current HTML on launch');
assert.doesNotMatch(activity,/appassets\.androidplatform\.net|serveAsset|shouldInterceptRequest/,'APK must not serve an offline snapshot');
assert.doesNotMatch(gradle,/syncWebAssets|sourceSets\.main\.assets/,'APK must not include the production web bundle');
assert.match(manifest,/screenOrientation="sensorLandscape"/,'APK must launch in landscape');
assert.match(manifest,/icon="@drawable\/app_icon"/,'APK must include the F6 launcher icon');
assert(fs.statSync('android/app/src/main/res/drawable/app_icon.png').size>1000);
assert.match(app,/The current session is old\. Refresh the page\./);
assert.match(app,/fetch\(url,\{cache:'no-store'\}\)/,'website checks deployment without cached version');
assert.match(vite,/fileName:'version\.json'/,'website publishes version endpoint');
console.log('Online WebView contract passed: hosted website and website refresh prompt.');
