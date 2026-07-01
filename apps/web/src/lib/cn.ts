import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Compõe classes Tailwind resolvendo conflitos (ex.: px-2 + px-4). */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
