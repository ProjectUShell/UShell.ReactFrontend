import React from "react";
import { v4 as uuidv4 } from "uuid";
import { IWidget, UsecaseState } from "ushell-modulebase";
import { TabItem } from "./TabItem";
import {
  CommandDescription,
  StaticUsecaseAssignment,
  UsecaseDescription,
  WorkspaceDescription,
} from "ushell-portfoliodescription";
import { WidgetHost } from "../portfolio-handling/WidgetHost";
import { ArgumentMapper } from "../portfolio-handling/ArgumentMapper";
import { PortfolioManager } from "../portfolio-handling/PortfolioManager";
import {
  EntitySelection,
  findStandardModule,
  GuifadFuse,
  Icon,
} from "ushell-common-components";
import {
  defaultsKeyOf,
  instanceKeyOf,
  isSameInstance,
  UsecaseInstanceState,
  withCurrentDefaults,
} from "./usecaseInstances";
import { RemoteWidgetDescription } from "../federation/RemoteWidgetDescription";
import FederatedComponentProxy from "../federation/_Molecules/FederatedComponentProxy";
import PortfolioSelector from "../portfolio-handling/_Organisms/PortfolioSelector";
import { TokenService } from "../authentication/TokenService";
import LogonPage from "../authentication/Components/LogonPage";
import { PortfolioLoader } from "../portfolio-handling/PortfolioLoader";
import { Demo } from "../demo/Demo";
import { DatasourceManager } from "../datasource-handling/DatasourceManager";
import { EntitySchema } from "fusefx-modeldescription";
import DebugWidget from "../demo/DebugWidget";
import UsecaseWrapper from "./_Templates/UsecaseWrapper";
import { routerTargetOf } from "../portfolio-handling/routerLink";

export class WorkspaceManager {
  startUsecase(
    workspaceKey: string,
    usecaseKey: string,
    uowData: any,
  ): boolean {
    //TODO für init von uow: auch aufrufendes usecaseInstance verwenden => iwie pushen / merken
    const usecase: UsecaseDescription | undefined =
      PortfolioManager.GetModule().usecases.find(
        (uc) => uc.usecaseKey == usecaseKey,
      );
    if (!usecase) {
      console.error(`No usecase with usecaseKey '${usecaseKey}'`);
      return false;
    }
    const currentUsecaseStates: UsecaseState[] =
      this.getUsecaseStates(workspaceKey);

    let uowDefaults: any = {};
    if (usecase.unitOfWorkDefaults) {
      uowDefaults = ArgumentMapper.resolveDynamicMapping(
        usecase.unitOfWorkDefaults,
        {},
        true,
      );
    }
    if (uowData) {
      ArgumentMapper.copyRecursive(uowData, uowDefaults);
    }

    const isStatic: boolean =
      PortfolioManager.GetModule().staticUsecaseAssignments.find(
        (sua) =>
          sua.usecaseKey == usecase.usecaseKey &&
          sua.targetWorkspaceKey == workspaceKey,
      ) !== undefined;

    const instanceKey: string = instanceKeyOf(uowData);
    const existingUsecaseState: UsecaseInstanceState | undefined =
      currentUsecaseStates.find(
        (ucs: UsecaseInstanceState) =>
          ucs.usecaseKey == usecaseKey &&
          (isStatic ||
            isSameInstance(ucs, usecase, instanceKey, uowDefaults) ||
            // states stored by former versions have no instanceKey
            (ucs.instanceKey === undefined &&
              this.areEqual(ucs.unitOfWork, uowDefaults))),
      );
    if (existingUsecaseState) {
      if (existingUsecaseState.instanceKey !== instanceKey) {
        // other values: they win; a tab found by its singletonActionkey keeps the rest of its state
        existingUsecaseState.unitOfWork = isStatic
          ? uowDefaults
          : { ...existingUsecaseState.unitOfWork, ...uowDefaults };
        existingUsecaseState.instanceKey = instanceKey;
        this.updateUsecaseState(existingUsecaseState);
      }
      return this.enterUsecase(existingUsecaseState);
    }

    const newUsecaseState: UsecaseInstanceState = {
      instanceKey,
      defaultsKey: defaultsKeyOf(usecase.unitOfWorkDefaults),
      fixed: false,
      parentWorkspaceKey: workspaceKey,
      title: usecase.title,
      unitOfWork: uowDefaults,
      usecaseInstanceUid: uuidv4(),
      usecaseKey: usecaseKey,
    };

    // if (usecase.)

    currentUsecaseStates.push(newUsecaseState);
    this.saveWorkspaceState(workspaceKey, currentUsecaseStates);

    return this.enterUsecase(newUsecaseState);
  }

