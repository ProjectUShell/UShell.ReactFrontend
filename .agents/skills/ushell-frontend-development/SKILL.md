---
name: ushell-frontend-development
description: Implementation-specific entry skill for UShell.ReactFrontend (the U-Shell runtime/harness). Use before changing code, build or docs in this repository. Contains only implementation details (project layout, key files, build, versioning, local rules). All U-Shell design knowledge and requirements live in the root skills of ProjectUShell/UShell.Docs, which must always be loaded as well.
---

# UShell.ReactFrontend - implementation details

> **This skill covers implementation details only.** The U-Shell target state, layer
> requirements, compatibility rules and backlog live in **UShell.Docs** (root level of the
> U-Shell skill set). Always load them first:
>
> - `ushell-architecture` (mandatory root entry)
> - `ushell-shell-runtime` (requirements for this layer, consolidated status)
> - plus the domain skills the task touches: `ushell-interaction-dynamics`, `ushell-declarative-model`, `ushell-widget-contract`, `ushell-data-auth-scope`, `ushell-server-commands`, `ushell-host-api`
>
> Location: sibling checkout `../UShell.Docs/.agents/skills/<name>/SKILL.md`, otherwise
> https://github.com/ProjectUShell/UShell.Docs/tree/master/.agents/skills
>
> Design knowledge discovered while working here goes into those skills, not into this file.

## Repository layout

- `ushell-ts/` - **the** shell (React, TypeScript, Tailwind 4, webpack 5 module federation).
  - `npm start`: dev server on :3000 against the UShell.DemoApp (:5300) with the CommonComponents/ModuleBase sources of the sibling repos; `npm run start:packages`: same with the npm packages; `npm run build`: production bundle.
  - `npm test` / `npm run test:watch` (Vitest), `npm run typecheck`.
  - Styles: `src/styles/shell.css` is the one stylesheet (Tailwind + theme + base of ushell-common-components); `shell.local-libs.css` is swapped in by webpack for `--env localLibs`.
  - All options are documented at the top of `webpack.config.js`.
- `vers/` - KVU versioning (`versioninfo.json`, `changelog.md`). `vers/changelog.md` (KVU, https://github.com/KornSW/VersioningUtil): every commit adds its changes under `## Upcoming Changes` (replace `*(none)*`), one ` - ` line each; prefix `New Feature:` (minor) or `Breaking Change:` (major), plain lines count as patch. Never edit the head or the version history - `kvu.exe` moves the entries into a new version section on release.

## Key files (`ushell-ts/src`)

| Area | Files |
|---|---|
| Entry (async boundary for module federation) | `index.ts` -> `bootstrap.tsx` (router, render, globals `globalWorkspaceManager`/`setAppScope`) |
| Boot chain (portfolio, sign-in, datastores), shell layout, `headless` mode | `App.tsx` |
| Base path, portfolio location, OAuth redirect uri | `basePath.ts` |
| Hosting/release contract of the HTML template | `index.html` (comment), `webpack.config.js` (`minimizeOptions.html: false`) |
| Portfolio/module loading, ApplicationScope runtime | `portfolio-handling/PortfolioLoader.ts`, `PortfolioManager.ts` |
| Menus | `portfolio-handling/MenuBuilder.tsx`, `PortfolioBasedMenuService.tsx` |
| `mapDynamic` resolution | `portfolio-handling/ArgumentMapper.ts` |
| WidgetHost implementation | `portfolio-handling/WidgetHost.ts` |
| Use-case lifecycle, command execution, persistence, widget rendering | `workspace-handling/WorkspaceManager.tsx` |
| Use-case toolbar | `workspace-handling/_Organisms/CommandBar.tsx` |
| Tokens and login | `authentication/TokenService.ts`, `authentication/Components/*` |
| Datastores/datasources | `datasource-handling/DatasourceManager.ts` |
| Remote widgets | `federation/*` |

## Local rules

- Consumed contracts: `ushell-portfoliodescription`, `ushell-modulebase`, `ushell-common-components`. A new descriptive attribute or widget capability is added **there first**, then consumed here.
- Every change stays backwards compatible with existing portfolios, modules, remote widgets, globals exposed on `globalThis` and persisted `localStorage` state (see `ushell-architecture` §6).
- Reusable UI goes to CommonComponents, not here. Import CommonComponents only from the package index (`ushell-common-components`), never from `dist/esm` or `dist/cjs`; a missing export is added to the CC index first.
- No work at import time (no singletons created in module scope, no `setState` during render); register callbacks on non-React managers once and let them read the latest values from a ref.
- Never log tokens, codes or OAuth responses.
- When touching `WorkspaceManager.tsx`, prefer extracting the touched responsibility (command pipeline, instance management) over growing the file.
- Reference backlog IDs (`UB-xx` from `UShell.Docs/doc/backlog.md`) in commit messages and PR descriptions.


### TODO: general host contract integration

Implement the [ushell-host-contract](https://github.com/ProjectUShell/UShell.Docs/blob/master/.agents/skills/ushell-host-contract/SKILL.md) in a future iteration, retaining existing module API behavior. Use UJMW wrappers also for in-memory adapters; align identity, endpoint resolving and capability discovery with the normative skill. Confirm scope with the user before implementation; no implementation is implied by this TODO.
