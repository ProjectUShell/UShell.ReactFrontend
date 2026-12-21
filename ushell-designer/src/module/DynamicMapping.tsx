import React, { useId } from "react";
import {
  Button,
  FormField,
  Icon,
  IconButton,
  TextInput,
} from "ushell-common-components";
import JsonField from "../forms/JsonField";
import { JsonObject } from "../model/jsonDocument";

/**
 * A parameter object with fixed values and `mapDynamic` (values taken when the command runs, e.g.
 * `unitOfWork://selectedKeys.0` -> `fixedValues.PersonId`). Empty: undefined.
 */
const DynamicMapping: React.FC<{
  label: string;
  value: JsonObject | undefined;
  onChange: (value: JsonObject | undefined) => void;
  sources: { value: string; label: string }[];
  targets: { value: string; label: string }[];
  description?: React.ReactNode;
}> = ({ label, value, onChange, sources, targets, description }) => {
  const sourcesId: string = useId();
  const targetsId: string = useId();
  const mappings: JsonObject[] = Array.isArray(value?.mapDynamic)
    ? value!.mapDynamic
    : [];
  const fixed: JsonObject = { ...(value ?? {}) };
  delete fixed.mapDynamic;
  const build = (nextFixed: JsonObject | undefined, next: JsonObject[]) => {
    const result: JsonObject = { ...(nextFixed ?? {}) };
    if (next.length) result.mapDynamic = next;
    onChange(Object.keys(result).length ? result : undefined);
  };
  const setMapping = (i: number, key: string, v: string) =>
    build(
      fixed,
      mappings.map((m, j) => (j == i ? { ...m, [key]: v } : m)),
    );
  return (
    <section aria-label={label} className="flex flex-col gap-3">
      <div>
        <div className="text-sm font-medium">{label}</div>
        {description && (
          <div className="text-xs text-fg-muted">{description}</div>
        )}
      </div>
      <FormField
        label="Values taken when the command runs"
        description="Source: the use case it starts from, the event, a new id or the time. Target: the parameter of the use case it starts."
      >
        <div className="flex flex-col gap-2">
          {mappings.map((m, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <TextInput
                aria-label={`Source ${i + 1}`}
                value={m.use ?? ""}
                list={sourcesId}
                onChange={(v) => setMapping(i, "use", v)}
                className="min-w-0 flex-1"
                inputClassName="font-mono"
                placeholder="unitOfWork://selectedKeys.0"
              />
              <Icon name="arrow-right" size={16} />
              <TextInput
                aria-label={`Target ${i + 1}`}
                value={m.for ?? ""}
                list={targetsId}
                onChange={(v) => setMapping(i, "for", v)}
                className="min-w-0 flex-1"
                inputClassName="font-mono"
                placeholder="recordKey"
              />
              <IconButton
                label={`Remove value ${i + 1}`}
                icon={<Icon name="x" />}
                onClick={() =>
                  build(
                    fixed,
                    mappings.filter((_, j) => j != i),
                  )
                }
              />
            </div>
          ))}
          <div>
            <Button
              size="small"
              variant="subtle"
              icon={<Icon name="plus" />}
              onClick={() => build(fixed, [...mappings, { use: "", for: "" }])}
            >
              Add value
            </Button>
          </div>
          <datalist id={sourcesId}>
            {sources.map((s) => (
              <option key={s.value} value={s.value} label={s.label} />
            ))}
          </datalist>
          <datalist id={targetsId}>
            {targets.map((s) => (
              <option key={s.value} value={s.value} label={s.label} />
            ))}
          </datalist>
        </div>
      </FormField>
      <JsonField
        label="Fixed values"
        rows={2}
        value={Object.keys(fixed).length ? fixed : undefined}
        onChange={(v) => build(v as JsonObject | undefined, mappings)}
        description='For example { "entityName": "Person" }. A target above replaces the fixed value of the same name.'
      />
    </section>
  );
};

export default DynamicMapping;
