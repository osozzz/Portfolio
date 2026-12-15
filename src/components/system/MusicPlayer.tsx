// Música de fondo con aviso (ADR-005). Nunca suena sola: solo arranca con un gesto. El aviso no es
// modal, Sí y No pesan igual y no toma el foco. Se pausa con la pestaña oculta.
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

import {
  $music,
  type MusicChoice,
  readMusicChoice,
  writeMusicChoice,
} from "../../lib/preferences/audio";
import type { audioLabels } from "../../lib/preferences/labels";

export type AudioLabels = ReturnType<typeof audioLabels>;
const VOLUME = 0.35;
const FADE_MS = 1200;

const subscribe = (cb: () => void) => $music.listen(cb);
const initial = { choice: null, playing: false } as const;

function storage(): Storage | undefined {
  try {
    return window.localStorage;
  } catch {
    return undefined;
  }
}

export function MusicPlayer({
  labels,
  src,
}: {
  labels: AudioLabels;
  src: { webm: string; m4a: string };
}) {
  const state = useSyncExternalStore(subscribe, $music.get, () => initial);
  const audio = useRef<HTMLAudioElement>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    $music.set({ ...$music.get(), choice: readMusicChoice(storage()) });
    setReady(true);
  }, []);

  function start() {
    const el = audio.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.volume = reduce ? VOLUME : 0;
    void el.play()?.catch(() => $music.set({ ...$music.get(), playing: false }));
    $music.set({ ...$music.get(), playing: true });
    if (reduce) return;
    const t0 = performance.now();
    const step = (now: number) => {
      // El tiempo del frame puede ser anterior a t0: sin el piso, el volumen saldría negativo y lanzaría.
      const k = Math.min(1, Math.max(0, (now - t0) / FADE_MS));
      el.volume = VOLUME * k;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  function choose(choice: MusicChoice) {
    writeMusicChoice(choice, storage());
    $music.set({ ...$music.get(), choice });
    if (choice === "on") start();
    else {
      audio.current?.pause();
      $music.set({ choice, playing: false });
    }
  }

  // Pestaña oculta: pausa; al volver, sigue si la música estaba sonando.
  useEffect(() => {
    const onVisibility = () => {
      const { choice, playing } = $music.get();
      if (!playing || choice !== "on") return;
      if (document.hidden) audio.current?.pause();
      else void audio.current?.play()?.catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const on = state.choice === "on";
  const toggle = () => (on && state.playing ? choose("off") : choose("on"));

  return (
    <div className="music">
      <audio ref={audio} loop preload="none">
        <source src={src.webm} type="audio/webm" />
        <source src={src.m4a} type="audio/mp4" />
      </audio>
      <button type="button" aria-pressed={on} disabled={!ready} onClick={toggle}>
        {labels.control}
      </button>
      {ready && state.choice === null && (
        <div className="music-prompt" role="group" aria-label={labels.control}>
          <p>{labels.prompt}</p>
          <button type="button" className="music-answer" onClick={() => choose("on")}>
            {labels.yes}
          </button>
          <button type="button" className="music-answer" onClick={() => choose("off")}>
            {labels.no}
          </button>
        </div>
      )}
    </div>
  );
}
