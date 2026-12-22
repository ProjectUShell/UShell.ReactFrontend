import { checkParameters, hasIcon } from "ushell-common-components";
import { FolderIndex, workspaceKeys } from "../model/folderIndex";
import { JsonObject } from "../model/jsonDocument";
import { resolveIn } from "../model/paths";
import { ModuleTab } from "../module/context";
import {
  commandRefs,
  listOf,
  moduleOfUsecase,
  placementsOf,
} from "../module/moduleModel";

/** a finding of the checks; tab and key lead to the place in the module editor */
export interface Problem {
  level: "error" | "warning";
  message: string;
  tab?: ModuleTab;
  key?: string;
}

const duplicates = (keys: string[]): string[] => [
  ...new Set(keys.filter((k, i) => k && keys.indexOf(k) != i)),
];

/**
 * What would not work in the shell: targets that do not exist, double keys, parameters a standard
 * module needs; warnings for use cases nothing shows and icons the icon set does not know.
 */
export function checkModule(module: JsonObject, index: FolderIndex): Problem[] {
  const problems: Problem[] = [];
  const error = (message: string, tab?: ModuleTab, key?: string) =>
    problems.push({ level: "error", message, tab, key });
  const warning = (message: string, tab?: ModuleTab, key?: string) =>
    problems.push({ level: "warning", message, tab, key });

  const workspaces: JsonObject[] = listOf(module, "workspaces");
  const usecases: JsonObject[] = listOf(module, "usecases");
  const commands: JsonObject[] = listOf(module, "commands");
  const workspaceSet = new Set<string>([
    ...workspaces.map((w) => w.workspaceKey),
    // workspaces of other modules of the folder can be targets too
    ...workspaceKeys(index),
  ]);
  const usecaseSet = new Set<string>(usecases.map((u) => u.usecaseKey));
  const commandSet = new Set<string>(commands.map((c) => c.uniqueCommandKey));
  const icon = (name: unknown, what: string, tab: ModuleTab, key: string) => {
    if (typeof name == "string" && name && !hasIcon(name))
      warning(
        `${what}: the icon '${name}' is unknown, nothing is shown.`,
        tab,
        key,
      );
  };

  if (!module.moduleUid) error("The module has no uid.", "overview");
  duplicates(workspaces.map((w) => w.workspaceKey)).forEach((k) =>
    error(`The workspace key '${k}' is used twice.`, "workspaces", k),
  );
  duplicates(usecases.map((u) => u.usecaseKey)).forEach((k) =>
    error(`The use case key '${k}' is used twice.`, "usecases", k),
  );
  duplicates(commands.map((c) => c.uniqueCommandKey)).forEach((k) =>
    error(`The command key '${k}' is used twice.`, "commands", k),
  );

  workspaces.forEach((w) => {
    if (!w.workspaceKey) error("A workspace has no key.", "workspaces", "");
    icon(
      w.iconName,
      `Workspace ${w.workspaceKey}`,
      "workspaces",
      w.workspaceKey,
    );
  });

  listOf(module, "staticUsecaseAssignments").forEach((a) => {
    if (!usecaseSet.has(a.usecaseKey))
      error(
        `The workspace '${a.targetWorkspaceKey}' should show the use case '${a.usecaseKey}', which does not exist.`,
        "workspaces",
        a.targetWorkspaceKey,
      );
    if (!workspaces.some((w) => w.workspaceKey == a.targetWorkspaceKey))
      error(
        `The use case '${a.usecaseKey}' is assigned to the workspace '${a.targetWorkspaceKey}', which does not exist.`,
        "usecases",
        a.usecaseKey,
      );
  });

  const placements = placementsOf(module);
  usecases.forEach((u) => {
    if (!u.usecaseKey) error("A use case has no key.", "usecases", "");
    if (!u.widgetClass)
      error(
        `The use case '${u.usecaseKey}' names no module.`,
        "usecases",
        u.usecaseKey,
      );
    const standard = moduleOfUsecase(u);
    if (standard)
      checkParameters(standard.parameters, u.unitOfWorkDefaults ?? {}).forEach(
        (p) =>
          error(
            `Use case '${u.usecaseKey}': ${p.message}`,
            "usecases",
            u.usecaseKey,
          ),
      );
    commandRefs(u.unitOfWorkDefaults)
      .filter((k) => k && !commandSet.has(k))
      .forEach((k) =>
        error(
          `The use case '${u.usecaseKey}' starts the command '${k}', which does not exist.`,
          "usecases",
          u.usecaseKey,
        ),
      );
    if (!placements[u.usecaseKey]?.length)
      warning(
        `The use case '${u.usecaseKey}' is never shown: no workspace has it, no command opens it.`,
        "usecases",
        u.usecaseKey,
      );
    icon(u.iconName, `Use case ${u.usecaseKey}`, "usecases", u.usecaseKey);
  });

  commands.forEach((c) => {
    const at = (message: string) =>
      error(message, "commands", c.uniqueCommandKey);
    if (!c.uniqueCommandKey) at("A command has no key.");
    if (c.menuOwnerUsecaseKey && !usecaseSet.has(c.menuOwnerUsecaseKey))
      at(
        `The command '${c.uniqueCommandKey}' is in the toolbar of '${c.menuOwnerUsecaseKey}', which does not exist.`,
      );
    if (c.commandType == "start-usecase") {
      if (!c.targetUsecaseKey)
        at(`The command '${c.uniqueCommandKey}' opens no use case.`);
      else if (!usecaseSet.has(c.targetUsecaseKey))
        at(
          `The command '${c.uniqueCommandKey}' opens the use case '${c.targetUsecaseKey}', which does not exist.`,
        );
    }
    if (
      c.commandType == "start-usecase" ||
      c.commandType == "activate-workspace"
    ) {
      if (!c.targetWorkspaceKey)
        at(`The command '${c.uniqueCommandKey}' names no workspace.`);
      else if (!workspaceSet.has(c.targetWorkspaceKey))
        // perhaps a workspace of a module the server delivers
        warning(
          `The command '${c.uniqueCommandKey}' goes to the workspace '${c.targetWorkspaceKey}', which is neither in this module nor in the folder.`,
          "commands",
          c.uniqueCommandKey,
        );
    }
    if (c.commandType == "switch-scope" && !c.targetScopeKey)
      at(`The command '${c.uniqueCommandKey}' names no application scope.`);
    if (
      c.commandType == "navigate" &&
      !(
        (typeof c.routerLink == "string" && c.routerLink.trim()) ||
        (Array.isArray(c.routerLink) && c.routerLink.length)
      )
    )
      at(`The command '${c.uniqueCommandKey}' names no address to go to.`);
    if (c.menuFolder == "TopBar" && !c.iconKey)
      warning(
        `The command '${c.uniqueCommandKey}' is in the top bar without icon: it is not visible.`,
        "commands",
        c.uniqueCommandKey,
      );
    icon(
      c.iconKey,
      `Command ${c.uniqueCommandKey}`,
      "commands",
      c.uniqueCommandKey,
    );
  });

  duplicates(listOf(module, "datastores").map((s) => s.key)).forEach((k) =>
    error(`The data store key '${k}' is used twice.`, "data"),
  );
  return problems;
}

