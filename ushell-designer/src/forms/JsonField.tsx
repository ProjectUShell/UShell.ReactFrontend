import React, { useEffect, useState } from "react";
import { FormField, TextArea } from "ushell-common-components";
import { checkJson } from "../store/jsonFormat";

/**
 * Any JSON value as text (layouts, filters, provider arguments, ...). Changes count when the text is
 * valid JSON; empty removes the value.
 */
const JsonField: React.FC<{
  label: string;
  value: unknown;
  onChange: (value: unknown) => void;
  description?: React.ReactNode;
  note?: React.ReactNode;
  rows?: number;
}> = ({ label, value, onChange, description, note, rows = 4 }) => {
  const asText = (v: unknown): string =>
    v === undefined ? "" : JSON.stringify(v, null, 2);
  const [text, setText] = useState<string>(asText(value));
  const [error, setError] = useState<string | undefined>();
  // a change from outside (other field, undo, file) replaces the text unless it means the same
  useEffect(() => {
    const check = checkJson(text);
    const same: boolean =
      text.trim() == ""
        ? value === undefined
        : check.ok && JSON.stringify(check.value) == JSON.stringify(value);
    if (!same) {
      setText(asText(value));
      setError(undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <FormField
      label={label}
      description={
        description || note ? (
          <>
            {description} {note}
          </>
        ) : undefined
      }
      error={error}
    >
      <TextArea
        value={text}
        rows={Math.min(16, Math.max(rows, text.split("\n").length))}
        spellCheck={false}
        textAreaClassName="font-mono text-xs"
        onChange={(t) => {
          setText(t);
          if (t.trim() == "") {
            setError(undefined);
            onChange(undefined);
            return;
          }
          const check = checkJson(t);
          if (check.ok) {
            setError(undefined);
            onChange(check.value);
          } else
            setError(
              `Not valid JSON${check.line !== undefined ? ` (line ${check.line})` : ""}: the last valid value stays.`,
            );
        }}
      />
    </FormField>
  );
};

export default JsonField;