  public switchScope(scopeKey: string, targetValue: any) {
    const currentAppScopes = PortfolioManager.GetPortfolio().applicationScope;
    if (currentAppScopes == null) {
      console.error("no app scope defined");
      return;
    }
    const appscopeEntry = currentAppScopes.find((ase) => ase.name == scopeKey);
    if (!appscopeEntry) {
      console.error("no app scope entry for key", scopeKey);
      return;
    }

    PortfolioManager.GetInstance().SetAppScope([
      { key: scopeKey, value: targetValue },
    ]);
    if (this.onAppScopeChangedMethod) {
      this.onAppScopeChangedMethod();
    }
  }

  onAppScopeChangedMethod: (() => void) | undefined = undefined;

  navigateMethod: ((url: string) => void) | undefined = undefined;

  activateModalMethod: ((usecaseState: UsecaseState) => void) | undefined =
    undefined;

  deactivateModalMethod:
    ((modalUsecaseState?: UsecaseState) => void) | undefined = undefined;

  activateWorkspace(workspaceKey: string): void {
    this.navigateSafe(workspaceKey);
  }

  setActiveMenuItemMethod: ((activeMenuItemId: string) => void) | undefined =
    undefined;

  trySetActiveMenuItemMethod: ((workspaceKey: string) => void) | undefined =
    undefined;

  setActiveMenuItem(activeMenuItemId: string) {
    if (!this.setActiveMenuItemMethod) return;
    this.setActiveMenuItemMethod(activeMenuItemId);
  }

  private _shownWorkspaceKey: string | undefined = undefined;

  /** marks the menu entry of the shown workspace again, e.g. when the menu was built */
  refreshActiveMenuItem() {
    if (this._shownWorkspaceKey) {
      this.trySetActiveMenuItem(this._shownWorkspaceKey);
    }
  }

  trySetActiveMenuItem(workspaceKey: string) {
    this._shownWorkspaceKey = workspaceKey;
    this.trySetActiveMenuItemMethod &&
      this.trySetActiveMenuItemMethod(workspaceKey);
  }

  pushBreadcrumbItemMethod:
    ((id: string, label: string, command: () => void) => void) | undefined =
    undefined;
  pushBreadcrumbItem(id: string, label: string, command: () => void) {
    this.pushBreadcrumbItemMethod &&
      this.pushBreadcrumbItemMethod(id, label, command);
  }

  forceBreadcrumbItemMethod: ((id: string) => void) | undefined = undefined;
  forceBreadcrumbItem(id: string) {
    this.forceBreadcrumbItemMethod && this.forceBreadcrumbItemMethod(id);
  }

  activateBreadcrumbItemMethod: ((id: string) => void) | undefined = undefined;
  activateBreadcrumbItem(id: string) {
    this.activateBreadcrumbItemMethod && this.activateBreadcrumbItemMethod(id);
  }

  navigateSafe(url: string): void {
    if (!this.navigateMethod) {
      console.warn("no navigate method :(");
      return;
    }
    this.navigateMethod(url);
  }

