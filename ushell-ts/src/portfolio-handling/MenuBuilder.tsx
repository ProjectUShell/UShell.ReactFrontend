import React, { ReactElement } from "react";
import {
  getIcon,
  ShellMenu,
  ShellMenuItem as MenuItem,
} from "ushell-common-components";
import {
  ApplicationScopeEntry,
  CommandDescription,
  ModuleDescription,
} from "ushell-portfoliodescription";
import PowerIcon from "../shell-layout/_Icons/PowerIcon";
import { TokenService } from "../authentication/TokenService";
import { PortfolioManager } from "./PortfolioManager";
import { ArgumentMapper } from "./ArgumentMapper";

type ExecuteCommand = (command: CommandDescription, e: any) => void;

/** menuFolder of commands that are shown as icon in the top bar instead of the menu */
const TOP_BAR_FOLDER = "TopBar";

export class MenuBuilder {
  private static getIcon(iconKey: string): ReactElement {
    switch (iconKey) {
      case "Power":
        return <PowerIcon size={1.2}></PowerIcon>;
      default:
        return getIcon(iconKey);
    }
  }

  private static tryGetScopeValue(scopeName: string): any {
    const entry: ApplicationScopeEntry | undefined =
      PortfolioManager.GetPortfolio().applicationScope?.find(
        (as) => as.name == scopeName,
      );
    if (!entry) return undefined;
    // entries written by older versions carried 'value'
    return entry.initialValue ?? (entry as any).value;
  }

  /**
   * Visibility rule of a command: `Scope_<name>` requires a value in the application scope,
   * `NotScope_<name>` requires none, everything else is a runtime tag.
   */
  public static fullfillsRequiredTag(rt: string): boolean {
    const scopeMarker: string = "Scope_";
    if (rt.startsWith(scopeMarker)) {
      const value = this.tryGetScopeValue(rt.substring(scopeMarker.length));
      return value !== undefined && value !== null && value !== "";
    }

    const notScopeMarker: string = "NotScope_";
    if (rt.startsWith(notScopeMarker)) {
      const value = this.tryGetScopeValue(rt.substring(notScopeMarker.length));
      return value === undefined || value === null || value === "";
    }

    return (
      PortfolioManager.GetPortfolio().intialRuntimeTags?.includes(rt) || false
    );
  }

  public static isCommandVisible(
    command: CommandDescription,
    isAuthenticated: boolean,
  ): boolean {
    if (
      !isAuthenticated &&
      PortfolioManager.commandRequiresAuthentication(command)
    ) {
      return false;
    }
    return (command.requiredRuntimeTagsForVisibility || []).every((rt) =>
      this.fullfillsRequiredTag(rt),
    );
  }

  public static buildMenuFromModule(
    module: ModuleDescription,
    executeCommand: ExecuteCommand,
  ): ShellMenu {
    const result: ShellMenu = new ShellMenu();
    result.topBarItems = [];
    const isAuthenticated: boolean = TokenService.isUiAuthenticated();
    module.commands
      .filter((c) => this.isCommandVisible(c, isAuthenticated))
      .forEach((command: CommandDescription) => {
        if (command.menuFolder == TOP_BAR_FOLDER) {
          result.topBarItems!.push({
            icon: (
              <button
                className="align-middle "
                onClick={(e) => executeCommand(command, e)}
              >
                {this.getIcon(command.iconKey ? command.iconKey : "")}
              </button>
            ),
            id: command.uniqueCommandKey,
          });
        } else {
          this.pushIntoMenu(command, executeCommand, result.items);
        }
      });
    return result;
  }

  /**
   * Folder path of a command: segments separated by '\'; a leading 'root' (or no folder) means the
   * top level. Commands with menuFolder '' are not shown in the menu (e.g. toolbar commands).
   */
  public static parseMenuFolder(
    menuFolder: string | undefined | null,
  ): string[] {
    const segments = (menuFolder || "")
      .split("\\")
      .map((s) => s.trim())
      .filter((s) => s !== "");
    if (segments.length > 0 && segments[0].toLowerCase() == "root") {
      segments.shift();
    }
    return segments;
  }

  public static pushIntoMenu(
    command: CommandDescription,
    executeCommand: ExecuteCommand,
    menuItems: MenuItem[],
  ) {
    if (command.menuFolder == "") {
      return;
    }
    this.peekOrCreateItem(
      this.parseMenuFolder(command.menuFolder),
      command,
      executeCommand,
      menuItems,
    );
  }

  /** labels may be dynamic ('applicationScope://...' etc.) - plain texts are used as they are */
  private static resolveLabel(label: string): string {
    if (!label || !label.includes("://")) return label;
    const mapped: any = ArgumentMapper.resolveDynamicMapping(
      { mapDynamic: [{ use: label, for: "label" }], label: label },
      {},
      false,
    );
    return mapped.label;
  }

  static peekOrCreateItem(
    menuFolders: string[],
    command: CommandDescription,
    executeCommand: ExecuteCommand,
    menuItems: MenuItem[],
    parentPath: string = "",
  ) {
    if (menuFolders.length == 0) {
      menuItems.push({
        id: command.uniqueCommandKey,
        icon: command.iconKey ? this.getIcon(command.iconKey) : undefined,
        label: this.resolveLabel(command.label),
        type: "Command",
        command: (e: any) => executeCommand(command, e),
      });
      return;
    }

    const [folderName, ...subFolders] = menuFolders;
    const label = this.resolveLabel(folderName);
    let folder: MenuItem | undefined = menuItems.find(
      (i) => i.type == "Folder" && i.label == label,
    );
    // top level folders keep their name as id (stored menu states), sub folders get their path
    const id = parentPath ? parentPath + "\\" + folderName : folderName;
    if (!folder) {
      folder = { id, label, type: "Folder", children: [] };
      menuItems.push(folder);
    }
    if (!folder.children) {
      folder.children = [];
    }
    this.peekOrCreateItem(
      subFolders,
      command,
      executeCommand,
      folder.children,
      id,
    );
  }
}
