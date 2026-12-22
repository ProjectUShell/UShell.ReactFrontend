import React, { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import ModuleForm from "./ModuleForm";
import { JsonObject } from "../model/jsonDocument";
import { rememberSchema } from "./schemas";

const initial: JsonObject = {
  moduleUid: "U1",
  moduleScopingKey: "m",
  moduleTitle: "M",
  workspaces: [{ workspaceKey: "m.Main", workspaceTitle: "Main" }],
  usecases: [
    {
      usecaseKey: "m.People",
      title: "People",
      widgetClass: "table",
      unitOfWorkDefaults: { entityName: "Person", own: 1 },
    },
    {
      usecaseKey: "m.Person",
      title: "Person",
      widgetClass: "form",
      unitOfWorkDefaults: { entityName: "Person" },
    },
  ],
  staticUsecaseAssignments: [
    { usecaseKey: "m.People", targetWorkspaceKey: "m.Main" },
  ],
  commands: [
    {
      uniqueCommandKey: "m.show",
      label: "Main",
      commandType: "activate-workspace",
      targetWorkspaceKey: "m.Main",
    },
  ],
  datastores: [{ key: "m.store", providerClass: "fuse" }],
  services: [],
  datasources: [],
};

function Host({
  seen,
  start = initial,
}: {
  seen: (v: JsonObject) => void;
  start?: JsonObject;
}) {
  const [value, setValue] = useState(start);
  return (
    <ModuleForm
      path="m/module.json"
      value={value}
      onChange={(v) => {
        setValue(v);
        seen(v);
      }}
      index={{ files: [], modules: {} }}
      readFile={async () => "{}"}
    />
  );
}

const last = (seen: any) => seen.mock.lastCall![0];

describe("module form", () => {
  it("shows where use cases land and links to them", () => {
    render(<Host seen={vi.fn()} />);
    const table = screen.getByRole("table", {
      name: "Where the use cases land",
    });
    expect(within(table).getByText("(always there)")).toBeInTheDocument();
    expect(screen.getByText(/1 use cases are never shown/)).toBeInTheDocument();
    fireEvent.click(within(table).getByRole("button", { name: /^Person/ }));
    expect(
      screen.getByRole("tab", { name: /Use cases/, selected: true }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Key\*?$/)).toHaveValue("m.Person");
  });

  it("edits parameters of a standard module and keeps other values", () => {
    rememberSchema("m.store", {
      entities: [
        {
          name: "Person",
          fields: [{ name: "FirstName" }, { name: "LastName" }],
        },
      ],
      source: "the test",
    });
    const seen = vi.fn();
    render(<Host seen={seen} />);
    fireEvent.click(screen.getByRole("tab", { name: /Use cases/ }));
    fireEvent.change(screen.getByLabelText("Rows per page"), {
      target: { value: "50" },
    });
    expect(last(seen).usecases[0].unitOfWorkDefaults).toEqual({
      entityName: "Person",
      own: 1,
      pageSize: 50,
    });
    // entities of the schema are proposed
    const options = Array.from(
      document.querySelectorAll("datalist option"),
    ).map((o) => (o as HTMLOptionElement).value);
    expect(options).toEqual(expect.arrayContaining(["Person", "FirstName"]));
  });

  it("renames a use case everywhere and keeps it selected", () => {
    const seen = vi.fn();
    render(<Host seen={seen} />);
    fireEvent.click(screen.getByRole("tab", { name: /Use cases/ }));
    fireEvent.change(screen.getByLabelText(/^Key\*?$/), {
      target: { value: "m.Persons" },
    });
    expect(last(seen).staticUsecaseAssignments[0].usecaseKey).toBe("m.Persons");
    expect(screen.getByLabelText(/^Key\*?$/)).toHaveValue("m.Persons");
  });

  it("creates the command a double click runs", () => {
    const seen = vi.fn();
    render(<Host seen={seen} />);
    fireEvent.click(screen.getByRole("tab", { name: /Use cases/ }));
    const events = screen
      .getByRole("button", { name: /^Events/ })
      .closest("section") as HTMLElement;
    fireEvent.click(
      within(events).getAllByRole("button", {
        name: "New command that opens a use case",
      })[0],
    );
    const module = last(seen);
    const command = module.commands[1];
    expect(command).toMatchObject({
      commandType: "start-usecase",
      menuFolder: "",
      targetUsecaseKey: "m.Person",
      targetWorkspaceKey: "m.Main",
    });
    expect(command.initUnitOfWork.mapDynamic).toContainEqual({
      use: "commandArgs://key",
      for: "recordKey",
    });
    expect(
      Object.values(module.usecases[0].unitOfWorkDefaults.events),
    ).toContain(command.uniqueCommandKey);
    // the new command is shown
    expect(
      screen.getByRole("tab", { name: /Commands/, selected: true }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/^Key\*?$/)).toHaveValue(
      command.uniqueCommandKey,
    );
  });

  it("puts a use case into workspaces from the use case", () => {
    const seen = vi.fn();
    render(<Host seen={seen} />);
    fireEvent.click(screen.getByRole("tab", { name: /Use cases/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Person/ }));
    const field = screen.getByRole("combobox", { name: "Always there in" });
    fireEvent.keyDown(field, { key: "ArrowDown" });
    fireEvent.click(screen.getByRole("option", { name: /Main/ }));
    expect(last(seen).staticUsecaseAssignments).toEqual([
      { usecaseKey: "m.People", targetWorkspaceKey: "m.Main" },
      { usecaseKey: "m.Person", targetWorkspaceKey: "m.Main" },
    ]);
  });

  it("puts a command into the toolbar of a use case", () => {
    const seen = vi.fn();
    render(<Host seen={seen} />);
    fireEvent.click(screen.getByRole("tab", { name: /Use cases/ }));
    fireEvent.click(screen.getByRole("button", { name: "Add button" }));
    const command = last(seen).commands[1];
    expect(command).toMatchObject({
      menuOwnerUsecaseKey: "m.People",
      menuFolder: "",
    });
    expect(command.initUnitOfWork.mapDynamic[0].use).toBe(
      "unitOfWork://selectedKeys.0",
    );
  });

  it("shows the selected entry as JSON", () => {
    const seen = vi.fn();
    render(<Host seen={seen} />);
    fireEvent.click(screen.getByRole("tab", { name: /Workspaces/ }));
    fireEvent.click(screen.getByRole("button", { name: "JSON" }));
    const json = screen.getByRole("textbox", { name: "Main as JSON" });
    fireEvent.change(json, {
      target: {
        value: '{ "workspaceKey": "m.Main", "workspaceTitle": "Home" }',
      },
    });
    expect(last(seen).workspaces[0].workspaceTitle).toBe("Home");
    fireEvent.click(screen.getByRole("button", { name: "Form" }));
    expect(screen.getByLabelText("Title")).toHaveValue("Home");
  });

  it("edits the address of a navigate command as text, older lists as JSON", () => {
    const seen = vi.fn();
    const navigate = (routerLink: unknown) => ({
      ...initial,
      commands: [
        {
          uniqueCommandKey: "m.go",
          label: "Go",
          commandType: "navigate",
          routerLink,
        },
      ],
    });
    const { unmount } = render(
      <Host seen={seen} start={navigate(undefined)} />,
    );
    fireEvent.click(screen.getByRole("tab", { name: /Commands/ }));
    fireEvent.change(screen.getByLabelText("Address"), {
      target: { value: "/m.Main" },
    });
    expect(last(seen).commands[0].routerLink).toBe("/m.Main");
    unmount();

    render(<Host seen={seen} start={navigate(["/", "m.Main"])} />);
    fireEvent.click(screen.getByRole("tab", { name: /Commands/ }));
    expect(screen.queryByLabelText("Address")).toBeNull();
    expect(screen.getByRole("textbox", { name: /Router link/ })).toBeTruthy();
  });
});
