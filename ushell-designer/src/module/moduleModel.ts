import { findStandardModule, StandardModule } from "ushell-common-components";
import { JsonObject } from "../model/jsonDocument";

/*
 * Plain helpers for module descriptions (ModuleDescription of ushell-portfoliodescription): where a
 * command is shown, where use cases land, renaming keys with everything that refers to them, and
 * proposals for dynamic values. Unknown properties always stay.
 */

export const listOf = (module: JsonObject, key: string): JsonObject[] =>
  Array.isArray(module[key])
    ? module[key].filter((x: any) => x && typeof x == "object")
    : [];

/** menuFolder of commands that the shell shows as icon in the top bar */
export const TOP_BAR_FOLDER = "TopBar";

/** where the shell shows a command (menuFolder and menuOwnerUsecaseKey together) */
export type CommandPlace =
  | { kind: "menu"; folder: string }
  | { kind: "topBar" }
  | { kind: "toolbar"; usecaseKey: string }
  | { kind: "none" };

export function placeOf(command: JsonObject): CommandPlace {
  if (command.menuOwnerUsecaseKey)
    return { kind: "toolbar", usecaseKey: command.menuOwnerUsecaseKey };
  if (command.menuFolder === TOP_BAR_FOLDER) return { kind: "topBar" };
  if (command.menuFolder === "") return { kind: "none" };
  return { kind: "menu", folder: command.menuFolder ?? "" };
}

/** the command shown at that place (a toolbar command is no menu entry: menuFolder '') */
export function withPlace(
  command: JsonObject,
  place: CommandPlace,
): JsonObject {
  const result: JsonObject = { ...command };
  delete result.menuOwnerUsecaseKey;
  switch (place.kind) {
    case "menu":
      result.menuFolder = place.folder;
      break;
    case "topBar":
      result.menuFolder = TOP_BAR_FOLDER;
      break;
    case "toolbar":
      result.menuOwnerUsecaseKey = place.usecaseKey;
      result.menuFolder = "";
      break;
    case "none":
      result.menuFolder = "";
      break;
  }
  return result;
}

/** a key that is not used yet: base, base2, base3, ... */
export function uniqueKey(base: string, existing: string[]): string {
  if (!existing.includes(base)) return base;
  for (let i = 2; ; i++) if (!existing.includes(base + i)) return base + i;
}

/** commands an event of a use case starts: { eventName: commandKey or { entity: commandKey } } */
export function eventsOf(usecase: JsonObject): JsonObject {
  const events: any = usecase.unitOfWorkDefaults?.events;
  return events && typeof events == "object" && !Array.isArray(events)
    ? events
    : {};
}

/** all command keys an event map names */
export const commandKeysOfEvents = (events: JsonObject): string[] =>
  Object.values(events).flatMap((v: any) =>
    typeof v == "string"
      ? [v]
      : v && typeof v == "object"
        ? Object.values(v).filter((x: any) => typeof x == "string")
        : [],
  ) as string[];

/**
 * Command keys a value names at any depth: in `events` maps (also of modules inside modules, like
 * the widgets of a dashboard) and in properties `command` (tiles of a start page).
 */
export function commandRefs(value: any, key?: string): string[] {
  if (typeof value == "string") return key == "command" ? [value] : [];
  if (!value || typeof value != "object") return [];
  if (key == "events" && !Array.isArray(value))
    return commandKeysOfEvents(value);
  return Object.entries(value).flatMap(([k, v]) =>
    commandRefs(v, Array.isArray(value) ? key : k),
  );
}

/** the value with a command key replaced wherever commandRefs finds it */
export function replaceCommandRefs(
  value: any,
  from: string,
  to: string,
  key?: string,
): any {
  if (typeof value == "string")
    return key == "command" && value == from ? to : value;
  if (!value || typeof value != "object") return value;
  if (key == "events" && !Array.isArray(value))
    return replaceInEvents(value, from, to);
  if (Array.isArray(value))
    return value.map((v) => replaceCommandRefs(v, from, to, key));
  const result: any = {};
  Object.entries(value).forEach(
    ([k, v]) => (result[k] = replaceCommandRefs(v, from, to, k)),
  );
  return result;
}

export interface Placement {
  workspaceKey: string;
  how: "static" | "menu" | "topBar" | "toolbar" | "event";
  /** the command that starts it (not for 'static') */
  commandKey?: string;
  /** the use case whose toolbar or event starts it */
  fromUsecaseKey?: string;
}

