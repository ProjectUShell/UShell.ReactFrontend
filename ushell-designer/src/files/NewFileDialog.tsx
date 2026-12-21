import React, { useState } from "react";
import {
  Button,
  Dialog,
  FormField,
  Select,
  TextInput,
} from "ushell-common-components";
import { FileKind } from "../store/DesignerStore";
import { checkNewName, fileKinds, kindInfo } from "../store/fileKinds";

/** asks for kind and name of a new file */
const NewFileDialog: React.FC<{
  open: boolean;
  existing: string[];
  initialKind?: FileKind;
  onCreate: (kind: FileKind, path: string, name: string) => void;
  onClose: () => void;
}> = ({ open, existing, initialKind = "portfolio", onCreate, onClose }) => {
  const [kind, setKind] = useState<FileKind>(initialKind);
  const [name, setName] = useState("");
  const [tried, setTried] = useState(false);
  const check = checkNewName(kind, name, existing);
  const submit = () => {
    setTried(true);
    if ("path" in check)
      onCreate(kind, check.path, name.split("/").pop() ?? name);
  };
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="New file"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={submit}>
            Create
          </Button>
        </>
      }
    >
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <FormField label="Kind">
          <Select
            options={fileKinds.map((k) => ({
              value: k.kind,
              label: k.singular,
            }))}
            value={kind}
            onChange={(v) => v && setKind(v)}
          />
        </FormField>
        <FormField
          label="Name"
          description={
            "path" in check
              ? `File: ${check.path}`
              : `For example "Sales" - the file becomes ${kindInfo(kind).fileName("Sales")}. A folder goes in front: "sales/Sales".`
          }
          error={tried && "error" in check ? check.error : undefined}
          required
        >
          <TextInput value={name} onChange={setName} autoFocus />
        </FormField>
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
};

export default NewFileDialog;
