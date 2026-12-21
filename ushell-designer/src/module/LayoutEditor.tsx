import React from "react";
import {
  Button,
  Card,
  Icon,
  IconButton,
  Select,
  Switch,
  TextInput,
} from "ushell-common-components";
import { ListField, TextField } from "../forms/fields";
import JsonField from "../forms/JsonField";
import { JsonObject, optional, withValue } from "../model/jsonDocument";
import { SchemaLookup } from "./schemas";

const valueFormats = [
  "currency",
  "percent",
  "percentFraction",
  "iban",
  "taxId",
  "vatId",
  "month",
  "time",
  "duration",
  "period",
].map((v) => ({ value: v, label: v }));

/** properties of an entity layout that have own fields here; the others are under "Further settings" */
const entityFields = [
  "entityName",
  "displayLabel",
  "displayLabelPlural",
  "identityLabelPattern",
  "tableFields",
  "fieldLayouts",
];
const fieldFields = ["fieldName", "displayLabel", "valueFormat", "hidden"];

const without = (obj: JsonObject, keys: string[]): JsonObject | undefined => {
  const rest: JsonObject = {};
  Object.keys(obj)
    .filter((k) => !keys.includes(k))
    .forEach((k) => (rest[k] = obj[k]));
  return Object.keys(rest).length ? rest : undefined;
};
const withRest = (
  obj: JsonObject,
  keys: string[],
  rest: unknown,
): JsonObject => {
  const result: JsonObject = {};
  Object.keys(obj)
    .filter((k) => keys.includes(k))
    .forEach((k) => (result[k] = obj[k]));
  return { ...result, ...((rest as JsonObject) ?? {}) };
};

/** the fields of one entity: label, format, hidden; one row each */
const FieldLayouts: React.FC<{
  entity: string;
  value: JsonObject[];
  onChange: (value: JsonObject[]) => void;
  schema: SchemaLookup;
}> = ({ entity, value, onChange, schema }) => {
  const known: string[] = schema.fieldsOf(entity);
  const missing: string[] = known.filter(
    (f) => !value.some((l) => l.fieldName == f),
  );
  const set = (i: number, key: string, v: unknown) =>
    onChange(value.map((l, j) => (j == i ? withValue(l, key, v) : l)));
  return (
    <div
      role="group"
      aria-label={`Fields of ${entity || "the entity"}`}
      className="flex flex-col gap-2"
    >
      <span className="text-sm font-medium">Fields</span>
      {value.map((l, i) => {
        const name: string = l.fieldName || `field ${i + 1}`;
        return (
          <div
            key={i}
            className="flex flex-col gap-1 rounded-control border border-border p-2"
          >
            <div className="flex flex-wrap items-center gap-2">
              <TextInput
                aria-label={`Field ${i + 1}`}
                value={l.fieldName ?? ""}
                onChange={(v) => set(i, "fieldName", v)}
                className="w-44"
                inputClassName="font-mono"
              />
              <TextInput
                aria-label={`Label of ${name}`}
                placeholder="Label"
                value={l.displayLabel ?? ""}
                onChange={(v) => set(i, "displayLabel", v)}
                className="min-w-0 flex-1"
              />
              <Select
                aria-label={`Format of ${name}`}
                options={valueFormats}
                value={l.valueFormat ?? null}
                placeholder="Format: by type"
                clearable
                onChange={(v) => set(i, "valueFormat", v ?? undefined)}
                className="w-44"
              />
              <Switch
                label="Hidden"
                checked={!!l.hidden}
                onChange={(c) => set(i, "hidden", c ? true : undefined)}
              />
              <IconButton
                label={`Remove ${name}`}
                icon={<Icon name="x" />}
                onClick={() => onChange(value.filter((_, j) => j != i))}
              />
            </div>
            <JsonField
              label={`Further settings of ${name}`}
              rows={1}
              value={without(l, fieldFields)}
              onChange={(rest) =>
                onChange(
                  value.map((x, j) =>
                    j == i ? withRest(x, fieldFields, rest) : x,
                  ),
                )
              }
              description="For example dropdownMode, numberDecimals, required, currency (FieldLayout)."
            />
          </div>
        );
      })}
      <div className="flex flex-wrap gap-2">
        <Button
          size="small"
          variant="subtle"
          icon={<Icon name="plus" />}
          onClick={() =>
            onChange([...value, { fieldName: "", displayLabel: "" }])
          }
        >
          Add field
        </Button>
        {missing.length > 0 && (
          <Button
            size="small"
            variant="subtle"
            icon={<Icon name="list-checks" />}
            onClick={() =>
              onChange([
                ...value,
                ...missing.map((f) => ({ fieldName: f, displayLabel: f })),
              ])
            }
          >
            Add the {missing.length} other fields of the schema
          </Button>
        )}
      </div>
    </div>
  );
};

