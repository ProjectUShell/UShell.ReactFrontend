import React from "react";
import { Alert } from "ushell-common-components";
import {
  ListField,
  NotByShell,
  NumberField,
  Section,
  SelectField,
  TextField,
} from "../forms/fields";
import IconField from "../forms/IconField";
import JsonField from "../forms/JsonField";
import { workspaceKeys } from "../model/folderIndex";
import { JsonObject, optional, withValue } from "../model/jsonDocument";
import { ModuleEditing } from "./context";
import DynamicMapping from "./DynamicMapping";
import { EntryLink } from "./Links";
import {
  CommandPlace,
  commandKeysOfEvents,
  commandRefs,
  dynamicSources,
  dynamicTargets,
  eventsOf,
  listOf,
  placeOf,
  renameCommand,
  withPlace,
} from "./moduleModel";

const commandTypes = [
  {
    value: "start-usecase",
    label: "Open a use case",
    description: "In a workspace, with values for its parameters.",
  },
  {
    value: "activate-workspace",
    label: "Show a workspace",
    description: "Typical menu entry.",
  },
  {
    value: "switch-scope",
    label: "Switch an application scope",
    description: "For example the selected client.",
  },
  {
    value: "set-runtime-tag",
    label: "Set runtime tags",
    description: "Not evaluated by the shell yet.",
  },
  {
    value: "navigate",
    label: "Navigate",
    description: "The shell only goes to the start page yet.",
  },
];

const placeKinds = [
  { value: "menu", label: "Menu", description: "An entry of the main menu." },
  {
    value: "toolbar",
    label: "Toolbar of a use case",
    description: "A button above the use case, it can use its selection.",
  },
  { value: "topBar", label: "Top bar", description: "An icon top right." },
  {
    value: "none",
    label: "Not shown",
    description:
      "Only started by events of use cases (double click, saved, ...).",
  },
];

