import React, { useEffect } from "react";
import { useParams } from "react-router-dom";
import { UsecaseState } from "ushell-modulebase";
import { TabControl } from "ushell-common-components";
import { TabItem } from "../TabItem";
import { PortfolioManager } from "../../portfolio-handling/PortfolioManager";
import { WidgetHost } from "../../portfolio-handling/WidgetHost";
import PortfolioView from "../../portfolio-handling/_Organisms/PortfolioView";
import { PortfolioLoader } from "../../portfolio-handling/PortfolioLoader";
import LogonPage from "../../authentication/Components/LogonPage";

/**
 * Renders the active usecase(s) of the workspace addressed by the route
 * (`/:workspaceKey/:usecaseId`); without a workspace the landing workspace of the portfolio.
 */
const Workspace: React.FC<{}> = () => {
  const { workspaceKey, usecaseId } = useParams();
  const workspaceManager = PortfolioManager.GetWorkspaceManager();

  // highlight the menu entry of the shown workspace (after rendering, it updates the shell state)
  useEffect(() => {
    workspaceManager.trySetActiveMenuItem(workspaceKey || "");
  }, [workspaceManager, workspaceKey]);

  if (!workspaceKey) {
    const homeWorkspaceKey: string =
      PortfolioManager.GetPortfolio().landingWorkspaceName;
    const staticUsecaseStates: UsecaseState[] = workspaceManager
      .getUsecaseStates(homeWorkspaceKey)
      .filter((ucs) => ucs.fixed);
    if (staticUsecaseStates.length == 0) {
      return <PortfolioView></PortfolioView>;
    }
    return workspaceManager.renderUsecase(staticUsecaseStates[0], {
      state: staticUsecaseStates[0],
      widgetHost: new WidgetHost(),
    });
  }

  const usecaseStates: UsecaseState[] =
    workspaceManager.getUsecaseStates(workspaceKey);

  let activeUsecaseState: UsecaseState | undefined = usecaseStates.find(
    (ucs) => ucs.usecaseInstanceUid == usecaseId,
  );
  if (!activeUsecaseState) {
    activeUsecaseState = usecaseStates.find((ucs) => ucs.fixed);
  }
  if (!activeUsecaseState) {
    if (workspaceKey == "login") {
      return (
        <LogonPage
          tokenSourceUid={""}
          portfolio={PortfolioLoader.GetPortfolioUrl()}
        ></LogonPage>
      );
    }
    return <div className="p-4">Empty Workspace</div>;
  }

  if (usecaseStates.length == 1) {
    return workspaceManager.renderUsecase(activeUsecaseState, {
      state: activeUsecaseState,
      widgetHost: new WidgetHost(),
    });
  }

  const tabItems: TabItem[] = workspaceManager.getTabItems(usecaseStates);
  const activeIndex: number = tabItems.findIndex(
    (ti) => ti.id == activeUsecaseState!.usecaseInstanceUid,
  );

  return (
    <div className="w-full h-full flex">
      <TabControl
        tabItems={tabItems}
        initialActiveTabIndex={activeIndex}
        onTabClose={(ti: TabItem) => workspaceManager.terminateUsecase(ti.tag)}
        onTabChange={(ti: TabItem) => workspaceManager.enterUsecase(ti.tag)}
      ></TabControl>
    </div>
  );
};

export default Workspace;
