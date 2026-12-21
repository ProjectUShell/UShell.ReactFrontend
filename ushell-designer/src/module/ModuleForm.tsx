import React, { useEffect, useMemo, useState } from "react";
import { Icon, Tabs } from "ushell-common-components";
import ListEditor from "../forms/ListEditor";
import { FolderIndex } from "../model/folderIndex";
import { JsonObject, objectOf } from "../model/jsonDocument";
import CommandEditor, { newCommand } from "./CommandEditor";
import { ModuleEditing, ModuleTab } from "./context";
import DataEditor from "./DataEditor";
import { listOf, placeOf, uniqueKey } from "./moduleModel";
import Overview from "./Overview";
import { entitiesOf, lookupOf, ModuleSchema, schemaOfModule } from "./schemas";
import UsecaseEditor, { newUsecase } from "./UsecaseEditor";
import WorkspaceEditor, { newWorkspace } from "./WorkspaceEditor";

const schemaFileKey = (path: string) => `ushell-designer-schema-file:${path}`;

const copyOf = (
  item: JsonObject,
  keyName: string,
  keys: string[],
): JsonObject => ({
  ...JSON.parse(JSON.stringify(item)),
  [keyName]: uniqueKey(`${item[keyName]}-copy`, keys),
});

/**
 * All of a module description (ModuleDescription of ushell-portfoliodescription): workspaces, use
 * cases with the parameters of their modules, commands, data. Unknown properties stay.
 */
