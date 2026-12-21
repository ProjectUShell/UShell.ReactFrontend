import { FileKind } from "./DesignerStore";
import { FolderIndex } from "../model/folderIndex";
import { JsonObject } from "../model/jsonDocument";
import { relativeUrl } from "../model/paths";

/*
 * Starting templates for new files. The first template of a kind is the plain one. A template may ask
 * for the name of an entity (records, master data).
 */

export interface StartValues {
  /** name the user entered (title) */
  name: string;
  /** path of the new file */
  path: string;
  /** entity, for templates that ask for one */
  entity: string;
  index: FolderIndex;
}

export interface FileTemplate {
  id: string;
  label: string;
  description: string;
  needsEntity?: boolean;
  build: (v: StartValues) => JsonObject;
}

const slug = (name: string): string =>
  name
    .trim()
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();

/** short key of a module ("Sales Orders" -> "sales-orders") */
const scopingKeyOf = (name: string): string => slug(name) || "module";
const entityOf = (v: StartValues): string =>
  v.entity.trim().replace(/[^A-Za-z0-9_]/g, "") || "Record";

const emptyModule = (v: StartValues): JsonObject => ({
  moduleUid: crypto.randomUUID().toUpperCase(),
  moduleTitle: v.name.trim(),
  moduleScopingKey: scopingKeyOf(v.name),
  datastores: [],
  services: [],
  workspaces: [],
  usecases: [],
  staticUsecaseAssignments: [],
  commands: [],
});

/** a workspace with a menu entry and a data store, the frame of the other module templates */
function moduleFrame(v: StartValues, icon: string): JsonObject {
  const k: string = scopingKeyOf(v.name);
  return {
    ...emptyModule(v),
    datastores: [
      {
        key: `${k}.store`,
        providerClass: "fuse",
        providerArguments: { url: "api/v1/store/", routePattern: "route" },
      },
    ],
    workspaces: [
      {
        workspaceKey: `${k}.Main`,
        workspaceTitle: v.name.trim(),
        iconName: icon,
        workspaceAppearance: "default",
      },
    ],
    commands: [
      {
        uniqueCommandKey: `${k}.show-main`,
        label: v.name.trim(),
        commandType: "activate-workspace",
        targetWorkspaceKey: `${k}.Main`,
        iconKey: icon,
      },
    ],
  };
}

export const fileTemplates: { [kind in FileKind]?: FileTemplate[] } = {
  module: [
    {
      id: "empty",
      label: "Empty",
      description: "Only the module itself.",
      build: emptyModule,
    },
    {
      id: "records",
      label: "Records of one entity",
      description:
        'A workspace with a table; a double click opens the record in a form as new tab, "New" too.',
      needsEntity: true,
      build: (v) => {
        const k: string = scopingKeyOf(v.name);
        const e: string = entityOf(v);
        const m: JsonObject = moduleFrame(v, "table");
        return {
          ...m,
          usecases: [
            {
              usecaseKey: `${k}.${e}Table`,
              title: v.name.trim(),
              iconName: "table",
              widgetClass: "table",
              unitOfWorkDefaults: {
                entityName: e,
                events: {
                  recordOpened: `${k}.open-${slug(e)}`,
                  newRecord: `${k}.new-${slug(e)}`,
                },
              },
            },
            {
              usecaseKey: `${k}.${e}Form`,
              title: `${e} {recordLabel}`,
              iconName: "file-text",
              widgetClass: "form",
              singletonActionkey: "{entityName}/{recordKey}",
              unitOfWorkDefaults: { entityName: e },
            },
          ],
          staticUsecaseAssignments: [
            { usecaseKey: `${k}.${e}Table`, targetWorkspaceKey: `${k}.Main` },
          ],
          commands: [
            ...m.commands,
            {
              uniqueCommandKey: `${k}.open-${slug(e)}`,
              label: `Open ${e}`,
              commandType: "start-usecase",
              menuFolder: "",
              targetWorkspaceKey: `${k}.Main`,
              targetUsecaseKey: `${k}.${e}Form`,
              initUnitOfWork: {
                mapDynamic: [
                  { use: "commandArgs://key", for: "recordKey" },
                  { use: "commandArgs://label", for: "recordLabel" },
                ],
              },
            },
            {
              uniqueCommandKey: `${k}.new-${slug(e)}`,
              label: `New ${e}`,
              commandType: "start-usecase",
              menuFolder: "",
              targetWorkspaceKey: `${k}.Main`,
              targetUsecaseKey: `${k}.${e}Form`,
              initUnitOfWork: {
                mapDynamic: [
                  { use: "commandArgs://values", for: "defaultValues" },
                ],
              },
            },
          ],
        };
      },
    },
    {
      id: "guifad",
      label: "Master data (GuiFAD)",
      description:
        "A workspace with search list, details and related records of an entity on one page.",
      needsEntity: true,
      build: (v) => {
        const k: string = scopingKeyOf(v.name);
        const e: string = entityOf(v);
        const m: JsonObject = moduleFrame(v, "database");
        return {
          ...m,
          usecases: [
            {
              usecaseKey: `${k}.${e}`,
              title: v.name.trim(),
              iconName: "database",
              widgetClass: "guifad",
              unitOfWorkDefaults: { entityName: e },
            },
          ],
          staticUsecaseAssignments: [
            { usecaseKey: `${k}.${e}`, targetWorkspaceKey: `${k}.Main` },
          ],
        };
      },
    },
  ],
  portfolio: [
    {
      id: "empty",
      label: "Empty",
      description: "Title only; add modules later.",
      build: (v) => ({
        applicationTitle: v.name.trim(),
        ciDescriptionUrl: "",
        landingWorkspaceName: "",
        moduleDescriptionUrls: [],
      }),
    },
    {
      id: "folder",
      label: "With the modules and CI of the folder",
      description:
        "All module descriptions of the folder, the first CI description, its first workspace as start page.",
      build: (v) => {
        const modules: string[] = v.index.files
          .filter((f) => f.kind == "module")
          .map((f) => f.path);
        const ci: string | undefined = v.index.files.find(
          (f) => f.kind == "ci",
        )?.path;
        const firstWorkspace: string =
          modules
            .map((p) => v.index.modules[p]?.workspaces?.[0]?.workspaceKey)
            .find((k) => typeof k == "string") ?? "";
        return {
          applicationTitle: v.name.trim(),
          ciDescriptionUrl: ci ? relativeUrl(v.path, ci) : "",
          landingWorkspaceName: firstWorkspace,
          moduleDescriptionUrls: modules.map((p) => relativeUrl(v.path, p)),
        };
      },
    },
  ],
  ci: [
    {
      id: "classic",
      label: "Classic",
      description: "Menu on the left, business look.",
      build: () => ({
        template: "classic",
        templateOptions: {},
        look: "business",
      }),
    },
    {
      id: "menu-bar",
      label: "Menu bar",
      description: "Menus at the top, minimal look - for few pages.",
      build: () => ({
        template: "menu-bar",
        templateOptions: {},
        look: "minimal",
      }),
    },
    {
      id: "areas",
      label: "Areas",
      description:
        "Areas as tabs at the top, their pages on the left; modern look.",
      build: () => ({ template: "areas", templateOptions: {}, look: "modern" }),
    },
  ],
};

export const templatesOf = (kind: FileKind): FileTemplate[] =>
  fileTemplates[kind] ?? [];
