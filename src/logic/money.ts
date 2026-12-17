// Money is counted in whole cents so totals stay exact. This turns cents into text like "$4.50".
export function formatDollars(cents: number): string {
    const dollars = Math.floor(cents / 100);
    return `$${dollars}.${String(cents % 100).padStart(2, '0')}`;
}
