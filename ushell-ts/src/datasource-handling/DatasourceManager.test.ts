import { describe, expect, it } from "vitest";
import { DatasourceManager } from "./DatasourceManager";

describe("DatasourceManager.appendEntitySchema", () => {
  const schema = (entity: string, range?: string): any => ({
    entities: [{ name: entity, fields: [], indices: [] }],
    relations: [],
    knownValueRanges: range
      ? [{ name: range, knownValues: [{ valueSerialized: "1", label: range }] }]
      : undefined,
  });

  it("merges entities and known values of all stores", () => {
    const manager = new DatasourceManager();
    const first = schema("Account", "Kind");
    manager.appendEntitySchema(first);
    manager.appendEntitySchema(schema("User"));
    manager.appendEntitySchema(schema("TodoItem", "Priority"));
    manager.appendEntitySchema(schema("Other", "Priority"));
    const root = manager.getSchemaRoot();
    expect(root.entities.map((e) => e.name)).toEqual(["Account", "User", "TodoItem", "Other"]);
    expect(root.knownValueRanges.map((r) => r.name)).toEqual(["Kind", "Priority"]);
    // the schema of the store itself stays as it is
    expect(first.knownValueRanges).toHaveLength(1);
  });
});