  activateModal(usecasState: UsecaseState) {
    if (!this.activateModalMethod) {
      console.error("no activateModalMethod");
      return;
    }
    this.activateModalMethod(usecasState);
  }

  /** closes a tab or a modal; fixed use cases stay */
  closeUsecase(usecaseState: UsecaseState): void {
    if (usecaseState.fixed) return;
    if (this.isModal(usecaseState)) this.terminateModal(usecaseState);
    else this.terminateUsecase(usecaseState, this.isShown(usecaseState));
  }

  /**
   * False when the user is somewhere else already, e.g. in the tab a command of the closing
   * use case has just opened: that one must stay visible.
   */
  private isShown(usecaseState: UsecaseState): boolean {
    const place: string | undefined = window.location.pathname
      .split("/")
      .filter((part) => part)
      .pop();
    return (
      !place ||
      [
        usecaseState.usecaseInstanceUid,
        usecaseState.parentWorkspaceKey,
      ].includes(decodeURIComponent(place))
    );
  }

  /** `iconName: "modal"` marks use cases that are shown as a modal */
  isModal(usecaseState: UsecaseState): boolean {
    //HACK
    //TODO do this correctly
    return (
      PortfolioManager.GetModule().usecases.find(
        (uc) => uc.usecaseKey == usecaseState.usecaseKey,
      )?.iconName == "modal"
    );
  }

  terminateModal(usecasState: UsecaseState) {
    this.terminateUsecase(usecasState, false);
    if (!this.deactivateModalMethod) {
      console.error("no deactivateModalMethod");
      return;
    }
    this.deactivateModalMethod();
  }

  getTitleForUseCase(state: UsecaseState): string {
    let title = state.title;
    let brStartIdx: number = -1;
    brStartIdx = title.indexOf("{");
    let loopProtector: number = 0;
    if (state.unitOfWork) {
      while (brStartIdx >= 0) {
        loopProtector++;
        let brEndIdx: number = title.indexOf("}", brStartIdx + 1);
        if (brEndIdx == -1 || loopProtector > 5) {
          return title;
        }
        let keyPath: string = title.substring(brStartIdx + 1, brEndIdx);
        let value = ArgumentMapper.pickValue(state.unitOfWork, keyPath);
        if (value == undefined || value == null) {
          title = title.replace("{" + keyPath + "}", "");
        } else {
          title = title.replace("{" + keyPath + "}", value?.toString());
        }
        title = title.replace("''", "").trim();

        //next
        brStartIdx = title.indexOf("{");
      }
    }
    return title;
  }

  /** `iconName` of the usecase, otherwise of its workspace ("modal" is a marker, not an icon) */
  getIconForUseCase(state: UsecaseState): React.JSX.Element | undefined {
    const module = PortfolioManager.GetModule();
    const usecaseIcon: string | undefined = module.usecases.find(
      (u) => u.usecaseKey == state.usecaseKey,
    )?.iconName;
    const iconName: string | undefined =
      usecaseIcon && usecaseIcon != "modal"
        ? usecaseIcon
        : module.workspaces.find(
            (w) => w.workspaceKey == state.parentWorkspaceKey,
          )?.iconName;
    return iconName ? <Icon name={iconName} /> : undefined;
  }

  getTabItems(usecaseStates: UsecaseState[]): TabItem[] {
    return usecaseStates.map((ucs) => {
      return {
        title: this.getTitleForUseCase(ucs),
        icon: this.getIconForUseCase(ucs),
        id: ucs.usecaseInstanceUid,
        tag: ucs,
        canClose: !ucs.fixed,
        renderMethod: () =>
          this.renderUsecase(ucs, {
            state: ucs,
            widgetHost: new WidgetHost(ucs),
          }),
      };
    });
  }

