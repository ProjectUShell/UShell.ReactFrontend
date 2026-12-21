import React from "react";
import {
  Alert,
  Button,
  Card,
  Icon,
  IconButton,
} from "ushell-common-components";
import { NotByShell, Section, SelectField, TextField } from "../forms/fields";
import JsonField from "../forms/JsonField";
import { JsonObject, optional, withValue } from "../model/jsonDocument";
import { ModuleEditing } from "./context";
import { listOf } from "./moduleModel";

/** properties with own fields; the others are under "Further arguments" */
const storeArguments = [
  "url",
  "routePattern",
  "entitySchemaUrl",
  "tokenSourceUid",
  "getSchemaMethod",
];
const serviceArguments = ["url"];

const rest = (obj: JsonObject | undefined, keys: string[]) => {
  const result: JsonObject = {};
  Object.keys(obj ?? {})
    .filter((k) => !keys.includes(k))
    .forEach((k) => (result[k] = obj![k]));
  return Object.keys(result).length ? result : undefined;
};
const merged = (
  obj: JsonObject | undefined,
  keys: string[],
  other: unknown,
) => {
  const result: JsonObject = {};
  Object.keys(obj ?? {})
    .filter((k) => keys.includes(k))
    .forEach((k) => (result[k] = obj![k]));
  return { ...result, ...((other as JsonObject) ?? {}) };
};

/** a list of cards with add and remove */
function Entries({
  title,
  items,
  onChange,
  nameOf,
  newItem,
  render,
  description,
}: {
  title: string;
  items: JsonObject[];
  onChange: (items: JsonObject[]) => void;
  nameOf: (item: JsonObject) => string;
  newItem: () => JsonObject;
  render: (
    item: JsonObject,
    set: (key: string, v: unknown) => void,
    replace: (item: JsonObject) => void,
  ) => React.ReactNode;
  description?: React.ReactNode;
}) {
  return (
    <Section title={title} description={description}>
      {items.map((item, i) => (
        <Card
          key={i}
          title={nameOf(item) || "(no name)"}
          headingLevel={4}
          actions={
            <IconButton
              label={`Remove ${nameOf(item) || "entry"}`}
              icon={<Icon name="trash-2" />}
              onClick={() => onChange(items.filter((_, j) => j != i))}
            />
          }
        >
          <div className="flex flex-col gap-4">
            {render(
              item,
              (key, v) =>
                onChange(
                  items.map((x, j) => (j == i ? withValue(x, key, v) : x)),
                ),
              (next) => onChange(items.map((x, j) => (j == i ? next : x))),
            )}
          </div>
        </Card>
      ))}
      <div>
        <Button
          size="small"
          variant="subtle"
          icon={<Icon name="plus" />}
          onClick={() => onChange([...items, newItem()])}
        >
          Add
        </Button>
      </div>
    </Section>
  );
}

