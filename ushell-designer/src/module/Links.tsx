import React from "react";
import { Icon } from "ushell-common-components";
import { ModuleTab } from "./context";

/** a link to an entry of another tab of the module editor */
export const EntryLink: React.FC<{
  tab: ModuleTab;
  entryKey: string;
  go: (tab: ModuleTab, key: string) => void;
  children?: React.ReactNode;
}> = ({ tab, entryKey, go, children }) => (
  <button
    type="button"
    onClick={() => go(tab, entryKey)}
    className="inline-flex items-center gap-1 rounded-control font-mono text-sm text-primary-text underline-offset-2 hover:underline focus-visible:ushell-focus"
  >
    {children ?? entryKey}
    <Icon name="arrow-right" size={12} />
  </button>
);

/** icon name of an entry: shown when the icon set knows it */
export const iconOrNothing = (name: unknown): string =>
  typeof name == "string" ? name : "";
