/* eslint-disable @typescript-eslint/no-explicit-any -- invoice payloads are loosely typed JSON */
import jsPDF from "jspdf";
import { loadCompanyLogo } from "./companyLogo";
import { formatDate, formatMoney, toTitleCase } from "./displayFormat";

// Client-side invoice PDF for the admin Invoices list.
// If the backend already stored a PDF (invoiceUrl), callers should use that instead.

export const invoiceNumber = (inv: any): string =>
    inv.invoiceNumber || `INV-${String(inv._id || "").slice(-8).toUpperCase()}`;

export const invoiceFileName = (inv: any): string => {
    const client = toTitleCase(inv.clientName || "Client").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const date = inv.invoiceDate ? new Date(inv.invoiceDate).toISOString().slice(0, 10) : "";
    return `${invoiceNumber(inv)}_${client}${date ? "_" + date : ""}.pdf`;
};

export const generateInvoicePdf = async (inv: any): Promise<jsPDF> => {
    const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
    const W = doc.internal.pageSize.getWidth();
    const M = 48;
    const cur = inv.currency || "CAD";
    let y = M;

    const company = typeof inv.company === "object" ? inv.company : undefined;
    const companyName = company?.companyName || inv.clientCompany?.companyName || "";

    // Header
    const logo = await loadCompanyLogo(company?.logoUrl, company?._id);
    if (logo) {
        const scale = Math.min(150 / logo.w, 56 / logo.h);
        doc.addImage(logo.data, logo.fmt, M, y - 14, logo.w * scale, logo.h * scale);
        y += logo.h * scale + 12;
    }
    doc.setFont("helvetica", "bold").setFontSize(22).text("INVOICE", M, y + 10);
    doc.setFont("helvetica", "normal").setFontSize(10);
    if (companyName) {
        doc.setFont("helvetica", "bold").text(toTitleCase(companyName), W - M, y, { align: "right" });
        doc.setFont("helvetica", "normal");
        let cy = y + 14;
        [company?.address, company?.contactEmail, company?.contactPhone].filter(Boolean).forEach((line: string) => {
            doc.text(String(line), W - M, cy, { align: "right", maxWidth: 220 });
            cy += 13;
        });
    }
    y += 50;

    // Meta
    const meta: [string, string][] = [
        ["Invoice #", invoiceNumber(inv)],
        ["Invoice Date", formatDate(inv.invoiceDate)],
        ["Due Date", formatDate(inv.dueDate)],
        ["Status", inv.status === "paid" ? `Paid (${formatDate(inv.paymentDate)})` : "Pending"],
    ];
    if (inv.tripId?.tripNumber) meta.push(["Trip #", inv.tripId.tripNumber]);
    if (inv.paymentTerms) meta.push(["Terms", inv.paymentTerms]);
    meta.forEach(([k, v]) => {
        doc.setTextColor(110).text(k, M, y);
        doc.setTextColor(20).text(v, M + 90, y);
        y += 15;
    });

    // Bill to
    y += 10;
    doc.setFont("helvetica", "bold").setTextColor(20).text("Bill To", M, y);
    doc.setFont("helvetica", "normal");
    y += 15;
    [toTitleCase(inv.clientName), inv.clientAddress, inv.clientEmail, inv.clientPhone]
        .filter(Boolean)
        .forEach((line: string) => {
            const lines = doc.splitTextToSize(String(line), 260);
            doc.text(lines, M, y);
            y += 14 * lines.length;
        });

    // Line items
    y += 16;
    const cols = { desc: M, qty: W - M - 220, unit: W - M - 140, amt: W - M };
    doc.setFillColor(235, 241, 250).rect(M, y - 12, W - 2 * M, 20, "F");
    doc.setFont("helvetica", "bold");
    doc.text("Description", cols.desc + 6, y + 2);
    doc.text("Qty", cols.qty, y + 2, { align: "right" });
    doc.text("Unit Price", cols.unit + 50, y + 2, { align: "right" });
    doc.text("Amount", cols.amt - 6, y + 2, { align: "right" });
    doc.setFont("helvetica", "normal");
    y += 24;

    const items: any[] = Array.isArray(inv.serviceBreakdown) && inv.serviceBreakdown.length
        ? inv.serviceBreakdown
        : [{
            description: inv.tripId?.tripNumber ? `Freight services — Trip ${inv.tripId.tripNumber}` : "Freight services",
            quantity: 1,
            unitPrice: Number(inv.subtotal ?? inv.amount ?? 0),
            amount: Number(inv.subtotal ?? inv.amount ?? 0),
        }];

    let subtotal = 0;
    let tax = 0;
    items.forEach((it) => {
        const qty = Number(it.quantity || 1);
        const amount = Number(it.amount ?? Number(it.unitPrice || 0) * qty);
        subtotal += amount;
        tax += Number(it.taxAmount ?? amount * (Number(it.taxRate || 0) / 100));
        const desc = doc.splitTextToSize(String(it.description || "—"), cols.qty - M - 60);
        if (y + 14 * desc.length > doc.internal.pageSize.getHeight() - 120) {
            doc.addPage();
            y = M;
        }
        doc.text(desc, cols.desc + 6, y);
        doc.text(String(qty), cols.qty, y, { align: "right" });
        doc.text(formatMoney(it.unitPrice, cur), cols.unit + 50, y, { align: "right" });
        doc.text(formatMoney(amount, cur), cols.amt - 6, y, { align: "right" });
        y += 14 * desc.length + 6;
        doc.setDrawColor(225).line(M, y - 8, W - M, y - 8);
    });

    if (inv.taxAmount != null) tax = Number(inv.taxAmount);
    if (inv.subtotal != null) subtotal = Number(inv.subtotal);
    const total = Number(inv.amount ?? subtotal + tax);

    // Totals
    y += 8;
    const totals: [string, string, boolean][] = [
        ["Subtotal", formatMoney(subtotal, cur), false],
        ["Tax", formatMoney(tax, cur), false],
        ["Total", formatMoney(total, cur), true],
    ];
    totals.forEach(([k, v, bold]) => {
        doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(bold ? 12 : 10);
        doc.text(k, W - M - 150, y);
        doc.text(v, W - M - 6, y, { align: "right" });
        y += bold ? 20 : 15;
    });
    doc.setFont("helvetica", "normal").setFontSize(10);

    if (inv.notes) {
        y += 16;
        doc.setFont("helvetica", "bold").text("Notes", M, y);
        doc.setFont("helvetica", "normal");
        doc.text(doc.splitTextToSize(String(inv.notes), W - 2 * M), M, y + 15);
    }

    return doc;
};

/** Downloads the stored PDF when available, otherwise generates one. */
export const downloadInvoice = async (inv: any): Promise<void> => {
    const name = invoiceFileName(inv);
    if (inv.invoiceUrl && /^https?:\/\//.test(inv.invoiceUrl)) {
        try {
            const res = await fetch(inv.invoiceUrl);
            if (!res.ok) throw new Error(String(res.status));
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = name;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            return;
        } catch {
            // CORS or missing file: fall back to a generated PDF
        }
    }
    (await generateInvoicePdf(inv)).save(name);
};
