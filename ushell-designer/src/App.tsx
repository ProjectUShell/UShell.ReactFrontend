import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AppFrame,
  applyUShellTheme,
  Button,
  confirmDialog,
  EmptyState,
  Icon,
  IconButton,
  NavMenuItem,
  showToast,
} from "ushell-common-components";
import CiForm from "./ci/CiForm";
import FileEditor, { OpenFile } from "./files/FileEditor";
import { emptyIndex, FolderIndex, loadFolderIndex } from "./model/folderIndex";
import { objectOf, textOf } from "./model/jsonDocument";
import PortfolioForm from "./portfolio/PortfolioForm";
import { buildDraft, DesignerDraft } from "./preview/draft";
import PreviewPane, {
  PreviewSchema,
  ServedTokenSource,
} from "./preview/PreviewPane";
import ModuleForm from "./module/ModuleForm";
import { entitiesOf, rememberSchema } from "./module/schemas";
import NewFileDialog from "./files/NewFileDialog";
import RenameDialog from "./files/RenameDialog";
import {
  DesignerFileInfo,
  DesignerStore,
  DesignerStoreError,
  FileKind,
} from "./store/DesignerStore";
import { fileKinds, starterText } from "./store/fileKinds";
import { templatesOf } from "./store/templates";
import { checkModule, checkPortfolio, Problem } from "./checks/checks";
import { ModuleTab } from "./module/context";
import { checkJson, detectJsonFormat, formatJson } from "./store/jsonFormat";

const colorModeKey = "ushell-designer-color-mode";

const message = (e: unknown): string =>
  e instanceof DesignerStoreError || e instanceof Error ? e.message : String(e);

/** the files of the folder, by kind */
function menuOf(files: DesignerFileInfo[], dirtyPath?: string): NavMenuItem[] {
  return fileKinds
    .map((k) => ({
      id: "kind:" + k.kind,
      label: k.label,
      icon: <Icon name={k.icon} size={16} />,
      selectable: false,
      children: files
        .filter((f) => f.kind == k.kind)
        .map((f) => ({
          id: f.path,
          label: f.path,
          badge: f.path == dirtyPath ? "unsaved" : undefined,
        })),
    }))
    .filter((k) => k.children.length > 0);
}

