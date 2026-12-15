// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const loaded = vi.fn();
// La escena real necesita WebGL; aquí se reemplaza y se registra con qué props llegó.
vi.mock("../../src/components/system/ThreeScene", () => {
  loaded();
  return {
    default: ({ animate }: { animate: boolean }) => (
      <div data-testid="scene" data-animate={String(animate)} />
    ),
  };
});

import { ThreeStage } from "../../src/components/system/ThreeStage";
import { DEFAULT_APPEARANCE } from "../../src/lib/preferences/appearance";
import { $appearance } from "../../src/lib/preferences/store";

function prefersReduced(reduce: boolean) {
  window.matchMedia = ((q: string) => ({
    matches: reduce && q.includes("reduce"),
    addEventListener() {},
    removeEventListener() {},
  })) as never;
}

beforeEach(() => {
  loaded.mockClear();
  $appearance.set({ ...DEFAULT_APPEARANCE });
});

describe("ThreeStage", () => {
  it("is decorative and loads the scene lazily", async () => {
    prefersReduced(false);
    const { container } = render(<ThreeStage />);
    expect(container.firstElementChild?.getAttribute("aria-hidden")).toBe("true");
    const scene = await screen.findByTestId("scene");
    expect(scene.dataset.animate).toBe("true");
    expect(loaded).toHaveBeenCalledTimes(1);
  });

  it("holds a still frame with reduced motion", async () => {
    prefersReduced(true);
    render(<ThreeStage />);
    expect((await screen.findByTestId("scene")).dataset.animate).toBe("false");
  });

  it("holds a still frame when the site motion preference is reduced", async () => {
    prefersReduced(false);
    $appearance.set({ ...DEFAULT_APPEARANCE, motion: "reduced" });
    render(<ThreeStage />);
    expect((await screen.findByTestId("scene")).dataset.animate).toBe("false");
  });

  it("a full motion choice wins over the system setting", async () => {
    prefersReduced(true);
    $appearance.set({ ...DEFAULT_APPEARANCE, motion: "full" });
    render(<ThreeStage />);
    expect((await screen.findByTestId("scene")).dataset.animate).toBe("true");
  });

  it("follows a system motion change while it is open", async () => {
    let listener: (() => void) | undefined;
    let reduce = false;
    window.matchMedia = ((q: string) => ({
      get matches() {
        return reduce && q.includes("reduce");
      },
      addEventListener: (_: string, cb: () => void) => (listener = cb),
      removeEventListener() {},
    })) as never;
    render(<ThreeStage />);
    expect((await screen.findByTestId("scene")).dataset.animate).toBe("true");
    reduce = true;
    act(() => listener?.());
    expect(screen.getByTestId("scene").dataset.animate).toBe("false");
  });
});
