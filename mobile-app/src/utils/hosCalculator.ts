/**
 * Hours of Service calculator for the driver app.
 *
 * Model: US FMCSA property-carrying rules (the same 11 / 14 / 70 limits the
 * compliance dashboard checks): 11 hours driving and a 14-hour on-duty window
 * after 10 consecutive hours off duty, 70 hours on duty in 8 days (reset by
 * 34 consecutive hours off), and a 30-minute break after 8 hours of driving.
 *
 * Input is the driver's duty-status entries synced from the ELD provider.
 * Wherever the data cannot support a number (no 10-hour rest on record, gaps
 * in the log, too little history) the value is returned as null so the screen
 * shows "—" instead of a guess. The ELD device stays the official record.
 */

export type DutyStatus = 'Driving' | 'OnDuty' | 'OffDuty';

export interface DutyEntry {
    status: DutyStatus;
    start: number; // ms epoch
    end: number;   // ms epoch
}

export const HOS_RULES = {
    drivingLimitH: 11,
    windowH: 14,
    cycleH: 70,
    cycleDays: 8,
    resetOffH: 10,
    restartOffH: 34,
    breakAfterDrivingH: 8,
    breakMinH: 0.5,
};

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
// Two entries closer than this are treated as continuous.
const GAP_TOLERANCE_MS = 5 * 60 * 1000;
// Older than this, the ELD data says nothing reliable about today.
const MAX_DATA_AGE_MS = 24 * HOUR;
export const STALE_AFTER_MS = 2 * HOUR;

export interface HosSummary {
    asOf: number;                 // end of the latest ELD entry
    dataAgeMs: number;            // now - asOf
    currentStatus: DutyStatus;    // status of the latest ELD entry
    drivingUsedH: number | null;  // driving in the current duty period
    drivingLeftH: number | null;  // min(11h - driving, 14h window left)
    windowLeftH: number | null;   // 14h on-duty window left
    breakDueInH: number | null;   // driving left before the 30-minute break
    cycleUsedH: number | null;    // on-duty hours in the last 8 days
    cycleLeftH: number | null;    // 70h - cycle used
    availableNowH: number | null; // min(driving left, cycle left)
    inReset: boolean;             // latest data is 10h+ off duty
    notes: string[];              // why any value is unavailable
}

const VALID: DutyStatus[] = ['Driving', 'OnDuty', 'OffDuty'];

/** Parse raw entries from the API, drop invalid ones, sort and remove overlaps. */
export function normalizeEntries(raw: Array<{ status?: string; startTime?: string; endTime?: string }>): DutyEntry[] {
    const parsed: DutyEntry[] = [];
    for (const r of raw || []) {
        const status = r?.status as DutyStatus;
        const start = r?.startTime ? new Date(r.startTime).getTime() : NaN;
        const end = r?.endTime ? new Date(r.endTime).getTime() : NaN;
        if (!VALID.includes(status) || !isFinite(start) || !isFinite(end) || end <= start) continue;
        parsed.push({ status, start, end });
    }
    parsed.sort((a, b) => a.start - b.start);
    const out: DutyEntry[] = [];
    for (const e of parsed) {
        const prev = out[out.length - 1];
        const start = prev ? Math.max(e.start, prev.end) : e.start;
        if (e.end > start) out.push({ ...e, start });
    }
    return out;
}

const hours = (ms: number) => ms / HOUR;

/** Sum of the parts of matching entries that fall inside [from, to). */
function sumWithin(entries: DutyEntry[], from: number, to: number, match: (s: DutyStatus) => boolean): number {
    let total = 0;
    for (const e of entries) {
        if (!match(e.status)) continue;
        const s = Math.max(e.start, from);
        const t = Math.min(e.end, to);
        if (t > s) total += t - s;
    }
    return total;
}

/** True if the entries leave an unlogged gap inside [from, to). */
function hasGap(entries: DutyEntry[], from: number, to: number): boolean {
    let cursor = from;
    for (const e of entries) {
        if (e.end <= from) continue;
        if (e.start >= to) break;
        if (e.start - cursor > GAP_TOLERANCE_MS) return true;
        cursor = Math.max(cursor, e.end);
    }
    return to - cursor > GAP_TOLERANCE_MS;
}

/** Continuous stretches whose entries all match, merging entries closer than the gap tolerance. */
function stretches(entries: DutyEntry[], match: (s: DutyStatus) => boolean): Array<{ start: number; end: number }> {
    const out: Array<{ start: number; end: number }> = [];
    for (const e of entries) {
        if (!match(e.status)) continue;
        const last = out[out.length - 1];
        if (last && e.start - last.end <= GAP_TOLERANCE_MS) {
            last.end = Math.max(last.end, e.end);
        } else {
            out.push({ start: e.start, end: e.end });
        }
    }
    return out;
}

const round = (h: number) => Math.max(0, h);

/**
 * Work out the driver's remaining hours. Returns null when there is no ELD data
 * recent enough to say anything.
 */
