import React from "react";
import {
  Alert,
  Button,
  Card,
  Icon,
  IconButton,
} from "ushell-common-components";
import {
  KeyValueField,
  LinesField,
  ListField,
  NotByShell,
  NumberField,
  Section,
  SelectField,
  SwitchField,
  TextField,
} from "../forms/fields";
import {
  commandKeys,
  FolderIndex,
  pathsOfKind,
  usecaseKeys,
  workspaceKeys,
} from "../model/folderIndex";
import { JsonObject, optional, withValue } from "../model/jsonDocument";
import { relativeUrl } from "../model/paths";
import { ServedTokenSource } from "../preview/PreviewPane";

/** primaryUiTokenSourceUid without sign-in */
export const noSignIn = "00000000-0000-0000-0000-000000000000";

const issueModes = [
  "RAW-INPUT",
  "HTTP-GET",
  "LOCAL_BASICAUTH_GENERATION",
  "LOCAL_JWT_GENERATION",
  "OAUTH_CIBA_CODEGRAND",
  "OAUTH_IMPLICIT_FLOW",
];
const validationModes = [
  "IMPLICIT_WHEN_USED",
  "LOCAL_JWT_VALIDATION",
  "OAUTH_INTROSPECTION_ENDPOINT",
  "GITHUB_VALIDATION_ENDPOINT",
];
const persistations = ["NEVER", "OPT-IN", "OPT-OUT", "ALWAYS"];
const options = (values: string[]) =>
  values.map((v) => ({ value: v, label: v }));

/** editing one part (object) of the portfolio */
const part = (
  obj: JsonObject,
  key: string,
  onChange: (obj: JsonObject) => void,
) => ({
  value: (obj[key] ?? {}) as JsonObject,
  set: (k: string, v: unknown) =>
    onChange(withValue(obj, key, withValue(obj[key] ?? {}, k, v))),
});

/**
 * All properties of a portfolio (PortfolioDescription of ushell-portfoliodescription). Unknown
 * properties stay as they are.
 */
