import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const module: any = {
  workspaces: [{ workspaceKey: "ws" }],
  staticUsecaseAssignments: [],
  usecases: [{ usecaseKey: "uc", title: "Task {id}", widgetClass: "debug" }],
  commands: [],
};
vi.mock("../portfolio-handling/PortfolioManager", () => ({
  PortfolioManager: {
    GetModule: () => module,
    GetPortfolio: () => ({ applicationTitle: "Test" }),
  },
}));

import { WorkspaceManager } from "./WorkspaceManager";

beforeEach(() => {
  localStorage.clear();
  module.usecases = [
    { usecaseKey: "uc", title: "Task {id}", widgetClass: "debug" },
  ];
});

function managerWithTwoUsecases() {
  const wm = new WorkspaceManager();
  const navigated: string[] = [];
  wm.navigateMethod = (url) => navigated.push(url);
  wm.startUsecase("ws", "uc", { id: 1 });
  wm.startUsecase("ws", "uc", { id: 2 });
  return { wm, navigated };
}

describe("WorkspaceManager", () => {
  it("navigates to '<workspace>/<instance>' (not with a backslash)", () => {
    const { wm, navigated } = managerWithTwoUsecases();
    const [first] = wm.getUsecaseStates("ws");
    expect(navigated[0]).toBe(`ws/${first.usecaseInstanceUid}`);
  });

  it("terminating an unknown instance removes nothing (splice(-1) removed the last one)", () => {
    const { wm } = managerWithTwoUsecases();
    wm.terminateUsecase(
      { usecaseInstanceUid: "unknown", parentWorkspaceKey: "ws" } as any,
      false,
    );
    expect(wm.getUsecaseStates("ws")).toHaveLength(2);
  });

  it("terminates the given instance", () => {
    const { wm } = managerWithTwoUsecases();
    const [first, second] = wm.getUsecaseStates("ws");
    wm.terminateUsecase(first, false);
    expect(wm.getUsecaseStates("ws").map((s) => s.usecaseInstanceUid)).toEqual([
      second.usecaseInstanceUid,
    ]);
  });

  it("does not write the local storage when the states are only read", () => {
    managerWithTwoUsecases();
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    new WorkspaceManager().getUsecaseStates("ws");
    expect(setItem).not.toHaveBeenCalled();
    setItem.mockRestore();
  });

  it("reports unknown command types instead of throwing into the click handler", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() =>
      new WorkspaceManager().executeCommand(
        { uniqueCommandKey: "x", commandType: "teleport" } as any,
        null,
        {},
      ),
    ).not.toThrow();
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("navigate commands follow their router link", () => {
    const wm = new WorkspaceManager();
    const navigated: string[] = [];
    wm.navigateMethod = (url) => navigated.push(url);
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const run = (routerLink: unknown) =>
      wm.executeCommand(
        { uniqueCommandKey: "n", commandType: "navigate", routerLink } as any,
        null,
        {},
      );
    run("depot.Customers");
    run("https://example.com");
    run("javascript:alert(1)");
    expect(navigated).toEqual(["/depot.Customers"]);
    expect(open).toHaveBeenCalledWith(
      "https://example.com",
      "_blank",
      "noopener,noreferrer",
    );
    expect(error).toHaveBeenCalledTimes(1);
    open.mockRestore();
    error.mockRestore();
  });

  it("resolves placeholders of usecase titles from the unit of work", () => {
    const wm = new WorkspaceManager();
    expect(
      wm.getTitleForUseCase({
        title: "Task {id}",
        unitOfWork: { id: 7 },
      } as any),
    ).toBe("Task 7");
  });
});

