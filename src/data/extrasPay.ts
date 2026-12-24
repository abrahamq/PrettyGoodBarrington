// What the once-a-day extras pay, in cents. Only a win pays: a loss or a quit earns nothing.
import { PACK } from './packTruck.ts';

export const CURTAIN_CALL_PAY = 1000;

// Trim the GB pays by aim, a share from 0 to 1 that the results card shows as a whole percent. The first line that
// the aim reaches counts.
const HEDGE_TRIM_PAY = [
    { aimPercent: 90, cents: 1000 },
    { aimPercent: 70, cents: 700 },
    { aimPercent: 50, cents: 500 },
    { aimPercent: 0, cents: 300 }
];

export function hedgeTrimPay(aim: number): number {
    const percent = Math.round(aim * 100);

    return HEDGE_TRIM_PAY.find((step) => percent >= step.aimPercent)?.cents ?? 0;
}

// Burst Pipe pays a little less when the basement got deep.
export function pipeBurstPay(waterStayedLow: boolean): number {
    return waterStayedLow ? 1000 : 700;
}

// Pack the Truck pays by how fast the whole load went in.
export function packTruckPay(elapsedMs: number): number {
    return elapsedMs < PACK.fastMs ? 1000 : elapsedMs < PACK.quickMs ? 700 : 500;
}