export function computeHos(input: DutyEntry[], now: number = Date.now()): HosSummary | null {
    if (!input.length) return null;
    const lastRaw = input[input.length - 1];
    const asOf = lastRaw.end;
    if (now - asOf > MAX_DATA_AGE_MS) return null;

    // If the latest status is on duty, assume it is still going on (never extend rest).
    const entries = input.slice();
    if (lastRaw.status !== 'OffDuty' && now > lastRaw.end) {
        entries[entries.length - 1] = { ...lastRaw, end: now };
    }
    const end = Math.max(now, asOf);
    // Gaps are only checked up to the end of the data; time after it is covered by the data-age warning.
    const dataEnd = entries[entries.length - 1].end;
    const notes: string[] = [];
    const isOff = (s: DutyStatus) => s === 'OffDuty';

    // ---- Duty period (11 / 14 hour limits) ----
    const offStretches = stretches(entries, isOff);
    const resets = offStretches.filter(s => s.end - s.start >= HOS_RULES.resetOffH * HOUR);
    const lastReset = resets[resets.length - 1];
    const lastEntry = entries[entries.length - 1];
    const inReset = !!lastReset && lastEntry.status === 'OffDuty' && lastReset.end >= lastEntry.end;

    let drivingUsedH: number | null = null;
    let windowLeftH: number | null = null;
    let drivingLeftH: number | null = null;
    let breakDueInH: number | null = null;

    if (inReset) {
        drivingUsedH = 0;
        windowLeftH = HOS_RULES.windowH;
        drivingLeftH = HOS_RULES.drivingLimitH;
        breakDueInH = HOS_RULES.breakAfterDrivingH;
    } else if (!lastReset) {
        notes.push('No 10-hour off-duty rest found in the ELD data, so the current shift start is unknown.');
    } else {
        const firstOn = entries.find(e => e.start >= lastReset.end && e.status !== 'OffDuty');
        const periodStart = firstOn ? firstOn.start : lastReset.end;
        if (hasGap(entries, periodStart, dataEnd)) {
            notes.push('The ELD log has gaps in the current shift.');
        } else {
            const driving = sumWithin(entries, periodStart, end, s => s === 'Driving');
            drivingUsedH = hours(driving);
            windowLeftH = round(HOS_RULES.windowH - hours(end - periodStart));
            drivingLeftH = round(Math.min(HOS_RULES.drivingLimitH - drivingUsedH, windowLeftH));

            // 30-minute break: any 30+ minutes not driving resets the 8-hour driving count.
            const breaks = stretches(entries.filter(e => e.end > periodStart), s => s !== 'Driving')
                .filter(s => s.end - s.start >= HOS_RULES.breakMinH * HOUR);
            const lastBreak = breaks[breaks.length - 1];
            const since = lastBreak ? Math.max(lastBreak.end, periodStart) : periodStart;
            breakDueInH = round(HOS_RULES.breakAfterDrivingH - hours(sumWithin(entries, since, end, s => s === 'Driving')));
        }
    }

    // ---- 70 hours / 8 days ----
    const cycleStartDay = new Date(end);
    cycleStartDay.setHours(0, 0, 0, 0);
    let cycleFrom = cycleStartDay.getTime() - (HOS_RULES.cycleDays - 1) * DAY;
    const restarts = offStretches.filter(s => s.end - s.start >= HOS_RULES.restartOffH * HOUR && s.end > cycleFrom);
    const lastRestart = restarts[restarts.length - 1];
    if (lastRestart) cycleFrom = lastRestart.end;

    let cycleUsedH: number | null = null;
    let cycleLeftH: number | null = null;
    const coverageStart = entries[0].start;
    if (coverageStart - cycleFrom > GAP_TOLERANCE_MS) {
        notes.push(`The ELD data only goes back to ${new Date(coverageStart).toLocaleDateString()}, not the full 8 days.`);
    } else if (hasGap(entries, cycleFrom, dataEnd)) {
        notes.push('The ELD log has gaps in the last 8 days.');
    } else {
        cycleUsedH = hours(sumWithin(entries, cycleFrom, end, s => s !== 'OffDuty'));
        cycleLeftH = round(HOS_RULES.cycleH - cycleUsedH);
    }

    const availableNowH = drivingLeftH !== null && cycleLeftH !== null ? Math.min(drivingLeftH, cycleLeftH) : null;

    return {
        asOf,
        dataAgeMs: Math.max(0, now - asOf),
        currentStatus: lastRaw.status,
        drivingUsedH,
        drivingLeftH,
        windowLeftH,
        breakDueInH,
        cycleUsedH,
        cycleLeftH,
        availableNowH,
        inReset,
        notes,
    };
}

export interface DayTotals {
    dayStart: number;
    drivingH: number;
    onDutyH: number; // on duty including driving
    hasData: boolean;
}

/** Driving and on-duty hours per local calendar day, oldest first. */
export function dailyTotals(entries: DutyEntry[], days: number, now: number = Date.now()): DayTotals[] {
    const today = new Date(now);
    today.setHours(0, 0, 0, 0);
    const out: DayTotals[] = [];
    for (let i = days - 1; i >= 0; i--) {
        const d = new Date(today);
        d.setDate(today.getDate() - i);
        const from = d.getTime();
        const next = new Date(d);
        next.setDate(d.getDate() + 1);
        const to = next.getTime();
        out.push({
            dayStart: from,
            drivingH: hours(sumWithin(entries, from, to, s => s === 'Driving')),
            onDutyH: hours(sumWithin(entries, from, to, s => s !== 'OffDuty')),
            hasData: entries.some(e => e.end > from && e.start < to),
        });
    }
    return out;
}

/** "h:mm", or "—" for an unknown value. */
export function formatHours(h: number | null | undefined): string {
    if (h === null || h === undefined || !isFinite(h)) return '—';
    const totalMin = Math.max(0, Math.round(h * 60));
    return `${Math.floor(totalMin / 60)}:${(totalMin % 60).toString().padStart(2, '0')}`;
}
