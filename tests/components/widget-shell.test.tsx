// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { WidgetShell } from "../../src/components/system/WidgetShell";

describe("WidgetShell", () => {
  it("is a region named by its title", () => {
    render(<WidgetShell size="M" title="Now building" />);
    expect(screen.getByRole("region", { name: "Now building" })).toBeInTheDocument();
  });

  it("size sets data-size", () => {
    for (const size of ["S", "M", "L"] as const) {
      const { unmount } = render(<WidgetShell size={size} title="Widget" />);
      expect(screen.getByRole("region")).toHaveAttribute("data-size", size);
      unmount();
    }
  });

  it("loading keeps the shell and hides content", () => {
    const { container } = render(
      <WidgetShell size="S" title="Status" status="loading">
        <p>Contenido</p>
      </WidgetShell>,
    );
    expect(screen.getByRole("region")).toHaveAttribute("aria-busy", "true");
    expect(screen.getByRole("heading", { name: "Status" })).toBeVisible();
    expect(screen.queryByText("Contenido")).not.toBeInTheDocument();
    expect(container.querySelector("[data-skeleton]")).not.toBeNull();
  });

  it("error shows the message as text", () => {
    render(
      <WidgetShell size="M" title="Activity" status="error" errorMessage="Could not load">
        <p>Contenido</p>
      </WidgetShell>,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load");
    expect(screen.queryByText("Contenido")).not.toBeInTheDocument();
  });

  it("selected sets data-selected", () => {
    const { rerender } = render(<WidgetShell size="L" title="Media" selected />);
    expect(screen.getByRole("region")).toHaveAttribute("data-selected", "true");
    rerender(<WidgetShell size="L" title="Media" />);
    expect(screen.getByRole("region")).not.toHaveAttribute("data-selected");
  });
  it("requires a message for the error status", () => {
    // @ts-expect-error: un error sin mensaje dejaría el widget en blanco.
    render(<WidgetShell size="S" title="Status" status="error" />);
  });
  // DOC-38 §15: el motor de layout elige la huella; el contenedor solo declara su tamaño semántico.
  it("leaves the footprint to the layout", () => {
    const css = readFileSync("src/components/system/widget-shell.css", "utf8");
    expect(css).not.toMatch(/grid-column|min-block-size/);
  });
});
