import QRCode from "qrcode";

/** QR code as an SVG string (ECC level M, no quiet zone: the white tile around it is the margin). */
export function qrSvg(text: string, size: number): Promise<string> {
  return QRCode.toString(text, {
    type: "svg",
    errorCorrectionLevel: "M",
    margin: 0,
    width: size,
    color: { dark: "#0a0a0a", light: "#ffffff" },
  });
}