/** data stores, data sources, services and where the entities for the proposals come from */
const DataEditor: React.FC<{
  editing: ModuleEditing;
  /** schema file of the folder chosen for this module, null: the preview */
  schemaFile: string | null;
  setSchemaFile: (path: string | null) => void;
  jsonFiles: string[];
}> = ({ editing, schemaFile, setSchemaFile, jsonFiles }) => {
  const { module, setModule, schema } = editing;
  const setList = (key: string) => (items: JsonObject[]) =>
    setModule({ ...module, [key]: items });
  const prefix: string = String(module.moduleScopingKey || "module");

  return (
    <div className="flex flex-col gap-gap">
      <Section
        title="Entities"
        description="For the proposals of entities and fields. Typing other names is always possible."
      >
        {schema.schema ? (
          <p className="m-0 text-sm">
            {schema.entityNames.length} entities from {schema.schema.source}
            {schema.schema.received
              ? ` (${new Date(schema.schema.received).toLocaleString()})`
              : ""}
            :{" "}
            <span className="text-fg-muted">
              {schema.entityNames.join(", ")}
            </span>
          </p>
        ) : (
          <Alert level="info" title="No entities known yet">
            Open a workspace of this module in the preview (or "Show in the
            preview" on a workspace): the shell loads the data stores there and
            tells the designer their entities. Or choose a schema file.
          </Alert>
        )}
        <SelectField
          label="Schema file"
          value={schemaFile}
          options={jsonFiles.map((p) => ({ value: p, label: p }))}
          onChange={setSchemaFile}
          placeholder="None: entities from the preview"
          description="A SchemaRoot as JSON (entities with fields) in the folder. Kept in this browser."
        />
      </Section>

      <Entries
        title="Data stores"
        description="Where records come from. The shell asks each store for its entities."
        items={listOf(module, "datastores")}
        onChange={setList("datastores")}
        nameOf={(s) => s.key}
        newItem={() => ({
          key: `${prefix}.store`,
          providerClass: "fuse",
          providerArguments: { url: "api/v1/store/", routePattern: "route" },
        })}
        render={(s, set) => {
          const args: JsonObject = s.providerArguments ?? {};
          const setArg = (k: string, v: unknown) =>
            set("providerArguments", withValue(args, k, v));
          return (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <TextField
                  label="Key"
                  value={s.key}
                  onChange={(v) => set("key", v)}
                  monospace
                  required
                />
                <SelectField
                  label="Kind"
                  value={s.providerClass ?? null}
                  options={[
                    {
                      value: "fuse",
                      label: "FUSE-fx service",
                      description: "Records from a server.",
                    },
                    {
                      value: "localstore",
                      label: "In the browser",
                      description:
                        "Records in the local storage; schema from a file.",
                    },
                  ]}
                  onChange={(v) => set("providerClass", v ?? undefined)}
                />
              </div>
              {s.providerClass == "localstore" ? (
                <TextField
                  label="Schema"
                  value={args.schema}
                  onChange={(v) => setArg("schema", optional(v))}
                  monospace
                  description="Address of the schema file."
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <TextField
                    label="Address"
                    value={args.url}
                    onChange={(v) => setArg("url", optional(v))}
                    monospace
                    description="Relative to the module."
                  />
                  <TextField
                    label="Route pattern"
                    value={args.routePattern}
                    onChange={(v) => setArg("routePattern", optional(v))}
                    monospace
                    placeholder="route"
                  />
                  <TextField
                    label="Schema address"
                    value={args.entitySchemaUrl}
                    onChange={(v) => setArg("entitySchemaUrl", optional(v))}
                    monospace
                    placeholder="Same as the address"
                  />
                  <TextField
                    label="Token source"
                    value={args.tokenSourceUid}
                    onChange={(v) => setArg("tokenSourceUid", optional(v))}
                    monospace
                    description="Uid of a token source of the portfolio."
                  />
                </div>
              )}
              <JsonField
                label="Further arguments"
                rows={1}
                value={rest(args, [...storeArguments, "schema"])}
                onChange={(v) =>
                  set(
                    "providerArguments",
                    merged(args, [...storeArguments, "schema"], v),
                  )
                }
                description="For example additionalBodyArgs, additionalHeaderArgs (may use mapDynamic)."
              />
            </>
          );
        }}
      />

      <Entries
        title="Data sources"
        description={
          <>
            Single entities with an own provider. <NotByShell />
          </>
        }
        items={listOf(module, "datasources")}
        onChange={setList("datasources")}
        nameOf={(s) => s.datasourceUid || s.entityName}
        newItem={() => ({
          datasourceUid: "",
          providerClass: "",
          entityName: "",
          providerArguments: {},
        })}
        render={(s, set) => (
          <>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <TextField
                label="Uid"
                value={s.datasourceUid}
                onChange={(v) => set("datasourceUid", v)}
                monospace
              />
              <TextField
                label="Provider"
                value={s.providerClass}
                onChange={(v) => set("providerClass", v)}
                monospace
              />
              <TextField
                label="Entity"
                value={s.entityName}
                onChange={(v) => set("entityName", optional(v))}
                suggestions={schema.entityNames}
                monospace
              />
            </div>
            <JsonField
              label="Provider arguments"
              value={s.providerArguments}
              onChange={(v) => set("providerArguments", v ?? {})}
            />
          </>
        )}
      />

      <Entries
        title="Services"
        description="Other server functions, for example files or reports; modules name them."
        items={listOf(module, "services")}
        onChange={setList("services")}
        nameOf={(s) => s.serviceName}
        newItem={() => ({
          serviceName: `${prefix}.service`,
          providerClass: "proxy",
          providerArguments: { url: "" },
        })}
        render={(s, set) => {
          const args: JsonObject = s.providerArguments ?? {};
          return (
            <>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <TextField
                  label="Name"
                  value={s.serviceName}
                  onChange={(v) => set("serviceName", v)}
                  monospace
                  required
                />
                <TextField
                  label="Address"
                  value={args.url}
                  onChange={(v) =>
                    set(
                      "providerArguments",
                      withValue(args, "url", optional(v)),
                    )
                  }
                  monospace
                />
                <TextField
                  label="Provider"
                  value={s.providerClass}
                  onChange={(v) => set("providerClass", v)}
                  monospace
                  placeholder="proxy"
                />
              </div>
              <JsonField
                label="Further arguments"
                rows={1}
                value={rest(args, serviceArguments)}
                onChange={(v) =>
                  set("providerArguments", merged(args, serviceArguments, v))
                }
              />
              {s.serviceUid !== undefined && (
                <TextField
                  label="Uid"
                  value={s.serviceUid}
                  onChange={(v) => set("serviceUid", optional(v))}
                  monospace
                />
              )}
            </>
          );
        }}
      />
    </div>
  );
};

export default DataEditor;
