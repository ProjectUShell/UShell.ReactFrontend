import { JsonObject } from "../model/jsonDocument";

/*
 * Entities and fields for the proposals of the module editor. They come from the preview (the shell
 * sends the schema of each data store after loading it, see DesignerPreview.ts of ushell-ts) or from
 * a schema file of the folder (a SchemaRoot as JSON). Typing names is always possible. Schemas from
 * the preview are remembered in this browser, by the key of the data store.
 */

export interface SchemaField {
  name: string;
  type?: string;
}
export interface SchemaEntity {
  name: string;
  fields: SchemaField[];
}
export interface ModuleSchema {
  entities: SchemaEntity[];
  /** where it came from, for the hint in the editor */
  source: string;
  /** ISO time it was received */
  received?: string;
}

const storageKey = "ushell-designer-schemas";

/** the entities of a SchemaRoot (fusefx-modeldescription), tolerant to missing parts */
export function entitiesOf(schemaRoot: any): SchemaEntity[] {
  const entities: any[] = Array.isArray(schemaRoot?.entities)
    ? schemaRoot.entities
    : [];
  return entities
    .filter((e) => typeof e?.name == "string")
    .map((e) => ({
      name: e.name,
      fields: (Array.isArray(e.fields) ? e.fields : [])
        .filter((f: any) => typeof f?.name == "string")
        .map((f: any) => ({ name: f.name, type: f.type })),
    }));
}

/** the remembered schemas of the data stores of a module, together (undefined: none known) */
export function schemaOfModule(
  module: JsonObject | null | undefined,
): ModuleSchema | undefined {
  const stores: string[] = (
    Array.isArray(module?.datastores) ? module!.datastores : []
  )
    .map((s: any) => s?.key)
    .filter((k: any) => typeof k == "string" && k);
  const found: ModuleSchema[] = stores
    .map((k) => rememberedSchema(k))
    .filter((s): s is ModuleSchema => !!s);
  if (!found.length) return undefined;
  const entities: SchemaEntity[] = [];
  found.forEach((s) =>
    s.entities.forEach((e) => {
      // the first store wins, like in the shell
      if (!entities.some((x) => x.name == e.name)) entities.push(e);
    }),
  );
  return {
    entities,
    source: found[0].source,
    received:
      found
        .map((s) => s.received ?? "")
        .sort()
        .pop() || undefined,
  };
}

function readAll(): { [key: string]: ModuleSchema } {
  try {
    const all = JSON.parse(localStorage.getItem(storageKey) ?? "{}");
    return all && typeof all == "object" ? all : {};
  } catch {
    return {};
  }
}

export function rememberedSchema(key: string): ModuleSchema | undefined {
  return key ? readAll()[key] : undefined;
}

export function rememberSchema(key: string, schema: ModuleSchema): void {
  if (!key) return;
  try {
    localStorage.setItem(
      storageKey,
      JSON.stringify({ ...readAll(), [key]: schema }),
    );
  } catch {
    // full storage: the schema only lives until the page is reloaded
  }
}

/** entity and field names for the editors */
export interface SchemaLookup {
  schema?: ModuleSchema;
  entityNames: string[];
  fieldsOf: (entity: string) => string[];
}

export function lookupOf(schema: ModuleSchema | undefined): SchemaLookup {
  const entities: SchemaEntity[] = schema?.entities ?? [];
  return {
    schema,
    entityNames: entities.map((e) => e.name).sort(),
    fieldsOf: (entity) =>
      entities
        .find((e) => e.name.toLowerCase() == (entity ?? "").toLowerCase())
        ?.fields.map((f) => f.name) ?? [],
  };
}