/** where each use case of the module lands, and by what */
export function placementsOf(module: JsonObject): {
  [usecaseKey: string]: Placement[];
} {
  const result: { [usecaseKey: string]: Placement[] } = {};
  const add = (usecaseKey: string, p: Placement) =>
    (result[usecaseKey] = [...(result[usecaseKey] ?? []), p]);
  listOf(module, "staticUsecaseAssignments").forEach((a) =>
    add(a.usecaseKey ?? "", {
      workspaceKey: a.targetWorkspaceKey ?? "",
      how: "static",
    }),
  );
  const starters: { [commandKey: string]: string[] } = {};
  listOf(module, "usecases").forEach((u) =>
    [...new Set(commandRefs(u.unitOfWorkDefaults))].forEach(
      (k) => (starters[k] = [...(starters[k] ?? []), u.usecaseKey]),
    ),
  );
  listOf(module, "commands")
    .filter((c) => c.commandType == "start-usecase" && c.targetUsecaseKey)
    .forEach((c) => {
      const place: CommandPlace = placeOf(c);
      const base = {
        workspaceKey: c.targetWorkspaceKey ?? "",
        commandKey: c.uniqueCommandKey,
      };
      if (place.kind == "menu")
        add(c.targetUsecaseKey, { ...base, how: "menu" });
      if (place.kind == "topBar")
        add(c.targetUsecaseKey, { ...base, how: "topBar" });
      if (place.kind == "toolbar")
        add(c.targetUsecaseKey, {
          ...base,
          how: "toolbar",
          fromUsecaseKey: place.usecaseKey,
        });
      (starters[c.uniqueCommandKey] ?? []).forEach((from) =>
        add(c.targetUsecaseKey, {
          ...base,
          how: "event",
          fromUsecaseKey: from,
        }),
      );
    });
  return result;
}

/** the use case keys of the module that nothing shows (no assignment, no command) */
export const unplacedUsecases = (module: JsonObject): string[] => {
  const placements = placementsOf(module);
  return listOf(module, "usecases")
    .map((u) => u.usecaseKey)
    .filter((k) => !placements[k]?.length);
};

function replaceInEvents(events: any, from: string, to: string): any {
  if (!events || typeof events != "object") return events;
  const result: any = {};
  Object.entries(events).forEach(([name, target]: [string, any]) => {
    if (target === from) result[name] = to;
    else if (target && typeof target == "object") {
      result[name] = {};
      Object.entries(target).forEach(
        ([entity, key]) => (result[name][entity] = key === from ? to : key),
      );
    } else result[name] = target;
  });
  return result;
}

/** a new use case key, also in assignments, commands (target, toolbar) */
export function renameUsecase(
  module: JsonObject,
  from: string,
  to: string,
): JsonObject {
  if (from == to) return module;
  return {
    ...module,
    usecases: listOf(module, "usecases").map((u) =>
      u.usecaseKey == from ? { ...u, usecaseKey: to } : u,
    ),
    staticUsecaseAssignments: listOf(module, "staticUsecaseAssignments").map(
      (a) => (a.usecaseKey == from ? { ...a, usecaseKey: to } : a),
    ),
    commands: listOf(module, "commands").map((c) => ({
      ...c,
      ...(c.targetUsecaseKey == from ? { targetUsecaseKey: to } : {}),
      ...(c.menuOwnerUsecaseKey == from ? { menuOwnerUsecaseKey: to } : {}),
    })),
  };
}

/** a new workspace key, also in assignments and commands */
export function renameWorkspace(
  module: JsonObject,
  from: string,
  to: string,
): JsonObject {
  if (from == to) return module;
  return {
    ...module,
    workspaces: listOf(module, "workspaces").map((w) =>
      w.workspaceKey == from ? { ...w, workspaceKey: to } : w,
    ),
    staticUsecaseAssignments: listOf(module, "staticUsecaseAssignments").map(
      (a) =>
        a.targetWorkspaceKey == from ? { ...a, targetWorkspaceKey: to } : a,
    ),
    commands: listOf(module, "commands").map((c) =>
      c.targetWorkspaceKey == from ? { ...c, targetWorkspaceKey: to } : c,
    ),
  };
}

