// Invoice PDF generator for a single receipt (mirrors the patient report
// generator: jsPDF is loaded from CDN on demand).
async function ensureJsPdf() {
  if ((window as any).jspdf?.jsPDF) return (window as any).jspdf.jsPDF;
  await new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js";
    script.onload = resolve;
    script.onerror = reject;
    document.head.appendChild(script);
  });
  return (window as any).jspdf.jsPDF;
}

export async function generateReceiptPdf(receipt: any, customer: any) {
  if (!receipt) throw new Error("Receipt not found");
  const jsPDFClass = await ensureJsPdf();
  const doc = new jsPDFClass({ unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 48;
  let y = 64;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.setTextColor(17, 17, 17);
  doc.text("Veterinary Management System", marginX, y);
  y += 30;

  doc.setFontSize(16);
  doc.text(`Invoice - Receipt #${receipt.id ?? ""}`, marginX, y);
  y += 22;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(51, 51, 51);
  const lines: Array<[string, string]> = [
    ["Date", String(receipt.date || receipt.issued_date || "-")],
    ["Billed To", String(customer?.full_name || receipt.customer_name || "-")],
    ["Phone", String(customer?.phone || "-")],
    ["Status", String(receipt.status || "Pending")],
  ];
  for (const [label, value] of lines) {
    doc.setFont("helvetica", "bold");
    doc.text(`${label}:`, marginX, y);
    doc.setFont("helvetica", "normal");
    doc.text(value, marginX + 110, y);
    y += 20;
  }

  y += 14;
  doc.setFillColor(17, 17, 17);
  doc.rect(marginX, y - 14, pageWidth - marginX * 2, 26, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.text("Description", marginX + 10, y + 4);
  doc.text("Amount", pageWidth - marginX - 110, y + 4);
  y += 34;

  doc.setTextColor(17, 17, 17);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  doc.text("Veterinary services payment", marginX + 10, y);
  doc.text(`TZS ${Number(receipt.amount || 0).toFixed(2)}`, pageWidth - marginX - 110, y);
  y += 18;
  doc.setDrawColor(200, 200, 200);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 24;
  doc.setFont("helvetica", "bold");
  doc.text("Total", marginX + 10, y);
  doc.text(`TZS ${Number(receipt.amount || 0).toFixed(2)}`, pageWidth - marginX - 110, y);
  y += 36;

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(85, 85, 85);
  doc.text("Thank you for choosing Veterinary Management System.", marginX, y);

  doc.save(`receipt-${receipt.id ?? "invoice"}.pdf`);
}
