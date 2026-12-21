import { FolderIndex } from "../model/folderIndex";
import { JsonObject } from "../model/jsonDocument";
import { SchemaLookup } from "./schemas";

export type ModuleTab =
  "overview" | "workspaces" | "usecases" | "commands" | "data";

/** what every part of the module editor needs */
export interface ModuleEditing {
  module: JsonObject;
  setModule: (module: JsonObject) => void;
  index: FolderIndex;
  schema: SchemaLookup;
  /** shows an entry of another tab (links between workspaces, use cases and commands) */
  go: (tab: ModuleTab, key: string) => void;
  /** shows a workspace in the preview */
  showInPreview?: (workspaceKey: string) => void;
}
