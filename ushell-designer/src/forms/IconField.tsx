import React, { useMemo, useState } from "react";
import {
  Button,
  Dialog,
  EmptyState,
  FormField,
  getIconNames,
  hasIcon,
  Icon,
  iconGroups,
  SearchInput,
  TextInput,
} from "ushell-common-components";

/** the icons by group, the registered ones that are in no group last */
function iconGroupsWithOwn(): { title: string; names: string[] }[] {
  const groups = Object.entries(iconGroups).map(([title, icons]) => ({
    title,
    names: Object.keys(icons),
  }));
  const grouped = new Set<string>(groups.flatMap((g) => g.names));
  const own: string[] = getIconNames().filter((n) => !grouped.has(n));
  return own.length ? [...groups, { title: "Own icons", names: own }] : groups;
}

/** search, group by group: every icon of the shell to click */
export const IconChooser: React.FC<{
  value: string | null | undefined;
  onChoose: (name: string) => void;
}> = ({ value, onChoose }) => {
  const [search, setSearch] = useState("");
  const all = useMemo(iconGroupsWithOwn, []);
  const term: string = search.trim().toLowerCase();
  const groups = all
    .map((g) => ({
      title: g.title,
      names: g.names.filter(
        (n) => n.includes(term) || g.title.toLowerCase().includes(term),
      ),
    }))
    .filter((g) => g.names.length > 0);
  return (
    <div className="flex flex-col gap-4">
      <SearchInput
        aria-label="Search icons"
        placeholder="Search, e.g. user, money, calendar"
        value={search}
        onChange={setSearch}
        data-autofocus
      />
      {groups.length == 0 && (
        <EmptyState kind="search" size="small" title="No icon found" />
      )}
      {groups.map((g) => (
        <section key={g.title} aria-label={g.title}>
          <h4 className="m-0 mb-1 text-sm font-semibold text-fg">{g.title}</h4>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-1">
            {g.names.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={name == value}
                onClick={() => onChoose(name)}
                className={
                  "flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs text-fg hover:bg-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary " +
                  (name == value ? "bg-primary-subtle font-semibold" : "")
                }
              >
                <Icon name={name} size="small" />
                <span className="min-w-0 truncate font-mono">{name}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
};

/**
 * An icon of the shell: its name (also older names like fa-users), a preview and a choice of all
 * icons. An unknown name is shown as such: the shell shows nothing for it.
 */
export const IconField: React.FC<{
  label: string;
  value: string | null | undefined;
  /** '' when the icon is removed */
  onChange: (value: string) => void;
  description?: React.ReactNode;
  placeholder?: string;
}> = ({ label, value, onChange, description, placeholder }) => {
  const [choosing, setChoosing] = useState(false);
  const name: string = (value ?? "").trim();
  const unknown: boolean = !!name && !hasIcon(name);
  return (
    <FormField
      label={label}
      description={
        unknown ? (
          <span className="text-warning">
            Unknown icon: the shell shows nothing for it.
          </span>
        ) : (
          description
        )
      }
    >
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <TextInput
            value={value ?? ""}
            onChange={onChange}
            placeholder={placeholder}
            inputClassName="font-mono"
            prefix={
              name && !unknown ? (
                <Icon name={name} size="small" label={`Icon ${name}`} />
              ) : (
                <Icon name="circle" size="small" />
              )
            }
          />
        </div>
        <Button
          size="small"
          icon={<Icon name="layout-grid" size="small" />}
          onClick={() => setChoosing(true)}
          aria-label={`Choose ${label.toLowerCase()}`}
        >
          Choose
        </Button>
      </div>
      <Dialog
        open={choosing}
        onClose={() => setChoosing(false)}
        title={`Choose ${label.toLowerCase()}`}
        size="large"
        footer={
          <>
            {name && (
              <Button
                onClick={() => {
                  onChange("");
                  setChoosing(false);
                }}
              >
                No icon
              </Button>
            )}
            <Button onClick={() => setChoosing(false)}>Cancel</Button>
          </>
        }
      >
        {choosing && (
          <IconChooser
            value={name}
            onChoose={(n) => {
              onChange(n);
              setChoosing(false);
            }}
          />
        )}
      </Dialog>
    </FormField>
  );
};

export default IconField;