/** what the portfolio refers to and the folder does not have */
export function checkPortfolio(
  portfolio: JsonObject,
  path: string,
  index: FolderIndex,
): Problem[] {
  const problems: Problem[] = [];
  const paths = new Set<string>(index.files.map((f) => f.path.toLowerCase()));
  const urls: string[] = Array.isArray(portfolio.moduleDescriptionUrls)
    ? portfolio.moduleDescriptionUrls
    : [];
  if (!portfolio.applicationTitle)
    problems.push({ level: "warning", message: "The portfolio has no title." });
  if (!urls.length)
    problems.push({ level: "error", message: "The portfolio has no modules." });
  urls.forEach((url) => {
    const file: string | null = resolveIn(path, url);
    // plain names ('depot') are delivered by the server, only files are checked
    if (file && /\.json$/i.test(file) && !paths.has(file.toLowerCase()))
      problems.push({
        level: "error",
        message: `The module '${url}' is not in the folder.`,
      });
  });
  const ci: string | null = resolveIn(path, portfolio.ciDescriptionUrl);
  if (ci && !paths.has(ci.toLowerCase()))
    problems.push({
      level: "error",
      message: `The CI description '${portfolio.ciDescriptionUrl}' is not in the folder.`,
    });
  const landing: string | undefined = portfolio.landingWorkspaceName;
  const known: string[] = workspaceKeys(index);
  // only when the folder has modules: workspaces of server modules are unknown here
  if (landing && known.length && !known.includes(landing))
    problems.push({
      level: "warning",
      message: `The start page '${landing}' is no workspace of the modules in the folder.`,
    });
  // the portfolio is delivered to every browser: secrets of sign-in providers belong on the server
  const configs: { [uid: string]: any } =
    portfolio.authTokenConfigs && typeof portfolio.authTokenConfigs == "object"
      ? portfolio.authTokenConfigs
      : {};
  Object.entries(configs).forEach(([uid, c]) => {
    const secrets: string[] = [
      ["clientSecret", "a client secret"],
      ["jwtSelfSignKey", "a signing key"],
    ]
      .filter(([k]) => typeof c?.[k] == "string" && c[k].trim() != "")
      .map(([, label]) => label);
    if (secrets.length)
      problems.push({
        level: "warning",
        message: `The token source '${c?.displayLabel || uid}' contains ${secrets.join(" and ")}: every browser can read the portfolio. Keep it on the server.`,
      });
  });
  return problems;
}
