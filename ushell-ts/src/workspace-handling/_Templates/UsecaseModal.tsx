import React from "react";
import { UsecaseState } from "ushell-modulebase";
import { PortfolioManager } from "../../portfolio-handling/PortfolioManager";
import { WidgetHost } from "../../portfolio-handling/WidgetHost";
import { Modal } from "ushell-common-components";

const UsecaseModal: React.FC<{
  usecaseState: UsecaseState;
  terminate: () => void;
}> = ({ usecaseState, terminate }) => {
  return (
    <Modal
      title={usecaseState.title}
      // top="10px"
      // bottom="10%"
      // left="15%"
      // right="15%"
      terminate={terminate}
    >
      <div style={{ minWidth: "400px", minHeight: "400px" }}>
        {PortfolioManager.GetWorkspaceManager().renderUsecase(usecaseState, {
          state: usecaseState,
          widgetHost: new WidgetHost(usecaseState),
        })}
      </div>
    </Modal>
  );
};

export default UsecaseModal;
