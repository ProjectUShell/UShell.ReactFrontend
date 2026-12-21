import { describe, expect, it } from "vitest";
import {
  defaultMapping,
  dynamicSources,
  dynamicTargets,
  placeOf,
  placementsOf,
  renameCommand,
  renameUsecase,
  renameWorkspace,
  uniqueKey,
  unplacedUsecases,
  withPlace,
} from "./moduleModel";

const module = {
  moduleScopingKey: "m",
  workspaces: [{ workspaceKey: "m.Main" }, { workspaceKey: "m.Desk" }],
  usecases: [
    {
      usecaseKey: "m.Table",
      widgetClass: "table",
      unitOfWorkDefaults: {
        entityName: "Person",
        events: { recordOpened: "m.open", newRecord: { Person: "m.open" } },
      },
    },
    { usecaseKey: "m.Form", widgetClass: "form", unitOfWorkDefaults: {} },
    { usecaseKey: "m.Lonely", widgetClass: "text" },
    {
      usecaseKey: "m.Board",
      widgetClass: "dashboard",
      unitOfWorkDefaults: {
        widgets: [
          { unitOfWorkDefaults: { events: { recordsOpened: "m.show" } } },
        ],
        tiles: [{ command: "m.open" }],
      },
    },
  ],
  staticUsecaseAssignments: [
    { usecaseKey: "m.Table", targetWorkspaceKey: "m.Main" },
  ],
  commands: [
    {
      uniqueCommandKey: "m.open",
      commandType: "start-usecase",
      menuFolder: "",
      targetUsecaseKey: "m.Form",
      targetWorkspaceKey: "m.Desk",
    },
    {
      uniqueCommandKey: "m.edit",
      commandType: "start-usecase",
      menuFolder: "",
      menuOwnerUsecaseKey: "m.Table",
      targetUsecaseKey: "m.Form",
      targetWorkspaceKey: "m.Desk",
      locateAfterCommand: "m.open",
    },
    {
      uniqueCommandKey: "m.show",
      commandType: "activate-workspace",
      targetWorkspaceKey: "m.Main",
    },
  ],
  own: true,
};

describe("module model", () => {
  it("knows where commands are shown", () => {
    expect(placeOf({})).toEqual({ kind: "menu", folder: "" });
    expect(placeOf({ menuFolder: "A\\B" })).toEqual({
      kind: "menu",
      folder: "A\\B",
    });
    expect(placeOf({ menuFolder: "TopBar" })).toEqual({ kind: "topBar" });
    expect(placeOf({ menuFolder: "" })).toEqual({ kind: "none" });
    expect(placeOf({ menuFolder: "", menuOwnerUsecaseKey: "u" })).toEqual({
      kind: "toolbar",
      usecaseKey: "u",
    });
    expect(
      withPlace(
        { menuOwnerUsecaseKey: "u", menuFolder: "" },
        { kind: "menu", folder: "X" },
      ),
    ).toEqual({
      menuFolder: "X",
    });
    expect(
      withPlace({ menuFolder: "X" }, { kind: "toolbar", usecaseKey: "u" }),
    ).toEqual({
      menuFolder: "",
      menuOwnerUsecaseKey: "u",
    });
  });

  it("finds where use cases land", () => {
    const p = placementsOf(module);
    expect(p["m.Table"]).toEqual([{ workspaceKey: "m.Main", how: "static" }]);
    expect(p["m.Form"]).toEqual(
      expect.arrayContaining([
        {
          workspaceKey: "m.Desk",
          commandKey: "m.open",
          how: "event",
          fromUsecaseKey: "m.Table",
        },
        {
          workspaceKey: "m.Desk",
          commandKey: "m.edit",
          how: "toolbar",
          fromUsecaseKey: "m.Table",
        },
      ]),
    );
    expect(unplacedUsecases(module)).toEqual(["m.Lonely", "m.Board"]);
    // a tile of a start page (nested) opens the form too
    expect(p["m.Form"]).toContainEqual({
      workspaceKey: "m.Desk",
      commandKey: "m.open",
      how: "event",
      fromUsecaseKey: "m.Board",
    });
    expect(uniqueKey("m.open", ["m.open", "m.open2"])).toBe("m.open3");
  });

  it("renames keys with all references and keeps the rest", () => {
    const a: any = renameUsecase(module, "m.Table", "m.People");
    expect(a.staticUsecaseAssignments[0].usecaseKey).toBe("m.People");
    expect(a.commands[1].menuOwnerUsecaseKey).toBe("m.People");
    expect(a.own).toBe(true);
    const b: any = renameWorkspace(module, "m.Desk", "m.Work");
    expect(b.commands.map((c: any) => c.targetWorkspaceKey)).toEqual([
      "m.Work",
      "m.Work",
      "m.Main",
    ]);
    const c: any = renameCommand(module, "m.open", "m.open-person");
    expect(c.usecases[0].unitOfWorkDefaults.events).toEqual({
      recordOpened: "m.open-person",
      newRecord: { Person: "m.open-person" },
    });
    expect(c.commands[1].locateAfterCommand).toBe("m.open-person");
    expect(c.usecases[3].unitOfWorkDefaults.tiles[0].command).toBe(
      "m.open-person",
    );
    const d: any = renameCommand(module, "m.show", "m.show-main");
    expect(
      d.usecases[3].unitOfWorkDefaults.widgets[0].unitOfWorkDefaults.events
        .recordsOpened,
    ).toBe("m.show-main");
    expect(c.usecases[0].unitOfWorkDefaults.entityName).toBe("Person");
  });

  it("proposes sources and targets of dynamic values", () => {
    const table = module.usecases[0];
    const form = module.usecases[1];
    const fields = () => ["FirstName"];
    const sources = dynamicSources(table, "recordOpened", fields).map(
      (s) => s.value,
    );
    expect(sources).toEqual(
      expect.arrayContaining([
        "factory://UUID",
        "unitOfWork://selectedKeys.0",
        "commandArgs://key",
        "commandArgs://record.FirstName",
      ]),
    );
    expect(sources).not.toContain("commandArgs://values");
    const targets = dynamicTargets(form).map((t) => t.value);
    expect(targets).toEqual(
      expect.arrayContaining(["recordKey", "recordLabel"]),
    );
    expect(
      defaultMapping(
        [
          { name: "entityName" },
          { name: "key" },
          { name: "label" },
          { name: "record" },
        ],
        form,
      ),
    ).toEqual([
      { use: "commandArgs://key", for: "recordKey" },
      { use: "commandArgs://label", for: "recordLabel" },
    ]);
  });
});
