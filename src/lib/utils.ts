import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// Morpheus adds named text sizes and shadows; tailwind-merge must know them so
// `text-control text-muted-foreground` keeps both (a size and a colour).
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["label", "caption", "control", "prose", "body", "heading", "stat", "title", "display"],
      shadow: ["raised", "menu", "dialog", "toast"],
    },
  },
})

/** A file's or a folder's size, in words. */
export const sizeText = (n: number) => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' kB' : n < 1073741824 ? (n / 1048576).toFixed(1) + ' MB' : (n / 1073741824).toFixed(1) + ' GB')

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
