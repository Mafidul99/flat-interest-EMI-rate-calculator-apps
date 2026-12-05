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

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "3c3de5dfdef089c1b70309129e082be7"
  }, {
    "url": "pwa-512x512.png",
    "revision": "8562a59ccbb8c19dc2f55e9312a8366c"
  }, {
    "url": "pwa-192x192.png",
    "revision": "039d75167acf9b217df420924b51595d"
  }, {
    "url": "index.html",
    "revision": "a4bdb81133afbcf3f8fade5b629d1713"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "9f5794ec6833cb7e200fcb37bfceafbb"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/web-DOD3NK78.js",
    "revision": null
  }, {
    "url": "assets/web-DJPXeUus.js",
    "revision": null
  }, {
    "url": "assets/web-DH3Em4vB.js",
    "revision": null
  }, {
    "url": "assets/web-Bl2B_185.js",
    "revision": null
  }, {
    "url": "assets/purify.es-BQJV6A36.js",
    "revision": null
  }, {
    "url": "assets/index.es-SZxn5MJJ.js",
    "revision": null
  }, {
    "url": "assets/index-DuP5pHuo.css",
    "revision": null
  }, {
    "url": "assets/index-D4gQWTQK.js",
    "revision": null
  }, {
    "url": "assets/html2canvas-poO4UAWI.js",
    "revision": null
  }, {
    "url": "assets/aistudio/LOGO__2__ebe549f1.png",
    "revision": null
  }, {
    "url": "assets/aistudio/FINA_LOGO_WITH_NAME_8d5d29e7.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "9f5794ec6833cb7e200fcb37bfceafbb"
  }, {
    "url": "pwa-192x192.png",
    "revision": "039d75167acf9b217df420924b51595d"
  }, {
    "url": "pwa-512x512.png",
    "revision": "8562a59ccbb8c19dc2f55e9312a8366c"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "3c3de5dfdef089c1b70309129e082be7"
  }, {
    "url": "assets/aistudio/FINA_LOGO_WITH_NAME_8d5d29e7.png",
    "revision": "6e662912d2c17b0e1fe37bbe47e0fa69"
  }, {
    "url": "assets/aistudio/LOGO__2__ebe549f1.png",
    "revision": "a13e5dbf7ca9528708a455edcfc4f2cc"
  }, {
    "url": "manifest.webmanifest",
    "revision": "e59db4a80ef9792e7f1e00fdb9ab6dcd"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html"), {
    denylist: [/^\/api\//]
  }));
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
      maxEntries: 10,
      maxAgeSeconds: 31536000
    }), new workbox.CacheableResponsePlugin({
      statuses: [0, 200]
    })]
  }), 'GET');

}));
