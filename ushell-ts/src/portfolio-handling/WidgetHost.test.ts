import { afterEach, describe, expect, it, vi } from "vitest";

const module: any = { commands: [], services: [], usecases: [] };
const executeCommand = vi.fn();
vi.mock("./PortfolioManager", () => ({
  PortfolioManager: {
    GetModule: () => module,
    GetPortfolio: () => ({
      applicationScope: [{ name: "Tenant", initialValue: "A" }],
    }),
    GetWorkspaceManager: () => ({ executeCommand }),
  },
}));
vi.mock("../datasource-handling/DatasourceManager", () => ({
  DatasourceManager: { Instance: () => ({}) },
}));
const createServiceProxy = vi.fn((url: string, ..._rest: any[]) => ({ url }));
vi.mock("ushell-common-components", () => ({
  createServiceProxy: (url: string, ...rest: any[]) =>
    createServiceProxy(url, ...rest),
}));

import { resolveModuleUrl, WidgetHost } from "./WidgetHost";

afterEach(() => {
  module.commands = [];
  module.services = [];
  executeCommand.mockClear();
  vi.restoreAllMocks();
});

describe("resolveModuleUrl", () => {
  it("combines module folder and relative url, keeps absolute urls", () => {
    expect(resolveModuleUrl("http://host/todo/", "/api/v1")).toBe(
      "http://host/todo/api/v1",
    );
    expect(resolveModuleUrl("http://host/todo", "api")).toBe(
      "http://host/todo/api",
    );
    expect(resolveModuleUrl("http://host/todo", "https://other/api")).toBe(
      "https://other/api",
    );
    expect(resolveModuleUrl(undefined, "api")).toBe("api");
  });
});

describe("WidgetHost.getServiceByName (F-21)", () => {
  it("creates a proxy for a service declared by a module, relative to that module", () => {
    module.services = [
      {
        serviceName: "TodoService",
        providerArguments: { url: "api/v1/todo", tokenSourceUid: "tok" },
        moduleFinalPathWithoutFilename: "http://host/todo",
      },
    ];
    const proxy: any = new WidgetHost().getServiceByName("todoservice");
    expect(proxy.url).toBe("http://host/todo/api/v1/todo");
  });

  it("fails with a clear message for unknown services", () => {
    expect(() => new WidgetHost().getServiceByName("Nope")).toThrow(
      "No service 'Nope'",
    );
  });
});

describe("WidgetHost events (F-21)", () => {
  it("notifies subscribers until they unsubscribe and runs a command with the same key", () => {
    const host = new WidgetHost();
    const received: object[] = [];
    const unsubscribe = host.subscribeEvent("person.selected", (a) =>
      received.push(a),
    );
    module.commands = [{ uniqueCommandKey: "person.selected" }];

    host.fireEvent("person.selected", { id: 1 });
    expect(received).toEqual([{ id: 1 }]);
    expect(executeCommand).toHaveBeenCalledTimes(1);

    unsubscribe();
    host.fireEvent("person.selected", { id: 2 });
    expect(received).toEqual([{ id: 1 }]);
  });

  it("reports events that nobody handles", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    new WidgetHost().fireEvent("unknown", {});
    expect(error).toHaveBeenCalled();
  });

  it("knows the application scope values and the nav panel side", () => {
    const host = new WidgetHost();
    expect(host.getApplicationScopeValues()).toEqual({ Tenant: "A" });
    expect(host.allignWidgetNavPanelLeft).toBe(true);
  });
});

describe("a WidgetHost bound to a use case (UB-01)", () => {
  it("passes the current unit of work of the use case to the command", () => {
    module.commands = [{ uniqueCommandKey: "open" }];
    const state: any = { unitOfWork: { tenant: 1 } };
    const host = new WidgetHost(state);
    state.unitOfWork = { tenant: 2 };
    host.fireEvent("open", { key: 5 });
    expect(executeCommand).toHaveBeenCalledWith(
      module.commands[0],
      { key: 5 },
      { tenant: 2 },
    );
  });
});
