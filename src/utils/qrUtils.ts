import QRCode from 'qrcode';

export async function generateQrDataUrl(text: string, darkColor = '#211C18'): Promise<string> {
  return QRCode.toDataURL(text, {
    width: 240,
    margin: 1,
    errorCorrectionLevel: 'M',
    color: {
      dark: darkColor,
      light: '#FFFFFF',
    },
  });
}

/**
 * Generates an offline scannable bank transfer info QR payload (fallback-friendly across all environments)
 * plus optional VietQR standard image URL when online.
 */
export function buildVietQrPayload(bankName: string, accountNumber: string, accountHolder: string): string {
  return `MUNG CUOI | ${bankName} | STK: ${accountNumber} | ${accountHolder}`;
}
