import { PIASTERS_PER_EGP, type RechargeCodeBatch } from '@ma3afer/shared';
import { PDFDocument, PageSizes, StandardFonts, grayscale } from 'pdf-lib';

function valueEgp(batch: RechargeCodeBatch) {
  return (batch.valuePiasters / PIASTERS_PER_EGP).toFixed(2);
}

export function rechargeCsv(batch: RechargeCodeBatch) {
  const rows = batch.codes.map(({ code, status }) =>
    [code, valueEgp(batch), batch.expiresOn, status].join(','),
  );
  return Buffer.from(
    ['code,value_egp,expires_on,status', ...rows, ''].join('\r\n'),
  );
}

export async function rechargePdf(batch: RechargeCodeBatch) {
  const doc = await PDFDocument.create();
  const heading = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.CourierBold);
  const [width, height] = PageSizes.A4;
  const margin = 26;
  const columns = 2;
  const rows = 8;
  const cardWidth = (width - 2 * margin) / columns;
  const cardHeight = (height - 2 * margin) / rows;
  const perPage = rows * columns;
  for (let start = 0; start < batch.codes.length; start += perPage) {
    const page = doc.addPage(PageSizes.A4);
    batch.codes
      .slice(start, start + perPage)
      .forEach(({ code, status }, index) => {
        const x = margin + (index % columns) * cardWidth;
        const y =
          height - margin - (Math.floor(index / columns) + 1) * cardHeight;
        page.drawRectangle({
          x,
          y,
          width: cardWidth,
          height: cardHeight,
          borderWidth: 0.6,
          borderColor: grayscale(0.55),
          borderDashArray: [3, 3],
        });
        page.drawText('MA3AFER   /   RECHARGE', {
          x: x + 13,
          y: y + 72,
          size: 10,
          font: heading,
        });
        page.drawText(status, {
          x: x + 195,
          y: y + 72,
          size: 10,
          font: heading,
        });
        page.drawText(code, { x: x + 13, y: y + 43, size: 15, font: mono });
        page.drawText(valueEgp(batch) + ' EGP', {
          x: x + 13,
          y: y + 16,
          size: 12,
          font: heading,
        });
        page.drawText('Valid through ' + batch.expiresOn, {
          x: x + 134,
          y: y + 16,
          size: 10,
        });
      });
  }
  return Buffer.from(await doc.save());
}
