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

To use a Chromium that is already installed, skip the Playwright install and set
`REACT_XRAY_CHROMIUM` to its executable path. CI does not set it, so CI always
tests the browser that Playwright pins.

`npm run test:package` creates a tarball, installs it in a temporary consumer,
checks ESM and CommonJS imports, and executes the installed IIFE against a local
React fixture. Temporary files are deleted afterward.

## Trusted publication

Releases are published only by `.github/workflows/publish.yml`. The workflow is
registered as the npm trusted publisher for `@0xhex/react-xray` and uses GitHub
OIDC, not a stored npm write token. It runs in the `npm-release` environment and
has the minimum permissions needed to request an npm identity token and create
the matching GitHub tag and release.

The operator flow is:

```bash
npm run release:prepare -- 0.1.1
# Review the generated version, CDN, and changelog changes.
git add CHANGELOG.md README.md demo package.json package-lock.json
git commit -m "Release react-xray 0.1.1"
git push origin main
gh workflow run publish.yml --repo xayhemLLC/react-xray
```

`npm run release:check` remains available as an optional local preflight; the
trusted workflow always runs the complete gate before it changes public state.

The workflow then performs the production audit and complete release gate,
packs one tarball, creates or verifies `v<version>`, publishes that exact tarball
to npm, verifies npm/UNPKG/jsDelivr byte-for-byte, and creates the GitHub Release
with the same artifact. Reruns are safe only when the existing tag and npm
artifact match the current commit and newly packed bytes; conflicts fail closed.

`npm-release` must remain the environment configured in npm's trusted-publisher
settings. Do not add `NODE_AUTH_TOKEN` or an npm automation token to the workflow.
Do not describe a version as published until the workflow and public-channel
verification both pass.
