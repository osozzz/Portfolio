// Música de fondo con aviso (ADR-005). Nunca suena sola: solo arranca con un gesto. El aviso no es
// modal, Sí y No pesan igual y no toma el foco. Se pausa con la pestaña oculta.
import { useEffect, useId, useRef, useState, useSyncExternalStore } from "react";

import {
  $music,
  AUDIO_KEY,
  type MusicChoice,
  readMusicChoice,
  writeMusicChoice,
} from "../../lib/preferences/audio";
import type { audioLabels } from "../../lib/preferences/labels";
import { Button } from "../primitives/Button";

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
  const box = useRef<HTMLSpanElement>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const control = useRef<HTMLButtonElement>(null);
  // Solo se reanuda al volver a la pestaña lo que pausó la pestaña, no lo que pausó la persona.
  const pausedByHidden = useRef(false);
  const [ready, setReady] = useState(false);

  const statusId = useId();

  useEffect(() => {
    $music.set({ ...$music.get(), choice: readMusicChoice(storage()) });
    setReady(true);
    // Otra pestaña respondió o cambió la música: aquí se sigue la elección, pero nunca se arranca sola.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== AUDIO_KEY && e.key !== null) return;
      const choice = readMusicChoice(storage());
      if (choice !== "on") audio.current?.pause();
      $music.set({ choice, playing: choice === "on" && $music.get().playing });
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // El <audio> se crea con el primer play, no en el HTML: WebKit retrasa el evento load mientras haya
  // un <audio> analizado en la página, y así nada se descarga antes de que la persona responda.
  function element(): HTMLAudioElement | null {
    if (audio.current || !box.current) return audio.current;
    const el = document.createElement("audio");
    el.loop = true;
    el.preload = "none";
    for (const [url, type] of [
      [src.webm, "audio/webm"],
      [src.m4a, "audio/mp4"],
    ] as const) {
      const source = document.createElement("source");
      source.src = url;
      source.type = type;
      el.append(source);
    }
    // El estado sigue al elemento real: teclas multimedia, audífonos o el sistema también pausan.
    el.addEventListener("play", () => $music.set({ ...$music.get(), playing: true }));
    el.addEventListener("pause", () => {
      if (!pausedByHidden.current) $music.set({ ...$music.get(), playing: false });
    });
    box.current.append(el);
    audio.current = el;
    return el;
  }

  function start() {
    const el = element();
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
    // Responder el aviso lo desmonta; el foco pasa al control de sonido en vez de caer al body.
    if (document.activeElement?.closest(".music-prompt")) control.current?.focus();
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
      if (document.hidden) {
        if (!$music.get().playing) return;
        pausedByHidden.current = true;
        audio.current?.pause();
      } else if (pausedByHidden.current) {
        pausedByHidden.current = false;
        void audio.current?.play()?.catch(() => $music.set({ ...$music.get(), playing: false }));
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const on = state.choice === "on";
  const toggle = () => (on && state.playing ? choose("off") : choose("on"));
  // aria-pressed es la elección; el estado de reproducción se dice aparte (visible y como descripción).
  const status = !on ? labels.off : state.playing ? labels.playing : labels.paused;

  return (
    <div className="music" data-playing={on && state.playing}>
      {/* Contenedor propio del <audio>: React nunca pinta hijos aquí, así no choca con el nodo creado a mano. */}
      <span ref={box} />
      <Button
        ref={control}
        aria-pressed={on}
        aria-describedby={statusId}
        disabled={!ready}
        onClick={toggle}
      >
        {labels.control}
      </Button>{" "}
      <span id={statusId} className="music-status">
        {status}
      </span>
      {ready && state.choice === null && (
        <div className="music-prompt" role="group" aria-label={labels.control}>
          <p>{labels.prompt}</p>
          <Button className="music-answer" onClick={() => choose("on")}>
            {labels.yes}
          </Button>
          <Button className="music-answer" onClick={() => choose("off")}>
            {labels.no}
          </Button>
        </div>
      )}
    </div>
  );
}
