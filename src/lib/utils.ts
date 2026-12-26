import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Deterministic hash of a string into an HSL hue. */
export function hashHue(str: string) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) % 360;
  }
  return h;
}

/** Generate a stable cover background (gradient) from a book title, not from data. */
export function coverGradient(title: string) {
  const hue = hashHue(title ?? "book");
  const satu = 48 + (hue % 22);
  return `linear-gradient(160deg, hsl(${hue} ${satu}% 62%) 0%, hsl(${(hue + 40) % 360} ${satu}% 44%) 100%)`;
}

/** Build a URLSearchParams from a server-rendered searchParams object. */
export function searchParamsFrom(params: Record<string, string | string[] | undefined>) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (typeof v === "string") p.set(k, v);
    else if (Array.isArray(v)) v.forEach((x) => p.append(k, x));
  }
  return p;
}