const App: React.FC<{ store: DesignerStore }> = ({ store }) => {
  const [root, setRoot] = useState("");
  const [files, setFiles] = useState<DesignerFileInfo[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [file, setFile] = useState<OpenFile | null>(null);
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState<FileKind | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [index, setIndex] = useState<FolderIndex>(emptyIndex);
  // the preview sent the entities of a module: proposals change
  const [schemaVersion, setSchemaVersion] = useState(0);
  const [show, setShow] = useState<{ workspaceKey: string } | null>(null);
  // token sources the server adds to the portfolio (null: the preview did not say yet)
  const [servedTokenSources, setServedTokenSources] = useState<
    ServedTokenSource[] | null
  >(null);
  const receiveSchema = useCallback((s: PreviewSchema) => {
    const entities = entitiesOf(s.schema);
    if (!entities.length || typeof s.datastoreKey != "string") return;
    rememberSchema(s.datastoreKey, {
      entities,
      source: "the preview",
      received: new Date().toISOString(),
    });
    setSchemaVersion((v) => v + 1);
  }, []);
  // undo and redo of the open file: texts before the changes; typing within a moment is one step
  const history = useRef<{
    path: string | null;
    past: string[];
    future: string[];
    at: number;
  }>({ path: null, past: [], future: [], at: 0 });
  if (history.current.path !== (file?.path ?? null))
    history.current = { path: file?.path ?? null, past: [], future: [], at: 0 };
  const edit = (text: string) => {
    if (!file || text == file.text) return;
    const h = history.current;
    const now: number = Date.now();
    if (now - h.at > 800 || !h.past.length) {
      h.past.push(file.text);
      if (h.past.length > 200) h.past.shift();
    }
    h.at = now;
    h.future = [];
    setFile({ ...file, text });
  };
  const undo = () => {
    const h = history.current;
    if (!file || !h.past.length) return;
    h.future.push(file.text);
    h.at = 0;
    setFile({ ...file, text: h.past.pop()! });
  };
  const redo = () => {
    const h = history.current;
    if (!file || !h.future.length) return;
    h.past.push(file.text);
    h.at = 0;
    setFile({ ...file, text: h.future.pop()! });
  };
  // a finding of the checks shows its place in the module editor
  const [goRequest, setGoRequest] = useState<{
    tab: ModuleTab;
    key?: string;
    n: number;
  } | null>(null);
  const readFile = useCallback(
    async (path: string) => (await store.read(path)).content,
    [store],
  );
  const [preview, setPreview] = useState<{
    draft: DesignerDraft | null;
    portfolioPath: string | null;
    standIn: boolean;
    problem: string | null;
  }>({ draft: null, portfolioPath: null, standIn: false, problem: null });
  const [dark, setDark] = useState<boolean>(() => {
    const stored: string | null = localStorage.getItem(colorModeKey);
    return stored
      ? stored == "dark"
      : !!window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  });

  useEffect(() => {
    applyUShellTheme({ look: "business", colorMode: dark ? "dark" : "light" });
  }, [dark]);

  const dirty: boolean = !!file && file.text != file.saved;
  // the browser asks before closing a page with unsaved changes
  useEffect(() => {
    if (!dirty) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [dirty]);

  const refresh = useCallback(async () => {
    try {
      const result = await store.list();
      setRoot(result.root);
      setFiles(result.files);
      setLoadError(null);
      setIndex(await loadFolderIndex(store, result.files));
    } catch (e) {
      setLoadError(message(e));
    }
  }, [store]);
  useEffect(() => {
    refresh();
  }, [refresh]);

  // the draft for the preview, after a short pause in typing
  const previewKind: boolean =
    !!file && ["portfolio", "ci", "module"].includes(file.kind);
  useEffect(() => {
    if (!file || !previewKind) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const built = await buildDraft(
          file,
          index,
          store,
          window.location.origin,
        );
        if (cancelled) return;
        setPreview((p) =>
          built
            ? { ...built, problem: null }
            : {
                ...p,
                problem:
                  "The text is not valid: the preview shows the last valid state.",
              },
        );
      } catch (e) {
        if (!cancelled) setPreview((p) => ({ ...p, problem: message(e) }));
      }
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [file?.path, file?.kind, file?.text, previewKind, index, store]);

  /** true when there is nothing to lose or the user gives it up */
  const mayLeave = async (): Promise<boolean> =>
    !dirty ||
    (await confirmDialog({
      title: "Discard the changes?",
      message: `The changes to '${file!.path}' are not saved.`,
      confirmLabel: "Discard",
      danger: true,
    }));

  const open = async (path: string, ask: boolean = true) => {
    if (path == file?.path && ask) return;
    if (ask && !(await mayLeave())) return;
    try {
      const read = await store.read(path);
      setFile({
        path,
        kind: files?.find((f) => f.path == path)?.kind ?? kindOfPath(path),
        version: read.version,
        saved: read.content,
        text: read.content,
      });
    } catch (e) {
      showToast({ level: "danger", message: message(e) });
      refresh();
    }
  };

  const save = async () => {
    if (!file) return;
    setBusy(true);
    try {
      const result = await store.save(file.path, file.text, file.version);
      setFile({ ...file, version: result.version, saved: file.text });
      showToast({ level: "success", message: `'${file.path}' saved.` });
      refresh();
    } catch (e) {
      if (e instanceof DesignerStoreError && e.isConflict) {
        const reload: boolean = await confirmDialog({
          title: "Changed outside the designer",
          message: `'${file.path}' was changed or deleted by another program since it was opened. Load it again? Your changes are lost.`,
          confirmLabel: "Load again",
          danger: true,
        });
        if (reload) await open(file.path, false);
      } else showToast({ level: "danger", message: message(e) });
    } finally {
      setBusy(false);
    }
  };

  const create = async (
    kind: FileKind,
    path: string,
    name: string,
    start?: { template: string; entity: string },
  ) => {
    if (!(await mayLeave())) return;
    const template = templatesOf(kind).find((t) => t.id == start?.template);
    try {
      await store.create(
        path,
        template
          ? formatJson(
              template.build({
                name,
                path,
                entity: start?.entity ?? "",
                index,
              }),
            )
          : starterText(kind, name),
      );
      setCreating(null);
      await refresh();
      await open(path, false);
    } catch (e) {
      showToast({ level: "danger", message: message(e) });
    }
  };

  const rename = async (to: string) => {
    if (!file) return;
    try {
      await store.rename(file.path, to);
      setRenaming(false);
      setFile({ ...file, path: to, kind: kindOfPath(to) });
      refresh();
    } catch (e) {
      showToast({ level: "danger", message: message(e) });
    }
  };

  const remove = async () => {
    if (!file) return;
    const ok: boolean = await confirmDialog({
      title: `Delete '${file.path}'?`,
      message:
        "The file moves into the folder .trash of the folder; from there it can be restored.",
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await store.remove(file.path);
      setFile(null);
      refresh();
    } catch (e) {
      showToast({ level: "danger", message: message(e) });
    }
  };

  const menu: NavMenuItem[] = useMemo(
    () => menuOf(files ?? [], dirty ? file?.path : undefined),
    [files, dirty, file?.path],
  );
  const paths: string[] = (files ?? []).map((f) => f.path);

  return (
    <div className="h-screen w-screen">
      <AppFrame
        template="classic"
        title={
          <span className="flex items-center gap-2">
            <Icon name="layout-dashboard" size={18} />
            U-Shell Designer
          </span>
        }
        menu={menu}
        value={file?.path ?? null}
        onSelect={(id) => open(id)}
        actions={
          <>
            <Button
              variant="primary"
              size="small"
              icon={<Icon name="plus" />}
              onClick={() => setCreating("portfolio")}
            >
              New file
            </Button>
            <IconButton
              label="Reload the list"
              icon={<Icon name="refresh-cw" />}
              onClick={refresh}
            />
            <IconButton
              label={dark ? "Light mode" : "Dark mode"}
              icon={<Icon name={dark ? "sun" : "moon"} />}
              onClick={() => {
                localStorage.setItem(colorModeKey, dark ? "light" : "dark");
                setDark(!dark);
              }}
            />
          </>
        }
        footer={root ? <span title={root}>Folder: {root}</span> : undefined}
        scroll={!file}
      >
        {file ? (
          <FileEditor
            file={file}
            busy={busy}
            onChange={edit}
            onSave={save}
            onRevert={() => edit(file.saved)}
            onFormat={() => {
              const check = checkJson(file.text);
              if (check.ok)
                edit(formatJson(check.value, detectJsonFormat(file.saved)));
            }}
            onUndo={history.current.past.length ? undo : undefined}
            onRedo={history.current.future.length ? redo : undefined}
            problems={problemsOf(file, index)}
            onGo={
              file.kind == "module"
                ? (p) =>
                    p.tab &&
                    setGoRequest((g) => ({
                      tab: p.tab!,
                      key: p.key,
                      n: (g?.n ?? 0) + 1,
                    }))
                : undefined
            }
            onRename={() => setRenaming(true)}
            onDelete={remove}
            form={formOf(file, index, edit, (path) => open(path), {
              goRequest,
              readFile,
              schemaVersion,
              showInPreview: (workspaceKey) => setShow({ workspaceKey }),
              servedTokenSources,
            })}
            preview={
              previewKind ? (
                <PreviewPane
                  draft={preview.draft}
                  portfolioPath={preview.portfolioPath}
                  problem={preview.problem}
                  onSchema={receiveSchema}
                  onServedTokenSources={setServedTokenSources}
                  show={show}
                  note={
                    preview.standIn
                      ? "No portfolio of the folder uses this file: the preview shows it in a portfolio of its own."
                      : undefined
                  }
                />
              ) : undefined
            }
          />
        ) : loadError ? (
          <EmptyState
            kind="error"
            title="The files cannot be read"
            description={loadError}
            actions={<Button onClick={refresh}>Try again</Button>}
          />
        ) : files && files.length == 0 ? (
          <EmptyState
            title="No files yet"
            description={`The folder ${root} has no JSON files.`}
            actions={
              <Button
                variant="primary"
                onClick={() => setCreating("portfolio")}
              >
                Create a portfolio
              </Button>
            }
          />
        ) : (
          <EmptyState
            title="Choose a file"
            description="Portfolios, modules and CI descriptions of the folder are in the menu."
            actions={
              <Button onClick={() => setCreating("portfolio")}>New file</Button>
            }
          />
        )}
      </AppFrame>
      {creating && (
        <NewFileDialog
          open
          existing={paths}
          initialKind={creating}
          onCreate={create}
          onClose={() => setCreating(null)}
        />
      )}
      {renaming && file && (
        <RenameDialog
          path={file.path}
          existing={paths}
          onRename={rename}
          onClose={() => setRenaming(false)}
        />
      )}
    </div>
  );
};

/** the form of a file, or undefined (JSON only) */
function formOf(
  file: OpenFile,
  index: FolderIndex,
  setText: (text: string) => void,
  open: (path: string) => void,
  module: {
    goRequest: { tab: ModuleTab; key?: string; n: number } | null;
    readFile: (path: string) => Promise<string>;
    schemaVersion: number;
    showInPreview: (workspaceKey: string) => void;
    servedTokenSources: ServedTokenSource[] | null;
  },
): React.ReactNode | undefined {
  if (file.kind != "portfolio" && file.kind != "ci" && file.kind != "module")
    return undefined;
  const value = objectOf(file.text) ?? {};
  const onChange = (v: object) => setText(textOf(v, file.saved));
  if (file.kind == "module")
    return (
      <ModuleForm
        key={file.path}
        path={file.path}
        value={value}
        onChange={onChange}
        index={index}
        goRequest={module.goRequest}
        readFile={module.readFile}
        schemaVersion={module.schemaVersion}
        showInPreview={module.showInPreview}
      />
    );
  return file.kind == "portfolio" ? (
    <PortfolioForm
      path={file.path}
      value={value}
      onChange={onChange}
      index={index}
      onOpen={open}
      servedTokenSources={module.servedTokenSources}
    />
  ) : (
    <CiForm path={file.path} value={value} onChange={onChange} />
  );
}

/** findings of the checks for a file (none while the text is no JSON object) */
function problemsOf(file: OpenFile, index: FolderIndex): Problem[] {
  const value = objectOf(file.text);
  if (!value) return [];
  if (file.kind == "module") return checkModule(value, index);
  if (file.kind == "portfolio") return checkPortfolio(value, file.path, index);
  return [];
}

function kindOfPath(path: string): FileKind {
  const name: string = path.split("/").pop() ?? "";
  if (name.endsWith(".portfolio.json")) return "portfolio";
  if (name.endsWith(".ci.json")) return "ci";
  if (name == "module.json" || name.endsWith(".module.json")) return "module";
  return "json";
}

export default App;
