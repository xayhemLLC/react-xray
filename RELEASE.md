# Release process

## Supported release contract

Version 0.1.0 guarantees the following against React 18.3:

- The package installs from its npm tarball in a clean project.
- ESM and CommonJS imports expose `xray`.
- The IIFE exposes `ReactXRay.xray`.
- Injection after React has rendered discovers roots and named components.
- A component can be inspected from its DOM element and its first state hook read.
- Best-effort state mutation, event interception, highlighting, and cleanup pass
  the local browser fixture.

React 16.8, 17, and 19 are not in the 0.1.0 supported matrix. They may work,
but must not be advertised as verified until added to CI.

## Reproduce locally

```bash
npm ci
npx playwright install chromium
npm run release:check
```

`npm run test:package` creates a tarball, installs it in a temporary consumer,
checks ESM and CommonJS imports, and executes the installed IIFE against a local
React fixture. Temporary files are deleted afterward.

## Publication checklist

1. Confirm `npm audit --omit=dev` reports zero production vulnerabilities.
2. Confirm `npm run release:check` passes from a clean checkout.
3. Confirm `npm view @0xhex/react-xray` is absent or owned by `0xhex`.
4. Create and push the public `xayhemLLC/react-xray` repository.
5. Publish with `npm publish --access public` from the authenticated `0xhex` account.
6. Verify with `npm view @0xhex/react-xray@0.1.0` and a fresh
   `npm install @0xhex/react-xray`.
7. Create the matching GitHub `v0.1.0` release from the verified commit.

Do not describe the package as published until steps 5–7 have current evidence.
