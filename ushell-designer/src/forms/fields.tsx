import React, { useId } from "react";
import {
  Button,
  Card,
  FormField,
  Icon,
  IconButton,
  Select,
  Switch,
  TextArea,
  TextInput,
} from "ushell-common-components";

/** a group of fields */
export const Section: React.FC<{
  title: string;
  description?: React.ReactNode;
  children?: React.ReactNode;
  defaultCollapsed?: boolean;
}> = ({ title, description, children, defaultCollapsed }) => (
  <Card
    title={title}
    description={description}
    collapsible
    defaultCollapsed={defaultCollapsed}
    headingLevel={3}
  >
    <div className="flex flex-col gap-4">{children}</div>
  </Card>
);

/** marks fields the shell does not evaluate (the server may) */
export const NotByShell: React.FC<{ who?: string }> = ({ who }) => (
  <span className="text-xs text-fg-subtle">
    {who
      ? `Evaluated by ${who}, not by the shell.`
      : "Not evaluated by the shell yet."}
  </span>
);

const describe = (description?: React.ReactNode, note?: React.ReactNode) =>
  description || note ? (
    <>
      {description}
      {description && note ? " " : null}
      {note}
    </>
  ) : undefined;

export const TextField: React.FC<{
  label: string;
  value: string | null | undefined;
  onChange: (value: string) => void;
  description?: React.ReactNode;
  note?: React.ReactNode;
  placeholder?: string;
  /** proposals, free text stays possible */
  suggestions?: string[];
  error?: string;
  required?: boolean;
  monospace?: boolean;
}> = ({
  label,
  value,
  onChange,
  description,
  note,
  placeholder,
  suggestions,
  error,
  required,
  monospace,
}) => {
  const listId: string = useId();
  return (
    <FormField
      label={label}
      description={describe(description, note)}
      error={error}
      required={required}
    >
      <TextInput
        value={value ?? ""}
        onChange={onChange}
        placeholder={placeholder}
        list={suggestions && suggestions.length ? listId : undefined}
        inputClassName={monospace ? "font-mono" : undefined}
      />
      {suggestions && suggestions.length > 0 && (
        <datalist id={listId}>
          {suggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </FormField>
  );
};

export const SwitchField: React.FC<{
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  description?: React.ReactNode;
  note?: React.ReactNode;
}> = ({ label, checked, onChange, description, note }) => (
  <Switch
    label={label}
    description={describe(description, note)}
    checked={checked}
    onChange={onChange}
  />
);

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  description,
  note,
  placeholder,
}: {
  label: string;
  value: T | null | undefined;
  options: { value: T; label: string; description?: string }[];
  onChange: (value: T | null) => void;
  description?: React.ReactNode;
  note?: React.ReactNode;
  placeholder?: string;
}) {
  return (
    <FormField label={label} description={describe(description, note)}>
      <Select
        options={options}
        value={value ?? null}
        onChange={(v) => onChange(v as T | null)}
        placeholder={placeholder}
        clearable={!!placeholder}
      />
    </FormField>
  );
}

/** a list of texts, one per line */
export const LinesField: React.FC<{
  label: string;
  value: string[] | null | undefined;
  onChange: (value: string[]) => void;
  description?: React.ReactNode;
  note?: React.ReactNode;
}> = ({ label, value, onChange, description, note }) => (
  <FormField
    label={label}
    description={describe(description ?? "One per line.", note)}
  >
    <TextArea
      value={(value ?? []).join("\n")}
      onChange={(text) =>
        onChange(
          text
            .split("\n")
            .map((l) => l.trim())
            .filter((l, i, all) => l != "" || i == all.length - 1),
        )
      }
      onBlur={() => onChange((value ?? []).filter((l) => l != ""))}
      rows={Math.min(8, Math.max(2, (value ?? []).length + 1))}
      textAreaClassName="font-mono text-sm"
    />
  </FormField>
);

/** a map of texts: one row per entry */
export const KeyValueField: React.FC<{
  label: string;
  value: { [key: string]: string } | null | undefined;
  onChange: (value: { [key: string]: string }) => void;
  keyLabel?: string;
  valueLabel?: string;
  keySuggestions?: string[];
  valueSuggestions?: string[];
  description?: React.ReactNode;
  note?: React.ReactNode;
}> = ({
  label,
  value,
  onChange,
  keyLabel = "Key",
  valueLabel = "Value",
  keySuggestions,
  valueSuggestions,
  description,
  note,
}) => {
  const entries: [string, string][] = Object.entries(value ?? {}).map(
    ([k, v]) => [k, String(v)],
  );
  const keysId: string = useId();
  const valuesId: string = useId();
  const set = (next: [string, string][]) => onChange(Object.fromEntries(next));
  return (
    <FormField label={label} description={describe(description, note)}>
      <div role="group" aria-label={label} className="flex flex-col gap-2">
        {entries.map(([k, v], i) => (
          <div key={i} className="flex items-center gap-2">
            <TextInput
              aria-label={`${keyLabel} ${i + 1}`}
              value={k}
              list={keySuggestions?.length ? keysId : undefined}
              onChange={(nk) =>
                set(entries.map((e, j) => (j == i ? [nk, e[1]] : e)))
              }
              className="min-w-0 flex-1"
            />
            <TextInput
              aria-label={`${valueLabel} ${i + 1}`}
              value={v}
              list={valueSuggestions?.length ? valuesId : undefined}
              onChange={(nv) =>
                set(entries.map((e, j) => (j == i ? [e[0], nv] : e)))
              }
              className="min-w-0 flex-1"
            />
            <IconButton
              label={`Remove ${k || "entry"}`}
              icon={<Icon name="x" />}
              onClick={() => set(entries.filter((_, j) => j != i))}
            />
          </div>
        ))}
        <div>
          <Button
            size="small"
            variant="subtle"
            icon={<Icon name="plus" />}
            disabled={entries.some(([k]) => k == "")}
            onClick={() => set([...entries, ["", ""]])}
          >
            Add {keyLabel.toLowerCase()}
          </Button>
        </div>
        {keySuggestions && keySuggestions.length > 0 && (
          <datalist id={keysId}>
            {keySuggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        )}
        {valueSuggestions && valueSuggestions.length > 0 && (
          <datalist id={valuesId}>
            {valueSuggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        )}
      </div>
    </FormField>
  );
};

/** an ordered list of texts with proposals (module urls, ...) */
export const ListField: React.FC<{
  label: string;
  itemLabel: string;
  value: string[] | null | undefined;
  onChange: (value: string[]) => void;
  suggestions?: string[];
  description?: React.ReactNode;
  note?: React.ReactNode;
}> = ({
  label,
  itemLabel,
  value,
  onChange,
  suggestions,
  description,
  note,
}) => {
  const items: string[] = value ?? [];
  const listId: string = useId();
  const move = (from: number, to: number) => {
    const next: string[] = [...items];
    next.splice(to, 0, ...next.splice(from, 1));
    onChange(next);
  };
  return (
    <FormField label={label} description={describe(description, note)}>
      <div role="group" aria-label={label} className="flex flex-col gap-2">
        {items.map((item, i) => (
          <div key={i} className="flex items-center gap-1">
            <TextInput
              aria-label={`${itemLabel} ${i + 1}`}
              value={item}
              list={suggestions?.length ? listId : undefined}
              onChange={(v) => onChange(items.map((x, j) => (j == i ? v : x)))}
              className="min-w-0 flex-1"
              inputClassName="font-mono"
            />
            <IconButton
              label={`Move ${item || itemLabel} up`}
              icon={<Icon name="arrow-up" />}
              disabled={i == 0}
              onClick={() => move(i, i - 1)}
            />
            <IconButton
              label={`Move ${item || itemLabel} down`}
              icon={<Icon name="arrow-down" />}
              disabled={i == items.length - 1}
              onClick={() => move(i, i + 1)}
            />
            <IconButton
              label={`Remove ${item || itemLabel}`}
              icon={<Icon name="x" />}
              onClick={() => onChange(items.filter((_, j) => j != i))}
            />
          </div>
        ))}
        <div>
          <Button
            size="small"
            variant="subtle"
            icon={<Icon name="plus" />}
            disabled={items.some((x) => x == "")}
            onClick={() => onChange([...items, ""])}
          >
            Add {itemLabel.toLowerCase()}
          </Button>
        </div>
        {suggestions && suggestions.length > 0 && (
          <datalist id={listId}>
            {suggestions.map((s) => (
              <option key={s} value={s} />
            ))}
          </datalist>
        )}
      </div>
    </FormField>
  );
};

/** a number; empty removes it */
export const NumberField: React.FC<{
  label: string;
  value: number | null | undefined;
  onChange: (value: number | undefined) => void;
  description?: React.ReactNode;
  note?: React.ReactNode;
}> = ({ label, value, onChange, description, note }) => (
  <FormField label={label} description={describe(description, note)}>
    <TextInput
      type="number"
      value={value === null || value === undefined ? "" : String(value)}
      onChange={(v) =>
        onChange(v.trim() == "" || isNaN(Number(v)) ? undefined : Number(v))
      }
      className="w-40"
    />
  </FormField>
);