const PortfolioForm: React.FC<{
  path: string;
  value: JsonObject;
  onChange: (value: JsonObject) => void;
  index: FolderIndex;
  onOpen?: (path: string) => void;
  /** token sources the server adds when it delivers the portfolio (null: not known yet) */
  servedTokenSources?: ServedTokenSource[] | null;
}> = ({ path, value, onChange, index, onOpen, servedTokenSources }) => {
  const set = (key: string, v: unknown) => onChange(withValue(value, key, v));
  const urlsTo = (kind: string) =>
    pathsOfKind(index, kind).map((p) => relativeUrl(path, p));
  const workspaces: string[] = workspaceKeys(index);
  const configs: { [uid: string]: JsonObject } = value.authTokenConfigs ?? {};
  const authenticated = part(value, "authenticatedAccess", onChange);
  const anonymous = part(value, "anonymousAccess", onChange);
  const scopes: JsonObject[] = Array.isArray(value.applicationScope)
    ? value.applicationScope
    : [];
  const setScope = (i: number, key: string, v: unknown) =>
    set(
      "applicationScope",
      scopes.map((s, j) => (j == i ? withValue(s, key, v) : s)),
    );

  return (
    <div className="flex flex-col gap-gap">
      <Section title="Application">
        <TextField
          label="Title"
          value={value.applicationTitle}
          onChange={(v) => set("applicationTitle", v)}
          description="Shown in the top bar and as page title."
        />
        <TextField
          label="Start page"
          value={value.landingWorkspaceName}
          onChange={(v) => set("landingWorkspaceName", optional(v))}
          suggestions={workspaces}
          description="Key of the workspace that opens first."
          monospace
        />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <TextField
            label="Logo (light)"
            value={value.logoUrlLight}
            onChange={(v) => set("logoUrlLight", optional(v))}
            description="Relative to this file. The logos of the CI description come first."
          />
          <TextField
            label="Logo (dark)"
            value={value.logoUrlDark}
            onChange={(v) => set("logoUrlDark", optional(v))}
          />
        </div>
      </Section>

      <Section
        title="Look"
        description="Template, look and colors are in the CI description."
      >
        <TextField
          label="CI description"
          value={value.ciDescriptionUrl}
          onChange={(v) => set("ciDescriptionUrl", optional(v) ?? null)}
          suggestions={urlsTo("ci")}
          description="Relative to this file, for example default.ci.json."
          monospace
        />
        {onOpen &&
          value.ciDescriptionUrl &&
          pathsOfKind(index, "ci").some(
            (p) => relativeUrl(path, p) == value.ciDescriptionUrl,
          ) && (
            <div>
              <Button
                size="small"
                icon={<Icon name="palette" />}
                onClick={() =>
                  onOpen(
                    pathsOfKind(index, "ci").find(
                      (p) => relativeUrl(path, p) == value.ciDescriptionUrl,
                    )!,
                  )
                }
              >
                Edit the CI description
              </Button>
            </div>
          )}
      </Section>

      <Section title="Modules">
        <ListField
          label="Module descriptions"
          itemLabel="Module"
          value={value.moduleDescriptionUrls}
          onChange={(v) => set("moduleDescriptionUrls", v)}
          suggestions={urlsTo("module")}
          description="In this order the shell merges them. A name without .json (depot) is the module of that name on the server; a path is relative to the portfolio location."
        />
      </Section>

      <Section
        title="Application scopes"
        description="Values like tenant or region, chosen in the top bar."
        defaultCollapsed={scopes.length == 0}
      >
        {scopes.map((scope, i) => (
          <Card
            key={i}
            title={scope.label || scope.name || `Scope ${i + 1}`}
            variant="filled"
            padding="compact"
            actions={
              <IconButton
                label={`Remove ${scope.name || "scope"}`}
                icon={<Icon name="trash-2" />}
                onClick={() =>
                  set(
                    "applicationScope",
                    scopes.filter((_, j) => j != i),
                  )
                }
              />
            }
          >
            <div className="flex flex-col gap-4">
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <TextField
                  label="Name"
                  value={scope.name}
                  onChange={(v) => setScope(i, "name", v)}
                  monospace
                />
                <TextField
                  label="Label"
                  value={scope.label}
                  onChange={(v) => setScope(i, "label", v)}
                />
                <TextField
                  label="Initial value"
                  value={scope.initialValue}
                  onChange={(v) => setScope(i, "initialValue", v)}
                  suggestions={Object.keys(scope.knownValues ?? {})}
                />
                <TextField
                  label="Command to switch"
                  value={scope.switchScopeCommand}
                  onChange={(v) =>
                    setScope(i, "switchScopeCommand", optional(v) ?? null)
                  }
                  suggestions={commandKeys(index)}
                  monospace
                />
              </div>
              <SwitchField
                label="Visible in the top bar"
                checked={!!scope.isVisible}
                onChange={(v) => setScope(i, "isVisible", v)}
              />
              <KeyValueField
                label="Known values"
                keyLabel="Value"
                valueLabel="Label"
                value={scope.knownValues}
                onChange={(v) =>
                  setScope(i, "knownValues", Object.keys(v).length ? v : null)
                }
              />
              <LinesField
                label="Dependent scopes"
                value={scope.dependentScopeNames}
                onChange={(v) =>
                  setScope(i, "dependentScopeNames", v.length ? v : null)
                }
                description="Names of scopes whose values depend on this one."
              />
              <KeyValueField
                label="Allowed values of the dependent scopes"
                keyLabel="Value of this scope"
                valueLabel="Allowed values, comma separated"
                value={Object.fromEntries(
                  ((scope.dependentScopeConstraints ?? []) as JsonObject[]).map(
                    (c) => [
                      c.knownValue,
                      (c.dependentScopeValues ?? []).join(", "),
                    ],
                  ),
                )}
                onChange={(v) =>
                  setScope(
                    i,
                    "dependentScopeConstraints",
                    Object.keys(v).length
                      ? Object.entries(v).map(([knownValue, values]) => ({
                          knownValue,
                          dependentScopeValues: values
                            .split(",")
                            .map((x) => x.trim())
                            .filter(Boolean),
                        }))
                      : null,
                  )
                }
              />
            </div>
          </Card>
        ))}
        <div>
          <Button
            size="small"
            icon={<Icon name="plus" />}
            onClick={() =>
              set("applicationScope", [
                ...scopes,
                {
                  name: "",
                  label: "",
                  initialValue: "",
                  isVisible: true,
                  knownValues: {},
                },
              ])
            }
          >
            Add scope
          </Button>
        </div>
      </Section>

      <Section
        title="Runtime tags"
        defaultCollapsed={!value.intialRuntimeTags?.length}
      >
        <LinesField
          label="Initial runtime tags"
          value={value.intialRuntimeTags}
          onChange={(v) => set("intialRuntimeTags", v.length ? v : null)}
          description="Tags set at the start; commands and use cases can require them. One per line."
        />
      </Section>

      <Section
        title="Sign-in"
        defaultCollapsed={!authenticated.value.primaryUiTokenSources?.length}
      >
        <ServedSignIn tokenSources={servedTokenSources ?? null} />
        <ListField
          label="Sign-in of the user interface"
          itemLabel="Token source"
          value={authenticated.value.primaryUiTokenSources}
          onChange={(v) => authenticated.set("primaryUiTokenSources", v)}
          suggestions={Object.keys(configs)}
          description="The user is signed in with any of these token sources. Empty: no sign-in."
        />
        <SelectField
          label="Token source of the sign-in page"
          value={value.primaryUiTokenSourceUid ?? noSignIn}
          options={[
            { value: noSignIn, label: "None" },
            ...Object.keys(configs).map((uid) => ({ value: uid, label: uid })),
          ]}
          onChange={(v) => set("primaryUiTokenSourceUid", v ?? noSignIn)}
          description="Offered on the page shown to anonymous users that open a protected workspace."
        />
        {Object.entries(configs).map(([uid, config]) => (
          <TokenSource
            key={uid}
            uid={uid}
            value={config}
            onRename={(to) =>
              set(
                "authTokenConfigs",
                Object.fromEntries(
                  Object.entries(configs).map(([k, c]) => [
                    k == uid ? to : k,
                    c,
                  ]),
                ),
              )
            }
            onChange={(c) => set("authTokenConfigs", { ...configs, [uid]: c })}
            onRemove={() =>
              set(
                "authTokenConfigs",
                Object.fromEntries(
                  Object.entries(configs).filter(([k]) => k != uid),
                ),
              )
            }
          />
        ))}
        <div>
          <Button
            size="small"
            icon={<Icon name="plus" />}
            onClick={() =>
              set("authTokenConfigs", {
                ...configs,
                [crypto.randomUUID?.() ??
                `source-${Object.keys(configs).length + 1}`]: {
                  issueMode: "OAUTH_CIBA_CODEGRAND",
                },
              })
            }
          >
            New token source
          </Button>
        </div>
        <KeyValueField
          label="Runtime tags from token scopes"
          keyLabel="Tag"
          valueLabel="Scope"
          value={authenticated.value.runtimeTagsFromTokenScope}
          onChange={(v) => authenticated.set("runtimeTagsFromTokenScope", v)}
          description="For example showPowerFeatures = LIC:Premium, or *Role = Role:* for all roles."
        />
      </Section>

      <Section title="Without sign-in" defaultCollapsed>
        <p className="m-0 text-sm text-fg-muted">
          What anonymous users may open when a sign-in is configured. One key
          per line.
        </p>
        <LinesField
          label="Workspaces"
          value={anonymous.value.authIndependentWorkspaces}
          onChange={(v) => anonymous.set("authIndependentWorkspaces", v)}
        />
        <LinesField
          label="Use cases"
          value={anonymous.value.authIndependentUsecases}
          onChange={(v) => anonymous.set("authIndependentUsecases", v)}
        />
        <LinesField
          label="Commands"
          value={anonymous.value.authIndependentCommands}
          onChange={(v) => anonymous.set("authIndependentCommands", v)}
        />
        <LinesField
          label="Runtime tags of anonymous users"
          value={anonymous.value.runtimeTagsIfAnonymous}
          onChange={(v) => anonymous.set("runtimeTagsIfAnonymous", v)}
          note={<NotByShell />}
        />
        {workspaces.length + usecaseKeys(index).length > 0 && (
          <p className="m-0 text-xs text-fg-subtle">
            Keys in this folder:{" "}
            {[...workspaces, ...usecaseKeys(index)].join(", ")}
          </p>
        )}
      </Section>

      <Section title="Legal" defaultCollapsed>
        <TextField
          label="Contact (Markdown)"
          value={value.legalContactMdUrl}
          onChange={(v) => set("legalContactMdUrl", optional(v) ?? null)}
          note={<NotByShell />}
        />
        <TextField
          label="User agreement (Markdown)"
          value={value.userAgreementMdUrl}
          onChange={(v) => set("userAgreementMdUrl", optional(v) ?? null)}
          note={<NotByShell />}
        />
        <TextField
          label="Version of the user agreement"
          value={value.userAgreementVersion}
          onChange={(v) => set("userAgreementVersion", optional(v) ?? null)}
          description="A new version asks every user to agree again."
          note={<NotByShell />}
        />
      </Section>
    </div>
  );
};

