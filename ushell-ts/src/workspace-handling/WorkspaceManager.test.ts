import { beforeEach, describe, expect, it, vi } from "vitest";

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

beforeEach(() => localStorage.clear());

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
