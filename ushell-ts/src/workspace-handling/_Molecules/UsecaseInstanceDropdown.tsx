import React, { useEffect, useState } from "react";
import { Icon, IconButton } from "ushell-common-components";
import { UsecaseState } from "ushell-modulebase";
import { WorkspaceManager } from "../WorkspaceManager";

/** true when the use case is the page shown now */
const isCurrent = (state: UsecaseState): boolean =>
  decodeURIComponent(
    window.location.pathname.split("/").filter(Boolean).pop() ?? "",
  ) == state.usecaseInstanceUid;

/** icon of the top bar entry */
export const UsecaseInstanceDropdownButton: React.FC<{
  workspaceManager: WorkspaceManager;
}> = () => <Icon name="layers" />;

/** the open use cases, up to date when they are opened, changed or closed */
export function useOpenUsecaseStates(
  workspaceManager: WorkspaceManager,
): UsecaseState[] {
  const [, setVersion] = useState(0);
  useEffect(
    () =>
      workspaceManager.onUsecaseStatesChanged(() => setVersion((v) => v + 1)),
    [workspaceManager],
  );
  return workspaceManager.getDynamicUsecaseStates();
}

/** number of open use cases (nothing for none) */
export const OpenUsecaseCount: React.FC<{
  workspaceManager: WorkspaceManager;
}> = ({ workspaceManager }) => {
  const count: number = useOpenUsecaseStates(workspaceManager).length;
  return count > 0 ? <>{count}</> : null;
};

/** the open use cases: open one, close one or all */
export const UsecaseInstanceDropdownContent: React.FC<{
  workspaceManager: WorkspaceManager;
}> = ({ workspaceManager }) => {
  const states: UsecaseState[] = useOpenUsecaseStates(workspaceManager);
  const close = (state: UsecaseState) => workspaceManager.closeUsecase(state);
  return (
    <div className="flex w-80 flex-col py-1" aria-label="Open use cases">
      <div className="flex items-center justify-between px-3 py-1.5">
        <span className="text-sm font-semibold">Open use cases</span>
        {states.length > 1 && (
          <button
            type="button"
            className="rounded-control px-1.5 py-0.5 text-xs text-primary-text hover:bg-hover focus-visible:ushell-focus"
            onClick={() => {
              states.forEach((s) => workspaceManager.closeUsecase(s));
            }}
          >
            Close all
          </button>
        )}
      </div>
      {states.length == 0 && (
        <p className="m-0 px-3 pb-2 text-sm text-fg-muted">
          Nothing open. Use cases opened from lists or commands appear here.
        </p>
      )}
      <ul className="m-0 flex list-none flex-col p-0">
        {states.map((state) => {
          const title: string =
            workspaceManager.getTitleForUseCase(state) || state.usecaseKey;
          const current: boolean = isCurrent(state);
          return (
            <li
              key={state.usecaseInstanceUid}
              className={
                "mx-1 flex items-center gap-1 rounded-control " +
                (current ? "bg-selected" : "hover:bg-hover")
              }
            >
              <button
                type="button"
                aria-current={current ? "page" : undefined}
                className="flex min-w-0 flex-1 items-center gap-2 rounded-control px-2 py-1.5 text-left text-sm focus-visible:ushell-focus [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-fg-muted"
                onClick={() => workspaceManager.enterUsecase(state)}
              >
                {workspaceManager.getIconForUseCase(state) ?? (
                  <Icon name="file" />
                )}
                <span className="truncate" title={title}>
                  {title}
                </span>
              </button>
              <span
                // closing keeps the list open
                onClick={(e) => e.stopPropagation()}
              >
                <IconButton
                  label={`Close ${title}`}
                  icon={<Icon name="x" />}
                  size="small"
                  showTooltip={false}
                  onClick={() => close(state)}
                />
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
