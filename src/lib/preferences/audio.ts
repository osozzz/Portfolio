// Preferencia de música (ADR-005, DOC-42 §28). Ausente = el aviso aún no se ha respondido.
// Es el único código que conoce la llave; un valor dañado cuenta como sin responder.
import { atom } from "nanostores";

export const AUDIO_KEY = "portfolio.audio.v1";
const VERSION = 1;

export type MusicChoice = "on" | "off";

export function readMusicChoice(storage?: Pick<Storage, "getItem">): MusicChoice | null {
  try {
    const data: unknown = JSON.parse(storage?.getItem(AUDIO_KEY) ?? "null");
    if (typeof data !== "object" || data === null) return null;
    const { v, music } = data as { v?: unknown; music?: unknown };
    return v === VERSION && (music === "on" || music === "off") ? music : null;
  } catch {
    return null;
  }
}

// Sin almacenamiento (cuota, modo privado) la respuesta vale solo para esta sesión.
export function writeMusicChoice(choice: MusicChoice, storage?: Pick<Storage, "setItem">): void {
  try {
    storage?.setItem(AUDIO_KEY, JSON.stringify({ v: VERSION, music: choice }));
  } catch {
    // nada que hacer
  }
}

// Estado vivo del reproductor; persiste entre rutas junto con la isla.
export const $music = atom<{ choice: MusicChoice | null; playing: boolean }>({
  choice: null,
  playing: false,
});
