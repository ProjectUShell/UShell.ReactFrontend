# Change log
This files contains a version history including all changes relevant for semantic Versioning...

*(it is automatically maintained using the ['KornSW-VersioningUtil'](https://github.com/KornSW/VersioningUtil))*




## Upcoming Changes

 - New Feature: the widget `portfolioChooser` is the standard module `portfolio-chooser` of the CommonComponents; `PortfolioSelector` is deprecated and hands over to its `PortfolioChooser`
 - Fix: `?portfolio=x.portfolio.json` (the file name of the portfolio index) loaded `x.portfolio.json.json`
 - New Feature: `ushell-designer` runs below a path of a host (production build with relative asset paths; file and picture interface next to the page), e.g. the DemoApp at `/designer/`
 - New Feature: `ushell-ts` dev server allows the designer of the DemoApp (`http://localhost:5300`) as preview origin by default
 - New Feature: `ushell-designer` icon fields (workspaces, use cases, commands) show the icon and offer a searchable choice of all icons of the shell (by group, own registered ones too); unknown names are marked
 - Fix: `ushell-ts` runs `navigate` commands: `routerLink` is a path of the shell or an address of another site (new tab); lists of path parts (older Angular form) are joined; before, the shell always went to `//`
 - Fix: `ushell-designer` edits the `routerLink` of navigate commands as text ("Address", JSON only for older lists) and reports navigate commands without address; the uid in the module overview stands on the line of the other fields
 - New Feature: `ushell-designer` shows in the sign-in of a portfolio the token sources the server adds (told by the preview, without secrets: message `ushell-preview-sign-in`), warns about client secrets and signing keys in the portfolio and offers the issue mode `OAUTH_IMPLICIT_FLOW`
 - Fix: `ushell-ts` sign-in: with one way to sign in the sign-in page of the server is shown right away (no extra button), with several a choice first; "Sign in" of the user menu opens it in a dialog, a page that needs a signed-in user shows it on the page; after signing in the start page with the full menu follows (before, the shell stayed on `/login`)
 - New Feature: `ushell-designer` (stage 4): undo and redo (buttons, Ctrl+Z / Ctrl+Y outside of text fields), checks of modules and portfolios (missing targets, double keys, missing parameters, unknown icons, use cases nothing shows) leading to the place, JSON view of a single entry, starting templates for new modules (records of an entity, master data), portfolios (with the modules of the folder) and CI descriptions
 - Fix: `ushell-designer`: the JSON switch showed no icon (unknown icon name); a test reports unknown icon names
 - New Feature: `ushell-designer` (stage 3): module editor - workspaces with their static use cases, use cases with the parameter forms of the standard modules (layouts, events, toolbar), all command fields with the place (menu, toolbar of a use case, top bar, not shown) and dynamic values, data stores, data sources, services, an overview where each use case lands; renaming a key follows all references
 - New Feature: preview mode: the shell sends the designer the entities of each data store it loads (`ushell-preview-schema`) and shows a workspace the designer asks for (`ushell-designer-show`, only workspace paths)
 - New Feature: top bar: open use cases with icon, current one marked, close one or all; the user (name from the token, initials) in the avatar menu with sign out and the appearance settings
 - New Feature: `ushell-designer` (stage 2): forms for portfolio (all properties, sign-in, application scopes) and CI description (template and look as pictures, color, logos), live preview of the shell next to the editor
 - New Feature: preview mode of the shell for the designer (`?designerPreview` in a frame): takes the draft by message, only from origins named in `<meta name="designerOrigins">`; the dev server allows `http://localhost:3020` (`--env designer=` changes it, `none` switches it off), production builds never
 - New Feature: `ushell-designer` (stage 1): editor for portfolio, module and CI descriptions with a local file server - file list, JSON check, create, rename, delete into a trash folder, no overwriting of files changed meanwhile
 - New Feature: `template` and `templateOptions` of the CI description decide the structure of the page (menu on the left, menus at the top, areas as tabs)
 - Fix: a use case that opened another tab and then closed itself (e.g. `closeAfterSave` of a form) led to the first tab instead of the opened one
 - Fix: changed `unitOfWorkDefaults` of a module description did not reach users who had opened the use case before; values the user or the widget changed stay; fixed use cases stored by a former version take over all current values once
 - New Feature: the standard modules of CommonComponents (`table`, `form`, `guifad`) can be used as `widgetClass`; upper and lower case do not matter for built-in widgets
 - New Feature: `singletonActionkey` of a use case decides which open tab is shown again; without it the values the use case was started with (changes of the widget no longer lead to a second tab)
 - New Feature: `WidgetHost.closeUsecase()` closes the tab or modal of the widget
 - Fix: commands started by `fireEvent` can read the unit of work of the use case (`unitOfWork://`)
 - Fix: modals appeared as tab as well; the title of a tab follows the unit of work; closing an inactive tab keeps the shown one; the menu entry of the shown workspace is marked after a reload
 - New Feature: icons in the menu (`iconKey` of the commands) and in the tabs of a workspace (`iconName` of the usecase or workspace); names of the icon set of CommonComponents, of Font Awesome (`fa-user`) or PrimeIcons
 - Fix: the known values (labels of enums) of all datastores but the first were lost, their fields showed numbers
 - Fix: the production build showed an empty page (JavaScript minifier of webpack 5.114), it uses terser now
 - New Feature: loads the product CI description of the portfolio (`ciDescriptionUrl`, relative to the portfolio json; look, primary color, density, default color mode, user customizing allowed, logos) and passes it to the shell layout
 - Shell stylesheet imports the theme values `looks.css` of CommonComponents
 - Breaking Change: Tailwind 4 and build target ES2020 (requires Chrome/Edge 111+, Safari 16.4+, Firefox 128+)
 - New Feature: WidgetHost implements `getServiceByName` (module.json `services`, URL relative to the module), `getDataSource`, `subscribeEvent` (returns an unsubscribe function) and `allignWidgetNavPanelLeft`
 - New Feature: `applicationScope://<name>` in `mapDynamic` resolves scope entries by name (index form still supported)
 - New Feature: module descriptions merge `services` and `datasources`; modules are loaded in parallel
 - New Feature: dev mode against UniversalBFF with local CommonComponents/ModuleBase sources (`npm start`) and module bundle dev servers
 - Security: tokens, codes and OAuth responses are no longer logged or stored in the local storage; a failed code exchange no longer counts as signed in; expired tokens are dropped; tokens are removed from the address bar
 - Fix: remote widgets were remounted (state lost) on every shell render; failed module loads showed 'Loading...' forever
 - Fix: sign-in inside the login iframe rendered the whole shell inside the iframe
 - Fix: after signing in or out without reload the datastores kept the old state (FUSE datasources missing)
 - Fix: popup login opened a popup on every render, iframe login leaked intervals
 - Fix: closing an unknown use case removed the last open use case
 - Fix: nested menu folders were duplicated, `Scope_`/`NotScope_` menu rules never applied
 - Fix: breadcrumb items did nothing on click and jumping back kept the wrong items
 - Fix: `mapDynamic` was passed as object (crash with ES2020)
 - Fix: the built index.html lost its attribute quotes, so hosts could not inject base path and portfolio location
 - Fix: anonymous access checks used the wrong lists, new application scope keys were dropped
 - Error screen when booting the shell fails; a failing datastore is reported and left out
 - Old CRA shell, dead components and local copies of CommonComponents parts removed; imports only from the CommonComponents index (requires ushell-common-components ^2.0.0)
 - Packages updated (React 18.3, react-router 7, webpack-cli 7, webpack-dev-server 6, TypeScript 5.9); Babel removed
 - Tests with Vitest



## v 3.2.33
released **2026-11-27**, including:
 - new revision without significant changes



## v 3.2.32
released **2026-06-08**, including:
 - new revision without significant changes



## v 3.2.31
released **2026-04-01**, including:
 - new revision without significant changes



## v 3.2.30
released **2026-03-17**, including:
 - new revision without significant changes



## v 3.2.29
released **2026-03-16**, including:
 - new revision without significant changes



## v 3.2.28
released **2026-03-16**, including:
 - new revision without significant changes



## v 3.2.27
released **2026-03-16**, including:
 - new revision without significant changes



## v 3.2.26
released **2026-03-12**, including:
 - new revision without significant changes



## v 3.2.25
released **2026-03-11**, including:
 - new revision without significant changes



## v 3.2.24
released **2026-03-05**, including:
 - new revision without significant changes



## v 3.2.23
released **2025-11-21**, including:
 - new revision without significant changes



## v 3.2.22
released **2025-11-04**, including:
 - new revision without significant changes



## v 3.2.21
released **2025-10-30**, including:
 - new revision without significant changes



## v 3.2.20
released **2025-10-29**, including:
 - new revision without significant changes



## v 3.2.19
released **2025-08-05**, including:
 - new revision without significant changes



## v 3.2.18
released **2025-07-16**, including:
 - new revision without significant changes



## v 3.2.17
released **2025-07-04**, including:
 - new revision without significant changes



## v 3.2.16
released **2025-07-03**, including:
 - new revision without significant changes



## v 3.2.15
released **2025-06-05**, including:
 - new revision without significant changes



## v 3.2.14
released **2025-05-29**, including:
 - new revision without significant changes



## v 3.2.13
released **2025-05-29**, including:
 - new revision without significant changes



## v 3.2.12
released **2025-05-27**, including:
 - new revision without significant changes



## v 3.2.11
released **2025-05-20**, including:
 - new revision without significant changes



## v 3.2.10
released **2025-05-15**, including:
 - new revision without significant changes



## v 3.2.9
released **2025-05-01**, including:
 - new revision without significant changes



## v 3.2.8
released **2025-04-30**, including:
 - new revision without significant changes



## v 3.2.7
released **2025-04-30**, including:
 - new revision without significant changes



## v 3.2.6
released **2025-04-29**, including:
 - new revision without significant changes



## v 3.2.5
released **2025-04-27**, including:
 - new revision without significant changes



## v 3.2.4
released **2025-04-27**, including:
 - new revision without significant changes



## v 3.2.3
released **2025-04-25**, including:
 - new revision without significant changes



## v 3.2.2
released **2025-04-23**, including:
 - new revision without significant changes



## v 3.2.1
released **2025-03-27**, including:
 - new revision without significant changes



## v 3.2.0
released **2025-03-26**, including:
 - new feature: integrated big update of common-components



## v 3.1.61
released **2024-11-05**, including:
 - new revision without significant changes



## v 3.1.60
released **2024-11-05**, including:
 - new revision without significant changes



## v 3.1.59
released **2024-11-03**, including:
 - new revision without significant changes



## v 3.1.58
released **2024-10-23**, including:
 - new revision without significant changes



## v 3.1.57
released **2024-10-15**, including:
 - new revision without significant changes



## v 3.1.56
released **2024-10-07**, including:
 - new revision without significant changes



## v 3.1.55
released **2024-10-06**, including:
 - new revision without significant changes



## v 3.1.54
released **2024-09-27**, including:
 - new revision without significant changes



## v 3.1.53
released **2024-09-27**, including:
 - new revision without significant changes



## v 3.1.52
released **2024-09-26**, including:
 - new revision without significant changes



## v 3.1.51
released **2024-09-21**, including:
 - new revision without significant changes



## v 3.1.50
released **2024-09-21**, including:
 - new revision without significant changes



## v 3.1.49
released **2024-09-21**, including:
 - new revision without significant changes



## v 3.1.48
released **2024-09-20**, including:
 - new revision without significant changes



## v 3.1.47
released **2024-09-18**, including:
 - new revision without significant changes



## v 3.1.46
released **2024-09-18**, including:
 - new revision without significant changes



## v 3.1.45
released **2024-09-14**, including:
 - new revision without significant changes



## v 3.1.44
released **2024-07-24**, including:
 - new revision without significant changes



## v 3.1.43
released **2024-07-24**, including:
 - new revision without significant changes



## v 3.1.42
released **2024-07-24**, including:
 - new revision without significant changes



## v 3.1.41
released **2024-07-24**, including:
 - new revision without significant changes



## v 3.1.40
released **2024-07-23**, including:
 - new revision without significant changes



## v 3.1.39
released **2024-07-10**, including:
 - new revision without significant changes



## v 3.1.38
released **2024-07-10**, including:
 - new revision without significant changes



## v 3.1.37
released **2024-07-08**, including:
 - new revision without significant changes



## v 3.1.36
released **2024-07-06**, including:
 - new revision without significant changes



## v 3.1.35
released **2024-07-06**, including:
 - new revision without significant changes



## v 3.1.34
released **2024-07-06**, including:
 - new revision without significant changes



## v 3.1.33
released **2024-07-06**, including:
 - new revision without significant changes



## v 3.1.32
released **2024-06-11**, including:
 - new revision without significant changes



## v 3.1.31
released **2024-06-10**, including:
 - new revision without significant changes



## v 3.1.30
released **2024-06-03**, including:
 - new revision without significant changes



## v 3.1.29
released **2024-06-03**, including:
 - new revision without significant changes



## v 3.1.28
released **2024-05-13**, including:
 - new revision without significant changes



## v 3.1.27
released **2024-05-01**, including:
 - new revision without significant changes



## v 3.1.26
released **2024-04-29**, including:
 - new revision without significant changes



## v 3.1.25
released **2024-04-26**, including:
 - new revision without significant changes



## v 3.1.24
released **2024-04-24**, including:
 - new revision without significant changes



## v 3.1.23
released **2024-04-23**, including:
 - new revision without significant changes



## v 3.1.22
released **2024-04-22**, including:
 - new revision without significant changes



## v 3.1.21
released **2024-04-22**, including:
 - new revision without significant changes



## v 3.1.20
released **2024-04-22**, including:
 - new revision without significant changes



## v 3.1.19
released **2024-04-21**, including:
 - new revision without significant changes



## v 3.1.18
released **2024-04-21**, including:
 - new revision without significant changes



## v 3.1.17
released **2024-04-21**, including:
 - new revision without significant changes



## v 3.1.16
released **2024-04-21**, including:
 - new revision without significant changes



## v 3.1.15
released **2024-04-20**, including:
 - new revision without significant changes



## v 3.1.14
released **2024-04-20**, including:
 - new revision without significant changes



## v 3.1.13
released **2024-04-19**, including:
 - new revision without significant changes



## v 3.1.12
released **2024-04-19**, including:
 - new revision without significant changes



## v 3.1.11
released **2024-03-10**, including:
 - new revision without significant changes



## v 3.1.10
released **2023-11-01**, including:
 - new revision without significant changes



## v 3.1.9
released **2023-11-01**, including:
 - new revision without significant changes



## v 3.1.8
released **2023-10-18**, including:
 - new revision without significant changes



## v 3.1.7
released **2023-10-16**, including:
 - new revision without significant changes



## v 3.1.6
released **2023-10-16**, including:
 - new revision without significant changes



## v 3.1.5
released **2023-10-14**, including:
 - new revision without significant changes



## v 3.1.4
released **2023-10-13**, including:
 - new revision without significant changes



## v 3.1.3
released **2023-10-13**, including:
 - new revision without significant changes



## v 3.1.2
released **2023-10-13**, including:
 - new revision without significant changes



## v 3.1.1
released **2023-10-13**, including:
 - reorganized solution structure and added Versioning / change log



## v 3.1.0
 - last version before change log was added



