import { v4 as uuidv4 } from "uuid";
import { PortfolioManager } from "./PortfolioManager";
import { ApplicationScopeEntry } from "ushell-portfoliodescription";

export class ArgumentMapper {
  public static resolveDynamicMapping(
    argumentObject: any,
    sourceUseCaseUow: any,
    forceClone: boolean,
    commandArgs?: object,
  ): any {
    if (!argumentObject) {
      return {};
    }
    if (!argumentObject["mapDynamic"]) {
      if (forceClone) {
        let clone: object = {};
        ArgumentMapper.copyRecursive(argumentObject, clone);
        return clone;
      } else {
        return argumentObject;
      }
    }

    // a single entry is accepted as well (portfolios in the wild use both forms)
    const declaredMapping = argumentObject["mapDynamic"];
    let mappingEntries = (
      Array.isArray(declaredMapping) ? declaredMapping : [declaredMapping]
    ) as {
      use: string;
      for: string;
    }[];
    let clone: object = {};
    this.copyRecursive(argumentObject, clone);

    for (var mappingEntry of mappingEntries) {
      let value: any = null;
      let error: string | null = null;
      let sourcePath: string = mappingEntry.use.substring(
        mappingEntry.use.indexOf("://") + 3,
      );
      if (mappingEntry.use.startsWith("setting://")) {
        error = "the settings channel is not supported";
      } else if (mappingEntry.use.startsWith("commandArgs://")) {
        if (commandArgs) {
          value = ArgumentMapper.pickValue(commandArgs, sourcePath);
        }
      } else if (mappingEntry.use.startsWith("factory://")) {
        if (sourcePath == "uuid") {
          value = (uuidv4() as string).toLowerCase();
        } else if (sourcePath == "UUID") {
          value = (uuidv4() as string).toUpperCase();
        } else if (sourcePath == "now") {
          value = Date.now();
        } else {
          error = "there is no known factory for: " + sourcePath;
        }
      } else if (mappingEntry.use.startsWith("unitOfWork://")) {
        if (sourceUseCaseUow) {
          value = ArgumentMapper.pickValue(sourceUseCaseUow, sourcePath);
        }
      } else if (mappingEntry.use.startsWith("applicationScope://")) {
        value = ArgumentMapper.pickApplicationScopeValue(
          PortfolioManager.GetPortfolio().applicationScope || [],
          sourcePath,
        );
      } else if (mappingEntry.use.startsWith("userInput://")) {
        error = "this channel is under construction!";
      } else {
        error = "dont know the channel for: " + mappingEntry.use;
      }

      if (value == undefined) {
        error = "value for " + mappingEntry.use + " is UNDEFINED!!!";
      }

      if (error) {
        console.error("resolveArgumentMapping failed: " + error);
      } else {
        ArgumentMapper.applyValue(value, clone, mappingEntry.for);
      }
    }

    return clone;
  }

  /**
   * 'applicationScope://<name>' gives the value of the scope entry with that name,
   * 'applicationScope://<name>.<path>' a property of the entry; an index (legacy: '0.initialValue')
   * addresses the entry by position.
   */
  public static pickApplicationScopeValue(
    applicationScope: ApplicationScopeEntry[],
    path: string,
  ): any {
    if (!Array.isArray(applicationScope)) {
      return ArgumentMapper.pickValue(applicationScope, path);
    }
    const idx = path.indexOf(".");
    const head = idx < 0 ? path : path.substring(0, idx);
    const entry = applicationScope.find((e) => e.name == head);
    if (entry) {
      return idx < 0
        ? entry.initialValue
        : ArgumentMapper.pickValue(entry, path.substring(idx + 1));
    }
    return ArgumentMapper.pickValue(applicationScope, path);
  }

  public static copyRecursive(source: object, target: any): void {
    for (const [key, value] of Object.entries(source)) {
      if (key == "mapDynamic") {
      } else if (value == null) {
        target[key] = null;
      } else if (Array.isArray(value)) {
        // arrays replace (merging the uow data into the defaults must not duplicate entries)
        target[key] = [];
        for (var arrayItem of value) {
          if (arrayItem == null) {
            target[key].push(null);
          } else if (typeof arrayItem === "object") {
            let clone = {};
            this.copyRecursive(arrayItem, clone);
            target[key].push(clone);
          } else {
            target[key].push(arrayItem);
          }
        }
      } else if (typeof value === "object") {
        if (!target[key]) {
          target[key] = {};
        }
        this.copyRecursive(value, target[key]);
      } else {
        target[key] = value;
      }
    }
  }

  /** reads a value by a dotted path ('a.b.c'); null if a part of the path does not exist */
  public static pickValue(sourceObject: any, path: string): any {
    if (sourceObject === null || sourceObject === undefined) return null;
    const idx = path.indexOf(".");
    if (idx < 0) {
      return sourceObject[path];
    }
    const propName: string = path.substring(0, idx);
    const next = sourceObject[propName];
    if (!propName || next === null || next === undefined) return null;
    return this.pickValue(next, path.substring(idx + 1));
  }

  private static applyValue(value: any, targetObject: any, targetPath: string) {
    let idx = targetPath.indexOf(".");
    if (idx < 0) {
      targetObject[targetPath] = value;
    } else {
      let propName: string = targetPath.substring(0, idx);
      if (propName) {
        if (!targetObject[propName]) {
          targetObject[propName] = {};
        }
        ArgumentMapper.applyValue(
          value,
          targetObject[propName],
          targetPath.substring(idx + 1),
        );
      }
    }
  }
}
