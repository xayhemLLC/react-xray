// ==UserScript==
// @name         react-xray
// @namespace    https://github.com/xayhemLLC/react-xray
// @version      0.1.0
// @description  Inspect and manipulate React apps from the console
// @match        https://serene-frangipane-7fd25b.netlify.app/*
// @grant        none
// @run-at       document-idle
// ==/UserScript==

(function () {
  'use strict';

  // Load react-xray IIFE from CDN (replace with local path if preferred)
  const script = document.createElement('script');
  script.src = 'https://unpkg.com/@0xhex/react-xray@0.1.0/dist/index.iife.js';
  script.onload = () => {
    // Wait a tick for React to finish any pending renders
    setTimeout(() => {
      const x = window.ReactXRay.xray({ verbose: true, global: '__XRAY__' });

      // Auto-print the component tree
      x.tree();

      // Watch renders
      x.onRender((event) => {
        console.log(`[react-xray] ${event.phase}: ${event.name}`);
      });

      console.log('[react-xray] Ready! Access via window.__XRAY__ or window.x');
      window.x = x;
    }, 500);
  };
  document.head.appendChild(script);
})();
