import { describe, expect, it } from "vitest";
import {
  AppBreadcrumbItem,
  forceBreadcrumbItem,
  pushBreadcrumbItem,
} from "./AppBreadcrumb";

const item = (id: string): AppBreadcrumbItem => ({
  id,
  label: id.toUpperCase(),
  onClicked: () => {},
});

describe("breadcrumb trail", () => {
  it("appends new items and cuts the trail back to an item that is pushed again", () => {
    let trail = pushBreadcrumbItem([], item("a"));
    trail = pushBreadcrumbItem(trail, item("b"));
    trail = pushBreadcrumbItem(trail, item("c"));
    expect(trail.map((i) => i.id)).toEqual(["a", "b", "c"]);
    expect(pushBreadcrumbItem(trail, item("a")).map((i) => i.id)).toEqual([
      "a",
    ]);
  });

  it("returns the same array when nothing changes (no re-render)", () => {
    const trail = [item("a"), item("b")];
    expect(pushBreadcrumbItem(trail, item("b"))).toBe(trail);
    expect(forceBreadcrumbItem(trail, "b")).toBe(trail);
    expect(forceBreadcrumbItem(trail, "unknown")).toBe(trail);
  });

  it("force keeps the head of the trail up to the item (it used to keep the removed tail)", () => {
    const trail = [item("a"), item("b"), item("c"), item("d")];
    expect(forceBreadcrumbItem(trail, "b").map((i) => i.id)).toEqual([
      "a",
      "b",
    ]);
    expect(forceBreadcrumbItem(trail, "")).toEqual([]);
  });
});
