/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-afac4cd2'], (function (workbox) { 'use strict';

  importScripts("/sw-notifications.js");
  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "sw-notifications.js",
    "revision": "93f436b215cb79eb5f9e57e1d0198ba7"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "f347be1072a7d9fbd83687650c8217f8"
  }, {
    "url": "pwa-512x512.png",
    "revision": "3d9161f416b9b2dd6d9cdba5c81bafed"
  }, {
    "url": "pwa-192x192.png",
    "revision": "7c0127b6310559c56838e84018c6f778"
  }, {
    "url": "najm-app-icon.png",
    "revision": "3d9161f416b9b2dd6d9cdba5c81bafed"
  }, {
    "url": "naghma-app-icon.png",
    "revision": "3d9161f416b9b2dd6d9cdba5c81bafed"
  }, {
    "url": "index.html",
    "revision": "27ef8fa361108a1cc70d8dd35a7e0477"
  }, {
    "url": "icon.svg",
    "revision": "ea8163f9fbd4e3b4493e79cfa6314870"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "5dba01a42faf249f25831422f98d3bc4"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/web-DZ9VL8Er.js",
    "revision": null
  }, {
    "url": "assets/storyCardCanvas-fBNDAE83.js",
    "revision": null
  }, {
    "url": "assets/quranLogic-B5-IXB1b.js",
    "revision": null
  }, {
    "url": "assets/index-_vLr9B1N.css",
    "revision": null
  }, {
    "url": "assets/index-Dbeci1D6.js",
    "revision": null
  }, {
    "url": "assets/VaultView-CpVYzNUM.js",
    "revision": null
  }, {
    "url": "assets/TafsirDrawer-DN-17980.js",
    "revision": null
  }, {
    "url": "assets/SurahsPage-DRroLfpN.js",
    "revision": null
  }, {
    "url": "assets/SearchModal-0I5sstxj.js",
    "revision": null
  }, {
    "url": "assets/QiblaPage-BICPn1Qf.js",
    "revision": null
  }, {
    "url": "assets/PrivacyPage-z9D0Q2kJ.js",
    "revision": null
  }, {
    "url": "assets/OnboardingModal-Dx2QV9cF.js",
    "revision": null
  }, {
    "url": "assets/NotificationsModal-BXqCrgi-.js",
    "revision": null
  }, {
    "url": "assets/MushafView-DtFBZVrA.js",
    "revision": null
  }, {
    "url": "assets/KhatmaPage-BKloOncR.js",
    "revision": null
  }, {
    "url": "assets/IntroLandingPage-CH8RqfBR.js",
    "revision": null
  }, {
    "url": "assets/InstallModal-DTICZtYQ.js",
    "revision": null
  }, {
    "url": "assets/HeartGuideModal-Dbl6WFLU.js",
    "revision": null
  }, {
    "url": "assets/DownloadApkPage-D2fRi8ev.js",
    "revision": null
  }, {
    "url": "assets/AdhkarPage-B1ZDZjEh.js",
    "revision": null
  }, {
    "url": "assets/aistudio/image_9864329d.png",
    "revision": null
  }, {
    "url": "assets/aistudio/image_6fcb5f8b.png",
    "revision": null
  }, {
    "url": "data/translation-en.json",
    "revision": "1370c6ea293c96705498571c1246048c"
  }, {
    "url": "data/tafsir-muyassar.json",
    "revision": "9387b631c5d90738a1972c7d30406538"
  }, {
    "url": "data/surahs.json",
    "revision": "242f04240634284fad3a2051d70577d0"
  }, {
    "url": "data/quran-warsh.json",
    "revision": "b292a757e79afda82888662419e0b817"
  }, {
    "url": "data/quran-hafs.json",
    "revision": "93d4e83622eabd73b3590a088c8bb59e"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "5dba01a42faf249f25831422f98d3bc4"
  }, {
    "url": "icon.svg",
    "revision": "ea8163f9fbd4e3b4493e79cfa6314870"
  }, {
    "url": "najm-app-icon.png",
    "revision": "3d9161f416b9b2dd6d9cdba5c81bafed"
  }, {
    "url": "pwa-192x192.png",
    "revision": "7c0127b6310559c56838e84018c6f778"
  }, {
    "url": "pwa-512x512.png",
    "revision": "3d9161f416b9b2dd6d9cdba5c81bafed"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "f347be1072a7d9fbd83687650c8217f8"
  }, {
    "url": "sw-notifications.js",
    "revision": "93f436b215cb79eb5f9e57e1d0198ba7"
  }, {
    "url": "manifest.webmanifest",
    "revision": "3ad024d851432574a7af2965e9ce8d11"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("/index.html"), {
    denylist: [/\.apk$/i, /\/version\.json$/i, /\/ads\.txt$/i, /\/google[a-z0-9]+\.html$/i]
  }));
  workbox.registerRoute(/\/data\/.*\.json$/i, new workbox.CacheFirst({
    "cacheName": "najm-quran-json-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 20,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.googleapis\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.gstatic\.com\/.*/i, new workbox.CacheFirst({
    "cacheName": "gstatic-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 30,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
