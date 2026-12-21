import React from "react";
import {
  FormField,
  ModuleParameter,
  Select,
  standardModules,
  TextArea,
} from "ushell-common-components";
import {
  ListField,
  NumberField,
  SelectField,
  SwitchField,
  TextField,
} from "../forms/fields";
import JsonField from "../forms/JsonField";
import { JsonObject } from "../model/jsonDocument";
import LayoutEditor from "./LayoutEditor";
import { SchemaLookup } from "./schemas";

/** what the editor knows besides the value: proposals from the module and the schema */
export interface ParameterContext {
  schema: SchemaLookup;
  /** entity the use case shows (for field proposals) */
  entity?: string;
  commandKeys: string[];
  serviceNames: string[];
}

const shown = (v: unknown): string =>
  v === undefined ? "" : typeof v == "string" ? v : JSON.stringify(v);

/** "Default: 20" for the description */
const defaultNote = (p: ModuleParameter): string | undefined =>
  p.default === undefined ? undefined : `Default: ${shown(p.default)}.`;

/**
 * One parameter of a standard module, with the editor its type asks for. Empty removes the value,
 * then the default of the module counts.
 */
const ParameterField: React.FC<{
  parameter: ModuleParameter;
  value: unknown;
  onChange: (value: unknown) => void;
  context: ParameterContext;
  /** fields of the entity the parameter refers to (fieldOf) */
  values?: JsonObject;
}> = ({ parameter: p, value, onChange, context, values }) => {
  const description = (
    <>
      {p.description} {defaultNote(p)}
      {p.perInstance && " Usually set by the command that opens the tab."}
    </>
  );
  const entityOfField: string | undefined =
    p.fieldOf && typeof values?.[p.fieldOf] == "string"
      ? values[p.fieldOf]
      : context.entity;
  const fields: string[] = context.schema.fieldsOf(entityOfField ?? "");
  const text = (suggestions?: string[], monospace?: boolean) => (
    <TextField
      label={p.title}
      value={
        typeof value == "string"
          ? value
          : value === undefined
            ? ""
            : shown(value)
      }
      onChange={(v) => onChange(v.trim() == "" ? undefined : v)}
      description={description}
      required={p.required}
      suggestions={suggestions}
      monospace={monospace}
      placeholder={typeof p.default == "string" ? p.default : undefined}
    />
  );
  switch (p.type) {
    case "text":
    case "url":
      return text();
    case "entity":
      return text(context.schema.entityNames, true);
    case "field":
      return text(fields, true);
    case "command":
      return text(context.commandKeys, true);
    case "service":
      return text(context.serviceNames, true);
    case "module":
      return (
        <SelectField
          label={p.title}
          value={typeof value == "string" ? value : null}
          options={standardModules.map((m) => ({
            value: m.widgetClass,
            label: m.title,
            description: m.description,
          }))}
          onChange={(v) => onChange(v ?? undefined)}
          description={description}
          placeholder="Choose a module"
        />
      );
    case "number":
      return (
        <NumberField
          label={p.title}
          value={typeof value == "number" ? value : undefined}
          onChange={onChange}
          description={description}
        />
      );
    case "boolean": {
      const checked: boolean =
        typeof value == "boolean" ? value : p.default === true;
      return (
        <SwitchField
          label={p.title}
          checked={checked}
          // the default is not written to the file
          onChange={(c) => onChange(c === (p.default === true) ? undefined : c)}
          description={description}
        />
      );
    }
    case "choice":
      return (
        <SelectField
          label={p.title}
          value={value === undefined ? null : String(value)}
          options={(p.choices ?? []).map((c) => ({
            value: String(c.value),
            label: c.label,
          }))}
          onChange={(v) =>
            onChange(
              v === null
                ? undefined
                : (p.choices ?? []).find((c) => String(c.value) == v)?.value,
            )
          }
          description={description}
          placeholder={
            p.default !== undefined
              ? `Default: ${(p.choices ?? []).find((c) => c.value === p.default)?.label ?? shown(p.default)}`
              : "Not set"
          }
        />
      );
    case "choices":
      return (
        <FormField label={p.title} description={description}>
          <Select
            multiple
            options={(p.choices ?? []).map((c) => ({
              value: c.value,
              label: c.label,
            }))}
            value={Array.isArray(value) ? value : []}
            onChange={(v: any[]) => onChange(v.length ? v : undefined)}
          />
        </FormField>
      );
    case "texts":
    case "fields":
      return (
        <ListField
          label={p.title}
          itemLabel={p.type == "fields" ? "Field" : "Entry"}
          value={Array.isArray(value) ? value.map(String) : []}
          onChange={(v) => onChange(v.length ? v : undefined)}
          suggestions={p.type == "fields" ? fields : undefined}
          description={description}
        />
      );
    case "numbers":
      return (
        <TextField
          label={p.title}
          value={Array.isArray(value) ? value.join(", ") : ""}
          onChange={(v) => {
            const numbers = v
              .split(/[,;\s]+/)
              .filter((x) => x.trim() != "")
              .map(Number)
              .filter((n) => !isNaN(n));
            onChange(numbers.length ? numbers : undefined);
          }}
          description={description}
          placeholder={
            Array.isArray(p.default) ? p.default.join(", ") : "10, 20, 50"
          }
        />
      );
    case "markdown":
      return (
        <FormField label={p.title} description={description}>
          <TextArea
            rows={6}
            value={Array.isArray(value) ? value.join("\n") : shown(value)}
            onChange={(v) => onChange(v.trim() == "" ? undefined : v)}
          />
        </FormField>
      );
    case "layout":
      return (
        <LayoutEditor
          label={p.title}
          value={value as JsonObject | undefined}
          onChange={onChange}
          schema={context.schema}
          entity={context.entity}
          description={description}
        />
      );
    default:
      // filters, sortings, values, items, objects, ...: as JSON with the description
      return (
        <JsonField
          label={p.title}
          value={value}
          onChange={onChange}
          description={description}
          note={
            p.items ? (
              <span className="text-xs text-fg-subtle">
                {p.type == "items" ? "Each entry: " : "Properties: "}
                {p.items.map((i) => i.name).join(", ")}.
              </span>
            ) : undefined
          }
        />
      );
  }
};

export default ParameterField;