/** a new command key, also in the events of use cases and in locateAfterCommand */
export function renameCommand(
  module: JsonObject,
  from: string,
  to: string,
): JsonObject {
  if (from == to) return module;
  return {
    ...module,
    commands: listOf(module, "commands").map((c) => ({
      ...c,
      ...(c.uniqueCommandKey == from ? { uniqueCommandKey: to } : {}),
      ...(c.locateAfterCommand == from ? { locateAfterCommand: to } : {}),
    })),
    usecases: listOf(module, "usecases").map((u) =>
      u.unitOfWorkDefaults
        ? {
            ...u,
            unitOfWorkDefaults: replaceCommandRefs(
              u.unitOfWorkDefaults,
              from,
              to,
            ),
          }
        : u,
    ),
  };
}

/** the standard module of a use case, if it uses one */
export const moduleOfUsecase = (
  usecase: JsonObject | undefined,
): StandardModule | undefined => findStandardModule(usecase?.widgetClass);

/**
 * Proposals for `use` of a dynamic mapping: fixed sources, what the source use case writes to its
 * unit of work, and the arguments of the event that runs the command.
 */
export function dynamicSources(
  source: JsonObject | undefined,
  eventName?: string,
  fieldsOfEntity: (entity: string) => string[] = () => [],
): { value: string; label: string }[] {
  const result: { value: string; label: string }[] = [
    { value: "factory://UUID", label: "A new UUID" },
    { value: "factory://UID64", label: "A new 64 bit id" },
    { value: "factory://now", label: "The time now" },
  ];
  const module = moduleOfUsecase(source);
  if (source) {
    module?.outputs.forEach((o) =>
      result.push({
        value: `unitOfWork://${o.name}`,
        label: `${o.title} (${source.title || source.usecaseKey})`,
      }),
    );
    result.push({
      value: "unitOfWork://selectedKeys.0",
      label: `First selected key (${source.title || source.usecaseKey})`,
    });
    const entity: string | undefined =
      source.unitOfWorkDefaults?.entityName ??
      source.unitOfWorkDefaults?.rootEntityName;
    const events = module?.events ?? [];
    events
      .filter((e) => !eventName || e.name == eventName)
      .forEach((e) =>
        e.args.forEach((a) => {
          result.push({
            value: `commandArgs://${a.name}`,
            label: `${a.description} (event ${e.title})`,
          });
          if (a.name == "record" && entity)
            fieldsOfEntity(entity).forEach((f) =>
              result.push({
                value: `commandArgs://record.${f}`,
                label: `Field ${f} of the record (event ${e.title})`,
              }),
            );
        }),
      );
  }
  const seen = new Set<string>();
  return result.filter((r) => !seen.has(r.value) && !!seen.add(r.value));
}

/** proposals for `for` of a dynamic mapping: the parameters of the target use case */
export function dynamicTargets(
  target: JsonObject | undefined,
  fieldsOfEntity: (entity: string) => string[] = () => [],
): { value: string; label: string }[] {
  const module = moduleOfUsecase(target);
  if (!module) return [];
  const entity: string | undefined =
    target?.unitOfWorkDefaults?.entityName ??
    target?.unitOfWorkDefaults?.rootEntityName;
  const result: { value: string; label: string }[] = [];
  [...module.parameters]
    .sort((a, b) => Number(!!b.perInstance) - Number(!!a.perInstance))
    .forEach((p) => {
      if (p.type == "values" && entity)
        fieldsOfEntity(entity).forEach((f) =>
          result.push({ value: `${p.name}.${f}`, label: `${p.title}: ${f}` }),
        );
      result.push({ value: p.name, label: p.title });
    });
  return result;
}

/** usual pairs of event arguments and parameters of the started use case */
const usualTargets: { [arg: string]: string[] } = {
  key: ["recordKey"],
  label: ["recordLabel", "origin"],
  values: ["defaultValues"],
  filter: ["filter"],
  entityName: ["entityName"],
};

/** values a command started by the event passes to the target use case */
export function defaultMapping(
  eventArgs: { name: string }[],
  target: JsonObject | undefined,
): JsonObject[] {
  const parameters: string[] =
    moduleOfUsecase(target)?.parameters.map((p) => p.name) ?? [];
  const result: JsonObject[] = [];
  eventArgs.forEach((a) => {
    const to: string | undefined = [
      a.name,
      ...(usualTargets[a.name] ?? []),
    ].find((n) => parameters.includes(n) && n != "entityName");
    if (to && !result.some((r) => r.for == to))
      result.push({ use: `commandArgs://${a.name}`, for: to });
  });
  return result;
}
