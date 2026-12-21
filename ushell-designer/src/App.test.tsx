import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import App from "./App";
import { MemoryDesignerStore } from "./store/MemoryDesignerStore";

let store: MemoryDesignerStore;
beforeEach(() => {
  localStorage.clear();
  store = new MemoryDesignerStore({
    "a.portfolio.json": '{\n    "applicationTitle": "A"\n}\n',
    "crm/module.json": '{ "moduleUid": "crm" }',
    "a.ci.json": "{}",
  });
});

const menu = () =>
  within(screen.getByRole("navigation", { name: "Main menu" }));
const editor = () => screen.getByRole("textbox", { name: /Content of/ });
const answer = async (label: string) =>
  fireEvent.click(
    await within(await screen.findByRole("alertdialog")).findByRole("button", {
      name: label,
    }),
  );

/** renders the designer and waits for the list of files */
const show = async () => {
  render(<App store={store} />);
  await screen.findByRole("navigation", { name: "Main menu" });
};

const openFile = async (name: string) => {
  await show();
  fireEvent.click(await menu().findByRole("button", { name }));
  await jsonView();
};

/** the JSON text of the open file (files with a form open in the form) */
const jsonView = async () => {
  await waitFor(() =>
    expect(
      screen.queryByRole("tab", { name: "JSON" }) ??
        screen.queryByRole("textbox", { name: /Content of/ }),
    ).not.toBeNull(),
  );
  const tab = screen.queryByRole("tab", { name: "JSON" });
  if (tab && tab.getAttribute("aria-selected") != "true") fireEvent.click(tab);
  await waitFor(() => expect(editor()).toBeInTheDocument());
};

describe("designer", () => {
  it("lists the files by kind", async () => {
    await show();
    expect(
      await menu().findByRole("button", { name: "a.portfolio.json" }),
    ).toBeInTheDocument();
    expect(
      menu().getByRole("button", { name: "Portfolios" }),
    ).toBeInTheDocument();
    expect(
      menu().getByRole("button", { name: "crm/module.json" }),
    ).toBeInTheDocument();
    expect(
      menu().getByRole("button", { name: "CI descriptions" }),
    ).toBeInTheDocument();
    expect(
      menu().queryByRole("button", { name: "Other JSON files" }),
    ).toBeNull();
  });

  it("saves valid JSON only", async () => {
    await openFile("a.portfolio.json");
    const save = screen.getByRole("button", { name: "Save" });
    expect(save).toBeDisabled();
    fireEvent.change(editor(), { target: { value: '{ "applicationTitle": ' } });
    expect(screen.getByText("The text is not valid JSON")).toBeInTheDocument();
    expect(save).toBeDisabled();
    fireEvent.change(editor(), {
      target: { value: '{"applicationTitle":"B"}' },
    });
    // format keeps the style of the file
    fireEvent.click(screen.getByRole("button", { name: "Format" }));
    expect(editor()).toHaveValue('{\n    "applicationTitle": "B"\n}\n');
    fireEvent.click(save);
    await waitFor(() =>
      expect(store.content("a.portfolio.json")).toBe(
        '{\n    "applicationTitle": "B"\n}\n',
      ),
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Save" })).toBeDisabled(),
    );
  });

  it("saves with Ctrl+S and refuses to overwrite changes of others", async () => {
    await openFile("a.ci.json");
    store.changeOutside("a.ci.json", '{"look":"dense"}');
    fireEvent.change(editor(), { target: { value: '{"look":"soft"}' } });
    fireEvent.keyDown(window, { key: "s", ctrlKey: true });
    await answer("Load again");
    await waitFor(() => expect(editor()).toHaveValue('{"look":"dense"}'));
    expect(store.content("a.ci.json")).toBe('{"look":"dense"}');
  });

  it("asks before unsaved changes are lost", async () => {
    await openFile("a.ci.json");
    fireEvent.change(editor(), { target: { value: '{"x":1}' } });
    expect(menu().getByText("unsaved")).toBeInTheDocument();
    fireEvent.click(menu().getByRole("button", { name: /crm\/module\.json/ }));
    await answer("Cancel");
    expect(editor()).toHaveValue('{"x":1}');
    fireEvent.click(menu().getByRole("button", { name: /crm\/module\.json/ }));
    await answer("Discard");
    await waitFor(() => expect(editor()).toHaveValue('{ "moduleUid": "crm" }'));
  });

  it("creates, renames and deletes files", async () => {
    await show();
    fireEvent.click(
      within(screen.getByRole("banner")).getByRole("button", {
        name: "New file",
      }),
    );
    const dialog = within(
      await screen.findByRole("dialog", { name: "New file" }),
    );
    fireEvent.change(dialog.getByRole("textbox", { name: /Name/ }), {
      target: { value: "Sales" },
    });
    fireEvent.click(dialog.getByRole("button", { name: "Create" }));
    await jsonView();
    await waitFor(() =>
      expect((editor() as HTMLTextAreaElement).value).toContain(
        '"applicationTitle": "Sales"',
      ),
    );
    expect(store.content("Sales.portfolio.json")).toContain(
      "moduleDescriptionUrls",
    );

    fireEvent.click(screen.getByRole("button", { name: "Rename" }));
    const rename = within(
      await screen.findByRole("dialog", { name: "Rename" }),
    );
    fireEvent.change(rename.getByRole("textbox"), {
      target: { value: "sales/main.portfolio.json" },
    });
    fireEvent.click(rename.getByRole("button", { name: "Rename" }));
    expect(
      await menu().findByRole("button", { name: "sales/main.portfolio.json" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await answer("Delete");
    await waitFor(() =>
      expect(screen.queryByRole("textbox", { name: /Content of/ })).toBeNull(),
    );
    expect(store.trash).toEqual(["sales/main.portfolio.json"]);
    expect(
      menu().queryByRole("button", { name: "sales/main.portfolio.json" }),
    ).toBeNull();
  });
});
