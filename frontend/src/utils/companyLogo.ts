import apiClient from '../axios/apiClient';

export interface PdfLogo { data: string; w: number; h: number; fmt: 'PNG' }

const MAX_SIDE = 600; // plenty for a logo ~5 cm wide on paper

/** Re-draws any image the browser can show as a small PNG, so every format works in jsPDF. */
const toPng = (src: string): Promise<PdfLogo | null> =>
    new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            try {
                const scale = Math.min(1, MAX_SIDE / Math.max(img.width, img.height));
                const canvas = document.createElement('canvas');
                canvas.width = Math.max(1, Math.round(img.width * scale));
                canvas.height = Math.max(1, Math.round(img.height * scale));
                canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve({ data: canvas.toDataURL('image/png'), w: canvas.width, h: canvas.height, fmt: 'PNG' });
            } catch {
                resolve(null);
            }
        };
        img.onerror = () => resolve(null);
        img.src = src;
    });

/**
 * The company's own logo, ready for a PDF; null when none is uploaded.
 * It comes through our API because the browser may not read files in the private S3 bucket (CORS):
 * reading the S3 link directly failed silently and PDFs came out without the logo.
 */
export const loadCompanyLogo = async (fallbackUrl?: string, companyId?: string): Promise<PdfLogo | null> => {
    try {
        const res = await apiClient.get('admin/company-logo', { params: companyId ? { companyId } : undefined });
        const logo: string | null | undefined = res.data?.data?.logo;
        if (logo) return await toPng(logo);
    } catch { /* try the link below */ }
    if (!fallbackUrl) return null;
    try {
        const res = await fetch(fallbackUrl);
        if (!res.ok) return null;
        const url = URL.createObjectURL(await res.blob());
        const png = await toPng(url);
        URL.revokeObjectURL(url);
        return png;
    } catch {
        return null;
    }
};
