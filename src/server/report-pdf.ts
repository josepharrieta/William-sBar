import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { profitMoney } from "@/lib/profits";
import type { Report } from "@/lib/reports";

const width = 612;
const height = 792;
const margin = 50;
const line = rgb(0.72, 0.67, 0.61);
const ink = rgb(0.13, 0.09, 0.07);

function wrap(text: string, font: PDFFont, size: number, available: number) {
  const lines: string[] = [];
  let current = "";
  for (const word of text.split(" ")) {
    const joined = current ? current + " " + word : word;
    if (font.widthOfTextAtSize(joined, size) <= available) {
      current = joined;
      continue;
    }
    if (current) lines.push(current);
    current = "";
    for (const letter of word) {
      if (font.widthOfTextAtSize(current + letter, size) > available && current) {
        lines.push(current);
        current = "";
      }
      current += letter;
    }
  }
  lines.push(current);
  return lines;
}

export async function reportPdf(report: Report) {
  const document = await PDFDocument.create();
  document.setTitle(report.title);
  document.setSubject(report.subtitle);
  const normal = await document.embedFont(StandardFonts.Helvetica);
  const bold = await document.embedFont(StandardFonts.HelveticaBold);
  const supported = new Set(normal.getCharacterSet());
  const printable = (text: string) => [...text.normalize("NFC").replaceAll("₡", "CRC ").replace(/[−–]/g, "-").replace(/\s+/g, " ")]
    .map(letter => supported.has(letter.codePointAt(0)!) ? letter : "?").join("");

  function addPage() {
    const page = document.addPage([width, height]);
    page.drawText(printable(report.title), { x: margin, y: 742, size: 18, font: bold, color: ink });
    page.drawText(printable(report.subtitle), { x: margin, y: 720, size: 11, font: normal, color: ink });
    return page;
  }

  let page = addPage();
  let y = 690;
  const rows = report.rows.map(row => {
    const font = row.kind === "detail" ? normal : bold;
    const size = row.kind === "detail" ? 11 : 12;
    const amount = row.amount === null ? "" : printable(profitMoney(row.amount));
    const amountWidth = font.widthOfTextAtSize(amount, size);
    const lines = wrap(printable(row.label), font, size, width - 2 * margin - (amount ? amountWidth + 15 : 0));
    const space = lines.length * 15 + (row.kind === "heading" ? 12 : 5);
    return { ...row, amount, amountWidth, lines, font, size, space };
  });

  for (const [index, row] of rows.entries()) {
    const nextSpace = row.kind === "heading" ? rows[index + 1]?.space ?? 0 : 0;
    if (y - row.space - nextSpace < 53) {
      page = addPage();
      y = 690;
    }
    if (row.kind === "total") {
      page.drawLine({ start: { x: margin, y: y + 12 }, end: { x: width - margin, y: y + 12 }, thickness: 0.6, color: line });
    }
    for (const [i, text] of row.lines.entries()) {
      page.drawText(text, { x: margin, y: y - i * 15, font: row.font, size: row.size, color: ink });
    }
    if (row.amount) {
      page.drawText(row.amount, { x: width - margin - row.amountWidth, y, font: row.font, size: row.size, color: ink });
    }
    y -= row.space;
  }
  for (const [index, page] of document.getPages().entries()) {
    const number = String(index + 1) + " / " + String(document.getPageCount());
    page.drawText(number, { x: width - margin - normal.widthOfTextAtSize(number, 9), y: 35, font: normal, size: 9, color: ink });
  }
  return document.save();
}
