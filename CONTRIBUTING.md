# Contributing to RimScope

Thanks for helping. RimScope stays small on purpose:

- **Zero runtime dependencies.** If a feature needs a package, it probably
  belongs in a fork or behind a very good argument.
- **Engine stays pure.** `engine/` must not touch the DOM, network or
  storage, so cockpit, HUD, relay and tests can all share it.
- **HUD stays cheap.** Transform/width updates only; no framework, no
  layout animation per frame. OBS machines are busy enough.
- **Local-first.** Nothing may phone home. New network surface needs a
  localhost default and a token story.

## Workflow

```bash
npm test        # spec/ suites, node:test
npm run check   # syntax check + tests
npm start       # relay on 127.0.0.1:41737
```

For input or visual changes, say in the pull request: what hardware you
tested (or demo mode), which theme, and attach a screenshot or short clip
for HUD changes.
