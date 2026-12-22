import React from "react";
import { Button, Icon, IconButton, Select } from "ushell-common-components";
import { ListField, Section, SelectField, TextField } from "../forms/fields";
import IconField from "../forms/IconField";
import JsonField from "../forms/JsonField";
import { JsonObject, optional, withValue } from "../model/jsonDocument";
import { ModuleEditing } from "./context";
import { EntryLink } from "./Links";
import {
  listOf,
  placementsOf,
  renameWorkspace,
  uniqueKey,
} from "./moduleModel";

const appearances = [
  { value: "default", label: "Page", description: "In the middle, with tabs." },
  { value: "sidebar", label: "Side panel", description: "Next to the page." },
  { value: "modal", label: "Dialog", description: "Use cases open as dialog." },
];

/** a workspace (WorkspaceDescription) with the use cases always in it */
const WorkspaceEditor: React.FC<{
  workspace: JsonObject;
  onChange: (workspace: JsonObject) => void;
  editing: ModuleEditing;
}> = ({ workspace: w, onChange, editing }) => {
  const { module, setModule, go, showInPreview } = editing;
  const set = (key: string, v: unknown) => onChange(withValue(w, key, v));
  const usecases: JsonObject[] = listOf(module, "usecases");
  const assignments: JsonObject[] = listOf(module, "staticUsecaseAssignments");
  const mine: number[] = assignments
    .map((a, i) => (a.targetWorkspaceKey == w.workspaceKey ? i : -1))
    .filter((i) => i >= 0);
  const setAssignments = (next: JsonObject[]) =>
    setModule({ ...module, staticUsecaseAssignments: next });
  const commands: JsonObject[] = listOf(module, "commands");
  const openers: JsonObject[] = commands.filter(
    (c) => c.targetWorkspaceKey == w.workspaceKey,
  );
  const byCommands = Object.entries(placementsOf(module)).flatMap(
    ([usecaseKey, places]) =>
      places
        .filter((p) => p.how != "static" && p.workspaceKey == w.workspaceKey)
        .map((p) => ({ usecaseKey, ...p })),
  );
  const prefix: string = String(module.moduleScopingKey || "module");
  const title = (key: string) =>
    usecases.find((u) => u.usecaseKey == key)?.title || key;

  return (
    <div className="flex flex-col gap-gap">
      <Section title="Workspace">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField
            label="Key"
            value={w.workspaceKey}
            onChange={(v) =>
              setModule(renameWorkspace(module, w.workspaceKey, v))
            }
            required
            monospace
            description="Also the address in the shell. Assignments and commands follow a change."
          />
          <TextField
            label="Title"
            value={w.workspaceTitle}
            onChange={(v) => set("workspaceTitle", v)}
          />
          <IconField
            label="Icon"
            value={w.iconName}
            onChange={(v) => set("iconName", optional(v))}
            placeholder="users"
          />
          <SelectField
            label="Appearance"
            value={w.workspaceAppearance ?? "default"}
            options={appearances}
            onChange={(v) => {
              const next: JsonObject = withValue(
                w,
                "workspaceAppearance",
                v ?? "default",
              );
              // older shells read isSidebar
              onChange(
                w.isSidebar !== undefined || v == "sidebar"
                  ? withValue(next, "isSidebar", v == "sidebar")
                  : next,
              );
            }}
          />
        </div>
        <ListField
          label="Needs application scopes"
          itemLabel="Scope"
          value={w.requiredApplicationScopes}
          onChange={(v) =>
            set("requiredApplicationScopes", v.length ? v : undefined)
          }
          description="Only available when these scopes have a value (for example a chosen client)."
        />
        {showInPreview && (
          <div>
            <Button
              size="small"
              variant="secondary"
              icon={<Icon name="eye" />}
              onClick={() => showInPreview(w.workspaceKey)}
            >
              Show in the preview
            </Button>
          </div>
        )}
      </Section>

      <Section
        title="Always there"
        description="Use cases the workspace shows from the start, each as tab (static assignments)."
      >
        {mine.map((i, n) => {
          const a: JsonObject = assignments[i];
          const setA = (key: string, v: unknown) =>
            setAssignments(
              assignments.map((x, j) => (j == i ? withValue(x, key, v) : x)),
            );
          return (
            <div
              key={i}
              className="flex flex-col gap-2 rounded-control border border-border p-2"
            >
              <div className="flex items-center gap-2">
                <Select
                  aria-label={`Use case ${n + 1}`}
                  searchable
                  className="min-w-0 flex-1"
                  options={usecases.map((u) => ({
                    value: u.usecaseKey,
                    label: u.title || u.usecaseKey,
                    description: u.usecaseKey,
                  }))}
                  value={a.usecaseKey ?? null}
                  onChange={(v) => setA("usecaseKey", v ?? "")}
                />
                {a.usecaseKey && (
                  <EntryLink tab="usecases" entryKey={a.usecaseKey} go={go}>
                    Edit
                  </EntryLink>
                )}
                <IconButton
                  label={`Move ${title(a.usecaseKey)} up`}
                  icon={<Icon name="arrow-up" />}
                  disabled={n == 0}
                  onClick={() => {
                    const next = [...assignments];
                    const j: number = mine[n - 1];
                    [next[i], next[j]] = [next[j], next[i]];
                    setAssignments(next);
                  }}
                />
                <IconButton
                  label={`Remove ${title(a.usecaseKey)}`}
                  icon={<Icon name="x" />}
                  onClick={() =>
                    setAssignments(assignments.filter((_, j) => j != i))
                  }
                />
              </div>
              <JsonField
                label={`Start values of ${title(a.usecaseKey)}`}
                rows={1}
                value={a.initUnitOfWork}
                onChange={(v) => setA("initUnitOfWork", v)}
                description="Added to the start values of the use case, only here."
              />
            </div>
          );
        })}
        <div>
          <Button
            size="small"
            variant="subtle"
            icon={<Icon name="plus" />}
            disabled={!usecases.length}
            onClick={() =>
              setAssignments([
                ...assignments,
                {
                  usecaseKey:
                    usecases.find(
                      (u) =>
                        !mine.some(
                          (i) => assignments[i].usecaseKey == u.usecaseKey,
                        ),
                    )?.usecaseKey ?? "",
                  targetWorkspaceKey: w.workspaceKey,
                },
              ])
            }
          >
            Add use case
          </Button>
        </div>
      </Section>

      <Section title="Opened by">
        {byCommands.length > 0 && (
          <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm">
            {byCommands.map((p, i) => (
              <li key={i}>
                <EntryLink tab="usecases" entryKey={p.usecaseKey} go={go}>
                  {title(p.usecaseKey)}
                </EntryLink>{" "}
                <span className="text-fg-muted">by</span>{" "}
                <EntryLink tab="commands" entryKey={p.commandKey!} go={go} />
              </li>
            ))}
          </ul>
        )}
        {openers.filter((c) => c.commandType == "activate-workspace").length ? (
          <p className="m-0 text-sm">
            Menu entries:{" "}
            {openers
              .filter((c) => c.commandType == "activate-workspace")
              .map((c, i) => (
                <React.Fragment key={c.uniqueCommandKey}>
                  {i > 0 && ", "}
                  <EntryLink
                    tab="commands"
                    entryKey={c.uniqueCommandKey}
                    go={go}
                  >
                    {c.label || c.uniqueCommandKey}
                  </EntryLink>
                </React.Fragment>
              ))}
          </p>
        ) : (
          <div className="flex flex-col items-start gap-2">
            <p className="m-0 text-sm text-fg-muted">No menu entry shows it.</p>
            <Button
              size="small"
              variant="subtle"
              icon={<Icon name="plus" />}
              onClick={() => {
                const key: string = uniqueKey(
                  `${prefix}.show-${String(w.workspaceKey).split(".").pop()}`,
                  commands.map((c) => c.uniqueCommandKey),
                );
                setModule({
                  ...module,
                  commands: [
                    ...commands,
                    {
                      uniqueCommandKey: key,
                      label: w.workspaceTitle || w.workspaceKey,
                      commandType: "activate-workspace",
                      targetWorkspaceKey: w.workspaceKey,
                      iconKey: w.iconName,
                    },
                  ],
                });
                go("commands", key);
              }}
            >
              Add menu entry
            </Button>
          </div>
        )}
      </Section>
    </div>
  );
};

export default WorkspaceEditor;

export const newWorkspace = (key: string): JsonObject => ({
  workspaceKey: key,
  workspaceTitle: "New workspace",
  workspaceAppearance: "default",
});