const ModuleForm: React.FC<{
  path: string;
  value: JsonObject;
  onChange: (value: JsonObject) => void;
  index: FolderIndex;
  /** text of a file of the folder (schema files) */
  readFile: (path: string) => Promise<string>;
  /** changes when the preview sent a schema */
  schemaVersion?: number;
  showInPreview?: (workspaceKey: string) => void;
  /** show a place (from the checks); a new object shows it again */
  goRequest?: { tab: ModuleTab; key?: string; n: number } | null;
}> = ({
  path,
  value: module,
  onChange,
  index,
  readFile,
  schemaVersion,
  showInPreview,
  goRequest,
}) => {
  const [tab, setTab] = useState<ModuleTab>("overview");
  const [selected, setSelected] = useState<{ [tab: string]: string | null }>(
    {},
  );
  const [schemaFile, setSchemaFileState] = useState<string | null>(() =>
    localStorage.getItem(schemaFileKey(path)),
  );
  const [fileSchema, setFileSchema] = useState<ModuleSchema | undefined>();
  const setSchemaFile = (p: string | null) => {
    if (p) localStorage.setItem(schemaFileKey(path), p);
    else localStorage.removeItem(schemaFileKey(path));
    setSchemaFileState(p);
  };
  useEffect(() => {
    let cancelled = false;
    setFileSchema(undefined);
    if (schemaFile)
      readFile(schemaFile)
        .then((text) => {
          if (!cancelled)
            setFileSchema({
              entities: entitiesOf(objectOf(text)),
              source: schemaFile,
            });
        })
        .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [schemaFile, readFile]);
  const storeKeys: string = JSON.stringify(
    listOf(module, "datastores").map((s) => s.key),
  );
  const schema = useMemo(
    () => lookupOf(fileSchema ?? schemaOfModule(module)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fileSchema, storeKeys, schemaVersion],
  );

  const go = (t: ModuleTab, key: string) => {
    setSelected((s) => ({ ...s, [t]: key }));
    setTab(t);
  };
  useEffect(() => {
    if (!goRequest) return;
    if (goRequest.key !== undefined)
      setSelected((s) => ({ ...s, [goRequest.tab]: goRequest.key! }));
    setTab(goRequest.tab);
  }, [goRequest]);
  const editing: ModuleEditing = {
    module,
    setModule: onChange,
    index,
    schema,
    go,
    showInPreview,
  };
  const keysOf = (list: string, key: string) =>
    listOf(module, list).map((x) => x[key]);
  const prefix: string = String(module.moduleScopingKey || "module");
  const select = (t: ModuleTab) => (key: string | null) =>
    setSelected((s) => ({ ...s, [t]: key }));

  return (
    <Tabs
      variant="line"
      value={tab}
      onChange={(id) => setTab(id as ModuleTab)}
      panelClassName="pt-gap"
      items={[
        {
          id: "overview",
          label: "Overview",
          icon: <Icon name="layout-dashboard" size={14} />,
          content: () => <Overview editing={editing} />,
        },
        {
          id: "workspaces",
          label: "Workspaces",
          icon: <Icon name="layout-grid" size={14} />,
          badge: listOf(module, "workspaces").length,
          content: () => (
            <ListEditor
              title="Workspaces"
              itemName="workspace"
              items={listOf(module, "workspaces")}
              onChange={(items) => onChange({ ...module, workspaces: items })}
              keyOf={(w) => w.workspaceKey ?? ""}
              labelOf={(w) => w.workspaceTitle ?? ""}
              iconOf={(w) => w.iconName ?? ""}
              newItem={() =>
                newWorkspace(
                  uniqueKey(
                    `${prefix}.Workspace`,
                    keysOf("workspaces", "workspaceKey"),
                  ),
                )
              }
              copyOf={(w) =>
                copyOf(w, "workspaceKey", keysOf("workspaces", "workspaceKey"))
              }
              selected={selected.workspaces}
              onSelect={select("workspaces")}
              emptyText="Workspaces are the pages of the module; use cases open in them as tabs."
              renderDetail={(w, set) => (
                <WorkspaceEditor
                  workspace={w}
                  onChange={set}
                  editing={editing}
                />
              )}
            />
          ),
        },
        {
          id: "usecases",
          label: "Use cases",
          icon: <Icon name="layers" size={14} />,
          badge: listOf(module, "usecases").length,
          content: () => (
            <ListEditor
              title="Use cases"
              itemName="use case"
              items={listOf(module, "usecases")}
              onChange={(items) => onChange({ ...module, usecases: items })}
              keyOf={(u) => u.usecaseKey ?? ""}
              labelOf={(u) => u.title ?? ""}
              hintOf={(u) => u.widgetClass}
              iconOf={(u) => u.iconName ?? ""}
              newItem={() =>
                newUsecase(
                  uniqueKey(
                    `${prefix}.UseCase`,
                    keysOf("usecases", "usecaseKey"),
                  ),
                )
              }
              copyOf={(u) =>
                copyOf(u, "usecaseKey", keysOf("usecases", "usecaseKey"))
              }
              selected={selected.usecases}
              onSelect={select("usecases")}
              emptyText="A use case is a table, a form, a board, ... or a widget of an own module."
              renderDetail={(u, set) => (
                <UsecaseEditor usecase={u} onChange={set} editing={editing} />
              )}
            />
          ),
        },
        {
          id: "commands",
          label: "Commands",
          icon: <Icon name="zap" size={14} />,
          badge: listOf(module, "commands").length,
          content: () => (
            <ListEditor
              title="Commands"
              itemName="command"
              items={listOf(module, "commands")}
              onChange={(items) => onChange({ ...module, commands: items })}
              keyOf={(c) => c.uniqueCommandKey ?? ""}
              labelOf={(c) => c.label ?? ""}
              hintOf={(c) => {
                const p = placeOf(c);
                return p.kind == "menu"
                  ? `menu${p.folder ? ": " + p.folder : ""}`
                  : p.kind == "toolbar"
                    ? `toolbar of ${p.usecaseKey}`
                    : p.kind == "topBar"
                      ? "top bar"
                      : "not shown";
              }}
              iconOf={(c) => c.iconKey ?? ""}
              newItem={() =>
                newCommand(
                  uniqueKey(
                    `${prefix}.command`,
                    keysOf("commands", "uniqueCommandKey"),
                  ),
                )
              }
              copyOf={(c) =>
                copyOf(
                  c,
                  "uniqueCommandKey",
                  keysOf("commands", "uniqueCommandKey"),
                )
              }
              selected={selected.commands}
              onSelect={select("commands")}
              emptyText="Commands are menu entries, buttons in toolbars and what events of use cases start."
              renderDetail={(c, set) => (
                <CommandEditor command={c} onChange={set} editing={editing} />
              )}
            />
          ),
        },
        {
          id: "data",
          label: "Data",
          icon: <Icon name="database" size={14} />,
          content: () => (
            <DataEditor
              editing={editing}
              schemaFile={schemaFile}
              setSchemaFile={setSchemaFile}
              jsonFiles={index.files
                .filter((f) => f.kind == "json")
                .map((f) => f.path)}
            />
          ),
        },
      ]}
    />
  );
};

export default ModuleForm;
