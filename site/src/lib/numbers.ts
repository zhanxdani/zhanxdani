/**
 * Reads a list of numbers as people type them: `3, 4.5` as well as `3; 4,5`, or `3, 4,5`. A comma between two digits is a
 * decimal one, unless nothing but commas parts the numbers (`3,4,5`).
 */
export function numbers(text: string) {
  const parts = text.split(/[\s;]+|,(?!\d)/).flatMap((p) => (p.split(',').length === 2 && /[\s;]/.test(text.trim()) ? p.replace(',', '.') : p.split(',')));
  return parts.filter(Boolean).map(Number).filter((n) => Number.isFinite(n));
}
