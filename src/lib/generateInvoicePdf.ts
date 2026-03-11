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

export function generateInvoicePdf(data: InvoiceData) {
  const doc = new jsPDF({ unit: "mm", format: "a5" });
  const w = doc.internal.pageSize.getWidth();
  const margin = 14;
  let y = 16;

  // Header
  doc.setFontSize(18);
  doc.setFont("helvetica", "bold");
  doc.text("DABU WASH", w / 2, y, { align: "center" });
  y += 7;

  doc.setFontSize(9);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(120);
  doc.text("TAX INVOICE", w / 2, y, { align: "center" });
  y += 10;

  // Date & ID
  doc.setTextColor(60);
  doc.setFontSize(8);
  doc.text(format(data.timestamp, "dd MMM yyyy · HH:mm"), margin, y);
  if (data.saleId) {
    doc.text(`#${data.saleId.slice(0, 8).toUpperCase()}`, w - margin, y, { align: "right" });
  }
  y += 6;

  // Divider
  doc.setDrawColor(200);
  doc.line(margin, y, w - margin, y);
  y += 6;

  // Details
  const addRow = (label: string, value: string) => {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(100);
    doc.setFontSize(9);
    doc.text(label, margin, y);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(40);
    doc.text(value, w - margin, y, { align: "right" });
    y += 5.5;
  };

  addRow("Vehicle Type", data.vehicleType);
  addRow("Service", data.service);
  addRow("Base Price", `R ${data.basePrice.toFixed(2)}`);
  if (data.plate) addRow("Plate", data.plate);
  y += 2;

  // Extras
  if (data.extras.length > 0) {
    doc.setDrawColor(220);
    doc.line(margin, y, w - margin, y);
    y += 5;
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(60);
    doc.text("Extras", margin, y);
    y += 5;

    data.extras.forEach((e) => {
      doc.setFont("helvetica", "normal");
      doc.setTextColor(80);
      doc.text(`${e.name} × ${e.qty}`, margin + 2, y);
      doc.setFont("helvetica", "bold");
      doc.setTextColor(40);
      doc.text(`R ${(e.price * e.qty).toFixed(2)}`, w - margin, y, { align: "right" });
      y += 5;
    });
    y += 2;
  }

  // Totals
  doc.setDrawColor(200);
  doc.line(margin, y, w - margin, y);
  y += 6;

  addRow("Subtotal", `R ${data.subtotal.toFixed(2)}`);
  if (data.discount > 0) {
    doc.setTextColor(180, 40, 40);
    doc.setFont("helvetica", "normal");
    doc.text("Discount", margin, y);
    doc.setFont("helvetica", "bold");
    doc.text(`-R ${data.discount.toFixed(2)}`, w - margin, y, { align: "right" });
    y += 5.5;
  }

  y += 2;
  doc.setDrawColor(180);
  doc.line(margin, y, w - margin, y);
  y += 6;

  doc.setFontSize(12);
  doc.setFont("helvetica", "bold");
  doc.setTextColor(30);
  doc.text("TOTAL", margin, y);
  doc.text(`R ${data.total.toFixed(2)}`, w - margin, y, { align: "right" });
  y += 8;

  doc.setFontSize(9);
  addRow("Payment", data.paymentMethod);

  // Footer
  y += 10;
  doc.setFontSize(8);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(150);
  doc.text("Thank you for choosing Dabu Wash!", w / 2, y, { align: "center" });

  // Save
  const filename = `invoice-${format(data.timestamp, "yyyyMMdd-HHmm")}.pdf`;
  doc.save(filename);
}
