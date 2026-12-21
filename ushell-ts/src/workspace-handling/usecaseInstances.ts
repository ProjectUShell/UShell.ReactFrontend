import { UsecaseState } from "ushell-modulebase";
import { UsecaseDescription } from "ushell-portfoliodescription";
import { ArgumentMapper } from "../portfolio-handling/ArgumentMapper";

/** what the shell remembers about a running use case in addition to the contract */
export interface UsecaseInstanceState extends UsecaseState {
  /** the values the use case was started with (its unit of work changes while working) */
  instanceKey?: string;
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
