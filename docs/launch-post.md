# Launch draft: react-xray 0.1.0

React DevTools is excellent when it is already installed. `react-xray` is for a
different moment: a React page has rendered, you have an authorized debugging
session, and you need a small console-first view into the component tree.

```js
const x = ReactXRay.xray();
x.find(/./).map(component => component.name);
x.inspect(document.querySelector('button'));
```

The 0.1.0 release candidate contains ESM, CommonJS, declarations, and an IIFE. Its release
test builds the package, installs the tarball into a clean temporary consumer,
checks both module systems, and proves the installed IIFE can discover a React
18 app after it has rendered.

It is intentionally honest about its boundary: React Fiber is private API.
React 18.3 is the initial verified matrix; other React versions remain
best-effort until CI proves them.

Repository: https://github.com/xayhemLLC/react-xray
Package: https://www.npmjs.com/package/@0xhex/react-xray

Publication note: replace this line with the verified release URLs only after
both endpoints exist. A passing local release check is not publication.