/**
 * The token sources the server adds to the delivered portfolio (e.g. one per sign-in provider of
 * the UniversalBFF user management): the preview and the real shell sign in with them.
 */
const ServedSignIn: React.FC<{ tokenSources: ServedTokenSource[] | null }> = ({
  tokenSources,
}) => {
  const hint =
    "Sign-in providers with a client secret (Google, Microsoft, ...) belong on the server, e.g. in the user management of UniversalBFF (Sign-in Providers & API Clients): the portfolio is delivered to every browser.";
  if (tokenSources == null) {
    return (
      <Alert level="info" title="Sign-in of the server">
        The preview tells which token sources the server adds to this portfolio
        as soon as it has loaded. {hint}
      </Alert>
    );
  }
  if (!tokenSources.length) {
    return (
      <Alert level="info" title="Sign-in of the server">
        The server adds no token source to this portfolio. {hint}
      </Alert>
    );
  }
  return (
    <Alert
      level="info"
      title={`Sign-in of the server (${tokenSources.length})`}
    >
      <p>
        The server adds these token sources when it delivers the portfolio; the
        preview and the shell sign in with them. They are not part of the file.
      </p>
      <ul
        aria-label="Token sources of the server"
        className="mt-2 list-disc pl-5"
      >
        {tokenSources.map((t) => (
          <li key={t.uid}>
            <span className="font-medium">{t.label || t.uid}</span>
            {t.primaryUi ? " - sign-in of the user interface" : ""}
            <span className="text-fg-muted">
              {" "}
              (
              {[t.issueMode, t.authEndpointUrl, t.uid]
                .filter(Boolean)
                .join(", ")}
              )
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2">{hint}</p>
    </Alert>
  );
};

/** one entry of authTokenConfigs */
const TokenSource: React.FC<{
  uid: string;
  value: JsonObject;
  onChange: (value: JsonObject) => void;
  onRename: (uid: string) => void;
  onRemove: () => void;
}> = ({ uid, value, onChange, onRename, onRemove }) => {
  const set = (key: string, v: unknown) => onChange(withValue(value, key, v));
  const text = (
    key: string,
    label: string,
    extra: { description?: string; byShell?: boolean } = {},
  ) => (
    <TextField
      label={label}
      value={value[key]}
      onChange={(v) => set(key, optional(v))}
      description={extra.description}
      note={extra.byShell ? undefined : <NotByShell />}
    />
  );
  return (
    <Card
      title={`Token source ${uid}`}
      variant="filled"
      padding="compact"
      collapsible
      defaultCollapsed
      actions={
        <IconButton
          label={`Remove token source ${uid}`}
          icon={<Icon name="trash-2" />}
          onClick={onRemove}
        />
      }
    >
      <div className="flex flex-col gap-4">
        <TextField
          label="Id"
          value={uid}
          onChange={onRename}
          monospace
          description="Commands and data sources refer to it."
        />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SelectField
            label="Issue mode"
            value={value.issueMode}
            options={options(issueModes)}
            onChange={(v) => set("issueMode", v ?? undefined)}
            note={<NotByShell />}
          />
          {text("authEndpointUrl", "Sign-in address", {
            byShell: true,
            description: "OAuth authorize endpoint.",
          })}
          {text("retrieveEndpointUrl", "Token address", {
            byShell: true,
            description: "Relative to the portfolio.",
          })}
          {text("clientId", "Client id", { byShell: true })}
          {text("localLogonNameInputLabel", "Name of the sign-in", {
            byShell: true,
            description: "Button text: Login with …",
          })}
        </div>
        <SwitchField
          label="The sign-in page refuses frames"
          checked={!!value.authEndpointRejectsIframe}
          onChange={(v) => set("authEndpointRejectsIframe", v)}
          description="The shell then signs in with a link instead of a frame."
        />
        <KeyValueField
          label="Additional sign-in arguments"
          value={value.additionalAuthArgs}
          onChange={(v) => set("additionalAuthArgs", v)}
        />
        <KeyValueField
          label="Claims"
          keyLabel="Claim"
          value={value.claims}
          onChange={(v) => set("claims", v)}
          description='For example scope = "foo bar:%tenant%".'
        />
        <Card
          title="More (for the server and self-issued tokens)"
          variant="outlined"
          padding="compact"
          collapsible
          defaultCollapsed
          headingLevel={4}
        >
          <div className="flex flex-col gap-4">
            {value.clientSecret && (
              <Alert level="warning" title="A secret in the portfolio">
                Every user of the shell can read this file. Keep the secret on
                the server.
              </Alert>
            )}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {text("clientSecret", "Client secret")}
              {text(
                "retrieveEndpointAuthorization",
                "Authorization of the token address",
              )}
              <SwitchField
                label="Retrieve with GET"
                checked={!!value.retrieveViaGet}
                onChange={(v) => set("retrieveViaGet", v)}
                note={<NotByShell />}
              />
              <SwitchField
                label="User name in lower case"
                checked={!!value.localLogonNameToLower}
                onChange={(v) => set("localLogonNameToLower", v)}
                note={<NotByShell />}
              />
              <SelectField
                label="Remember the user name"
                value={value.localLogonNamePersistation}
                options={options(persistations)}
                onChange={(v) =>
                  set("localLogonNamePersistation", v ?? undefined)
                }
                placeholder="OPT-IN"
                note={<NotByShell />}
              />
              {text("localLogonNameSyntax", "Pattern of the user name")}
              {text("localLogonPassInputLabel", "Label of the password")}
              {text("localLogonSaltDisplayLabel", "Label of the salt")}
              <NumberField
                label="Token lifetime (minutes)"
                value={value.jwtExpMinutes}
                onChange={(v) => set("jwtExpMinutes", v)}
                note={<NotByShell />}
              />
              {text("jwtSelfSignKey", "Signing key")}
              {text("jwtSelfSignAlg", "Signing algorithm")}
              <SelectField
                label="Validation"
                value={value.validationMode}
                options={options(validationModes)}
                onChange={(v) => set("validationMode", v ?? undefined)}
                note={<NotByShell />}
              />
              <NumberField
                label="Cache validation (minutes)"
                value={value.validationOutcomeCacheMins}
                onChange={(v) => set("validationOutcomeCacheMins", v)}
                note={<NotByShell />}
              />
              {text("jwtValidationKey", "Validation key")}
              {text("jwtAlg", "Validation algorithm")}
              {text("validationEndpointUrl", "Validation address")}
              {text(
                "validationEndpointAuthorization",
                "Authorization of the validation address",
              )}
              <SwitchField
                label="Claims ignore casing"
                checked={value.claimValidationIgnoresCasing !== false}
                onChange={(v) => set("claimValidationIgnoresCasing", v)}
                note={<NotByShell />}
              />
            </div>
            <KeyValueField
              label="Additional token arguments"
              value={value.additionalRetrieveArgs}
              onChange={(v) => set("additionalRetrieveArgs", v)}
              note={<NotByShell />}
            />
          </div>
        </Card>
      </div>
    </Card>
  );
};

export default PortfolioForm;
