import React from "react";
import {
  Alert,
  Button,
  checkParameters,
  FormField,
  Icon,
  ModuleParameter,
  Select,
  StandardModule,
  standardModules,
} from "ushell-common-components";
import { NotByShell, Section, SelectField, TextField } from "../forms/fields";
import IconField from "../forms/IconField";
import JsonField from "../forms/JsonField";
import { JsonObject, optional, withValue } from "../model/jsonDocument";
import { ModuleEditing } from "./context";
import { EntryLink } from "./Links";
import {
  defaultMapping,
  eventsOf,
  listOf,
  moduleOfUsecase,
  placementsOf,
  renameUsecase,
  uniqueKey,
  withPlace,
} from "./moduleModel";
import ParameterField from "./ParameterField";

const OWN = "__own__";

const howLabels: { [how: string]: string } = {
  static: "always there",
  menu: "menu",
  topBar: "top bar",
  toolbar: "toolbar of",
  event: "event of",
};

/** the parameter value of a use case: by the name or an alias that the file uses */
const keyIn = (uow: JsonObject, p: ModuleParameter): string =>
  [p.name, ...(p.aliases ?? [])].find((n) => uow[n] !== undefined) ?? p.name;

/** all of a use case (UsecaseDescription): module, parameters, toolbar, events, where it lands */
const UsecaseEditor: React.FC<{
  usecase: JsonObject;
  onChange: (usecase: JsonObject) => void;
  editing: ModuleEditing;
}> = ({ usecase: u, onChange, editing }) => {
  const { module, setModule, schema, go } = editing;
  const set = (key: string, v: unknown) => onChange(withValue(u, key, v));
  const uow: JsonObject = u.unitOfWorkDefaults ?? {};
  const setUow = (next: JsonObject) => set("unitOfWorkDefaults", next);
  const standard: StandardModule | undefined = moduleOfUsecase(u);
  const usecases: JsonObject[] = listOf(module, "usecases");
  const commands: JsonObject[] = listOf(module, "commands");
  const entity: string | undefined =
    typeof uow.entityName == "string"
      ? uow.entityName
      : typeof uow.rootEntityName == "string"
        ? uow.rootEntityName
        : undefined;
  const context = {
    schema,
    entity,
    commandKeys: commands.map((c) => c.uniqueCommandKey),
    serviceNames: listOf(module, "services").map((s) => s.serviceName),
  };
  const placements = placementsOf(module)[u.usecaseKey] ?? [];
  const staticIn: string[] = [
    ...new Set(
      listOf(module, "staticUsecaseAssignments")
        .filter((a) => a.usecaseKey == u.usecaseKey)
        .map((a) => a.targetWorkspaceKey as string),
    ),
  ];
  const toolbar: JsonObject[] = commands.filter(
    (c) => c.menuOwnerUsecaseKey == u.usecaseKey,
  );
  const events: JsonObject = eventsOf(u);
  const parameterNames: string[] = standard
    ? standard.parameters.flatMap((p) => [p.name, ...(p.aliases ?? [])])
    : [];
  const otherValues: JsonObject = {};
  Object.keys(uow)
    .filter((k) => !parameterNames.includes(k) && k != "events")
    .forEach((k) => (otherValues[k] = uow[k]));
  const layoutSources: JsonObject[] = usecases.filter(
    (x) => x !== u && x.unitOfWorkDefaults?.layoutDescription,
  );

  /** adds a command (to the module) and shows it */
  const addCommand = (command: JsonObject, eventName?: string) => {
    const key: string = uniqueKey(
      command.uniqueCommandKey,
      commands.map((c) => c.uniqueCommandKey),
    );
    let next: JsonObject = {
      ...module,
      commands: [...commands, { ...command, uniqueCommandKey: key }],
    };
    if (eventName) {
      // the event refers to the new command: change the use case in the same step
      next = {
        ...next,
        usecases: listOf(next, "usecases").map((x) =>
          x.usecaseKey == u.usecaseKey ? withEvent(x, eventName, key) : x,
        ),
      };
    }
    setModule(next);
    go("commands", key);
  };
  const withEvent = (
    x: JsonObject,
    eventName: string,
    key: string | undefined,
  ) => {
    const nextEvents: JsonObject = { ...eventsOf(x) };
    if (key) nextEvents[eventName] = key;
    else delete nextEvents[eventName];
    const nextUow: JsonObject = { ...(x.unitOfWorkDefaults ?? {}) };
    if (Object.keys(nextEvents).length) nextUow.events = nextEvents;
    else delete nextUow.events;
    return { ...x, unitOfWorkDefaults: nextUow };
  };
  const prefix: string = String(module.moduleScopingKey || "module");
  const firstWorkspace: string | undefined =
    placements.find((p) => p.workspaceKey)?.workspaceKey ??
    listOf(module, "workspaces")[0]?.workspaceKey;

  const groups: ("Data" | "Display" | "Behavior" | undefined)[] = [
    "Data",
    "Display",
    "Behavior",
    undefined,
  ];
  const problems = standard ? checkParameters(standard.parameters, uow) : [];

  return (
    <div className="flex flex-col gap-gap">
      <Section title="Use case">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TextField
            label="Key"
            value={u.usecaseKey}
            onChange={(v) => setModule(renameUsecase(module, u.usecaseKey, v))}
            required
            monospace
            description="Assignments and commands follow a change."
          />
          <TextField
            label="Title"
            value={u.title}
            onChange={(v) => set("title", v)}
            description="Title of the tab, may contain {placeholders} of the unit of work."
          />
          <IconField
            label="Icon"
            value={u.iconName}
            onChange={(v) => set("iconName", optional(v))}
            placeholder="table"
          />
          <TextField
            label="One tab per"
            value={u.singletonActionkey}
            onChange={(v) => set("singletonActionkey", optional(v))}
            placeholder="{entityName}/{recordKey}"
            monospace
            description="Opening it again with the same resolved key shows the open tab. Empty: same start values and record."
          />
        </div>
        <FormField
          label="Module"
          description={
            standard
              ? standard.description
              : "Own module: a widget of a module bundle. The preview shows a placeholder for it."
          }
        >
          <Select
            searchable
            options={[
              ...standardModules.map((m) => ({
                value: m.widgetClass,
                label: m.title,
                group: m.category,
                icon: <Icon name={m.icon} size={16} />,
              })),
              { value: OWN, label: "Own module (widget class)", group: "Own" },
            ]}
            value={standard ? standard.widgetClass : OWN}
            onChange={(v) => {
              if (v == OWN) set("widgetClass", standard ? "" : u.widgetClass);
              else if (v) set("widgetClass", v);
            }}
          />
        </FormField>
        {!standard && (
          <TextField
            label="Widget class"
            value={u.widgetClass}
            onChange={(v) => set("widgetClass", v)}
            monospace
            description="Name the module bundle registers, or the address of a remote widget."
          />
        )}
        <FormField
          label="Always there in"
          description="Workspaces that show the use case from the start as tab (static assignments). Start values only for one workspace: in the tab Workspaces."
        >
          <Select
            multiple
            searchable
            options={listOf(module, "workspaces").map((w) => ({
              value: w.workspaceKey,
              label: w.workspaceTitle || w.workspaceKey,
              description: w.workspaceKey,
            }))}
            value={staticIn}
            onChange={(keys: string[]) => {
              const assignments: JsonObject[] = listOf(
                module,
                "staticUsecaseAssignments",
              );
              // keep the existing ones (with their start values) and their order
              const kept: JsonObject[] = assignments.filter(
                (a) =>
                  a.usecaseKey != u.usecaseKey ||
                  keys.includes(a.targetWorkspaceKey),
              );
              const added: JsonObject[] = keys
                .filter((k) => !staticIn.includes(k))
                .map((k) => ({
                  usecaseKey: u.usecaseKey,
                  targetWorkspaceKey: k,
                }));
              setModule({
                ...module,
                staticUsecaseAssignments: [...kept, ...added],
              });
            }}
          />
        </FormField>
        {placements.length > 0 ? (
          <div className="text-sm">
            <span className="text-fg-muted">Lands in: </span>
            {placements.map((p, i) => (
              <React.Fragment key={i}>
                {i > 0 && "; "}
                <EntryLink
                  tab="workspaces"
                  entryKey={p.workspaceKey}
                  go={go}
                />{" "}
                <span className="text-fg-muted">
                  ({howLabels[p.how]}
                  {p.fromUsecaseKey ? ` ${p.fromUsecaseKey}` : ""}
                  {p.commandKey ? `, command ${p.commandKey}` : ""})
                </span>
              </React.Fragment>
            ))}
          </div>
        ) : (
          <Alert level="warning" title="Nothing opens this use case yet">
            Put it into a workspace (tab Workspaces) or open it with a command.
            <div className="mt-2">
              <Button
                size="small"
                icon={<Icon name="plus" />}
                onClick={() =>
                  addCommand({
                    uniqueCommandKey: `${prefix}.open-${u.usecaseKey.split(".").pop()}`,
                    label: u.title || u.usecaseKey,
                    commandType: "start-usecase",
                    menuFolder: undefined,
                    targetUsecaseKey: u.usecaseKey,
                    targetWorkspaceKey: firstWorkspace,
                  })
                }
              >
                Menu entry that opens it
              </Button>
            </div>
          </Alert>
        )}
      </Section>

      {standard && (
        <>
          {problems.length > 0 && (
            <Alert level="warning" title="The module needs more">
              <ul className="m-0 ps-4">
                {problems.map((p) => (
                  <li key={p.parameter}>{p.message}</li>
                ))}
              </ul>
            </Alert>
          )}
          {groups.map((group) => {
            const parameters = standard.parameters.filter(
              (p) => p.group == group,
            );
            if (!parameters.length) return null;
            return (
              <Section
                key={group ?? "other"}
                title={group ?? "Further parameters"}
                defaultCollapsed={group == "Behavior"}
              >
                {group == "Display" &&
                  parameters.some((p) => p.type == "layout") &&
                  layoutSources.length > 0 && (
                    <SelectField
                      label="Take the layout of"
                      value={null}
                      options={layoutSources.map((x) => ({
                        value: x.usecaseKey,
                        label: x.title || x.usecaseKey,
                        description: x.unitOfWorkDefaults?.entityName,
                      }))}
                      onChange={(key) => {
                        const from = layoutSources.find(
                          (x) => x.usecaseKey == key,
                        );
                        if (from)
                          setUow({
                            ...uow,
                            layoutDescription: JSON.parse(
                              JSON.stringify(
                                from.unitOfWorkDefaults.layoutDescription,
                              ),
                            ),
                          });
                      }}
                      placeholder="Copy from another use case"
                      description="Copies it; both can differ afterwards."
                    />
                  )}
                {parameters.map((p) => {
                  const key: string = keyIn(uow, p);
                  return (
                    <ParameterField
                      key={p.name}
                      parameter={p}
                      value={uow[key]}
                      values={uow}
                      context={context}
                      onChange={(v) => setUow(withValue(uow, key, v))}
                    />
                  );
                })}
              </Section>
            );
          })}

          {standard.events.length > 0 && (
            <Section
              title="Events"
              description="What happens on a double click, after saving, ...: a command (it can open another use case)."
            >
              {standard.events.map((e) => {
                const target: any = events[e.name];
                const perEntity: boolean =
                  !!target && typeof target == "object";
                return (
                  <div key={e.name} className="flex flex-col gap-2">
                    {perEntity ? (
                      <JsonField
                        label={e.title}
                        value={target}
                        onChange={(v) =>
                          setUow(
                            withValue(
                              uow,
                              "events",
                              withValue(events, e.name, v),
                            ),
                          )
                        }
                        description={`${e.description} One command per entity: { "Entity": "command key" }.`}
                      />
                    ) : (
                      <SelectField
                        label={e.title}
                        value={typeof target == "string" ? target : null}
                        options={commands.map((c) => ({
                          value: c.uniqueCommandKey,
                          label: c.label || c.uniqueCommandKey,
                          description: c.uniqueCommandKey,
                        }))}
                        onChange={(v) =>
                          onChange(withEvent(u, e.name, v ?? undefined))
                        }
                        placeholder="No command"
                        description={`${e.description} Values for the command: ${e.args
                          .map((a) => `commandArgs://${a.name}`)
                          .join(", ")}.`}
                      />
                    )}
                    <div className="flex flex-wrap gap-2">
                      {typeof target == "string" && (
                        <EntryLink tab="commands" entryKey={target} go={go}>
                          Edit the command
                        </EntryLink>
                      )}
                      {!target && (
                        <Button
                          size="small"
                          variant="subtle"
                          icon={<Icon name="plus" />}
                          onClick={() => {
                            const formOfEntity = usecases.find(
                              (x) =>
                                x !== u &&
                                moduleOfUsecase(x)?.widgetClass == "form" &&
                                x.unitOfWorkDefaults?.entityName == entity,
                            );
                            addCommand(
                              {
                                uniqueCommandKey: `${prefix}.${e.name}-${u.usecaseKey.split(".").pop()}`,
                                label: e.title,
                                commandType: "start-usecase",
                                menuFolder: "",
                                targetUsecaseKey: formOfEntity?.usecaseKey,
                                targetWorkspaceKey: firstWorkspace,
                                initUnitOfWork: {
                                  mapDynamic: defaultMapping(
                                    e.args,
                                    formOfEntity,
                                  ),
                                },
                              },
                              e.name,
                            );
                          }}
                        >
                          New command that opens a use case
                        </Button>
                      )}
                      {!target && e.perEntity && (
                        <Button
                          size="small"
                          variant="subtle"
                          onClick={() =>
                            setUow(
                              withValue(
                                uow,
                                "events",
                                withValue(events, e.name, {
                                  [entity ?? "Entity"]: "",
                                }),
                              ),
                            )
                          }
                        >
                          One command per entity
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </Section>
          )}
        </>
      )}

      <Section
        title="Toolbar"
        description="Buttons above the use case: commands placed in its toolbar. They can use its selection (unitOfWork://selectedKeys.0)."
      >
        {toolbar.length ? (
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {toolbar.map((c) => (
              <li
                key={c.uniqueCommandKey}
                className="flex items-center gap-2 text-sm"
              >
                <span>{c.label || c.uniqueCommandKey}</span>
                <EntryLink
                  tab="commands"
                  entryKey={c.uniqueCommandKey}
                  go={go}
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-sm text-fg-muted">No buttons.</p>
        )}
        <div>
          <Button
            size="small"
            variant="subtle"
            icon={<Icon name="plus" />}
            onClick={() =>
              addCommand(
                withPlace(
                  {
                    uniqueCommandKey: `${prefix}.${u.usecaseKey.split(".").pop()}-action`,
                    label: "New button",
                    commandType: "start-usecase",
                    targetWorkspaceKey: firstWorkspace,
                    initUnitOfWork: {
                      mapDynamic: [
                        {
                          use: "unitOfWork://selectedKeys.0",
                          for: "recordKey",
                        },
                      ],
                    },
                  },
                  { kind: "toolbar", usecaseKey: u.usecaseKey },
                ),
              )
            }
          >
            Add button
          </Button>
        </div>
      </Section>

      <Section
        title={standard ? "Other start values" : "Start values"}
        description={
          standard
            ? "Values in the unit of work the module has no parameter for (for example mapDynamic)."
            : "The unit of work the widget starts with; its parameters are known to its module only."
        }
        defaultCollapsed={!!standard && !Object.keys(otherValues).length}
      >
        <JsonField
          label={standard ? "Other values" : "Unit of work"}
          value={
            standard
              ? Object.keys(otherValues).length
                ? otherValues
                : undefined
              : u.unitOfWorkDefaults
          }
          onChange={(v) => {
            if (!standard) return set("unitOfWorkDefaults", v ?? {});
            const next: JsonObject = {};
            Object.keys(uow)
              .filter((k) => parameterNames.includes(k) || k == "events")
              .forEach((k) => (next[k] = uow[k]));
            setUow({ ...next, ...((v as JsonObject) ?? {}) });
          }}
          note={standard ? undefined : <NotByShell who="the module" />}
        />
      </Section>
    </div>
  );
};

export default UsecaseEditor;

/** a new use case for the list */
export const newUsecase = (key: string): JsonObject => ({
  usecaseKey: key,
  title: "New use case",
  widgetClass: "table",
  unitOfWorkDefaults: {},
});
