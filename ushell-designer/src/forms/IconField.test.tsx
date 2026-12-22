import React, { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import IconField from "./IconField";

function Host({ start, seen }: { start: string; seen: (v: string) => void }) {
  const [value, setValue] = useState(start);
  return (
    <IconField
      label="Icon"
      value={value}
      onChange={(v) => {
        setValue(v);
        seen(v);
      }}
    />
  );
}

describe("IconField", () => {
  it("chooses an icon from all icons, searchable", () => {
    const seen = vi.fn();
    render(<Host start="" seen={seen} />);
    fireEvent.click(screen.getByRole("button", { name: "Choose icon" }));
    const dialog = screen.getByRole("dialog", { name: "Choose icon" });
    expect(within(dialog).getAllByRole("button").length).toBeGreaterThan(100);
    fireEvent.change(within(dialog).getByLabelText("Search icons"), {
      target: { value: "calendar" },
    });
    const found = within(dialog)
      .getAllByRole("button", { pressed: false })
      .map((b) => b.textContent);
    expect(found).toContain("calendar");
    expect(found).not.toContain("users");
    fireEvent.click(within(dialog).getByRole("button", { name: "calendar" }));
    expect(seen).toHaveBeenLastCalledWith("calendar");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByLabelText("Icon calendar")).toBeTruthy();
  });

  it("marks the chosen icon, removes it and tells unknown names", () => {
    const seen = vi.fn();
    render(<Host start="users" seen={seen} />);
    fireEvent.click(screen.getByRole("button", { name: "Choose icon" }));
    const dialog = screen.getByRole("dialog", { name: "Choose icon" });
    expect(
      within(dialog).getByRole("button", { name: "users", pressed: true }),
    ).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "No icon" }));
    expect(seen).toHaveBeenLastCalledWith("");

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "no-such-icon" },
    });
    expect(screen.getByText(/Unknown icon/)).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "fa-users" },
    });
    expect(screen.queryByText(/Unknown icon/)).toBeNull();
  });
});