/** all properties of a command (CommandDescription) */
const CommandEditor: React.FC<{
  command: JsonObject;
  onChange: (command: JsonObject) => void;
  editing: ModuleEditing;
}> = ({ command: c, onChange, editing }) => {
  const { module, setModule, index, schema, go } = editing;
  const set = (key: string, v: unknown) => onChange(withValue(c, key, v));
  const usecases: JsonObject[] = listOf(module, "usecases");
  const usecaseOptions = usecases.map((u) => ({
    value: u.usecaseKey,
    label: u.title || u.usecaseKey,
    description: u.usecaseKey,
  }));
  const ownWorkspaces: string[] = listOf(module, "workspaces").map(
    (w) => w.workspaceKey,
  );
  const workspaceOptions = [
    ...listOf(module, "workspaces").map((w) => ({
      value: w.workspaceKey,
      label: w.workspaceTitle || w.workspaceKey,
      description: w.workspaceKey,
    })),
    ...workspaceKeys(index)
      .filter((k) => !ownWorkspaces.includes(k))
      .map((k) => ({ value: k, label: k, description: "other module" })),
  ];
  const place: CommandPlace = placeOf(c);
  const folders: string[] = [
    ...new Set(
      listOf(module, "commands")
        .map((x) => placeOf(x))
        .filter((p) => p.kind == "menu")
        .map((p) => (p as any).folder as string)
        .filter((f) => f),
    ),
  ].sort();
  const startedBy: JsonObject[] = usecases.filter((u) =>
    commandRefs(u.unitOfWorkDefaults).includes(c.uniqueCommandKey),
  );
  const target: JsonObject | undefined = usecases.find(
    (u) => u.usecaseKey == c.targetUsecaseKey,
  );
  const sourceUsecase: JsonObject | undefined =
    place.kind == "toolbar"
      ? usecases.find((u) => u.usecaseKey == place.usecaseKey)
      : startedBy[0];
  const eventNames: string[] = startedBy.length
    ? Object.entries(eventsOf(startedBy[0]))
        .filter(([, v]) =>
          commandKeysOfEvents({ e: v }).includes(c.uniqueCommandKey),
        )
        .map(([name]) => name)
    : [];

  const typeOptions =
    c.commandType == "usecase-action"
      ? [
          ...commandTypes,
          {
            value: "usecase-action",
            label: "Action of a use case (old)",
            description: "Not offered for new commands.",
          },
        ]
      : commandTypes;

  return (
    <div className="flex flex-col gap-gap">
      <Section title="Command">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField
            label="Key"
            value={c.uniqueCommandKey}
            onChange={(v) =>
              setModule(renameCommand(module, c.uniqueCommandKey, v))
            }
            required
            monospace
            description="Unique in the portfolio; events of use cases refer to it (they follow a change)."
          />
          <TextField
            label="Label"
            value={c.label}
            onChange={(v) => set("label", v)}
          />
          <SelectField
            label="What it does"
            value={c.commandType ?? null}
            options={typeOptions}
            onChange={(v) => set("commandType", v ?? undefined)}
          />
          <IconField
            label="Icon"
            value={c.iconKey}
            onChange={(v) => set("iconKey", optional(v))}
            placeholder="users"
            description="Name of the icon set (Lucide); older names like fa-users work too."
          />
        </div>
        {startedBy.length > 0 && (
          <p className="m-0 text-sm text-fg-muted">
            Started by events of{" "}
            {startedBy.map((u, i) => (
              <React.Fragment key={u.usecaseKey}>
                {i > 0 && ", "}
                <EntryLink tab="usecases" entryKey={u.usecaseKey} go={go}>
                  {u.title || u.usecaseKey}
                </EntryLink>
              </React.Fragment>
            ))}
            .
          </p>
        )}
      </Section>

      <Section title="Where it is shown">
        <SelectField
          label="Place"
          value={place.kind}
          options={placeKinds}
          onChange={(kind) => {
            if (!kind) return;
            const next: CommandPlace =
              kind == "menu"
                ? { kind: "menu", folder: "" }
                : kind == "toolbar"
                  ? {
                      kind: "toolbar",
                      usecaseKey: usecases[0]?.usecaseKey ?? "",
                    }
                  : ({ kind } as CommandPlace);
            onChange(withPlace(c, next));
          }}
        />
        {place.kind == "menu" && (
          <TextField
            label="Folder"
            value={place.folder}
            onChange={(v) =>
              onChange(withPlace(c, { kind: "menu", folder: v }))
            }
            suggestions={folders}
            placeholder="Top level"
            description={`Folders below each other are separated by \\, for example Master data\\Countries. Empty: top level.`}
          />
        )}
        {place.kind == "toolbar" && (
          <SelectField
            label="Use case"
            value={place.usecaseKey || null}
            options={usecaseOptions}
            onChange={(v) =>
              onChange(withPlace(c, { kind: "toolbar", usecaseKey: v ?? "" }))
            }
          />
        )}
        {place.kind == "topBar" && !c.iconKey && (
          <Alert level="warning">
            The top bar shows only the icon: choose one above.
          </Alert>
        )}
        <ListField
          label="Visible with runtime tags"
          itemLabel="Tag"
          value={c.requiredRuntimeTagsForVisibility}
          onChange={(v) =>
            set("requiredRuntimeTagsForVisibility", v.length ? v : undefined)
          }
          description="Only shown when all these tags are set, for example devmode."
        />
      </Section>

      {c.commandType == "start-usecase" && (
        <Section title="Use case it opens">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <SelectField
              label="Use case"
              value={c.targetUsecaseKey ?? null}
              options={usecaseOptions}
              onChange={(v) => set("targetUsecaseKey", v ?? undefined)}
              placeholder="Choose a use case"
            />
            <SelectField
              label="Workspace"
              value={c.targetWorkspaceKey ?? null}
              options={workspaceOptions}
              onChange={(v) => set("targetWorkspaceKey", v ?? undefined)}
              placeholder="Choose a workspace"
              description="Where the tab opens. A modal workspace opens it as dialog."
            />
          </div>
          {target && (
            <EntryLink tab="usecases" entryKey={target.usecaseKey} go={go}>
              Edit {target.title || target.usecaseKey}
            </EntryLink>
          )}
          <DynamicMapping
            label="Values for the use case"
            value={c.initUnitOfWork}
            onChange={(v) => set("initUnitOfWork", v)}
            sources={dynamicSources(
              sourceUsecase,
              eventNames.length == 1 ? eventNames[0] : undefined,
              schema.fieldsOf,
            )}
            targets={dynamicTargets(target, schema.fieldsOf)}
            description={
              sourceUsecase
                ? `Taken from ${sourceUsecase.title || sourceUsecase.usecaseKey} when it runs.`
                : "From a toolbar or an event the command can take the selection or the record."
            }
          />
        </Section>
      )}

      {c.commandType == "activate-workspace" && (
        <Section title="Workspace it shows">
          <SelectField
            label="Workspace"
            value={c.targetWorkspaceKey ?? null}
            options={workspaceOptions}
            onChange={(v) => set("targetWorkspaceKey", v ?? undefined)}
            placeholder="Choose a workspace"
          />
          {c.targetWorkspaceKey &&
            ownWorkspaces.includes(c.targetWorkspaceKey) && (
              <EntryLink
                tab="workspaces"
                entryKey={c.targetWorkspaceKey}
                go={go}
              >
                Edit the workspace
              </EntryLink>
            )}
        </Section>
      )}

      {c.commandType == "switch-scope" && (
        <Section title="Scope">
          <TextField
            label="Application scope"
            value={c.targetScopeKey}
            onChange={(v) => set("targetScopeKey", optional(v))}
            monospace
          />
          <TextField
            label="Value"
            value={c.targetScopeValue}
            onChange={(v) => set("targetScopeValue", optional(v))}
            monospace
            suggestions={dynamicSources(sourceUsecase).map((s) => s.value)}
            description="A fixed value or a source like unitOfWork://selectedKeys.0."
          />
        </Section>
      )}

      {c.commandType == "set-runtime-tag" && (
        <Section title="Tags" description={<NotByShell />}>
          <ListField
            label="Tags"
            itemLabel="Tag"
            value={c.tagsToSet}
            onChange={(v) => set("tagsToSet", v.length ? v : undefined)}
            description="tag sets, !tag toggles, -tag removes."
          />
        </Section>
      )}

      {c.commandType == "navigate" && (
        <Section title="Target">
          {c.routerLink == null || typeof c.routerLink == "string" ? (
            <TextField
              label="Address"
              value={c.routerLink}
              onChange={(v) => set("routerLink", optional(v))}
              monospace
              placeholder="/depot.Customers"
              description="A page of the shell (/depot.Customers, depot.Customers/12) or another site (https://...), which opens in a new tab."
            />
          ) : (
            <JsonField
              label="Router link"
              value={c.routerLink}
              onChange={(v) => set("routerLink", v)}
              description="An older form (list of path parts as in Angular); the shell joins the parts to a path. A text replaces it."
            />
          )}
        </Section>
      )}

      {c.commandType == "usecase-action" && (
        <Section title="Action">
          <Alert level="info" title="Older kind of command">
            The shell does not run actions of use cases. Toolbars are commands
            with the place "Toolbar of a use case" now; this one stays as it is.
          </Alert>
          <TextField
            label="Action"
            value={c.actionName}
            onChange={(v) => set("actionName", optional(v))}
            monospace
          />
        </Section>
      )}

      <Section
        title="More"
        description={<NotByShell />}
        defaultCollapsed={
          !c.description &&
          !c.semantic &&
          !c.WarningToConfirm &&
          !c.targetWorkspacePath
        }
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField
            label="Description"
            value={c.description}
            onChange={(v) => set("description", optional(v))}
          />
          <SelectField
            label="Emphasis"
            value={c.semantic ?? null}
            options={[
              "primary",
              "secondary",
              "success",
              "info",
              "warning",
              "help",
              "danger",
            ].map((v) => ({ value: v, label: v }))}
            onChange={(v) => set("semantic", v ?? undefined)}
            placeholder="Not set"
          />
          <TextField
            label="Question before running"
            value={c.WarningToConfirm}
            onChange={(v) => set("WarningToConfirm", optional(v))}
          />
          <IconField
            label="Icon when checked"
            value={c.iconKeyChecked}
            onChange={(v) => set("iconKeyChecked", optional(v))}
          />
          <TextField
            label="Checked with runtime tag"
            value={c.checkedRepresentingRuntimeTag}
            onChange={(v) => set("checkedRepresentingRuntimeTag", optional(v))}
          />
          <TextField
            label="After the command"
            value={c.locateAfterCommand}
            onChange={(v) => set("locateAfterCommand", optional(v))}
            suggestions={listOf(module, "commands").map(
              (x) => x.uniqueCommandKey,
            )}
            monospace
          />
          <NumberField
            label="Position"
            value={c.locationPriority}
            onChange={(v) => set("locationPriority", v)}
          />
        </div>
        <ListField
          label="Enabled with runtime tags"
          itemLabel="Tag"
          value={c.requiredRuntimeTagsForAvailability}
          onChange={(v) =>
            set("requiredRuntimeTagsForAvailability", v.length ? v : undefined)
          }
        />
        {c.targetWorkspacePath !== undefined && (
          <TextField
            label="Workspace path (old)"
            value={c.targetWorkspacePath}
            onChange={(v) => set("targetWorkspacePath", optional(v))}
            description="The shell uses the workspace above. Remove this when it says the same."
            monospace
          />
        )}
      </Section>
    </div>
  );
};

export default CommandEditor;

/** a new command for the list */
export const newCommand = (key: string): JsonObject => ({
  uniqueCommandKey: key,
  label: "New command",
  commandType: "activate-workspace",
  menuFolder: "",
});
