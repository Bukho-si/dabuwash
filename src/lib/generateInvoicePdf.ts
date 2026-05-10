import jsPDF from "jspdf";
import { format } from "date-fns";

interface InvoiceData {
  saleId?: string;
  vehicleType: string;
  service: string;
  basePrice: number;
  extras: { name: string; price: number; qty: number }[];
  subtotal: number;
  discount: number;
  total: number;
  paymentMethod: string;
  plate: string;
  timestamp: Date;
}

function leftPad(str: string, len: number, ch = "0"): string {
  return str.length >= len ? str : ch.repeat(len - str.length) + str;
}

function generateReceiptNumber(ts: Date, id?: string): string {
  const datePart = format(ts, "yyyyMMdd");
  const seq = id ? id.slice(-4).toUpperCase() : "0001";
  return `INV-${datePart}-${seq}`;
}

export function generateInvoicePdf(data: InvoiceData) {
  const doc = new jsPDF({ unit: "mm", format: "a5" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const margin = 14;
  let y = 12;

  // Accent colour — primary blue
  const primaryR = 0, primaryG = 82, primaryB = 147;

  // === HEADER ===
  doc.setFillColor(primaryR, primaryG, primaryB);
  doc.rect(0, 0, w, 38, "F");

  // Business name
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(255, 255, 255);
  doc.text("DABU WASH", w / 2, y + 6, { align: "center" });

  // Tagline
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.text("Professional Car Wash & Detailing", w / 2, y + 12, { align: "center" });

  // Contact info block
  doc.setFontSize(7.5);
  doc.text("Louis Botha, Yeoville", w / 2, y + 18, { align: "center" });
  doc.text("Phone: 063 384 2119", w / 2, y + 22.5, { align: "center" });
  doc.text("Email: dabubk@proton.me", w / 2, y + 27, { align: "center" });

  y = 44;

  // === RECEIPT NUMBER ===
  const receiptNum = generateReceiptNumber(data.timestamp, data.saleId);
  doc.setFontSize(9);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(primaryR, primaryG, primaryB);
  doc.text("RECEIPT", margin, y);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(80);
  doc.text(receiptNum, w - margin, y, { align: "right" });
  y += 8;

  // === DATE & ID ROW ===
  doc.setFontSize(8);
  doc.setTextColor(100);
  doc.text(format(data.timestamp, "dd MMM yyyy · HH:mm"), margin, y);
  if (data.saleId) {
    doc.setFont("helvetica", "italic");
    doc.text(`Ref: #${data.saleId.slice(0, 8).toUpperCase()}`, w - margin, y, { align: "right" });
    doc.setFont("helvetica", "normal");
  }
  y += 6;

  // Divider
  doc.setDrawColor(220);
  doc.setLineWidth(0.3);
  doc.line(margin, y, w - margin, y);
  y += 7;

  // === ITEMISED SECTION ===
  const addLabel = (label: string) => {
    doc.setFontSize(8);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(primaryR, primaryG, primaryB);
    doc.text(label, margin, y);
    y += 5;
  };

  const addRow = (label: string, value: string, bold = false) => {
    doc.setFontSize(9);
    if (bold) {
      doc.setFont("helvetica", "bold");
      doc.setTextColor(30);
    } else {
      doc.setFont("helvetica", "normal");
      doc.setTextColor(80);
    }
    doc.text(label, margin, y);
    if (bold) doc.setFont("helvetica", "bold");
    doc.text(value, w - margin, y, { align: "right" });
    y += 5;
  };

  // Service info
  addLabel("SERVICE DETAILS");
  addRow("Vehicle Type", data.vehicleType, true);
  addRow("Service", data.service, true);
  if (data.plate) addRow("Plate", data.plate);
  y += 2;

  // Extras
  if (data.extras.length > 0) {
    doc.setDrawColor(230);
    doc.setLineWidth(0.2);
    doc.line(margin, y, w - margin, y);
    y += 5;
    addLabel("EXTRAS");
    data.extras.forEach((e) => {
      addRow(`${e.name}  × ${e.qty}`, `R ${(e.price * e.qty).toFixed(2)}`);
    });
    y += 2;
  }

  // === TOTALS ===
  doc.setDrawColor(200);
  doc.setLineWidth(0.3);
  doc.line(margin, y, w - margin, y);
  y += 7;

  addRow("Subtotal", `R ${data.subtotal.toFixed(2)}`);
  if (data.discount > 0) {
    doc.setTextColor(180, 60, 60);
    doc.setFont("helvetica", "normal");
    doc.text("Discount", margin, y);
    doc.setFont("helvetica", "bold");
    doc.text(`-R ${data.discount.toFixed(2)}`, w - margin, y, { align: "right" });
    y += 5.5;
  }

  // Highlight total row
  y += 2;
  doc.setFillColor(245, 248, 252);
  doc.roundedRect(margin - 2, y - 4.5, w - margin * 2 + 4, 11, 1.5, 1.5, "F");
  doc.setFontSize(11);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(primaryR, primaryG, primaryB);
  doc.text("TOTAL", margin, y + 2.5);
  doc.text(`R ${data.total.toFixed(2)}`, w - margin, y + 2.5, { align: "right" });
  y += 11;

  addRow("Payment Method", data.paymentMethod);

  // === FOOTER ===
  y += 8;
  doc.setDrawColor(220);
  doc.setLineWidth(0.2);
  doc.line(margin, y, w - margin, y);
  y += 5;

  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(150);
  doc.text("Thank you for choosing Dabu Wash!", w / 2, y, { align: "center" });
  y += 4.5;
  doc.text("Goods / services supplied as per description above.", w / 2, y, { align: "center" });
  y += 4.5;
  doc.setFontSize(7);
  doc.text("This receipt serves as your tax invoice.", w / 2, y, { align: "center" });

  // Page number
  doc.setFontSize(6.5);
  doc.text(`Page 1 of 1`, w - margin, h - 6, { align: "right" });

  // Save
  const filename = `invoice-${format(data.timestamp, "yyyyMMdd-HHmm")}.pdf`;
  doc.save(filename);
}
