import React, { useId } from "react";
import {
  Button,
  FormField,
  isValidCssColor,
  PageTemplate,
  pageTemplates,
  PageTemplatePreview,
  TextArea,
  UShellLook,
  ushellLooks,
  ushellPrimaryColors,
} from "ushell-common-components";
import {
  KeyValueField,
  Section,
  SelectField,
  SwitchField,
  TextField,
} from "../forms/fields";
import { JsonObject, optional, withValue } from "../model/jsonDocument";
import { pictureUrl } from "../preview/draft";

/**
 * A choice shown as a picture: a radio button with label and description; a click on the picture
 * chooses as well. The picture is inert (it contains a whole frame with buttons).
 */
const PictureChoice: React.FC<{
  name: string;
  label: string;
  description: string;
  selected: boolean;
  onSelect: () => void;
  children: React.ReactNode;
}> = ({ name, label, description, selected, onSelect, children }) => {
  const id: string = useId();
  return (
    <div
      onClick={onSelect}
      className={
        "flex cursor-pointer flex-col gap-1 rounded-panel border-2 bg-surface p-1.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary " +
        (selected ? "border-primary" : "border-transparent hover:border-border")
      }
    >
      {children}
      <label className="flex cursor-pointer items-center gap-2 px-1 text-sm font-semibold">
        <input
          type="radio"
          name={name}
          checked={selected}
          onChange={onSelect}
          aria-describedby={id}
          className="accent-primary"
        />
        {label}
      </label>
      <span id={id} className="px-1 text-xs text-fg-muted">
        {description}
      </span>
    </div>
  );
};

const Logo: React.FC<{ src: string | null; dark?: boolean }> = ({
  src,
  dark,
}) =>
  src ? (
    <div
      className={
        "flex h-14 items-center rounded-control border border-border px-3 " +
        (dark ? "bg-neutral-900" : "bg-white")
      }
    >
      <img src={src} alt="" className="max-h-10 max-w-full" />
    </div>
  ) : null;

