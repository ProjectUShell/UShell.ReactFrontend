import { afterEach, describe, expect, it, vi } from "vitest";
import { loadRemoteEntry, loadRemoteModule } from "./ModuleLoader";

function lastScript(): HTMLScriptElement {
  const scripts = document.head.querySelectorAll("script");
  return scripts[scripts.length - 1] as HTMLScriptElement;
}

afterEach(() => {
  document.head.innerHTML = "";
  vi.unstubAllGlobals();
});

describe("ModuleLoader", () => {
  it("loads a remote entry only once", async () => {
    const first = loadRemoteEntry("http://host/a/remoteEntry.js");
    const second = loadRemoteEntry("http://host/a/remoteEntry.js");
    expect(second).toBe(first);
    expect(document.head.querySelectorAll("script")).toHaveLength(1);
    lastScript().dispatchEvent(new Event("load"));
    await expect(first).resolves.toBeUndefined();
  });

  it("allows a retry after a failed load", async () => {
    const failed = loadRemoteEntry("http://host/b/remoteEntry.js");
    lastScript().dispatchEvent(new Event("error"));
    await expect(failed).rejects.toThrow("Failed to load");
    const retry = loadRemoteEntry("http://host/b/remoteEntry.js");
    expect(retry).not.toBe(failed);
  });

  it("initializes a container once and returns the exposed module", async () => {
    const init = vi.fn();
    const widget = { default: () => null };
    (window as any).demoRemote = { init, get: vi.fn(async () => () => widget) };
    vi.stubGlobal(
      "__webpack_init_sharing__",
      vi.fn(async () => {}),
    );
    vi.stubGlobal("__webpack_share_scopes__", { default: {} });

    const url = "http://host/c/remoteEntry.js";
    const loading = loadRemoteModule(url, "demoRemote", "./Widget");
    lastScript().dispatchEvent(new Event("load"));
    expect(await loading).toBe(widget);
    expect(await loadRemoteModule(url, "demoRemote", "./Widget")).toBe(widget);
    expect(init).toHaveBeenCalledTimes(1);
  });
});
