import QRCode from "qrcode";

/** QR code as SVG markup; generated from our own share address, so it is safe to inline. */
export function qrSvg(text: string): Promise<string> {
  return QRCode.toString(text, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0b1220", light: "#ffffff" } });
}