  areEqual(unitOfWork: any, uowData: any): Boolean {
    //TODO singletonActionKey ist Vergeichsschlüssel (so wie title auflösen mit Platzhaltern)
    if (!unitOfWork && !uowData) {
      return true;
    }
    if ((unitOfWork && !uowData) || (!unitOfWork && uowData)) {
      return false;
    }
    const keys1: string[] = Object.keys(unitOfWork);
    const keys2: string[] = Object.keys(uowData);

    for (const key1 of keys1) {
      const key2: string | undefined = keys2.find((k) => k == key1);
      if (!key2) {
        return false;
      }
      const v1: any = unitOfWork[key1];
      const v2: any = uowData[key2];
      if (v1 != v2) {
        return false;
      }
    }
    return true;
  }

  private saveWorkspaceState(
    workspaceKey: string,
    usecaseStates: UsecaseState[],
  ) {
    this._UsecaseStatesByWorkspaceId[workspaceKey] = usecaseStates;
    localStorage.setItem(
      this.getLocaleStorageKey(workspaceKey),
      JSON.stringify(usecaseStates),
    );
    this._usecaseStateListeners.forEach((listener) => listener());
  }

  private _usecaseStateListeners: Set<() => void> = new Set();

  /**
   * Called whenever use cases are opened, changed or closed (e.g. the count in the top bar).
   * @returns stops listening
   */
  onUsecaseStatesChanged(listener: () => void): () => void {
    this._usecaseStateListeners.add(listener);
    return () => {
      this._usecaseStateListeners.delete(listener);
    };
  }

  private _UsecaseStatesByWorkspaceId: { [key: string]: UsecaseState[] } = {};

  private getLocaleStorageKey(workspaceKey: string): string {
    const portfolioIdentifier: string =
      PortfolioManager.GetPortfolio().applicationTitle;
    return `${portfolioIdentifier}|${workspaceKey}`;
  }

  private initializeUsecase(
    useCase: UsecaseDescription,
    parentWorkspaceKey: string,
    fixed: boolean,
    uowInitializationData?: any,
  ): UsecaseState {
    let uow: any = {};
    if (useCase.unitOfWorkDefaults) {
      uow = ArgumentMapper.resolveDynamicMapping(
        useCase.unitOfWorkDefaults,
        {},
        true,
      );
    }
    if (uowInitializationData) {
      ArgumentMapper.copyRecursive(uowInitializationData, uow);
    }
    const state: UsecaseInstanceState = {
      instanceKey: instanceKeyOf(uowInitializationData),
      defaultsKey: defaultsKeyOf(useCase.unitOfWorkDefaults),
      usecaseInstanceUid: uuidv4(),
      usecaseKey: useCase.usecaseKey,
      title: useCase.title,
      fixed: fixed,
      parentWorkspaceKey: parentWorkspaceKey,
      unitOfWork: uow,
    };
    return state;
  }

  getUsecaseState(workspaceKey: string, id: string): UsecaseState | undefined {
    const states: UsecaseState[] = this.getUsecaseStates(workspaceKey);
    return states.find((s) => s.usecaseInstanceUid == id);
  }

