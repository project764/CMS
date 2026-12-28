const PDFDocument = require('pdfkit');

function generateReceiptBuffer({ receipt, payment, student, invoices }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    const chunks = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.fontSize(20).fillColor('#4F46E5').text('CampusOne Institute of Technology', { align: 'center' });
    doc.fontSize(11).fillColor('#555555').text('Official Fee Payment Receipt', { align: 'center' });
    doc.moveDown(1.2);

    doc.fontSize(10).fillColor('#111111');
    doc.text(`Receipt No: ${receipt.receiptNo}`);
    doc.text(`Issued At: ${new Date(receipt.issuedAt).toLocaleString('en-IN')}`);
    doc.text(`Student: ${student?.user?.name || 'Student'} (Roll No: ${student?.rollNo || 'N/A'})`);
    doc.text(`Payment Mode: ${String(payment.mode).toUpperCase()}`);
    doc.text(
      `Transaction ID: ${payment.gateway?.paymentId || payment.referenceNo || payment.idempotencyKey}`
    );
    doc.moveDown(1);

    doc.fontSize(11).text('Invoice Breakdown', { underline: true });
    doc.moveDown(0.5);
    doc.fontSize(10);

    for (const entry of payment.invoices || []) {
      const invDoc = (invoices || []).find((i) => String(i._id) === String(entry.invoice?._id || entry.invoice));
      const invNo = invDoc?.invoiceNo || String(entry.invoice);
      doc.text(`• ${invNo}: INR ${entry.amount.toLocaleString('en-IN')}`);
      if (invDoc?.items?.length) {
        invDoc.items.forEach((it) => {
          doc.fontSize(9).fillColor('#555555').text(`   - ${it.title}: INR ${it.amount - (it.concession || 0)}`);
        });
        doc.fontSize(10).fillColor('#111111');
      }
    }

    doc.moveDown(1);
    doc.fontSize(13).fillColor('#4F46E5').text(`Total Paid: INR ${payment.amount.toLocaleString('en-IN')}`);
    doc.moveDown(1.5);
    doc.fontSize(9).fillColor('#666666').text('This is a computer-generated receipt.', { align: 'center' });

    doc.end();
  });
}

module.exports = { generateReceiptBuffer };
