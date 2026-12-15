// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { beforeEach, describe, expect, it } from "vitest";

import {
  AppearanceControls,
  type AppearanceLabels,
} from "../../src/components/system/AppearanceControls";
import { t } from "../../src/lib/i18n/messages";
import { DEFAULT_APPEARANCE } from "../../src/lib/preferences/appearance";
import { $appearance } from "../../src/lib/preferences/store";
import { appearanceLabels } from "../../src/lib/preferences/labels";

const labels: AppearanceLabels = appearanceLabels("en");

beforeEach(() => {
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as never;
  localStorage.clear();
  $appearance.set({ ...DEFAULT_APPEARANCE });
});

describe("AppearanceControls", () => {
  it("renders three labelled selects with the defaults", () => {
    render(<AppearanceControls labels={labels} />);
    expect(screen.getByRole("combobox", { name: "Theme" })).toHaveValue("system");
    expect(screen.getByRole("combobox", { name: "Transparency" })).toHaveValue("automatic");
    expect(screen.getByRole("combobox", { name: "Motion" })).toHaveValue("automatic");
  });

  it("changes the store when an option is chosen", async () => {
    render(<AppearanceControls labels={labels} />);
    await userEvent.selectOptions(screen.getByRole("combobox", { name: "Theme" }), "dark");
    expect($appearance.get().theme).toBe("dark");
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
  });

  it("renders the defaults on the server even when the store holds another value", () => {
    $appearance.set({ theme: "dark", transparency: "off", motion: "reduced" });
    const html = renderToString(<AppearanceControls labels={labels} />);
    expect(html).toMatch(/<option value="system" selected="">/);
  });

  it("has every label in both languages", () => {
    for (const locale of ["en", "es"] as const) {
      const l = appearanceLabels(locale);
      expect(Object.values(l).every((v) => typeof v === "string" && v.length > 0)).toBe(true);
    }
    expect(appearanceLabels("es").theme).toBe(t("es", "appearance.theme"));
  });

  it("is disabled until hydrated, so it never looks usable without JavaScript", () => {
    expect(renderToString(<AppearanceControls labels={labels} />)).toMatch(
      /<fieldset disabled="">/,
    );
    render(<AppearanceControls labels={labels} />);
    expect(screen.getByRole("group", { name: "Appearance" })).toBeEnabled();
  });
});
