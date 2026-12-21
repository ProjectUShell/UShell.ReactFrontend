import { checkJson, detectJsonFormat, formatJson } from "../store/jsonFormat";

export type JsonObject = { [key: string]: any };

/** the object in a text, or null when the text is no JSON object */
export function objectOf(text: string): JsonObject | null {
  const check = checkJson(text);
  return check.ok &&
    check.value &&
    typeof check.value == "object" &&
    !Array.isArray(check.value)
    ? (check.value as JsonObject)
    : null;
}

/** a changed object as text in the style of the file */
export function textOf(value: JsonObject, styleOf: string): string {
  return formatJson(value, detectJsonFormat(styleOf));
}

/**
 * The object with one property changed. Keeps the order of the properties; undefined removes
 * the property (optional values that are not set do not appear in the file).
 */
export function withValue(
  obj: JsonObject,
  key: string,
  value: unknown,
): JsonObject {
  const result: JsonObject = { ...obj };
  if (value === undefined) delete result[key];
  else result[key] = value;
  return result;
}

/** '' becomes undefined: empty optional text fields disappear from the file */
export const optional = (text: string): string | undefined =>
  text.trim() == "" ? undefined : text;