  getUsecaseStates(workspaceKey: string): UsecaseState[] {
    const workspace: WorkspaceDescription | undefined =
      PortfolioManager.GetModule().workspaces.find(
        (ws) => ws.workspaceKey == workspaceKey,
      );
    if (!workspace) {
      return [];
    }

    const usecaseStatesFromLocalStorage: UsecaseState[] =
      this.getStoredUsecaseStates(workspaceKey);

    const staticUsecaseAssignments: StaticUsecaseAssignment[] =
      PortfolioManager.GetModule().staticUsecaseAssignments.filter(
        (sua) => sua.targetWorkspaceKey == workspaceKey,
      );

    const unsavedStaticUsecaseAssignments: StaticUsecaseAssignment[] =
      staticUsecaseAssignments.filter(
        (sua) =>
          usecaseStatesFromLocalStorage.find(
            (l) => l.usecaseKey == sua.usecaseKey,
          ) == undefined,
      );
    const usecaseStatesFromUnsavedStaticUsecaseAssignments: UsecaseState[] =
      unsavedStaticUsecaseAssignments.map((sua) => {
        const useCase: UsecaseDescription | undefined =
          PortfolioManager.GetModule().usecases.find(
            (u) => u.usecaseKey == sua.usecaseKey,
          );
        if (!useCase) {
          console.error("No UsecaseDescription", sua);
          throw "No UsecaseDescription";
        }
        return this.initializeUsecase(
          useCase,
          workspaceKey,
          true,
          sua.initUnitOfWork,
        );
        // return {
        //   fixed: true,
        //   parentWorkspaceKey: workspaceKey,
        //   unitOfWork: sua.initUnitOfWork ? sua.initUnitOfWork : {},
        //   usecaseInstanceUid: uuidv4(),
        //   title: useCase!.title,
        //   usecaseKey: sua.usecaseKey,
        // };
      });
    const usecaseStates: UsecaseState[] =
      usecaseStatesFromUnsavedStaticUsecaseAssignments.concat(
        usecaseStatesFromLocalStorage,
      );
    // persist only when static usecases were added (this is called while rendering)
    if (usecaseStatesFromUnsavedStaticUsecaseAssignments.length > 0) {
      this.saveWorkspaceState(workspaceKey, usecaseStates);
    } else {
      this._UsecaseStatesByWorkspaceId[workspaceKey] = usecaseStates;
    }
    return usecaseStates;
  }

  private getStoredUsecaseStates(workspaceKey: string) {
    const usecaseStatesFromLocalStorageJson: string | null =
      localStorage.getItem(this.getLocaleStorageKey(workspaceKey));

    if (!usecaseStatesFromLocalStorageJson) return [];
    try {
      const parsed = JSON.parse(usecaseStatesFromLocalStorageJson);
      if (!Array.isArray(parsed)) return [];
      return parsed.map((state: UsecaseInstanceState) => {
        const declared: any = PortfolioManager.GetModule().usecases.find(
          (u) => u.usecaseKey == state.usecaseKey,
        )?.unitOfWorkDefaults;
        if (!declared) return state;
        return withCurrentDefaults(state, declared, () =>
          ArgumentMapper.resolveDynamicMapping(declared, {}, true),
        );
      });
    } catch {
      console.warn(
        `Ignoring invalid stored usecase states of '${workspaceKey}'`,
      );
      return [];
    }
  }

  getDynamicUsecaseStates(): UsecaseState[] {
    const workspaces: WorkspaceDescription[] =
      PortfolioManager.GetModule().workspaces;

    const usecaseStates: UsecaseState[] = [];
    for (const workspace of workspaces) {
      const usecaseStatesFromLocalStorage: UsecaseState[] =
        this.getStoredUsecaseStates(workspace.workspaceKey);
      for (const ucs of usecaseStatesFromLocalStorage.filter((u) => !u.fixed)) {
        usecaseStates.push(ucs);
      }
    }
    return usecaseStates;
  }

  public executeCommandByKey(commandKey: string, input: any) {
    const command: CommandDescription | undefined =
      PortfolioManager.GetModule().commands.find(
        (c) => c.uniqueCommandKey == commandKey,
      );
    if (!command) {
      console.error("No command with key", commandKey);
      return;
    }
    this.executeCommand(command, input, {});
  }

