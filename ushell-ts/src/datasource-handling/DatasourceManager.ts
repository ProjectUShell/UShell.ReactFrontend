import {
  SchemaRoot,
  EntitySchema,
  RelationSchema,
} from "fusefx-modeldescription";
import { IDataSource, IDataSourceManager, IDataStore } from "ushell-modulebase";
import { PortfolioManager } from "../portfolio-handling/PortfolioManager";
import {
  DatasourceDescription,
  DatastoreDescription,
} from "ushell-portfoliodescription";
import { FuseDataStore } from "ushell-common-components";
import { TokenService } from "../authentication/TokenService";
import { ArgumentMapper } from "../portfolio-handling/ArgumentMapper";
import { LocalDataStore } from "./LocalDataStore";
import { sendSchemaToDesigner } from "../portfolio-handling/DesignerPreview";

export class DatasourceManager implements IDataSourceManager {
  private static _Instance: DatasourceManager | null = null;

  public static Instance(): DatasourceManager {
    if (!this._Instance) {
      this._Instance = new DatasourceManager();
    }
    return this._Instance;
  }

  private _IsInitialized: boolean = false;

  private _Stores: { [key: string]: IDataStore } = {};
  private _SchemaRoot: SchemaRoot | null = null;

  /**
   * A datasource declared in a module description (`datasources`): addressed by its uid, served by
   * the datastore that knows its entity (optionally restricted by providerArguments.storeName).
   */
  async tryGetDataSourceByUid(uid: string): Promise<IDataSource | null> {
    const description: DatasourceDescription | undefined =
      PortfolioManager.GetModule().datasources?.find(
        (d) => d.datasourceUid?.toLowerCase() == uid.toLowerCase(),
      );
    if (!description?.entityName) return null;
    return this.tryGetDataSource(
      description.entityName,
      (description.providerArguments as any)?.storeName,
    );
  }

  static isInitialized(): boolean {
    return this._Instance !== null && this._Instance._IsInitialized;
  }

  /** keys of the datastores whose initialization failed (they are left out) */
  getFailedStoreKeys(): string[] {
    return [...this._FailedStoreKeys];
  }

  private _FailedStoreKeys: string[] = [];

  /**
   * (Re)creates all datastores of the current module description and initializes them in
   * parallel. A store that cannot be initialized is reported and left out - the others work.
   */
  async init(): Promise<void> {
    this._IsInitialized = false;
    this._Stores = {};
    this._SchemaRoot = null;
    this._FailedStoreKeys = [];
    FuseDataStore.getTokenMethod = (tokenSourceUid: string) => {
      return TokenService.getToken(tokenSourceUid)!;
    };

    const candidates: { key: string; store: IDataStore }[] = [];
    PortfolioManager.GetModule().datastores?.forEach((ds) => {
      const dataStore: IDataStore | null =
        DatasourceManager.tryCreateDataStore(ds);
      if (dataStore) {
        candidates.push({ key: ds.key, store: dataStore });
      } else {
        console.error(
          `Datastore '${ds.key}' has an unknown providerClass '${ds.providerClass}'`,
        );
      }
    });

    const results = await Promise.allSettled(
      candidates.map((c) => c.store.init()),
    );
    // keep the declared order: the schema of earlier stores wins on name collisions
    results.forEach((result, i) => {
      const { key, store } = candidates[i];
      if (result.status === "fulfilled") {
        this._Stores[key] = store;
        this.appendEntitySchema(store.getSchemaRoot());
        sendSchemaToDesigner(key, store.getSchemaRoot());
      } else {
        this._FailedStoreKeys.push(key);
        console.error(
          `Datastore '${key}' could not be initialized`,
          result.reason,
        );
      }
    });
    this._IsInitialized = true;
  }

