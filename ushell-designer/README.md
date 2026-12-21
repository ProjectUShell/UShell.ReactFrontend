# U-Shell Designer

Editor for the JSON files of a U-Shell application: portfolios (`*.portfolio.json`), module
descriptions (`module.json`, `*.module.json`) and CI descriptions (`*.ci.json`).

Stage 1 of 4 (see `UShell.Docs/.agents/PROGRESS.md`, Z3): file list, JSON editor with check,
create, rename, delete. Forms for portfolios and modules and the live preview follow.

## Start

```
npm install --no-save <ushell-common-components-2.0.0.tgz> <ushell-modulebase-1.1.0.tgz>   # until 2.0.0 is published
npm start                                   # http://localhost:3020, CommonComponents from ../../UShell.CommonComponents.JS
npm start -- --env folder=../../UShell.DemoApp/dotnet/src/DemoApp.Host   # edit the files of the demo
```

Without `folder` the designer edits `./workspace` (not in git) and fills it with example files when it
is empty.

## Files

- The dev server reads and writes the files itself (`server/api.js`, `server/fileStore.js`): only for
  this machine (host must be localhost, changes need the header `X-UShell-Designer`), only `.json`
  files inside the folder, no build folders.
- Saving needs the version that was read: a file changed by another program is never overwritten.
- Deleted files move to `.trash` inside the folder.
- Saving keeps indentation, line ends and the final line break of the file ("Format" as well).
- `DesignerStore` is the interface; `HttpDesignerStore` talks to the dev server,
  `MemoryDesignerStore` serves tests. A BFF can offer the same operations later.

## Checks

```
npm test          # vitest: file server (node) and user interface (jsdom)
npm run typecheck
```
