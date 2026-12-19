import {
  ApplicationScopeEntry,
  AuthTokenConfig,
  CommandDescription,
  ModuleDescription,
  PortfolioDescription,
  UsecaseDescription,
  WorkspaceDescription,
} from "ushell-portfoliodescription";

import { WorkspaceManager } from "../workspace-handling/WorkspaceManager";
import { DatasourceManager } from "../datasource-handling/DatasourceManager";

export class PortfolioManager {
  constructor(private _WorkspaceManager: WorkspaceManager) {}

  private static _Instance: PortfolioManager | null = null;

  private static _PortfolioLocation: string = "";

  static GetModule(): ModuleDescription {
    return this.GetInstance()._Module!;
  }

  static GetPortfolioLocation(): string {
    return PortfolioManager._PortfolioLocation;
  }

  static SetPortfolioLocation(portfolioLocation: string) {
    PortfolioManager._PortfolioLocation = portfolioLocation;
  }

  static GetPortfolio(): PortfolioDescription {
    return this.GetInstance()._Portfolio!;
  }

  static tryGetAuthTokenConfig(tokenSourceUid: string): AuthTokenConfig | null {
    if (!this.GetPortfolio().authTokenConfigs) {
      return null;
    }
    return this.GetPortfolio().authTokenConfigs![tokenSourceUid];
  }

  static commandRequiresAuthentication(command: CommandDescription): boolean {
    return !this.GetPortfolio().anonymousAccess?.authIndependentCommands?.includes(
      command.uniqueCommandKey,
    );
  }

  static usecaseRequiresAuthentication(usecase: UsecaseDescription): boolean {
    return !this.GetPortfolio().anonymousAccess?.authIndependentUsecases?.includes(
      usecase.usecaseKey,
    );
  }

  static workspaceRequiresAuthentication(
    workspace: WorkspaceDescription,
  ): boolean {
    return !this.GetPortfolio().anonymousAccess?.authIndependentWorkspaces?.includes(
      workspace.workspaceKey,
    );
  }

  public static GetInstance(): PortfolioManager {
    if (!this._Instance) {
      this._Instance = new PortfolioManager(new WorkspaceManager());
    }
    return this._Instance;
  }

  private _Module: ModuleDescription | null = null;
  private _Portfolio: PortfolioDescription | null = null;

  public static SetModule(
    portfolio: PortfolioDescription,
    module: ModuleDescription,
  ) {
    this._Instance = new PortfolioManager(new WorkspaceManager());
    this._Instance._Module = module;
    this._Instance._Portfolio = portfolio;
    if (!portfolio.applicationScope) {
      portfolio.applicationScope = [];
    }
    this._Instance.restoreAppScope();
    // values set via setAppScope() before the portfolio was loaded
    if (PortfolioManager.externalAppScope) {
      this._Instance.SetAppScope(PortfolioManager.externalAppScope);
    }
  }

  public static GetWorkspaceManager(): WorkspaceManager {
    return PortfolioManager.GetInstance()._WorkspaceManager;
  }

  private static externalAppScope: { key: string; value: any }[] | null = null;

  private storeAppScope(appScope: ApplicationScopeEntry[]) {
    if (!this._Portfolio) return;
    localStorage.setItem(
      `appScope_${this._Portfolio.applicationTitle}`,
      JSON.stringify(appScope),
    );
  }

  deleteAppScopeCache() {
    if (!this._Portfolio) return;
    localStorage.removeItem(`appScope_${this._Portfolio.applicationTitle}`);
  }

  private restoreAppScope() {
    if (!this._Portfolio) return;
    const appScopeJson: string | null = localStorage.getItem(
      `appScope_${this._Portfolio.applicationTitle}`,
    );
    if (!appScopeJson) return;
    let appScope: ApplicationScopeEntry[] | null = null;
    try {
      appScope = JSON.parse(appScopeJson);
    } catch {
      console.warn("Ignoring an invalid stored application scope");
    }
    if (!Array.isArray(appScope)) return;
    // only the values are restored: labels, known values etc. come from the current portfolio
    const declared: ApplicationScopeEntry[] =
      this._Portfolio.applicationScope || [];
    for (const stored of appScope) {
      const entry = declared.find((d) => d.name == stored.name);
      if (entry) {
        entry.initialValue = stored.initialValue;
      } else {
        declared.push(stored);
      }
    }
    this._Portfolio.applicationScope = declared;
  }

  /** Sets values of the application scope (unknown keys become invisible entries) and stores them. */
  public SetAppScope(values: { key: string; value: any }[]) {
    if (!this._Portfolio) {
      PortfolioManager.externalAppScope = values;
      return;
    }
    if (!this._Portfolio.applicationScope) {
      this._Portfolio.applicationScope = [];
    }
    const appScope: ApplicationScopeEntry[] = this._Portfolio.applicationScope;
    values.forEach((v) => {
      const currentEntry = appScope.find((ase) => ase.name == v.key);
      if (currentEntry) {
        currentEntry.initialValue = v.value;
      } else {
        appScope.push({
          initialValue: v.value,
          isVisible: false,
          label: v.key,
          switchScopeCommand: null,
          knownValues: null,
          dependentScopeConstraints: null,
          dependentScopeNames: null,
          name: v.key,
        });
      }
    });
    this.storeAppScope(appScope);
  }
}
