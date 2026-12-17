# Security

RimScope is local-first software:

- The relay binds to `127.0.0.1` by default and makes no external requests.
- Write endpoints (`POST /api/frame`, profile changes) can be gated with
  `RIMSCOPE_TOKEN`; set one before binding beyond localhost.
- Incoming frames and profiles are validated and clamped before use.
- Static files are served from an allow-list with traversal protection.

If you find a vulnerability, please open a private security advisory on
GitHub instead of a public issue.
