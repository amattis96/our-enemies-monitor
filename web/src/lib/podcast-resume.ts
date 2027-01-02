/**
 * Where the listener stopped, kept only in this browser. The key names the article,
 * the language and the audio file, so a new recording always starts from the beginning.
 * Without storage (private mode, blocked, full) nothing is saved and nothing fails.
 */

const PREFIX = "oem-podcast-position";
/** Too little to be worth a resume, at either end. */
const START_SECONDS = 10;
const END_SECONDS = 15;
/** At most one write in this time while the sound plays. */
export const SAVE_EVERY_MS = 10_000;

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem" | "key" | "length">;

export function resumeKey(articleId: string, lang: string, sha256: string): string {
  return `${PREFIX}:${articleId}:${lang}:${sha256.slice(0, 16)}`;
}

/** Whole seconds to resume from, or null when the episode should start from the beginning. */
function resumable(seconds: number, duration: number): number | null {
  const whole = Math.floor(seconds);
  return whole >= START_SECONDS && whole < duration - END_SECONDS ? whole : null;
}

/** `open` is a function because reading `window.localStorage` itself can throw. */
export function podcastResume(open: () => Store, key: string, clock: () => number = Date.now) {
  let savedAt = Number.NEGATIVE_INFINITY;

  const attempt = <T>(action: (store: Store) => T): T | null => {
    try {
      return action(open());
    } catch {
      return null;
    }
  };
  const clear = () => {
    attempt((store) => store.removeItem(key));
  };

  return {
    clear,
    read: (duration: number): number | null => {
      const text = attempt((store) => store.getItem(key));
      return text && /^\d{1,6}$/.test(text) ? resumable(Number(text), duration) : null;
    },
    /** Saves now: pause, seek, leaving the page. */
    save: (seconds: number, duration: number) => {
      savedAt = clock();
      const value = resumable(seconds, duration);
      if (value === null) clear();
      else attempt((store) => store.setItem(key, String(value)));
    },
    /** Called at every `timeupdate`: true when a save is due. */
    due: () => clock() - savedAt >= SAVE_EVERY_MS,
    /** Removes the positions of older recordings of the same episode. */
    forgetOlder: () => {
      const episode = key.slice(0, key.lastIndexOf(":") + 1);
      attempt((store) => {
        const names = Array.from({ length: store.length }, (_, i) => store.key(i));
        for (const name of names)
          if (name !== key && name?.startsWith(episode)) store.removeItem(name);
      });
    },
  };
}