describe("running use cases", () => {
  const start = (wm: WorkspaceManager, uow: any) => {
    wm.navigateMethod = () => {};
    wm.startUsecase("ws", "uc", uow);
    return wm.getUsecaseStates("ws");
  };

  it("shows the running tab when it is started with the same values again", () => {
    const wm = new WorkspaceManager();
    const [state] = start(wm, { recordKey: 5, layout: { a: 1, b: [2] } });
    // the widget works on its unit of work
    wm.updateUsecaseState({
      ...state,
      unitOfWork: { ...state.unitOfWork, viewState: { page: 3 } },
    });
    const states = start(wm, { layout: { b: [2], a: 1 }, recordKey: 5 });
    expect(states).toHaveLength(1);
    expect(states[0].unitOfWork.viewState).toEqual({ page: 3 });
    expect(start(wm, { recordKey: 6 })).toHaveLength(2);
  });

  it("a form that created its record is not taken for the next new one", () => {
    const wm = new WorkspaceManager();
    const [state] = start(wm, {});
    wm.updateUsecaseState({ ...state, unitOfWork: { recordKey: 7 } });
    expect(start(wm, {})).toHaveLength(2);
  });

  it("singletonActionkey decides which tab is the same (UB-05)", () => {
    module.usecases[0].singletonActionkey = "{entityName}/{recordKey}";
    const wm = new WorkspaceManager();
    start(wm, { entityName: "Person", recordKey: 5, recordLabel: "Old" });
    let states = start(wm, {
      entityName: "Person",
      recordKey: 5,
      recordLabel: "New",
    });
    expect(states).toHaveLength(1);
    expect(states[0].unitOfWork.recordLabel).toBe("New");
    // without a key there is nothing to compare: two new records are two tabs
    start(wm, { entityName: "Person" });
    states = start(wm, { entityName: "Person" });
    expect(states).toHaveLength(3);
    // one instance only, whatever it is started with
    module.usecases[0].singletonActionkey = "{usecaseKey}";
    expect(start(wm, { entityName: "Nation" })).toHaveLength(3);
    // always a new one
    module.usecases[0].singletonActionkey = "{uid}";
    expect(start(wm, { entityName: "Nation" })).toHaveLength(4);
  });

  it("closes tabs, not fixed ones, and ignores their last state", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const wm = new WorkspaceManager();
    const [state] = start(wm, { recordKey: 5 });
    wm.closeUsecase({ ...state, fixed: true });
    expect(wm.getUsecaseStates("ws")).toHaveLength(1);
    wm.closeUsecase(state);
    wm.updateUsecaseState(state);
    expect(wm.getUsecaseStates("ws")).toHaveLength(0);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
});

describe("closing a use case", () => {
  afterEach(() => window.history.replaceState(null, "", "/"));

  it("goes to the workspace, but not away from a tab that was just opened", () => {
    const { wm, navigated } = managerWithTwoUsecases();
    const [first, second] = wm.getUsecaseStates("ws");
    navigated.length = 0;
    window.history.replaceState(null, "", "/ws/" + second.usecaseInstanceUid);
    wm.closeUsecase(first);
    expect(navigated).toEqual([]);
    expect(wm.getUsecaseStates("ws")).toHaveLength(1);
    wm.closeUsecase(second);
    expect(navigated).toEqual(["ws"]);
  });
});

describe("a changed module description", () => {
  const change = (defaults: any) =>
    (module.usecases = [
      { ...module.usecases[0], unitOfWorkDefaults: defaults },
    ]);
  const stored = () => new WorkspaceManager().getUsecaseStates("ws")[0];

  it("reaches stored use cases, values that were changed stay", () => {
    change({ entityName: "Person", fields: ["A"], pageSize: 20, old: 1 });
    const wm = new WorkspaceManager();
    wm.startUsecase("ws", "uc", { recordKey: 5 });
    const [state] = wm.getUsecaseStates("ws");
    state.unitOfWork = { ...state.unitOfWork, pageSize: 50, viewState: {} };
    wm.updateUsecaseState(state);

    change({ entityName: "Person", fields: ["B"], pageSize: 10, title: "New" });
    const expected = {
      entityName: "Person",
      recordKey: 5,
      fields: ["B"],
      pageSize: 50,
      title: "New",
      viewState: {},
    };
    expect(stored().unitOfWork).toEqual(expected);
    // also after the next change of the widget
    const next = stored();
    wm.updateUsecaseState(next);
    expect(stored().unitOfWork).toEqual(expected);
  });

  it("only adds missing values to states of former versions", () => {
    change({ entityName: "Person", title: "New" });
    localStorage.setItem(
      "Test|ws",
      JSON.stringify([
        {
          usecaseInstanceUid: "1",
          usecaseKey: "uc",
          unitOfWork: { entityName: "Nation" },
        },
      ]),
    );
    expect(stored().unitOfWork).toEqual({ entityName: "Nation", title: "New" });
  });

  it("brings fixed tabs of former versions up to date", () => {
    change({ entityName: "Person", details: ["A", "B"] });
    localStorage.setItem(
      "Test|ws",
      JSON.stringify([
        {
          usecaseInstanceUid: "1",
          usecaseKey: "uc",
          fixed: true,
          unitOfWork: { entityName: "Person", details: ["A"], viewState: {} },
        },
      ]),
    );
    expect(stored().unitOfWork).toEqual({
      entityName: "Person",
      details: ["A", "B"],
      viewState: {},
    });
  });
});

describe("titles of tabs", () => {
  it("follow the unit of work", () => {
    const { wm } = managerWithTwoUsecases();
    const changed = vi.fn();
    wm.onTitleChangedMethod = changed;
    const [state] = wm.getUsecaseStates("ws");
    wm.updateUsecaseState({ ...state, unitOfWork: { id: 1, viewState: {} } });
    expect(changed).not.toHaveBeenCalled();
    wm.updateUsecaseState({ ...state, unitOfWork: { id: 9 } });
    expect(changed).toHaveBeenCalledTimes(1);
  });
});

describe("renderWidget", () => {
  const render = (widgetClass: string): any =>
    new WorkspaceManager().renderWidget({ widgetClass } as any, {
      state: { usecaseInstanceUid: "1", unitOfWork: {} } as any,
      widgetHost: {} as any,
    });

  it("knows the standard modules of CommonComponents and the widgets of the shell", () => {
    const table = render("Table");
    expect(typeof table.type).toBe("function");
    expect(table.key).toBe("1");
    expect(render("guifad").props.widget).toBeTruthy();
    expect(render("Debug").props.widget).toBeTruthy();
  });
});
