import { describe, expect, it } from "vitest";
import { checkModule, checkPortfolio } from "./checks";
import { fileTemplates } from "../store/templates";

const noIndex = { files: [], modules: {} } as any;
const start = (over: object = {}) => ({
  name: "Sales Orders",
  path: "sales/module.json",
  entity: "Order",
  index: noIndex,
  ...over,
});

describe("starting templates", () => {
  it("give modules without errors", () => {
    fileTemplates.module!.forEach((t) => {
      const module = t.build(start());
      expect(module.moduleScopingKey).toBe("sales-orders");
      expect(
        checkModule(module, noIndex).filter((p) => p.level == "error"),
      ).toEqual([]);
    });
    const records = fileTemplates
      .module!.find((t) => t.id == "records")!
      .build(start());
    expect(records.usecases.map((u: any) => u.widgetClass)).toEqual([
      "table",
      "form",
    ]);
    expect(records.usecases[0].unitOfWorkDefaults.events.recordOpened).toBe(
      "sales-orders.open-order",
    );
    // nothing left unshown
    expect(checkModule(records, noIndex)).toEqual([]);
  });

  it("put the modules of the folder into a portfolio", () => {
    const index = {
      files: [
        { path: "crm/module.json", kind: "module" },
        { path: "look.ci.json", kind: "ci" },
      ],
      modules: {
        "crm/module.json": { workspaces: [{ workspaceKey: "crm.Start" }] },
      },
    } as any;
    const p = fileTemplates
      .portfolio!.find((t) => t.id == "folder")!
      .build(start({ path: "apps/main.portfolio.json", index }));
    expect(p).toMatchObject({
      moduleDescriptionUrls: ["../crm/module.json"],
      ciDescriptionUrl: "../look.ci.json",
      landingWorkspaceName: "crm.Start",
    });
    expect(checkPortfolio(p, "apps/main.portfolio.json", index)).toEqual([]);
  });
});

describe("checks", () => {
  it("find missing targets, double keys and missing parameters", () => {
    const problems = checkModule(
      {
        moduleUid: "U",
        workspaces: [{ workspaceKey: "w" }, { workspaceKey: "w" }],
        usecases: [
          {
            usecaseKey: "t",
            widgetClass: "table",
            unitOfWorkDefaults: { events: { recordOpened: "gone" } },
          },
        ],
        staticUsecaseAssignments: [
          { usecaseKey: "t", targetWorkspaceKey: "w" },
          { usecaseKey: "x", targetWorkspaceKey: "w" },
        ],
        commands: [
          {
            uniqueCommandKey: "c",
            commandType: "start-usecase",
            targetUsecaseKey: "y",
            targetWorkspaceKey: "elsewhere",
          },
          {
            uniqueCommandKey: "d",
            commandType: "activate-workspace",
            targetWorkspaceKey: "w",
            menuFolder: "TopBar",
            iconKey: "no-such",
          },
        ],
      },
      noIndex,
    );
    const text = problems.map((p) => `${p.level}: ${p.message}`);
    expect(text).toEqual(
      expect.arrayContaining([
        "error: The workspace key 'w' is used twice.",
        "error: The workspace 'w' should show the use case 'x', which does not exist.",
        "error: Use case 't': 'entityName' is missing.",
        "error: The use case 't' starts the command 'gone', which does not exist.",
        "error: The command 'c' opens the use case 'y', which does not exist.",
        "warning: The command 'c' goes to the workspace 'elsewhere', which is neither in this module nor in the folder.",
        "warning: Command d: the icon 'no-such' is unknown, nothing is shown.",
      ]),
    );
    expect(problems.find((p) => p.message.includes("'y'"))).toMatchObject({
      tab: "commands",
      key: "c",
    });
  });

  it("find files a portfolio names that the folder does not have", () => {
    const index = {
      files: [{ path: "a.portfolio.json", kind: "portfolio" }],
      modules: {},
    } as any;
    expect(
      checkPortfolio(
        {
          applicationTitle: "A",
          moduleDescriptionUrls: ["depot", "m/module.json"],
          ciDescriptionUrl: "x.ci.json",
        },
        "a.portfolio.json",
        index,
      ).map((p) => p.message),
    ).toEqual([
      "The module 'm/module.json' is not in the folder.",
      "The CI description 'x.ci.json' is not in the folder.",
    ]);
  });

  it("warn about secrets of sign-in providers in the portfolio", () => {
    const index = { files: [], modules: {} } as any;
    const messages = checkPortfolio(
      {
        applicationTitle: "A",
        moduleDescriptionUrls: ["depot"],
        authTokenConfigs: {
          g: { displayLabel: "Google", clientId: "1", clientSecret: "s" },
          j: { jwtSelfSignKey: "k", clientSecret: " " },
          ok: { clientId: "2" },
        },
      },
      "a.portfolio.json",
      index,
    ).map((p) => p.message);
    expect(messages).toEqual([
      "The token source 'Google' contains a client secret: every browser can read the portfolio. Keep it on the server.",
      "The token source 'j' contains a signing key: every browser can read the portfolio. Keep it on the server.",
    ]);
  });

  it("find navigate commands without address", () => {
    const module = (routerLink: unknown) => ({
      moduleUid: "U",
      commands: [
        {
          uniqueCommandKey: "go",
          commandType: "navigate",
          menuFolder: "",
          routerLink,
        },
      ],
    });
    const errors = (routerLink: unknown) =>
      checkModule(module(routerLink), noIndex)
        .filter((p) => p.level == "error")
        .map((p) => p.message);
    expect(errors(undefined)).toEqual([
      "The command 'go' names no address to go to.",
    ]);
    expect(errors(" ")).toHaveLength(1);
    expect(errors("/depot.Customers")).toEqual([]);
    expect(errors(["/", "x"])).toEqual([]);
  });
});
