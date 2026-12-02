const HEX = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/

/** Defence in depth for values that end up in SVG paint attributes. */
export const safeColor = (c: string | undefined, fallback = "#9ca3af"): string => (c && HEX.test(c) ? c : fallback)
