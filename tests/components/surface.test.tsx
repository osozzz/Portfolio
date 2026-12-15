// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Surface } from "../../src/components/primitives/Surface";

describe("Surface", () => {
  it("maps each material to data-material", () => {
    for (const material of ["solid", "frost", "liquid", "hero"] as const) {
      const { unmount } = render(<Surface material={material}>Contenido</Surface>);
      const el = screen.getByText("Contenido");
      expect(el.tagName).toBe("DIV");
      expect(el).toHaveAttribute("data-material", material);
      unmount();
    }
  });

  it("renders another element with its attributes", () => {
    render(<Surface material="liquid" as="section" aria-label="Panel" />);
    expect(screen.getByRole("region", { name: "Panel" })).toHaveAttribute(
      "data-material",
      "liquid",
    );
  });
});
