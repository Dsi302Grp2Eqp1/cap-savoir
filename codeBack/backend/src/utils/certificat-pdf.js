// US31 : génération du PDF (nom, formation, date, identifiant, QR Code) en mémoire.
const PDFDocument = require('pdfkit');
const QRCode = require('qrcode');

async function genererPdf(dto) {
  const qr = await QRCode.toBuffer(dto.lienVerification, { width: 240, margin: 1 });

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      layout: 'landscape',
      margin: 50,
      info: { Title: `Certificat ${dto.identifiant}`, Author: 'Cap Savoir' },
    });
    const morceaux = [];
    doc.on('data', (m) => morceaux.push(m));
    doc.on('end', () => resolve(Buffer.concat(morceaux)));
    doc.on('error', reject);

    const L = doc.page.width;
    const largeur = L - 160;
    const centre = { width: largeur, align: 'center' };

    doc.rect(30, 30, L - 60, doc.page.height - 60).lineWidth(2).stroke('#1f4e79');

    doc.fillColor('#1f4e79').font('Helvetica-Bold').fontSize(32)
      .text('CERTIFICAT DE RÉUSSITE', 80, 70, centre);
    doc.fillColor('#555').font('Helvetica').fontSize(14).text('Cap Savoir', 80, 112, centre);

    doc.fillColor('#000').fontSize(14).text('Ce certificat est décerné à', 80, 165, centre);
    doc.font('Helvetica-Bold').fontSize(30).text(dto.apprenant, 80, 195, centre);

    doc.font('Helvetica').fontSize(14)
      .text('pour avoir terminé tous les chapitres et validé tous les quiz de la formation', 80, 250, centre);
    doc.font('Helvetica-Bold').fontSize(22).text(dto.formation, 80, 285, centre);

    doc.font('Helvetica').fontSize(13).text(`Délivré le ${dto.dateDelivrance}`, 80, 360, centre);

    doc.image(qr, 70, 400, { width: 110 });
    doc.font('Helvetica-Bold').fontSize(11).text(`Identifiant : ${dto.identifiant}`, 200, 420, { width: largeur - 140 });
    doc.font('Helvetica').fontSize(9).fillColor('#555')
      .text('Vérifier l’authenticité : scanner le QR Code ou ouvrir', 200, 440, { width: largeur - 140 })
      .text(dto.lienVerification, 200, 453, { width: largeur - 140 });

    doc.end();
  });
}

module.exports = { genererPdf };
