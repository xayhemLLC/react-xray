# Security

react-xray intentionally exposes React internals, props, hook state, and event
interception. Use it only on applications you own or are explicitly authorized
to inspect. Do not inject it into pages containing secrets or user data that you
are not permitted to access.

The package performs no network requests. CDN and userscript examples load the
published bundle from a third-party CDN; pin an exact version and review the
artifact before use.

Report security issues privately to the repository owner rather than opening a
public issue containing exploit details.
