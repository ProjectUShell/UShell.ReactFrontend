import React, { useState } from "react";
import { Alert, Button, Icon } from "ushell-common-components";
import { Problem } from "./checks";

/** the findings of the checks above the form; an entry with a place leads there */
const ChecksPanel: React.FC<{
  problems: Problem[];
  onGo?: (problem: Problem) => void;
}> = ({ problems, onGo }) => {
  const [open, setOpen] = useState(false);
  if (!problems.length) return null;
  const errors: number = problems.filter((p) => p.level == "error").length;
  const warnings: number = problems.length - errors;
  const shown: Problem[] = open ? problems : problems.slice(0, 3);
  return (
    <Alert
      level={errors ? "danger" : "warning"}
      title={[
        errors ? `${errors} ${errors == 1 ? "error" : "errors"}` : "",
        warnings ? `${warnings} ${warnings == 1 ? "warning" : "warnings"}` : "",
      ]
        .filter(Boolean)
        .join(", ")}
    >
      <ul
        aria-label="Findings"
        className="m-0 flex list-none flex-col gap-0.5 p-0"
      >
        {shown.map((p, i) => (
          <li key={i} className="flex items-start gap-1.5">
            <Icon
              name={p.level == "error" ? "circle-x" : "triangle-alert"}
              size={14}
              className="mt-0.5 shrink-0"
            />
            {onGo && p.tab ? (
              <button
                type="button"
                onClick={() => onGo(p)}
                className="text-left underline-offset-2 hover:underline focus-visible:ushell-focus"
              >
                {p.message}
              </button>
            ) : (
              <span>{p.message}</span>
            )}
          </li>
        ))}
      </ul>
      {problems.length > 3 && (
        <Button size="small" variant="subtle" onClick={() => setOpen(!open)}>
          {open ? "Show fewer" : `Show all ${problems.length}`}
        </Button>
      )}
    </Alert>
  );
};

export default ChecksPanel;