  public executeCommand(
    c: CommandDescription,
    input: any,
    sourceUseCaseUow: any,
  ): void {
    switch (c.commandType) {
      case "activate-workspace": {
        PortfolioManager.GetWorkspaceManager().activateWorkspace(
          c.targetWorkspaceKey!,
        );
        PortfolioManager.GetWorkspaceManager().setActiveMenuItem(
          c.uniqueCommandKey,
        );
        return;
      }
      case "start-usecase": {
        const uowData: any = ArgumentMapper.resolveDynamicMapping(
          c.initUnitOfWork,
          sourceUseCaseUow,
          false,
          input,
        );

        const navigated: boolean =
          PortfolioManager.GetWorkspaceManager().startUsecase(
            c.targetWorkspaceKey!,
            c.targetUsecaseKey!,
            uowData,
          );
        // commands without menu entry (events, toolbar) leave the marked entry as it is
        if (navigated && c.menuFolder !== "") {
          PortfolioManager.GetWorkspaceManager().setActiveMenuItem(
            c.uniqueCommandKey,
          );
        }
        return;
      }
      case "navigate": {
        const target = routerTargetOf(c.routerLink);
        if (!target) {
          console.error("navigate: no valid routerLink", c.routerLink);
          return;
        }
        if (target.kind == "external") {
          window.open(target.url, "_blank", "noopener,noreferrer");
        } else {
          this.navigateSafe(target.path);
        }
        return;
      }
      case "switch-scope": {
        if (!c.targetScopeKey || !c.targetScopeValue) {
          console.error("missing targetScope");
          return;
        }
        if (c.targetScopeValue.includes("://")) {
          const dynamicO: any = {
            targetScopeValue: null,
            mapDynamic: [{ use: c.targetScopeValue, for: "targetScopeValue" }],
          };
          const uowData: any = ArgumentMapper.resolveDynamicMapping(
            dynamicO,
            sourceUseCaseUow,
            false,
            input,
          );
          this.switchScope(c.targetScopeKey, uowData.targetScopeValue);
        } else {
          this.switchScope(c.targetScopeKey, c.targetScopeValue);
        }
        return;
      }
    }
    // called from click handlers: report instead of throwing into React
    console.error(
      `Command '${c.uniqueCommandKey}' has an unknown commandType '${c.commandType}'`,
    );
  }

  enterUsecase(usecaseState: UsecaseState): boolean {
    if (this.isModal(usecaseState)) {
      this.activateModal(usecaseState);
      return false;
    }
    this.navigateSafe(
      `${usecaseState.parentWorkspaceKey}/${usecaseState.usecaseInstanceUid}`,
    );
    return true;
  }

  loadInitialUsecaseStates(): UsecaseState[] {
    throw new Error("Method not implemented.");
  }

  // widgets of a closed use case may still report their last state while they unmount
  private _terminatedUsecases = new Set<string>();

  /** set by the shown workspace: the title of a tab follows the unit of work */
  onTitleChangedMethod: (() => void) | undefined = undefined;

  updateUsecaseState(changedState: UsecaseState) {
    if (this._terminatedUsecases.has(changedState.usecaseInstanceUid)) return;
    const storedUsecaseStates: UsecaseState[] = this.getStoredUsecaseStates(
      changedState.parentWorkspaceKey,
    );
    const storedUsecaseStateIndex: number = storedUsecaseStates.findIndex(
      (u) => u.usecaseInstanceUid == changedState.usecaseInstanceUid,
    );
    if (storedUsecaseStateIndex < 0) {
      console.error("no stored usecaseState", changedState.usecaseInstanceUid);
      return;
    }
    const titleBefore: string = this.getTitleForUseCase(
      storedUsecaseStates[storedUsecaseStateIndex],
    );
    storedUsecaseStates[storedUsecaseStateIndex] = changedState;
    this.saveWorkspaceState(
      changedState.parentWorkspaceKey,
      storedUsecaseStates,
    );
    if (this.getTitleForUseCase(changedState) != titleBefore) {
      this.onTitleChangedMethod?.();
    }
  }

