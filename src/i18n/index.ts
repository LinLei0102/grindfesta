import { writable } from "svelte/store";
import { zh } from "./zh";

export type Language = "zh" | "en";

const STORAGE_KEY = "grindfesta.language";

function readStoredLanguage(): Language {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "zh" || stored === "en") return stored;
  } catch {
    /* storage unavailable */
  }
  return "zh";
}

let active: Language = readStoredLanguage();

export const language = writable<Language>(active);

export function currentLanguage(): Language {
  return active;
}

export function isChinese(): boolean {
  return active === "zh";
}

/** Persist the choice and reload so every module re-renders in one language. */
export function setLanguage(next: Language): void {
  active = next;
  language.set(next);
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    /* ignore */
  }
  if (typeof location !== "undefined") location.reload();
}

/** Translate a display string; unknown strings fall back to the source text. */
export function t(text: string | null | undefined): string {
  if (text === null || text === undefined) return "";
  if (active !== "zh") return text;
  const hit = zh[text];
  return hit === undefined ? text : hit;
}

/** Pick a literal per language, for strings assembled in code. */
export function pick(english: string, chinese: string): string {
  return active === "zh" ? chinese : english;
}

/** Fill {0}..{n} placeholders in an already translated template. */
export function fmt(template: string, ...args: Array<string | number>): string {
  return template.replace(/\{(\d+)\}/g, (whole, index) => {
    const value = args[Number(index)];
    return value === undefined ? whole : String(value);
  });
}

const SKILL_LABELS_EN: Record<string, string> = {
  exploration: "Exploration",
  perception: "Perception",
  social: "Social",
  engineering: "Engineering",
  survival: "Survival",
  magic: "Magic",
};

const SKILL_LABELS_ZH: Record<string, string> = {
  exploration: "探索",
  perception: "感知",
  social: "社交",
  engineering: "工程",
  survival: "生存",
  magic: "魔法",
};

export function skillLabel(skill: string): string {
  const table = active === "zh" ? SKILL_LABELS_ZH : SKILL_LABELS_EN;
  return table[skill] ?? skill;
}
