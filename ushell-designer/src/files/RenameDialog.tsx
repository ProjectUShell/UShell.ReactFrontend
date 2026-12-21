import React, { useState } from "react";
import { Button, Dialog, FormField, TextInput } from "ushell-common-components";

/** asks for the new path of a file */
const RenameDialog: React.FC<{
  path: string;
  existing: string[];
  onRename: (to: string) => void;
  onClose: () => void;
}> = ({ path, existing, onRename, onClose }) => {
  const [to, setTo] = useState(path);
  const error: string | undefined = !to.trim().toLowerCase().endsWith(".json")
    ? "The name must end with .json."
    : to != path &&
        existing.some((e) => e.toLowerCase() == to.trim().toLowerCase())
      ? `'${to.trim()}' exists already.`
      : to.split("/").some((p) => p == ".." || p.startsWith(".") || p == "")
        ? "Invalid path."
        : undefined;
  const submit = () => {
    if (!error && to.trim() != path) onRename(to.trim());
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title="Rename"
      description="Other files that refer to it by name are not changed."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            onClick={submit}
            disabled={!!error || to.trim() == path}
          >
            Rename
          </Button>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <FormField label="New name" error={error} required>
          <TextInput value={to} onChange={setTo} autoFocus />
        </FormField>
      </form>
    </Dialog>
  );
};

export default RenameDialog;