  terminateUsecase(
    usecaseState: UsecaseState,
    navigateToParentWorkspace: boolean = true,
  ): void {
    const usecaseStates: UsecaseState[] = this.getUsecaseStates(
      usecaseState.parentWorkspaceKey,
    );
    const indexOfUsecaseState: number = usecaseStates.findIndex(
      (ucs) => ucs.usecaseInstanceUid == usecaseState.usecaseInstanceUid,
    );
    // an unknown instance must not remove another one (splice(-1) removes the last element)
    if (indexOfUsecaseState >= 0) {
      this._terminatedUsecases.add(usecaseState.usecaseInstanceUid);
      usecaseStates.splice(indexOfUsecaseState, 1);
      this.saveWorkspaceState(usecaseState.parentWorkspaceKey, usecaseStates);
    }

    if (navigateToParentWorkspace)
      this.navigateSafe(usecaseState.parentWorkspaceKey);

    this.deactivateModalMethod && this.deactivateModalMethod(usecaseState);
  }

  renderUsecase(usecaseState: UsecaseState, input: IWidget): JSX.Element {
    const usecase: UsecaseDescription | undefined =
      PortfolioManager.GetModule().usecases.find(
        (uc) => uc.usecaseKey == usecaseState.usecaseKey,
      );
    if (!usecase) {
      return <div>No Usecase Description</div>;
    }

    // check authentication
    if (
      !PortfolioManager.GetPortfolio().anonymousAccess?.authIndependentUsecases?.find(
        //TODO wildcards
        (uc) => uc == usecase.usecaseKey,
      )
    ) {
      if (!TokenService.isUiAuthenticated()) {
        console.warn(
          "Protected route -> navigate to login!",
          PortfolioManager.GetPortfolio(),
        );

        return (
          <LogonPage
            tokenSourceUid={
              PortfolioManager.GetPortfolio().primaryUiTokenSourceUid
            }
            portfolio={PortfolioLoader.GetPortfolioUrl()}
          ></LogonPage>
        );
      }
    }
    // check app scopes
    const workspaceDescription: WorkspaceDescription | undefined =
      PortfolioManager.GetModule().workspaces.find(
        (ws) => ws.workspaceKey == usecaseState.parentWorkspaceKey,
      );
    if (
      workspaceDescription &&
      workspaceDescription.requiredApplicationScopes
    ) {
      const runtimeTags: string[] =
        PortfolioManager.GetPortfolio().intialRuntimeTags || [];
      const hasAllRequiredScopes: boolean =
        workspaceDescription.requiredApplicationScopes.every((ras) =>
          runtimeTags.includes(ras),
        );
      if (!hasAllRequiredScopes) {
        return (
          <div className="p-4">
            You do not have the required permissions to access this workspace.
          </div>
        );
      }
    }
    const usecaseCommands: CommandDescription[] =
      PortfolioManager.GetModule().commands.filter(
        (c) => c.menuOwnerUsecaseKey == usecase.usecaseKey,
      );
    return (
      <UsecaseWrapper commands={usecaseCommands} usecaseState={usecaseState}>
        {this.renderWidget(usecase, input)}
      </UsecaseWrapper>
    );
  }

