// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MusicPlayer } from "../../src/components/system/MusicPlayer";
import { $music, AUDIO_KEY, readMusicChoice } from "../../src/lib/preferences/audio";
import { audioLabels } from "../../src/lib/preferences/labels";

const src = {
  webm: "/audio/music/menu-chill-music.webm",
  m4a: "/audio/music/menu-chill-music.m4a",
};
let play: ReturnType<typeof vi.fn<() => Promise<void>>>;
let pause: ReturnType<typeof vi.fn<() => void>>;

function setHidden(hidden: boolean) {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  localStorage.clear();
  $music.set({ choice: null, playing: false });
  window.matchMedia = (() => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  })) as never;
  play = vi.fn<() => Promise<void>>(() => Promise.resolve());
  pause = vi.fn<() => void>();
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(play);
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(pause);
  setHidden(false);
});
afterEach(() => vi.restoreAllMocks());

describe("MusicPlayer", () => {
  it("asks once, never autoplays, and is not a dialog", () => {
    render(<MusicPlayer labels={audioLabels("en")} src={src} />);
    expect(screen.getByText("Play background music while you explore?")).toBeTruthy();
    const yes = screen.getByRole("button", { name: "Yes" });
    const no = screen.getByRole("button", { name: "No" });
    expect(yes.className).toBe(no.className);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(document.body);
    expect(play).not.toHaveBeenCalled();
  });

  it("creates no audio element until music starts (WebKit delays load on a parsed <audio>)", async () => {
    const { container } = render(<MusicPlayer labels={audioLabels("en")} src={src} />);
    expect(container.querySelector("audio")).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    const audio = container.querySelector("audio");
    expect(audio?.loop).toBe(true);
    expect([...audio!.querySelectorAll("source")].map((s) => s.getAttribute("type"))).toEqual([
      "audio/webm",
      "audio/mp4",
    ]);
    await userEvent.click(screen.getByRole("button", { name: "Music" }));
    await userEvent.click(screen.getByRole("button", { name: "Music" }));
    expect(container.querySelectorAll("audio")).toHaveLength(1);
  });

  it("Yes plays, stores on and hides the prompt", async () => {
    render(<MusicPlayer labels={audioLabels("en")} src={src} />);
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(play).toHaveBeenCalledTimes(1);
    expect(readMusicChoice(localStorage)).toBe("on");
    expect(screen.queryByRole("button", { name: "Yes" })).toBeNull();
    expect(screen.getByRole("button", { name: "Music" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("No stays silent and stores off", async () => {
    render(<MusicPlayer labels={audioLabels("es")} src={src} />);
    await userEvent.click(screen.getByRole("button", { name: "No" }));
    expect(play).not.toHaveBeenCalled();
    expect(readMusicChoice(localStorage)).toBe("off");
    expect(screen.getByRole("button", { name: "Música" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
  });

  it("a stored on does not autoplay; one press resumes", async () => {
    localStorage.setItem(AUDIO_KEY, '{"v":1,"music":"on"}');
    render(<MusicPlayer labels={audioLabels("en")} src={src} />);
    expect(screen.queryByRole("button", { name: "Yes" })).toBeNull();
    expect(play).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Music" }));
    expect(play).toHaveBeenCalledTimes(1);
  });

  it("pauses while the tab is hidden and resumes when visible", async () => {
    render(<MusicPlayer labels={audioLabels("en")} src={src} />);
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    act(() => setHidden(true));
    expect(pause).toHaveBeenCalled();
    act(() => setHidden(false));
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("pressing the control while playing turns music off", async () => {
    render(<MusicPlayer labels={audioLabels("en")} src={src} />);
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    await userEvent.click(screen.getByRole("button", { name: "Music" }));
    expect(pause).toHaveBeenCalled();
    expect(readMusicChoice(localStorage)).toBe("off");
  });
  it("answering the prompt moves focus to the sound control", async () => {
    render(<MusicPlayer labels={audioLabels("en")} src={src} />);
    await userEvent.click(screen.getByRole("button", { name: "No" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Music" }));
  });

  it("follows pauses that come from outside (media keys) and does not resume them", async () => {
    const { container } = render(<MusicPlayer labels={audioLabels("en")} src={src} />);
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    const audio = container.querySelector("audio")!;
    act(() => void audio.dispatchEvent(new Event("pause")));
    expect($music.get().playing).toBe(false);
    act(() => setHidden(true));
    act(() => setHidden(false));
    expect(play).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Music" }));
    expect(play).toHaveBeenCalledTimes(2);
    expect(readMusicChoice(localStorage)).toBe("on");
  });

  it("a rejected play() leaves the player stopped", async () => {
    play.mockImplementationOnce(() => Promise.reject(new Error("NotAllowedError")));
    render(<MusicPlayer labels={audioLabels("en")} src={src} />);
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect($music.get().playing).toBe(false);
  });

  it("uses the Button primitive and states whether music is playing", async () => {
    render(<MusicPlayer labels={audioLabels("en")} src={src} />);
    const control = screen.getByRole("button", { name: "Music" });
    expect(control.className).toContain("ui-button");
    expect(screen.getByRole("button", { name: "Yes" }).className).toContain("ui-button");
    expect(control.getAttribute("aria-describedby")).toBeTruthy();
    const status = () =>
      document.getElementById(control.getAttribute("aria-describedby")!)!.textContent;
    expect(status()).toBe("Off");
    await userEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(status()).toBe("Playing");
    await userEvent.click(control);
    expect(status()).toBe("Off");
  });

  it("a stored on after a refresh reads as paused", () => {
    localStorage.setItem(AUDIO_KEY, '{"v":1,"music":"on"}');
    render(<MusicPlayer labels={audioLabels("es")} src={src} />);
    const control = screen.getByRole("button", { name: "Música" });
    expect(document.getElementById(control.getAttribute("aria-describedby")!)!.textContent).toBe(
      "En pausa",
    );
  });

  it("follows another tab: off pauses here, an answer hides the prompt without playing", async () => {
    const { container } = render(<MusicPlayer labels={audioLabels("en")} src={src} />);
    const fromOtherTab = (value: string) =>
      act(() => {
        localStorage.setItem(AUDIO_KEY, value);
        window.dispatchEvent(new StorageEvent("storage", { key: AUDIO_KEY, newValue: value }));
      });
    fromOtherTab('{"v":1,"music":"on"}');
    expect(screen.queryByRole("button", { name: "Yes" })).toBeNull();
    expect(play).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: "Music" }));
    expect(container.querySelector("audio")).not.toBeNull();
    fromOtherTab('{"v":1,"music":"off"}');
    expect(pause).toHaveBeenCalled();
    expect($music.get()).toEqual({ choice: "off", playing: false });
  });
});
