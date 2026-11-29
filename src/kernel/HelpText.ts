/** Consistent two-column command help without hiding command-specific wording. */
export function helpLine(usage: string, description: string): string {
  return `${usage.padEnd(37)}${description}`.trimEnd();
}