  renderWidget(usecaseDesc: UsecaseDescription, input: IWidget) {
    const widgetClass: string = usecaseDesc.widgetClass;
    const uow: any = input.state.unitOfWork;
    // tables, forms, guifad, ... of CommonComponents
    const standardModule = findStandardModule(widgetClass);
    if (standardModule) {
      const StandardModule = standardModule.component;
      return (
        <StandardModule
          key={input.state.usecaseInstanceUid}
          widget={input}
        ></StandardModule>
      );
    }
    // widgets that belong to the shell; upper and lower case do not matter
    const builtIn: string = widgetClass.toLowerCase();
    if (builtIn == "portfoliochooser") {
      const portfolioLocation: string = PortfolioManager.GetPortfolioLocation();
      return (
        <PortfolioSelector
          url={portfolioLocation}
          onPortfolioSelected={(portfolioUrl: string) =>
            this.navigateSafe(`?portfolio=${portfolioUrl}`)
          }
        ></PortfolioSelector>
      );
    }
    if (builtIn == "debug") {
      return <DebugWidget widget={input}></DebugWidget>;
    }
    if (builtIn == "guifadfuse") {
      return (
        <GuifadFuse
          fuseUrl={uow.fuseUrl}
          rootEntityName={uow.rootEntityName}
          routePattern={uow.routePattern ? uow.routePattern : "body"}
        ></GuifadFuse>
      );
    }
    if (builtIn == "scopeselection") {
      const scopeDataSource = DatasourceManager.Instance().tryGetDataSource(
        uow.entityName,
      );
      if (!scopeDataSource) {
        return <div className="p-4">No data source for '{uow.entityName}'</div>;
      }
      return (
        <EntitySelection
          dataSource={scopeDataSource}
          onRecordSelected={(sr) => {
            if (!sr) {
              this.terminateUsecase(input.state, false);
              return;
            }
            this.switchScope(uow.scopeKey, sr);
          }}
          layoutDescription={uow.layoutDescription}
        ></EntitySelection>
      );
    }
    if (builtIn == "login") {
      return (
        <LogonPage
          tokenSourceUid={
            PortfolioManager.GetPortfolio().primaryUiTokenSourceUid
          }
          portfolio={PortfolioLoader.GetPortfolioUrl()}
        ></LogonPage>
      );
    }
    if (builtIn == "demo") {
      return <Demo widget={input}></Demo>;
    }
    const remoteWidgetDesc: RemoteWidgetDescription | null =
      this.parseWidgetClass(widgetClass, input);
    if (remoteWidgetDesc) {
      this.resolveRemoteUrl(usecaseDesc, remoteWidgetDesc, input);

      return (
        <FederatedComponentProxy
          scope={remoteWidgetDesc.scope}
          module={remoteWidgetDesc.module}
          url={remoteWidgetDesc.url}
          inputData={remoteWidgetDesc.inputData}
        ></FederatedComponentProxy>
      );
    }

    return <div>Invalid Widget Class</div>;
  }

  private resolveRemoteUrl(
    usecaseDesc: UsecaseDescription,
    remoteWidgetDesc: RemoteWidgetDescription,
    input: IWidget,
  ) {
    // Only modify if url is not absolute (does not start with http:// or https://)
    const url = remoteWidgetDesc.url;
    if (!new RegExp("^(?:[a-z+]+:)?//", "i").test(url)) {
      // relative urls are relative to the folder of the module.json that declared the usecase
      const base: string | undefined = (usecaseDesc as any)
        .moduleFinalPathWithoutFilename;
      if (!base) return;
      const baseEndsWithSlash = base.endsWith("/");
      const urlStartsWithSlash = url.startsWith("/");
      if (baseEndsWithSlash && urlStartsWithSlash) {
        remoteWidgetDesc.url = base + url.substring(1);
      } else if (!baseEndsWithSlash && !urlStartsWithSlash) {
        remoteWidgetDesc.url = base + "/" + url;
      } else {
        remoteWidgetDesc.url = base + url;
      }
    }
  }

  parseWidgetClass(
    widgetClass: string,
    input: IWidget,
  ): RemoteWidgetDescription | null {
    try {
      let result: RemoteWidgetDescription | undefined = JSON.parse(widgetClass);
      if (result) {
        result.inputData = input;
        return result;
      }
    } catch {
      console.error(
        `Unknown widget class (neither built-in nor a remote widget description): ${widgetClass}`,
      );
      return null;
    }
    return null;
  }

  tryStartGuifad(r: any, es: EntitySchema) {
    const usecase: UsecaseDescription | undefined =
      PortfolioManager.GetModule().usecases.find(
        (uc) => uc.usecaseKey == es.name,
      );
    if (!usecase) return;
    const command: CommandDescription | undefined =
      PortfolioManager.GetModule().commands.find(
        (c) => c.targetUsecaseKey == usecase.usecaseKey,
      );
    if (!command) return;
    this.executeCommand(command, { record: r }, {});
  }
}
