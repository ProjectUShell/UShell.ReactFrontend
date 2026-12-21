import { IDataSource, IWidgetHost, UsecaseState } from "ushell-modulebase";
import { SchemaRoot } from "fusefx-modeldescription";
import {
  CommandDescription,
  ServiceDescription,
} from "ushell-portfoliodescription";
import { createServiceProxy } from "ushell-common-components";
import { PortfolioManager } from "./PortfolioManager";
import { MODULE_BASE_URL_PROPERTY, PortfolioLoader } from "./PortfolioLoader";
import { TokenService } from "../authentication/TokenService";
import { DatasourceManager } from "../datasource-handling/DatasourceManager";

type EventSubscriber = (args: object) => void;

// subscribers of widget events, by event name (shared by all WidgetHost instances)
const eventSubscribers = new Map<string, Set<EventSubscriber>>();

/** Combines a module folder url and a (relative) url of that module. */
export function resolveModuleUrl(
  moduleBaseUrl: string | undefined,
  url: string,
): string {
  if (!moduleBaseUrl || PortfolioLoader.isPathAbsolute(url)) return url;
  return moduleBaseUrl.replace(/\/+$/, "") + "/" + url.replace(/^\/+/, "");
}

/**
 * The shell side of the widget contract (ushell-modulebase IWidgetHost). Bound to the use case instance
 * it belongs to: commands started by events can read the unit of work of that instance.
 */
export class WidgetHost implements IWidgetHost {
  constructor(private readonly usecaseState?: UsecaseState) {}

  /** closes the use case (tab or modal); fixed use cases stay */
  closeUsecase(): void {
    if (!this.usecaseState) return;
    PortfolioManager.GetWorkspaceManager().closeUsecase(this.usecaseState);
  }

  /**
   * A proxy for a service declared in a module description:
   * `services: [{ serviceName, providerClass: 'proxy', providerArguments: { url, tokenSourceUid } }]`.
   * Relative urls are relative to the folder of that module.json.
   */
  getServiceByName<TService extends object>(
    serviceName: string,
    tokenSourceUid?: string,
  ): TService {
    const service: ServiceDescription | undefined =
      PortfolioManager.GetModule().services?.find(
        (s) => s.serviceName?.toLowerCase() == serviceName.toLowerCase(),
      );
    if (!service) {
      throw new Error(`No service '${serviceName}' is declared by the modules`);
    }
    const url: string | undefined = service.providerArguments?.url;
    if (!url) {
      throw new Error(
        `Service '${serviceName}' declares no providerArguments.url`,
      );
    }
    return this.createServiceProxy<TService>(
      resolveModuleUrl((service as any)[MODULE_BASE_URL_PROPERTY], url),
      tokenSourceUid || service.providerArguments?.tokenSourceUid,
    );
  }

  createServiceProxy<TService extends object>(
    serviceUrl: string,
    tokenSourceUid?: string,
  ): TService {
    return createServiceProxy<TService>(
      serviceUrl,
      tokenSourceUid
        ? () => {
            return {
              Authorization: TokenService.getToken(tokenSourceUid),
            };
          }
        : undefined,
      () => {
        return { _: this.getApplicationScopeValues() };
      },
    );
  }

  tryGetModuleBaseUrl(usecaseKey: string): string | null {
    const usecase = PortfolioManager.GetModule()?.usecases?.find(
      (u) => u.usecaseKey === usecaseKey,
    );
    if (!usecase) return null;
    return (usecase as any)[MODULE_BASE_URL_PROPERTY] ?? null;
  }

  tryGetDataSource(entityName: string, storeName?: string): IDataSource | null {
    return DatasourceManager.Instance().tryGetDataSource(entityName, storeName);
  }

  getApplicationScope() {
    return PortfolioManager.GetPortfolio().applicationScope;
  }

  switchScope(scopeKey: string, targetValue: any) {
    PortfolioManager.GetWorkspaceManager().switchScope(scopeKey, targetValue);
  }

  getApplicationScopeValues(): {
    [dimension: string]: any;
  } {
    const result: any = {};
    for (const appScopeEntry of PortfolioManager.GetPortfolio()
      .applicationScope || []) {
      result[appScopeEntry.name] = appScopeEntry.initialValue;
    }
    return result;
  }

  /** a datasource declared in a module description (`datasources`), addressed by its uid */
  async getDataSource(dataSourceUid: string): Promise<IDataSource> {
    const result =
      await DatasourceManager.Instance().tryGetDataSourceByUid(dataSourceUid);
    if (!result) {
      throw new Error(`No datasource with uid '${dataSourceUid}'`);
    }
    return result;
  }

  getDataSourceForEntity(
    entityName: string,
    storeName?: string | undefined,
  ): IDataSource {
    const result = DatasourceManager.Instance().tryGetDataSource(
      entityName,
      storeName,
    );
    if (!result) throw new Error(`No DataSource for entityName ${entityName}`);
    return result;
  }

  getSchemaRoot(): SchemaRoot {
    return DatasourceManager.Instance().getSchemaRoot();
  }

  populateChangedState(changedState: UsecaseState): void {
    PortfolioManager.GetWorkspaceManager().updateUsecaseState(changedState);
  }

  /**
   * Subscribes to events fired by widgets (fireEvent). Returns a function that removes the
   * subscription - call it when the widget unmounts.
   */
  subscribeEvent(name: string, subscriber: EventSubscriber): () => void {
    let subscribers = eventSubscribers.get(name);
    if (!subscribers) {
      subscribers = new Set();
      eventSubscribers.set(name, subscribers);
    }
    subscribers.add(subscriber);
    return () => {
      eventSubscribers.get(name)?.delete(subscriber);
    };
  }

  pushBreadcrumbItem(id: string, label: string, command: () => void) {
    PortfolioManager.GetWorkspaceManager().pushBreadcrumbItem(
      id,
      label,
      command,
    );
  }

  forceBreadcrumbItem(id: string) {
    PortfolioManager.GetWorkspaceManager().forceBreadcrumbItem(id);
  }

  static fireEvent1(name: string, args: object): void {
    new WidgetHost().fireEvent(name, args);
  }

  /**
   * Notifies the subscribers of the event and executes the command with the same key
   * (`uniqueCommandKey`), if there is one: `commandArgs://` are the args, `unitOfWork://` is the unit
   * of work of the use case that fired the event.
   */
  fireEvent(name: string, args: object): void {
    const subscribers = eventSubscribers.get(name);
    subscribers?.forEach((subscriber) => {
      try {
        subscriber(args);
      } catch (err) {
        console.error(`Subscriber of event '${name}' failed`, err);
      }
    });

    const command: CommandDescription | undefined =
      PortfolioManager.GetModule().commands.find(
        (c) => c.uniqueCommandKey == name,
      );
    if (command) {
      PortfolioManager.GetWorkspaceManager().executeCommand(
        command,
        args,
        this.usecaseState?.unitOfWork ?? {},
      );
    } else if (!subscribers || subscribers.size == 0) {
      console.error(`Event '${name}': no command and no subscriber`);
    }
  }

  getAccessToken(
    tokenSourceUid: string,
  ): Promise<{ token: string; content: object } | null> {
    return TokenService.getTokenAndContent(tokenSourceUid);
  }

  /** widgets render their own navigation panel on the left (no portfolio setting for it yet) */
  get allignWidgetNavPanelLeft(): boolean {
    return true;
  }
}
