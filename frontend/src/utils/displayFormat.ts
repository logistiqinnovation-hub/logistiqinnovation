// Shared display formatters so every page shows names, dates, phones,
// money and statuses the same way.

/** "olivia bennett" / "MANPREET SINGH" -> "Olivia Bennett" / "Manpreet Singh".
 *  Keeps short all-caps tokens like "LLC", "GPS", "ID" as-is. */
export const toTitleCase = (value?: string | null): string => {
    if (!value) return "";
    const text = value.trim();
    const wholeIsUpper = text === text.toUpperCase();
    return text
        .split(/\s+/)
        .map((word) => {
            // Keep acronyms (LLC, GPS, SJ) when the rest of the text isn't shouting
            if (!wholeIsUpper && word.length <= 4 && /^[A-Z0-9&.]+$/.test(word)) return word;
            return word
                .toLowerCase()
                .replace(/(^|[-'(])([a-z])/g, (_m, p, c) => p + c.toUpperCase());
        })
        .join(" ");
};

/** "quoted" / "in_transit" / "IN-PROGRESS" -> "Quoted" / "In Transit" / "In Progress" */
export const formatStatus = (value?: string | number | null): string =>
    value === null || value === undefined || value === "" ? "" : toTitleCase(String(value).replace(/[_-]+/g, " "));

/** Dates as "Nov 19, 2026" — unambiguous for both Canadian and US users. */
export const formatDate = (value?: string | number | Date | null): string => {
    if (!value) return "—";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-CA", { day: "2-digit", month: "short", year: "numeric" })
        .replace(/\./g, "");
};

/** "+16543123465" -> "+1 654-312-3465"; other formats returned trimmed. */
export const formatPhone = (value?: string | null): string => {
    if (!value) return "";
    const digits = value.replace(/\D/g, "");
    if (digits.length === 11 && digits.startsWith("1")) {
        return `+1 ${digits.slice(1, 4)}-${digits.slice(4, 7)}-${digits.slice(7)}`;
    }
    if (digits.length === 10) {
        return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
    }
    if (digits.length === 12 && digits.startsWith("91")) {
        return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
    }
    return value.trim();
};

/** 2300 -> "CAD 2,300.00" */
export const formatMoney = (amount?: number | string | null, currency = "CAD"): string => {
    const n = Number(amount ?? 0);
    const safe = Number.isFinite(n) ? n : 0;
    return `${currency} ${safe.toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};
