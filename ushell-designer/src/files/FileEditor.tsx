import React, { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Icon,
  PageHeader,
  SplitPane,
  Tabs,
  TextArea,
} from "ushell-common-components";
import { FileKind } from "../store/DesignerStore";
import { kindInfo } from "../store/fileKinds";
import { checkJson, JsonCheck } from "../store/jsonFormat";

export interface OpenFile {
  path: string;
  kind: FileKind;
  version: string;
  /** content as read or last saved */
  saved: string;
  /** content in the editor */
  text: string;
}

/**
 * A file: its form (when the kind has one) or its JSON text, both edit the same text; next to it
 * the preview of the shell.
 */
const FileEditor: React.FC<{
  file: OpenFile;
  busy?: boolean;
  onChange: (text: string) => void;
  onSave: () => void;
  onRevert: () => void;
  onFormat: () => void;
  onRename: () => void;
  onDelete: () => void;
  /** the form of the file; without it only the JSON text */
  form?: React.ReactNode;
  /** the preview next to the editor */
  preview?: React.ReactNode;
}> = ({
  file,
  busy,
  onChange,
  onSave,
  onRevert,
  onFormat,
  onRename,
  onDelete,
  form,
  preview,
}) => {
  const [view, setView] = useState<"form" | "json">("form");
  const check: JsonCheck = checkJson(file.text);
  const dirty: boolean = file.text != file.saved;
  const canSave: boolean = dirty && check.ok && !busy;

  // Ctrl+S saves (also while the focus is in the text)
  useEffect(() => {
    const keys = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() == "s") {
        e.preventDefault();
        if (canSave) onSave();
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, [canSave, onSave]);

  const name: string = file.path.split("/").pop() ?? file.path;
  const showForm: boolean = !!form && view == "form";

  const content = () => (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-gap">
      {!check.ok && (
        <Alert level="danger" title="The text is not valid JSON">
          {check.line !== undefined &&
            `Line ${check.line}, column ${check.column}: `}
          {check.message}.{" "}
          {showForm
            ? "Fix it in the JSON view; the form shows the file again then."
            : "Saving is possible again when it is fixed."}
        </Alert>
      )}
      {showForm ? (
        check.ok && (
          <div className="min-h-0 flex-1 overflow-auto pe-1">{form}</div>
        )
      ) : (
        <TextArea
          aria-label={`Content of ${name}`}
          value={file.text}
          onChange={(v) => onChange(v)}
          invalid={!check.ok}
          spellCheck={false}
          className="flex min-h-0 flex-1 flex-col"
          textAreaClassName="min-h-0 flex-1 resize-none font-mono text-sm leading-relaxed"
        />
      )}
    </div>
  );
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-gap p-panel">
      <PageHeader
        title={name}
        description={`${kindInfo(file.kind).singular} - ${file.path}`}
        status={
          dirty ? (
            <span className="text-sm text-fg-muted">Unsaved changes</span>
          ) : undefined
        }
        actions={
          <>
            <Button
              variant="subtle"
              icon={<Icon name="pencil" />}
              onClick={onRename}
              disabled={busy}
            >
              Rename
            </Button>
            <Button
              variant="subtle"
              icon={<Icon name="trash-2" />}
              onClick={onDelete}
              disabled={busy}
            >
              Delete
            </Button>
            <Button
              variant="secondary"
              onClick={onFormat}
              disabled={!check.ok || busy}
            >
              Format
            </Button>
            <Button
              variant="secondary"
              onClick={onRevert}
              disabled={!dirty || busy}
            >
              Revert
            </Button>
            <Button
              variant="primary"
              onClick={onSave}
              disabled={!canSave}
              loading={busy}
            >
              Save
            </Button>
          </>
        }
      />
      {form && (
        <Tabs
          variant="pill"
          size="small"
          value={view}
          onChange={(id) => setView(id as "form" | "json")}
          items={[
            { id: "form", label: "Form", icon: <Icon name="list" size={14} /> },
            {
              id: "json",
              label: "JSON",
              icon: <Icon name="braces" size={14} />,
            },
          ]}
        />
      )}
      {preview ? (
        <SplitPane
          primary="end"
          defaultSize="45%"
          minSize={280}
          collapsible
          collapsedLabel="Preview"
          storageKey="ushell-designer-preview"
          className="min-h-0 flex-1"
        >
          {content()}
          {preview}
        </SplitPane>
      ) : (
        content()
      )}
    </div>
  );
};

export default FileEditor;
