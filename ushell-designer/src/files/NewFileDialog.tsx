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
import { FileTemplate, templatesOf } from "../store/templates";

/** asks for kind and name of a new file */
const NewFileDialog: React.FC<{
  open: boolean;
  existing: string[];
  initialKind?: FileKind;
  onCreate: (
    kind: FileKind,
    path: string,
    name: string,
    start?: { template: string; entity: string },
  ) => void;
  onClose: () => void;
}> = ({ open, existing, initialKind = "portfolio", onCreate, onClose }) => {
  const [kind, setKind] = useState<FileKind>(initialKind);
  const [name, setName] = useState("");
  const [tried, setTried] = useState(false);
  const templates: FileTemplate[] = templatesOf(kind);
  const [templateId, setTemplateId] = useState<string | null>(null);
  const template: FileTemplate | undefined =
    templates.find((t) => t.id == templateId) ?? templates[0];
  const [entity, setEntity] = useState("");
  const check = checkNewName(kind, name, existing);
  const entityMissing: boolean = !!template?.needsEntity && !entity.trim();
  const submit = () => {
    setTried(true);
    if ("path" in check && !entityMissing)
      onCreate(
        kind,
        check.path,
        name.split("/").pop() ?? name,
        template ? { template: template.id, entity } : undefined,
      );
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
            onChange={(v) => {
              if (v) {
                setKind(v);
                setTemplateId(null);
              }
            }}
          />
        </FormField>
        {templates.length > 1 && (
          <FormField label="Start with" description={template?.description}>
            <Select
              options={templates.map((t) => ({
                value: t.id,
                label: t.label,
                description: t.description,
              }))}
              value={template?.id ?? null}
              onChange={(v) => v && setTemplateId(v)}
            />
          </FormField>
        )}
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
        {template?.needsEntity && (
          <FormField
            label="Entity"
            description="Name of the entity in the data store, for example Customer. Changeable later."
            error={tried && entityMissing ? "Enter the entity." : undefined}
            required
          >
            <TextInput value={entity} onChange={setEntity} />
          </FormField>
        )}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
};

export default NewFileDialog;
