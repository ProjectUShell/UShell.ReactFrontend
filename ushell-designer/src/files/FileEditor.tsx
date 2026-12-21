import React, { useEffect } from "react";
import {
  Alert,
  Button,
  Icon,
  PageHeader,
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
 * The JSON text of a file. Stage 1 of the designer: the forms of the later stages edit the same
 * text, this view stays as "JSON view".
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
}> = ({
  file,
  busy,
  onChange,
  onSave,
  onRevert,
  onFormat,
  onRename,
  onDelete,
}) => {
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
      {!check.ok && (
        <Alert level="danger" title="The text is not valid JSON">
          {check.line !== undefined &&
            `Line ${check.line}, column ${check.column}: `}
          {check.message}. Saving is possible again when it is fixed.
        </Alert>
      )}
      <TextArea
        aria-label={`Content of ${name}`}
        value={file.text}
        onChange={(v) => onChange(v)}
        invalid={!check.ok}
        spellCheck={false}
        className="flex min-h-0 flex-1 flex-col"
        textAreaClassName="min-h-0 flex-1 resize-none font-mono text-sm leading-relaxed"
      />
    </div>
  );
};

export default FileEditor;
