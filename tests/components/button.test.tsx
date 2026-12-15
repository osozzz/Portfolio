// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "../../src/components/primitives/Button";

describe("Button", () => {
  it("defaults to a non-submitting secondary button", async () => {
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <Button>Guardar</Button>
      </form>,
    );
    const button = screen.getByRole("button", { name: "Guardar" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("data-variant", "secondary");
    await userEvent.setup().click(button);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("each variant sets data-variant", () => {
    for (const variant of ["primary", "secondary", "ghost", "danger"] as const) {
      const { unmount } = render(<Button variant={variant}>Acción</Button>);
      expect(screen.getByRole("button")).toHaveAttribute("data-variant", variant);
      unmount();
    }
  });

  it("disabled uses native semantics", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <>
        <Button disabled onClick={onClick}>
          Borrar
        </Button>
        <Button>Siguiente</Button>
      </>,
    );
    const disabled = screen.getByRole("button", { name: "Borrar" });
    expect(disabled).toBeDisabled();
    await user.click(disabled);
    expect(onClick).not.toHaveBeenCalled();
    await user.tab();
    expect(screen.getByRole("button", { name: "Siguiente" })).toHaveFocus();
  });

  it("loading keeps focus and label but blocks activation", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Enviar
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Enviar" });
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("aria-disabled", "true");
    expect(button).not.toBeDisabled();
    await user.tab();
    expect(button).toHaveFocus();
    await user.click(button);
    await user.keyboard("{Enter}");
    expect(onClick).not.toHaveBeenCalled();
  });

  it("is focusable by keyboard", async () => {
    render(<Button>Abrir</Button>);
    await userEvent.setup().tab();
    expect(screen.getByRole("button", { name: "Abrir" })).toHaveFocus();
  });
  it("loading submit button does not submit its form", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn((e: { preventDefault: () => void }) => e.preventDefault());
    render(
      <form onSubmit={onSubmit}>
        <input aria-label="Nombre" />
        <Button type="submit" loading>
          Enviar
        </Button>
      </form>,
    );
    const button = screen.getByRole("button", { name: "Enviar" });
    await user.click(button);
    button.focus();
    await user.keyboard("{Enter}");
    await user.type(screen.getByRole("textbox", { name: "Nombre" }), "{Enter}");
    expect(onSubmit).not.toHaveBeenCalled();
  });
  it("keeps the caller className", () => {
    render(<Button className="extra">Acción</Button>);
    expect(screen.getByRole("button")).toHaveClass("ui-button", "extra");
  });
});
