import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import {
  OpenUsecaseCount,
  UsecaseInstanceDropdownContent,
} from "./UsecaseInstanceDropdown";

/** a workspace manager with a list of open use cases that can change */
function fakeManager(count: number) {
  let states = Array.from({ length: count }, (_, i) => ({
    usecaseInstanceUid: "u" + i,
    usecaseKey: "uc",
    title: "Use case " + i,
  }));
  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach((l) => l());
  const wm: any = {
    getDynamicUsecaseStates: () => states,
    onUsecaseStatesChanged: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    getTitleForUseCase: (s: any) => s.title,
    getIconForUseCase: () => undefined,
    enterUsecase: vi.fn(),
    closeUsecase: vi.fn((s: any) => {
      states = states.filter((x) => x !== s);
      changed();
    }),
  };
  return {
    wm,
    open: () => {
      states = [
        ...states,
        { usecaseInstanceUid: "n", usecaseKey: "uc", title: "New" },
      ];
      changed();
    },
  };
}

describe("open use cases in the top bar", () => {
  it("counts what is open now", () => {
    const { wm, open } = fakeManager(2);
    const { container } = render(<OpenUsecaseCount workspaceManager={wm} />);
    expect(container.textContent).toBe("2");
    act(() => open());
    expect(container.textContent).toBe("3");
    act(() => wm.closeUsecase(wm.getDynamicUsecaseStates()[0]));
    act(() => wm.closeUsecase(wm.getDynamicUsecaseStates()[0]));
    act(() => wm.closeUsecase(wm.getDynamicUsecaseStates()[0]));
    expect(container.textContent).toBe("");
  });

  it("lists, closes one and closes all", () => {
    const { wm } = fakeManager(3);
    render(<UsecaseInstanceDropdownContent workspaceManager={wm} />);
    fireEvent.click(screen.getByRole("button", { name: "Use case 1" }));
    expect(wm.enterUsecase).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Close Use case 0" }));
    expect(screen.queryByText("Use case 0")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close all" }));
    expect(screen.getByText(/Nothing open/)).toBeInTheDocument();
  });
});
