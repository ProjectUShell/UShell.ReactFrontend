# U-Shell Designer

Editor for the JSON files of a U-Shell application: portfolios (`*.portfolio.json`), module
descriptions (`module.json`, `*.module.json`) and CI descriptions (`*.ci.json`).

Stage 3 of 4 (see `UShell.Docs/.agents/PROGRESS.md`, Z3): file list, JSON editor with check,
create, rename, delete; forms for portfolios, CI and module descriptions; live preview. Undo, checks
and starting templates follow.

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

## Forms and preview

- Portfolios and CI descriptions open in a form ("Form" / "JSON" switch above the editor). Both edit
  the same text; properties the form does not know stay as they are. Fields the shell does not
  evaluate say so.
- The preview next to the editor is the real shell (`ushell-ts`, default `http://localhost:3000/`,
  changeable with the gear button) with `?designerPreview`. It shows the unsaved state: portfolio,
  module and CI descriptions of the folder that the file belongs to. Modules that are not in the
  folder, data and module bundles come from the server as usual.
- The server delivers a portfolio changed (it adds its sign-in, `depot` becomes `depot/module.json`):
  the shell lays the draft over the delivered portfolio. A CI or module file that no portfolio uses is
  shown in a portfolio of its own.
- The shell accepts drafts only in a frame of an allowed designer (`<meta name="designerOrigins">`,
  added by its dev server for `http://localhost:3020`; `--env designer=<origin>` for others). The
  user's own look and template settings of the shell are ignored in the preview.
- Logos in the folder are shown through `GET /api/pictures/<path>` (pictures only, read only).

## Module editor

- Tabs: Overview (module, where each use case lands and by what, menu), Workspaces (with the use
  cases always in them), Use cases, Commands, Data (data stores, data sources, services, entities).
- Use cases of standard modules get the form their module describes (parameters by group, layouts,
  events); own modules a widget class and their start values as JSON. "Take the layout of" copies the
  layout of another use case. "Always there in" puts the use case into workspaces as tab from the
  start (static assignments; the same list as "Always there" of a workspace).
- Events ("Record opened" = double click, "Saved", ...) name a command; "New command that opens a use
  case" creates it with the usual values (`commandArgs://key` -> `recordKey`, ...). The toolbar of a
  use case are the commands placed there (`menuOwnerUsecaseKey`); "Add button" passes the selection
  (`unitOfWork://selectedKeys.0`).
- Renaming a key changes everything that refers to it (assignments, commands, events, also inside
  dashboards and start pages).
- Entities and fields: the preview sends the schema of each data store it loads (the designer cannot
  load it itself, the stores need the sign-in of the shell); kept in this browser by store key. Or a
  schema file of the folder (Data tab). Typing other names is always possible.
- "Show in the preview" on a workspace makes the preview go there.

## Checks

```
npm test          # vitest: file server (node) and user interface (jsdom)
npm run typecheck
```
