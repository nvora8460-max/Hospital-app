const PDFDocument = require('pdfkit');

function buildPrescriptionPdfStream(prescription, res) {
  const doc = new PDFDocument({ margin: 50, size: 'A4' });

  const fileName = `prescription-${prescription._id}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);

  doc.pipe(res);

  // Header Banner
  doc
    .rect(0, 0, doc.page.width, 95)
    .fill('#0f766e');

  doc
    .fillColor('#ffffff')
    .fontSize(22)
    .font('Helvetica-Bold')
    .text('CarePulse Medical Center', 50, 28);

  doc
    .fontSize(10)
    .font('Helvetica')
    .text('Digital Outpatient Prescription & Clinical Summary', 50, 56);

  doc
    .fontSize(10)
    .text(`Rx ID: ${String(prescription._id).slice(-8).toUpperCase()}`, 400, 34, { align: 'right' })
    .text(`Date: ${new Date(prescription.createdAt).toISOString().slice(0, 10)}`, 400, 50, { align: 'right' });

  doc.fillColor('#0f172a');
  let y = 115;

  // Doctor & Patient Information Columns
  const doctorName = prescription.doctor?.user?.name || 'Physician';
  const specialization = prescription.doctor?.specialization || '';
  const qualification = prescription.doctor?.qualification || '';
  const patientName = prescription.patient?.name || 'Patient';
  const patientEmail = prescription.patient?.email || '';
  const patientPhone = prescription.patient?.phone || '';

  doc.fontSize(11).font('Helvetica-Bold').text('Prescribing Doctor', 50, y);
  doc.fontSize(11).font('Helvetica-Bold').text('Patient Details', 320, y);
  y += 16;

  doc.fontSize(10).font('Helvetica')
    .text(`Dr. ${doctorName}`, 50, y)
    .text(`${patientName}`, 320, y);
  y += 14;

  doc.fillColor('#475569')
    .text(`${qualification}${specialization ? ` • ${specialization}` : ''}`, 50, y)
    .text(`${patientEmail}${patientPhone ? ` • ${patientPhone}` : ''}`, 320, y);
  y += 22;

  doc.moveTo(50, y).lineTo(545, y).strokeColor('#cbd5e1').stroke();
  y += 16;

  // Vitals if present
  const vitals = prescription.vitals || {};
  const vitalParts = [
    vitals.bloodPressure ? `BP: ${vitals.bloodPressure}` : null,
    vitals.temperature ? `Temp: ${vitals.temperature}` : null,
    vitals.pulse ? `Pulse: ${vitals.pulse}` : null,
    vitals.weight ? `Weight: ${vitals.weight}` : null,
  ].filter(Boolean);

  if (vitalParts.length > 0) {
    doc.fillColor('#0f766e').fontSize(10).font('Helvetica-Bold').text('Vitals:', 50, y);
    doc.fillColor('#334155').font('Helvetica').text(vitalParts.join('   |   '), 100, y);
    y += 22;
  }

  // Diagnosis
  doc.fillColor('#0f172a').fontSize(11).font('Helvetica-Bold').text('Diagnosis', 50, y);
  y += 15;
  doc.fillColor('#334155').fontSize(10).font('Helvetica').text(prescription.diagnosis, 50, y, { width: 495 });
  y = doc.y + 18;

  // Medicines Table Header
  doc.fillColor('#0f172a').fontSize(11).font('Helvetica-Bold').text('Rx / Prescribed Medications', 50, y);
  y += 18;

  doc.rect(50, y, 495, 22).fill('#f1f5f9');
  doc.fillColor('#0f172a').fontSize(9).font('Helvetica-Bold')
    .text('#', 58, y + 7)
    .text('Medicine', 80, y + 7)
    .text('Dosage', 225, y + 7)
    .text('Frequency', 310, y + 7)
    .text('Duration', 425, y + 7);
  y += 26;

  prescription.medicines.forEach((med, idx) => {
    if (y > 700) {
      doc.addPage();
      y = 50;
    }

    doc.fillColor('#0f172a').fontSize(9.5).font('Helvetica-Bold')
      .text(`${idx + 1}.`, 58, y)
      .text(med.name, 80, y, { width: 140 });

    doc.font('Helvetica').fillColor('#334155')
      .text(med.dosage, 225, y, { width: 80 })
      .text(med.frequency, 310, y, { width: 110 })
      .text(med.duration, 425, y, { width: 115 });

    y = Math.max(doc.y, y + 14);

    if (med.instructions) {
      doc.fontSize(8.5).fillColor('#64748b').text(`Instructions: ${med.instructions}`, 80, y, { width: 455 });
      y = doc.y + 6;
    } else {
      y += 6;
    }

    doc.moveTo(50, y).lineTo(545, y).strokeColor('#e2e8f0').stroke();
    y += 8;
  });

  // Notes & Follow-up
  if (prescription.notes) {
    y += 8;
    doc.fillColor('#0f172a').fontSize(11).font('Helvetica-Bold').text('Clinical Notes & Advice', 50, y);
    y += 15;
    doc.fillColor('#334155').fontSize(10).font('Helvetica').text(prescription.notes, 50, y, { width: 495 });
    y = doc.y + 12;
  }

  if (prescription.followUpDate) {
    doc.fillColor('#0f766e').fontSize(10).font('Helvetica-Bold')
      .text(`Recommended Follow-up Date: ${prescription.followUpDate}`, 50, y + 6);
  }

  // Footer
  doc
    .fontSize(8.5)
    .fillColor('#94a3b8')
    .text(
      'This is a digitally generated prescription from CarePulse Medical Center.',
      50,
      doc.page.height - 50,
      { align: 'center', width: 495 }
    );

  doc.end();
}

module.exports = { buildPrescriptionPdfStream };

