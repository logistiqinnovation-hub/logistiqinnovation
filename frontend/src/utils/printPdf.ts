/** Opens the print dialog for a PDF without a pop-up (blockers stop window.open after an await). */
export const printPdfBlob = (blob: Blob) => {
    const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    frame.src = url;
    frame.onload = () => {
        try {
            frame.contentWindow?.focus();
            frame.contentWindow?.print();
        } catch {
            window.open(url, '_blank');
        }
        setTimeout(() => { frame.remove(); URL.revokeObjectURL(url); }, 5 * 60_000);
    };
    document.body.appendChild(frame);
};
