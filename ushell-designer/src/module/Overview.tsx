import React from "react";
import { Alert, Button, Icon } from "ushell-common-components";
import { Section, TextField } from "../forms/fields";
import { JsonObject, withValue } from "../model/jsonDocument";
import { ModuleEditing } from "./context";
import { EntryLink } from "./Links";
import { listOf, placementsOf, placeOf } from "./moduleModel";

const howText = (how: string, from?: string): string =>
  ({
    static: "always there",
    menu: "menu",
    topBar: "top bar",
    toolbar: `toolbar of ${from}`,
    event: `event of ${from}`,
  })[how] ?? how;

/** the module itself, where its use cases land and its menu */
const Overview: React.FC<{ editing: ModuleEditing }> = ({ editing }) => {
  const { module, setModule, go } = editing;
  const set = (key: string, v: unknown) => setModule(withValue(module, key, v));
  const usecases: JsonObject[] = listOf(module, "usecases");
  const placements = placementsOf(module);
  const workspaceTitle = (key: string) =>
    listOf(module, "workspaces").find((w) => w.workspaceKey == key)
      ?.workspaceTitle || key;
  const menu: { [folder: string]: JsonObject[] } = {};
  listOf(module, "commands").forEach((c) => {
    const place = placeOf(c);
    const folder: string | null =
      place.kind == "menu"
        ? place.folder.replace(/^root\\?/i, "") || "(top level)"
        : place.kind == "topBar"
          ? "(top bar)"
          : null;
    if (folder !== null) menu[folder] = [...(menu[folder] ?? []), c];
  });
  const unplaced: JsonObject[] = usecases.filter(
    (u) => !placements[u.usecaseKey]?.length,
  );

  return (
    <div className="flex flex-col gap-gap">
      <Section title="Module">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <TextField
            label="Title"
            value={module.moduleTitle}
            onChange={(v) => set("moduleTitle", v)}
          />
          <TextField
            label="Scoping key"
            value={module.moduleScopingKey}
            onChange={(v) => set("moduleScopingKey", v)}
            monospace
            description="Short name, usually the start of all keys (depot.Customers)."
          />
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <TextField
                label="Uid"
                value={module.moduleUid}
                onChange={(v) => set("moduleUid", v)}
                monospace
              />
            </div>
            {!module.moduleUid && (
              // on the line of the input (below the label)
              <Button
                className="mt-6"
                size="small"
                onClick={() =>
                  set("moduleUid", crypto.randomUUID().toUpperCase())
                }
              >
                New uid
              </Button>
            )}
          </div>
        </div>
      </Section>

      <Section
        title="Where the use cases land"
        description="Workspace and what opens them there."
      >
        {unplaced.length > 0 && (
          <Alert
            level="warning"
            title={`${unplaced.length} use cases are never shown`}
          >
            {unplaced.map((u, i) => (
              <React.Fragment key={u.usecaseKey}>
                {i > 0 && ", "}
                <EntryLink tab="usecases" entryKey={u.usecaseKey} go={go}>
                  {u.title || u.usecaseKey}
                </EntryLink>
              </React.Fragment>
            ))}
          </Alert>
        )}
        <div className="overflow-auto">
          <table className="w-full border-collapse text-sm">
            <caption className="sr-only">Where the use cases land</caption>
            <thead>
              <tr className="border-b border-border text-left text-fg-muted">
                <th className="py-1 pe-3 font-medium">Use case</th>
                <th className="py-1 pe-3 font-medium">Module</th>
                <th className="py-1 font-medium">Workspace (by)</th>
              </tr>
            </thead>
            <tbody>
              {usecases.map((u) => (
                <tr
                  key={u.usecaseKey}
                  className="border-b border-border align-top"
                >
                  <td className="py-1 pe-3">
                    <EntryLink tab="usecases" entryKey={u.usecaseKey} go={go}>
                      {u.title || u.usecaseKey}
                    </EntryLink>
                  </td>
                  <td className="py-1 pe-3 font-mono text-xs">
                    {u.widgetClass}
                  </td>
                  <td className="py-1">
                    {(placements[u.usecaseKey] ?? []).map((p, i) => (
                      <div key={i}>
                        {p.workspaceKey ? (
                          <EntryLink
                            tab="workspaces"
                            entryKey={p.workspaceKey}
                            go={go}
                          >
                            {workspaceTitle(p.workspaceKey)}
                          </EntryLink>
                        ) : (
                          <span className="text-fg-muted">no workspace</span>
                        )}{" "}
                        <span className="text-fg-muted">
                          ({howText(p.how, p.fromUsecaseKey)})
                        </span>
                      </div>
                    ))}
                    {!placements[u.usecaseKey]?.length && (
                      <span className="inline-flex items-center gap-1 text-fg-muted">
                        <Icon name="triangle-alert" size={14} /> nowhere
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section
        title="Menu"
        description="Commands placed in the menu or the top bar, by folder."
      >
        {Object.keys(menu).length ? (
          Object.entries(menu)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([folder, commands]) => (
              <div key={folder}>
                <div className="text-sm font-medium">{folder}</div>
                <ul className="m-0 flex list-none flex-col gap-0.5 ps-3">
                  {commands.map((c) => (
                    <li
                      key={c.uniqueCommandKey}
                      className="flex items-center gap-2 text-sm"
                    >
                      {c.iconKey && <Icon name={c.iconKey} size={14} />}
                      <EntryLink
                        tab="commands"
                        entryKey={c.uniqueCommandKey}
                        go={go}
                      >
                        {c.label || c.uniqueCommandKey}
                      </EntryLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))
        ) : (
          <p className="m-0 text-sm text-fg-muted">
            The module adds nothing to the menu.
          </p>
        )}
      </Section>
    </div>
  );
};

export default Overview;
