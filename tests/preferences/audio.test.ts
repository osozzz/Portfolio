import { describe, expect, it } from "vitest";

import { AUDIO_KEY, readMusicChoice, writeMusicChoice } from "../../src/lib/preferences/audio";

function memory() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    map,
  };
}

describe("audio preference", () => {
  it("round-trips the choice", () => {
    const s = memory();
    writeMusicChoice("on", s);
    expect(s.map.get(AUDIO_KEY)).toBe('{"v":1,"music":"on"}');
    expect(readMusicChoice(s)).toBe("on");
    writeMusicChoice("off", s);
    expect(readMusicChoice(s)).toBe("off");
  });

  it("treats absent, other versions and bad values as unanswered", () => {
    for (const raw of [null, '{"v":2,"music":"on"}', '"on"', '{"v":1,"music":"loud"}', "{"]) {
      expect(readMusicChoice({ getItem: () => raw })).toBeNull();
    }
    expect(readMusicChoice()).toBeNull();
  });

  it("survives storage that throws", () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
    };
    expect(readMusicChoice(broken)).toBeNull();
    expect(() => writeMusicChoice("on", broken)).not.toThrow();
  });
});
