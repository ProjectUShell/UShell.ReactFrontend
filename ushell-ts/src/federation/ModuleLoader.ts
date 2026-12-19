declare global {
  const __webpack_init_sharing__: (scope: string) => Promise<void>;
  const __webpack_share_scopes__: { default: any };
}

interface FederatedContainer {
  init(shareScope: any): Promise<void> | void;
  get(module: string): Promise<() => any>;
}

// one script load and one container initialization per remote entry - never repeated
const scriptLoads = new Map<string, Promise<void>>();
const containerInits = new Map<string, Promise<FederatedContainer>>();

/** Loads the remote entry script once (a failed load can be retried). */
export function loadRemoteEntry(url: string): Promise<void> {
  let load = scriptLoads.get(url);
  if (!load) {
    load = new Promise<void>((resolve, reject) => {
      const element = document.createElement("script");
      element.src = url;
      element.type = "text/javascript";
      element.async = true;
      element.onload = () => resolve();
      element.onerror = () => {
        element.remove();
        scriptLoads.delete(url);
        reject(new Error(`Failed to load the remote entry ${url}`));
      };
      document.head.appendChild(element);
    });
    scriptLoads.set(url, load);
  }
  return load;
}

function initContainer(
  url: string,
  scope: string,
): Promise<FederatedContainer> {
  const key = `${scope}@${url}`;
  let init = containerInits.get(key);
  if (!init) {
    init = (async () => {
      await loadRemoteEntry(url);
      // fills the share scope with the modules provided by the shell and all remotes
      await __webpack_init_sharing__("default");
      const container: FederatedContainer | undefined = (window as any)[scope];
      if (!container) {
        throw new Error(
          `The remote entry ${url} does not expose a container named '${scope}'`,
        );
      }
      await container.init(__webpack_share_scopes__.default);
      return container;
    })();
    init.catch(() => containerInits.delete(key));
    containerInits.set(key, init);
  }
  return init;
}

/** Loads an exposed module (e.g. './TodoWidget') of a remote. */
export async function loadRemoteModule(
  url: string,
  scope: string,
  module: string,
): Promise<any> {
  const container = await initContainer(url, scope);
  const factory = await container.get(module);
  return factory();
}
