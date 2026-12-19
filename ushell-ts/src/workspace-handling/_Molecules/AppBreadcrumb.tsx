import React from "react";

export class AppBreadcrumbItem {
  id: string = "";
  label: string = "";
  onClicked: () => void = () => {};
}

/**
 * Appends an item - or, if it is already part of the trail, cuts the trail back to it.
 * Returns the unchanged array when nothing changes (no re-render).
 */
export function pushBreadcrumbItem(
  items: AppBreadcrumbItem[],
  item: AppBreadcrumbItem,
): AppBreadcrumbItem[] {
  const index = items.findIndex((bi) => bi.id == item.id);
  if (index < 0) return [...items, item];
  if (index == items.length - 1) return items;
  return items.slice(0, index + 1);
}

/** Cuts the trail back to the given item ('' clears it); unknown ids leave it unchanged. */
export function forceBreadcrumbItem(
  items: AppBreadcrumbItem[],
  id: string,
): AppBreadcrumbItem[] {
  if (id == "") return items.length > 0 ? [] : items;
  const index = items.findIndex((bi) => bi.id == id);
  if (index < 0 || index == items.length - 1) return items;
  return items.slice(0, index + 1);
}

const AppBreadcrumb: React.FC<{ items: AppBreadcrumbItem[] }> = ({ items }) => {
  return (
    <div className="flex gap-1 items-center content-center">
      {items.map((bi, i) => (
        <div key={bi.id} className="flex items-center content-center">
          <button
            type="button"
            className="hover:bg-menuHover dark:hover:bg-menuHoverDark p-1 px-2 rounded-xs cursor-pointer"
            onClick={() => bi.onClicked && bi.onClicked()}
          >
            {bi.label}
          </button>
          {i < items.length - 1 && <div>/</div>}
        </div>
      ))}
    </div>
  );
};

export default AppBreadcrumb;
