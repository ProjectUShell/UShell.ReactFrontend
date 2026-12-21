import React, { useEffect, useState } from "react";
import {
  Button,
  EmptyState,
  Icon,
  IconButton,
  TextInput,
} from "ushell-common-components";
import JsonField from "./JsonField";

/**
 * A list of entries on the left, the selected entry on the right: workspaces, use cases, commands.
 * New, copy and delete; the filter searches the label and the key.
 */
function ListEditor<T>({
  title,
  items,
  onChange,
  keyOf,
  labelOf,
  hintOf,
  iconOf,
  newItem,
  copyOf,
  renderDetail,
  selected,
  onSelect,
  itemName,
  emptyText,
}: {
  title: string;
  items: T[];
  onChange: (items: T[]) => void;
  keyOf: (item: T) => string;
  labelOf: (item: T) => string;
  hintOf?: (item: T) => React.ReactNode;
  iconOf?: (item: T) => string | undefined;
  newItem: () => T;
  copyOf: (item: T) => T;
  renderDetail: (item: T, set: (item: T) => void) => React.ReactNode;
  /** key of the selected entry (controlled from outside, e.g. a link of another tab) */
  selected?: string | null;
  onSelect?: (key: string | null) => void;
  itemName: string;
  emptyText: string;
}) {
  const [ownSelected, setOwnSelected] = useState<number>(0);
  const [filter, setFilter] = useState("");
  // the selected entry as JSON instead of the form
  const [asJson, setAsJson] = useState(false);
  // a key from outside wins; when it is gone (renamed) the position stays
  const wanted: number =
    selected !== undefined && selected !== null
      ? items.findIndex((i) => keyOf(i) == selected)
      : -1;
  const index: number =
    wanted >= 0 ? wanted : Math.min(ownSelected, items.length - 1);
  useEffect(() => {
    if (wanted >= 0 && wanted != ownSelected) setOwnSelected(wanted);
  }, [wanted, ownSelected]);
  const select = (i: number) => {
    setOwnSelected(i);
    onSelect?.(i >= 0 && items[i] ? keyOf(items[i]) : null);
  };
  useEffect(() => {
    if (ownSelected >= items.length && items.length > 0)
      setOwnSelected(items.length - 1);
  }, [items.length, ownSelected]);

  const shown: number[] = items
    .map((_, i) => i)
    .filter((i) => {
      const f: string = filter.trim().toLowerCase();
      return (
        !f ||
        labelOf(items[i]).toLowerCase().includes(f) ||
        keyOf(items[i]).toLowerCase().includes(f)
      );
    });
  const current: T | undefined = items[index];

  return (
    <div className="grid min-h-0 grid-cols-1 gap-gap lg:grid-cols-[minmax(14rem,18rem)_1fr]">
      <section
        aria-label={title}
        className="flex min-h-0 flex-col gap-2 rounded-panel border border-border bg-surface p-2"
      >
        <div className="flex items-center gap-1">
          <TextInput
            aria-label={`Filter ${title.toLowerCase()}`}
            placeholder="Filter…"
            value={filter}
            onChange={setFilter}
            className="min-w-0 flex-1"
          />
          <IconButton
            label={`New ${itemName}`}
            icon={<Icon name="plus" />}
            onClick={() => {
              onChange([...items, newItem()]);
              select(items.length);
            }}
          />
        </div>
        <ul className="m-0 flex max-h-[60vh] list-none flex-col gap-0.5 overflow-auto p-0">
          {shown.map((i) => {
            const item: T = items[i];
            const icon: string | undefined = iconOf?.(item);
            return (
              <li key={i}>
                <button
                  type="button"
                  aria-current={i == index ? "true" : undefined}
                  onClick={() => select(i)}
                  className={
                    "flex w-full items-center gap-2 rounded-control px-2 py-1.5 text-left text-sm focus-visible:ushell-focus " +
                    (i == index ? "bg-selected" : "hover:bg-hover")
                  }
                >
                  {icon !== undefined && (
                    <span className="flex size-4 shrink-0 items-center text-fg-muted [&_svg]:size-4">
                      {icon ? <Icon name={icon} /> : null}
                    </span>
                  )}
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate">
                      {labelOf(item) || "(no name)"}
                    </span>
                    <span className="truncate font-mono text-xs text-fg-subtle">
                      {keyOf(item)}
                    </span>
                    {hintOf && (
                      <span className="truncate text-xs text-fg-muted">
                        {hintOf(item)}
                      </span>
                    )}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
        {items.length == 0 && (
          <p className="m-0 p-2 text-sm text-fg-muted">{emptyText}</p>
        )}
      </section>
      <div className="min-w-0">
        {current ? (
          <div className="flex flex-col gap-gap">
            <div className="flex items-center justify-end gap-1">
              <Button
                size="small"
                variant="subtle"
                icon={<Icon name={asJson ? "list" : "code"} />}
                aria-pressed={asJson}
                onClick={() => setAsJson(!asJson)}
              >
                {asJson ? "Form" : "JSON"}
              </Button>
              <Button
                size="small"
                variant="subtle"
                icon={<Icon name="copy" />}
                onClick={() => {
                  const copy: T = copyOf(current);
                  const next: T[] = [...items];
                  next.splice(index + 1, 0, copy);
                  onChange(next);
                  select(index + 1);
                }}
              >
                Copy
              </Button>
              <Button
                size="small"
                variant="subtle"
                icon={<Icon name="trash-2" />}
                onClick={() => {
                  onChange(items.filter((_, i) => i != index));
                  select(Math.max(0, index - 1));
                }}
              >
                Delete {itemName}
              </Button>
            </div>
            {asJson ? (
              <JsonField
                label={`${labelOf(current) || keyOf(current) || itemName} as JSON`}
                rows={20}
                value={current}
                onChange={(changed) => {
                  if (
                    changed &&
                    typeof changed == "object" &&
                    !Array.isArray(changed)
                  )
                    onChange(
                      items.map((x, i) => (i == index ? (changed as T) : x)),
                    );
                }}
                description="Changes count as soon as the text is valid JSON. Renaming the key here does not change references."
              />
            ) : (
              renderDetail(current, (changed) =>
                onChange(items.map((x, i) => (i == index ? changed : x))),
              )
            )}
          </div>
        ) : (
          <EmptyState title={`No ${itemName} yet`} description={emptyText} />
        )}
      </div>
    </div>
  );
}

export default ListEditor;
