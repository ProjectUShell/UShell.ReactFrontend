import { describe, expect, it, vi } from "vitest";
import { ArgumentMapper } from "./ArgumentMapper";

// the real PortfolioManager pulls in the whole app (and a circular import, finding F-22)
vi.mock("./PortfolioManager", () => ({
  PortfolioManager: {
    GetPortfolio: () => ({
      applicationScope: { Tenant: { name: "Tenant", initialValue: "A" } },
    }),
  },
}));

describe("ArgumentMapper.resolveDynamicMapping (command arguments -> unit of work)", () => {
  it("returns {} for missing arguments and the same object without mapDynamic", () => {
    expect(ArgumentMapper.resolveDynamicMapping(null, {}, false)).toEqual({});
    const args = { entityName: "Person" };
    expect(ArgumentMapper.resolveDynamicMapping(args, {}, false)).toBe(args);
  });

  it("clones without mapDynamic when forced", () => {
    const args = { entityName: "Person", layout: { fields: ["a"] } };
    const clone = ArgumentMapper.resolveDynamicMapping(args, {}, true);
    expect(clone).toEqual(args);
    expect(clone).not.toBe(args);
    expect(clone.layout).not.toBe(args.layout);
  });

  it("maps values from the calling unit of work and the command arguments into nested paths", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const args = {
      entityName: "Account",
      mapDynamic: [
        { use: "unitOfWork://record.Id", for: "filter.personId" },
        { use: "commandArgs://label", for: "title" },
      ],
    };
    const uow = ArgumentMapper.resolveDynamicMapping(
      args,
      { record: { Id: 7 } },
      false,
      { label: "Accounts of Anna" },
    );

    expect(uow).toEqual({
      entityName: "Account",
      filter: { personId: 7 },
      title: "Accounts of Anna",
    });
    expect(args.mapDynamic).toHaveLength(2); // the declaration itself stays untouched
  });

  it("accepts a single mapping entry instead of an array", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const uow = ArgumentMapper.resolveDynamicMapping(
      { mapDynamic: { use: "commandArgs://id", for: "recordId" } },
      {},
      false,
      { id: 5 },
    );
    expect(uow).toEqual({ recordId: 5 });
  });

  it("creates values with factories", () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const uow = ArgumentMapper.resolveDynamicMapping(
      {
        mapDynamic: [
          { use: "factory://uuid", for: "uid" },
          { use: "factory://UUID", for: "UID" },
        ],
      },
      {},
      false,
    );
    expect(uow.uid).toMatch(/^[0-9a-f-]{36}$/);
    expect(uow.UID).toMatch(/^[0-9A-F-]{36}$/);
  });

  it("skips (and logs) mappings that cannot be resolved", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const uow = ArgumentMapper.resolveDynamicMapping(
      {
        a: 1,
        mapDynamic: [
          { use: "unknown://x", for: "b" },
          { use: "unitOfWork://missing", for: "c" },
        ],
      },
      {},
      false,
    );
    expect(uow).toEqual({ a: 1 });
    expect(error).toHaveBeenCalledTimes(2);
  });
});

it("maps application scope entries", () => {
  vi.spyOn(console, "log").mockImplementation(() => {});
  const uow = ArgumentMapper.resolveDynamicMapping(
    { mapDynamic: [{ use: "applicationScope://Tenant", for: "scope" }] },
    {},
    false,
  );
  expect(uow.scope).toEqual({ name: "Tenant", initialValue: "A" });
});

describe("ArgumentMapper.pickValue", () => {
  it("reads nested paths and returns null for missing parents", () => {
    const source = { a: { b: { c: 3 } } };
    expect(ArgumentMapper.pickValue(source, "a.b.c")).toBe(3);
    expect(ArgumentMapper.pickValue(source, "x.b")).toBeNull();
  });
});
