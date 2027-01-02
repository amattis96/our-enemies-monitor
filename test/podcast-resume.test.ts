import { describe, expect, it } from "vitest";
import { podcastResume, resumeKey, SAVE_EVERY_MS } from "../web/src/lib/podcast-resume.ts";

const LENGTH = 1669;
const NEW_AUDIO = "b".repeat(64);
const key = (sha = "a".repeat(64), lang = "it") => resumeKey("POL-0001", lang, sha);

function memory() {
  const values = new Map<string, string>();
  return {
    values,
    writes: 0,
    get length() {
      return values.size;
    },
    key: (i: number) => [...values.keys()][i] ?? null,
    getItem: (name: string) => values.get(name) ?? null,
    setItem(name: string, value: string) {
      this.writes += 1;
      values.set(name, value);
    },
    removeItem: (name: string) => void values.delete(name),
  };
}

describe("podcast resume", () => {
  it("keeps whole seconds per article, language and audio file", () => {
    const store = memory();
    podcastResume(() => store, key()).save(754.8, LENGTH);
    expect(podcastResume(() => store, key()).read(LENGTH)).toBe(754);
    expect(podcastResume(() => store, key(undefined, "en")).read(LENGTH)).toBeNull();
    expect(podcastResume(() => store, key(NEW_AUDIO)).read(LENGTH)).toBeNull();
  });

  it("forgets only older recordings of the same episode", () => {
    const store = memory();
    const other = resumeKey("ART-0118", "it", "a".repeat(64));
    for (const name of [key(), key(undefined, "en"), other, "oem-podcast-player"])
      store.values.set(name, "100");
    podcastResume(() => store, key(NEW_AUDIO)).forgetOlder();
    expect([...store.values.keys()]).toEqual([key(undefined, "en"), other, "oem-podcast-player"]);
  });

  it("starts again near the beginning, near the end and after the end", () => {
    const store = memory();
    const resume = podcastResume(() => store, key());
    for (const seconds of [0, 9, LENGTH - 10, LENGTH, Number.NaN]) {
      resume.save(100, LENGTH);
      resume.save(seconds, LENGTH);
      expect(store.values.size, String(seconds)).toBe(0);
    }
    resume.save(100, LENGTH);
    expect(resume.read(105)).toBeNull();
    resume.clear();
    expect(resume.read(LENGTH)).toBeNull();
  });

  it("ignores a damaged value", () => {
    const store = memory();
    for (const value of ["", "-20", "1e3", "abc", "12.5", "99999999"]) {
      store.values.set(key(), value);
      expect(podcastResume(() => store, key()).read(LENGTH), value).toBeNull();
    }
  });

  it("writes at most once per interval while the sound plays", () => {
    const store = memory();
    let now = 0;
    const resume = podcastResume(
      () => store,
      key(),
      () => now,
    );
    // Four timeupdate events a second for one minute.
    for (; now < 60_000; now += 250) if (resume.due()) resume.save(100 + now / 1000, LENGTH);
    expect(store.writes).toBe(60_000 / SAVE_EVERY_MS);
  });

  it("never fails without storage", () => {
    const resume = podcastResume(() => {
      throw new DOMException("denied", "SecurityError");
    }, key());
    expect(() => {
      resume.forgetOlder();
      resume.save(100, LENGTH);
      resume.clear();
    }).not.toThrow();
    expect(resume.read(LENGTH)).toBeNull();
  });
});
