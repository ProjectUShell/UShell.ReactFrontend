import { UsecaseState } from "ushell-modulebase";
import { UsecaseDescription } from "ushell-portfoliodescription";
import { ArgumentMapper } from "../portfolio-handling/ArgumentMapper";

/** what the shell remembers about a running use case in addition to the contract */
export interface UsecaseInstanceState extends UsecaseState {
  /** the values the use case was started with (its unit of work changes while working) */
  instanceKey?: string;
  /** fingerprints of the declared start values, to notice a changed module description */
  defaultsKey?: { [name: string]: string };
}

function sorted(value: any): any {
  if (Array.isArray(value)) return value.map(sorted);
  if (!value || typeof value != "object") return value;
  const result: any = {};
  Object.keys(value)
    .sort()
    .filter((k) => k != "mapDynamic" && value[k] !== undefined)
    .forEach((k) => (result[k] = sorted(value[k])));
  return result;
}

/** short fingerprint: layouts are large and the state is stored with every change */
function fingerprint(value: any): string {
  const text: string = JSON.stringify(sorted(value ?? null));
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 2654435761);
    b = Math.imul(b ^ text.charCodeAt(i), 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}

export function defaultsKeyOf(declared: any): { [name: string]: string } {
  const result: { [name: string]: string } = {};
  Object.keys(declared ?? {})
    .filter((k) => k != "mapDynamic")
    .forEach((k) => (result[k] = fingerprint(declared[k])));
  return result;
}

/**
 * The state of a use case is stored for the user. When the module description changes afterwards, the new
 * start values have to arrive nevertheless - except those the user or the widget changed meanwhile.
 * `resolve` gives the current start values (only called when something changed).
 */
export function withCurrentDefaults(
  state: UsecaseInstanceState,
  declared: any,
  resolve: () => any,
): UsecaseInstanceState {
  const current = defaultsKeyOf(declared);
  const former = state.defaultsKey;
  const uow: any = state.unitOfWork ?? {};
  const changed: string[] = former
    ? Object.keys({ ...former, ...current }).filter(
        (k) =>
          former[k] !== current[k] &&
          (former[k] === undefined
            ? uow[k] === undefined
            : fingerprint(uow[k]) == former[k]),
      )
    : // stored by a former version: a fixed tab was started with the declared values and would keep
      // the old ones forever; otherwise only what is missing is certain
      Object.keys(current).filter((k) => state.fixed || uow[k] === undefined);
  if (former && sameValue(former, current)) return state;
  const unitOfWork: any = { ...uow };
  if (changed.length > 0) {
    const values: any = resolve();
    changed.forEach((k) => {
      if (current[k] === undefined) delete unitOfWork[k];
      else unitOfWork[k] = values[k];
    });
  }
  return { ...state, unitOfWork, defaultsKey: current };
}

/** text that is the same for the same start values, independent of their order */
export function instanceKeyOf(uowData: any): string {
  return JSON.stringify(sorted(uowData ?? {}));
}

/**
 * Replaces the {path} placeholders; null when a value is missing (then it identifies nothing).
 * "{usecaseKey}" is the key of the use case (one instance only), "{uid}" never resolves (always new).
 */
function resolvePlaceholders(
  pattern: string,
  unitOfWork: any,
  usecaseKey: string,
): string | null {
  let complete = true;
  const text = pattern.replace(/\{([^}]+)\}/g, (_, path: string) => {
    const value: any =
      path == "usecaseKey"
        ? usecaseKey
        : ArgumentMapper.pickValue(unitOfWork, path);
    if (value === undefined || value === null || value === "") complete = false;
    return typeof value == "object" ? JSON.stringify(value) : String(value);
  });
  return complete ? text : null;
}

const sameValue = (a: any, b: any): boolean =>
  JSON.stringify(sorted(a ?? null)) == JSON.stringify(sorted(b ?? null));

/**
 * Is the running use case the one that a command wants to start? Then its tab is shown instead of a
 * second one:
 *  - with `singletonActionkey` (e.g. "{entityName}/{recordKey}"): the resolved keys are the same
 *  - otherwise: it was started with the same values and still shows the same record (a form for a new
 *    record has a `recordKey` after saving, the next "New" needs a form of its own)
 */
export function isSameInstance(
  running: UsecaseInstanceState,
  usecase: UsecaseDescription,
  instanceKey: string,
  unitOfWork: any,
): boolean {
  if (usecase.singletonActionkey) {
    const keyOf = (uow: any) =>
      resolvePlaceholders(usecase.singletonActionkey, uow, usecase.usecaseKey);
    const wanted: string | null = keyOf(unitOfWork);
    return wanted !== null && wanted == keyOf(running.unitOfWork);
  }
  return (
    running.instanceKey === instanceKey &&
    sameValue(running.unitOfWork?.recordKey, unitOfWork?.recordKey)
  );
}