  appendEntitySchema(sr: SchemaRoot) {
    if (!this._SchemaRoot) {
      this._SchemaRoot = { ...sr };
      this._SchemaRoot.entities = [...sr.entities];
      this._SchemaRoot.relations = [...sr.relations];
      this._SchemaRoot.knownValueRanges = [...(sr.knownValueRanges ?? [])];
      return;
    }

    sr.entities.forEach((entity: EntitySchema) => {
      const existingEntity: EntitySchema | undefined =
        this._SchemaRoot?.entities.find((e) => e.name == entity.name);
      if (!existingEntity) {
        this._SchemaRoot?.entities.push(entity);
      }
    });

    sr.relations.forEach((relation: RelationSchema) => {
      const existing: RelationSchema | undefined =
        this._SchemaRoot?.relations.find(
          (e) =>
            e.primaryEntityName == relation.primaryEntityName &&
            e.foreignEntityName == relation.foreignEntityName &&
            (e.foreignKeyIndexName == relation.foreignKeyIndexName ||
              e.primaryNavigationName == relation.primaryNavigationName),
        );
      if (!existing) {
        this._SchemaRoot?.relations.push(relation);
      }
    });

    // labels of enums; without them the entities of all stores but the first show numbers
    const ranges = this._SchemaRoot.knownValueRanges;
    (sr.knownValueRanges ?? []).forEach((range) => {
      if (!ranges.some((r) => r.name == range.name)) ranges.push(range);
    });
  }

  static pickAppScopeValueLabel(value: any): string {
    //TODO_KRN how to do this since objects are not supported as "_"-sidechannel values
    if (typeof value !== "object") return value;
    for (let p in value) {
      if (p.toLocaleLowerCase().includes("label")) return value[p];
    }
    return "object";
  }

  static tryCreateDataStore(ds: DatastoreDescription): IDataStore | null {
    switch (ds.providerClass) {
      case "fuse":
        const additionalBodyArgs: any = ArgumentMapper.resolveDynamicMapping(
          ds.providerArguments["additionalBodyArgs"],
          {},
          true,
        );
        if (
          PortfolioManager.GetPortfolio().applicationScope &&
          Object.keys(PortfolioManager.GetPortfolio().applicationScope!)
            .length > 0
        ) {
          additionalBodyArgs["_"] = {};
          for (let appScopeEntry of PortfolioManager.GetPortfolio()
            .applicationScope!) {
            const appScopeValue = this.pickAppScopeValueLabel(
              appScopeEntry.initialValue,
            );
            additionalBodyArgs["_"][appScopeEntry.name] = appScopeValue;
          }
        }

        const additionalHeaderArgs: any = ArgumentMapper.resolveDynamicMapping(
          ds.providerArguments["additionalHeaderArgs"],
          {},
          true,
        );
        for (let headerKey in additionalHeaderArgs) {
          const originalValue =
            ds.providerArguments["additionalHeaderArgs"][headerKey];
          if (
            originalValue &&
            typeof originalValue === "object" &&
            "mapDynamic" in originalValue
          ) {
            additionalHeaderArgs[headerKey] =
              ArgumentMapper.resolveDynamicMapping(
                ds.providerArguments["additionalHeaderArgs"][headerKey],
                {},
                true,
              );
          }
        }

        return new FuseDataStore(
          ds.providerArguments["url"],
          ds.providerArguments["routePattern"],
          ds.providerArguments["entitySchemaUrl"],
          ds.providerArguments["tokenSourceUid"],
          () => additionalBodyArgs,
          ds.providerArguments["getSchemaMethod"],
          () => additionalHeaderArgs,
        );
      case "localstore":
        return new LocalDataStore(ds.providerArguments["schema"] as string);
    }
    return null;
  }
  tryGetDataSource(
    entityName: string,
    storeName?: string | undefined,
  ): IDataSource | null {
    for (let dataStoreKey in this._Stores) {
      const dataStore: IDataStore = this._Stores[dataStoreKey];
      if (storeName && dataStoreKey != storeName) continue;
      const result = dataStore.tryGetDataSource(entityName);
      if (result) return result;
    }
    return null;
  }
  getSchemaRoot(): SchemaRoot {
    return this._SchemaRoot ?? new SchemaRoot();
  }
}