/** a CI description (UShellCiDescription of ushell-common-components); unknown properties stay */
const CiForm: React.FC<{
  path: string;
  value: JsonObject;
  onChange: (value: JsonObject) => void;
}> = ({ path, value, onChange }) => {
  const set = (key: string, v: unknown) => onChange(withValue(value, key, v));
  const template: PageTemplate | undefined = value.template;
  const look: UShellLook = value.look ?? "business";
  const templateOptions: JsonObject = value.templateOptions ?? {};
  const setOption = (key: string, v: unknown) => {
    const next: JsonObject = withValue(templateOptions, key, v);
    set("templateOptions", Object.keys(next).length ? next : undefined);
  };
  const color: string = value.primaryColor ?? "";
  const colorOk: boolean = color == "" || isValidCssColor(color);
  // the pictures in the chosen primary color
  const colorStyle = (
    color && colorOk ? { "--ushell-primary": color } : undefined
  ) as React.CSSProperties | undefined;

  return (
    <div className="flex flex-col gap-gap">
      <Section
        title="Page template"
        description="Structure of the page. Without a template the user chooses a vertical or horizontal menu."
      >
        <div
          role="radiogroup"
          aria-label="Page template"
          className="grid grid-cols-1 gap-2 sm:grid-cols-2 2xl:grid-cols-3"
        >
          {pageTemplates.map((t) => (
            <PictureChoice
              key={t.id}
              name="template"
              label={t.label}
              description={t.description}
              selected={template == t.id}
              onSelect={() => set("template", t.id)}
            >
              <div style={colorStyle}>
                <PageTemplatePreview
                  template={t.id}
                  look={look}
                  options={templateOptions}
                />
              </div>
            </PictureChoice>
          ))}
        </div>
        {template && (
          <div>
            <Button
              size="small"
              variant="subtle"
              onClick={() => set("template", undefined)}
            >
              Without template
            </Button>
          </div>
        )}
        <SwitchField
          label="Users may choose another template"
          checked={!!value.allowTemplateChange}
          onChange={(v) => set("allowTemplateChange", v || undefined)}
        />
        <div className="grid grid-cols-1 gap-2 lg:grid-cols-3">
          <SwitchField
            label="Breadcrumb"
            checked={!!templateOptions.breadcrumb}
            onChange={(v) => setOption("breadcrumb", v || undefined)}
            description="Path of the page above the content."
          />
          <SwitchField
            label="Menu search"
            checked={templateOptions.menuSearch !== false}
            onChange={(v) => setOption("menuSearch", v ? undefined : false)}
          />
          <SwitchField
            label="Page navigation"
            checked={!!templateOptions.pageNavigation}
            onChange={(v) => setOption("pageNavigation", v || undefined)}
            description="The pages of the same folder above the content."
          />
        </div>
        <FormField
          label="Footer"
          description="Markdown, for example the imprint. Empty: no footer."
        >
          <TextArea
            value={templateOptions.footer ?? ""}
            onChange={(v) => setOption("footer", optional(v))}
            rows={2}
            autoResize
          />
        </FormField>
        <KeyValueField
          label="Icons of the areas"
          keyLabel="Area"
          valueLabel="Icon"
          value={templateOptions.areaIcons}
          onChange={(v) =>
            setOption("areaIcons", Object.keys(v).length ? v : undefined)
          }
          description="Menu folders of the first level, for example Sales = users (lucide names). Without an icon areas show their initials."
        />
      </Section>

      <Section title="Look and colors">
        <div
          role="radiogroup"
          aria-label="Look"
          className="grid grid-cols-1 gap-2 sm:grid-cols-2 2xl:grid-cols-3"
        >
          {ushellLooks.map((l) => (
            <PictureChoice
              key={l.id}
              name="look"
              label={l.label}
              description={l.description}
              selected={look == l.id}
              onSelect={() => set("look", l.id)}
            >
              <div style={colorStyle}>
                <PageTemplatePreview
                  template={template ?? "classic"}
                  look={l.id}
                  options={templateOptions}
                />
              </div>
            </PictureChoice>
          ))}
        </div>
        <FormField
          label="Primary color"
          description="Any CSS color; all shades are derived from it."
          error={colorOk ? undefined : "The browser does not know this color."}
        >
          <div className="flex flex-wrap items-center gap-2">
            {ushellPrimaryColors.map((c) => (
              <button
                key={c.value}
                type="button"
                aria-label={c.label}
                aria-pressed={color.toLowerCase() == c.value}
                title={c.label}
                onClick={() => set("primaryColor", c.value)}
                className={
                  "size-7 rounded-full border-2 " +
                  (color.toLowerCase() == c.value
                    ? "border-fg"
                    : "border-transparent")
                }
                style={{ background: c.value }}
              />
            ))}
            <input
              type="color"
              aria-label="Own color"
              value={/^#[0-9a-f]{6}$/i.test(color) ? color : "#0f6cbd"}
              onChange={(e) => set("primaryColor", e.target.value)}
              className="size-8 cursor-pointer rounded-control border border-border bg-surface p-0.5"
            />
          </div>
        </FormField>
        <TextField
          label="Primary color (CSS)"
          value={color}
          onChange={(v) => set("primaryColor", optional(v))}
          placeholder="#0f6cbd"
          monospace
        />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <SelectField
            label="Density"
            value={value.density}
            options={[
              { value: "normal", label: "Normal" },
              { value: "compact", label: "Compact" },
            ]}
            onChange={(v) => set("density", v ?? undefined)}
            placeholder="Normal"
          />
          <SelectField
            label="Color mode"
            value={value.colorMode}
            options={[
              { value: "light", label: "Light" },
              { value: "dark", label: "Dark" },
            ]}
            onChange={(v) => set("colorMode", v ?? undefined)}
            placeholder="As the system of the user"
          />
        </div>
        <SwitchField
          label="Users may change look, color, density and mode"
          checked={value.allowUserCustomizing !== false}
          onChange={(v) => set("allowUserCustomizing", v ? undefined : false)}
          description="In the settings of the shell."
        />
      </Section>

      <Section
        title="Logos"
        description="Relative to this file; they replace the logos of the portfolio."
      >
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="flex flex-col gap-2">
            <TextField
              label="Logo (light)"
              value={value.logoUrlLight}
              onChange={(v) => set("logoUrlLight", optional(v))}
            />
            <Logo src={pictureUrl(path, value.logoUrlLight)} />
          </div>
          <div className="flex flex-col gap-2">
            <TextField
              label="Logo (dark)"
              value={value.logoUrlDark}
              onChange={(v) => set("logoUrlDark", optional(v))}
            />
            <Logo src={pictureUrl(path, value.logoUrlDark)} dark />
          </div>
        </div>
      </Section>
    </div>
  );
};

export default CiForm;