/**
 * A layout description (LayoutDescriptionRoot): one entry per entity with labels, the columns of
 * tables and the fields of forms. Unknown properties stay ("Further settings").
 */
const LayoutEditor: React.FC<{
  label: string;
  value: JsonObject | undefined;
  onChange: (value: JsonObject | undefined) => void;
  schema: SchemaLookup;
  /** entity of the use case, the first entry gets it */
  entity?: string;
  description?: React.ReactNode;
}> = ({ label, value, onChange, schema, entity, description }) => {
  const layouts: JsonObject[] = Array.isArray(value?.entityLayouts)
    ? value!.entityLayouts
    : [];
  const setLayouts = (next: JsonObject[]) =>
    onChange(
      next.length || (value && Object.keys(value).length > 1)
        ? { ...(value ?? {}), entityLayouts: next }
        : undefined,
    );
  const set = (i: number, key: string, v: unknown) =>
    setLayouts(layouts.map((l, j) => (j == i ? withValue(l, key, v) : l)));
  return (
    <section aria-label={label} className="flex flex-col gap-2">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {description && (
          <div className="text-xs text-fg-muted">{description}</div>
        )}
      </div>
      {layouts.map((l, i) => (
        <Card
          key={i}
          title={l.entityName || "(no entity)"}
          headingLevel={4}
          collapsible
          defaultCollapsed={layouts.length > 1}
          actions={
            <IconButton
              label={`Remove the layout of ${l.entityName || "the entity"}`}
              icon={<Icon name="trash-2" />}
              onClick={() => setLayouts(layouts.filter((_, j) => j != i))}
            />
          }
        >
          <div className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <TextField
                label="Entity"
                value={l.entityName}
                onChange={(v) => set(i, "entityName", v)}
                suggestions={schema.entityNames}
                monospace
              />
              <TextField
                label="Record label"
                value={l.identityLabelPattern}
                onChange={(v) => set(i, "identityLabelPattern", optional(v))}
                placeholder="{FirstName} {LastName}"
                description="Names one record, for example in tab titles."
              />
              <TextField
                label="Name"
                value={l.displayLabel}
                onChange={(v) => set(i, "displayLabel", optional(v))}
                placeholder="Customer"
              />
              <TextField
                label="Name in plural"
                value={l.displayLabelPlural}
                onChange={(v) => set(i, "displayLabelPlural", optional(v))}
                placeholder="Customers"
              />
            </div>
            <ListField
              label="Columns of tables"
              itemLabel="Column"
              value={l.tableFields}
              onChange={(v) => set(i, "tableFields", v.length ? v : undefined)}
              suggestions={schema.fieldsOf(l.entityName)}
              description="In this order. Empty: all fields that are not hidden."
            />
            <FieldLayouts
              entity={l.entityName}
              value={Array.isArray(l.fieldLayouts) ? l.fieldLayouts : []}
              onChange={(v) => set(i, "fieldLayouts", v)}
              schema={schema}
            />
            <JsonField
              label="Further settings"
              rows={2}
              value={without(l, entityFields)}
              onChange={(rest) =>
                setLayouts(
                  layouts.map((x, j) =>
                    j == i ? withRest(x, entityFields, rest) : x,
                  ),
                )
              }
              description="For example partitions (sections of the form), embeddedRelations, isBlEntrypoint (EntityLayout)."
            />
          </div>
        </Card>
      ))}
      <div>
        <Button
          size="small"
          variant="subtle"
          icon={<Icon name="plus" />}
          onClick={() =>
            setLayouts([
              ...layouts,
              {
                entityName: layouts.some((l) => l.entityName == entity)
                  ? ""
                  : (entity ?? ""),
                fieldLayouts: [],
              },
            ])
          }
        >
          Add entity layout
        </Button>
      </div>
    </section>
  );
};

export default LayoutEditor;
