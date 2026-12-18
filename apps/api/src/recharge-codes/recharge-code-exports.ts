import { readFileSync } from 'node:fs';
import fontkit from '@pdf-lib/fontkit';
import { PIASTERS_PER_EGP, type RechargeCodeBatch } from '@ma3afer/shared';
import { PDFDocument, PageSizes, StandardFonts, grayscale } from 'pdf-lib';

const arabicFont = readFileSync(
  require.resolve('@fontsource/alexandria/files/alexandria-arabic-700-normal.woff'),
);

const labels = {
  title: 'معافر   كود شحن',
  expires: 'صالح حتى',
  statuses: {
    ACTIVE: 'نشط',
    REVOKED: 'ملغى',
    EXPIRED: 'منتهي الصلاحية',
    REDEEMED: 'مستخدم',
  },
};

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
  doc.registerFontkit(fontkit);
  const arabic = await doc.embedFont(arabicFont, { subset: true });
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
        const right = x + cardWidth - 13;
        page.drawText(labels.title, {
          x: right - arabic.widthOfTextAtSize(labels.title, 12),
          y: y + 72,
          size: 12,
          font: arabic,
        });
        page.drawText(labels.statuses[status], {
          x: x + 13,
          y: y + 72,
          size: 10,
          font: arabic,
        });
        page.drawText(code, { x: x + 13, y: y + 43, size: 15, font: mono });
        page.drawText(valueEgp(batch) + ' EGP', {
          x: x + 13,
          y: y + 16,
          size: 12,
          font: heading,
        });
        const expiryX = right - arabic.widthOfTextAtSize(labels.expires, 10);
        page.drawText(labels.expires, {
          x: expiryX,
          y: y + 16,
          size: 10,
          font: arabic,
        });
        page.drawText(batch.expiresOn, {
          x: expiryX - 58,
          y: y + 16,
          size: 10,
        });
      });
  }
  return Buffer.from(await doc.save());
}
