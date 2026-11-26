import ExcelJS from "exceljs";
import type { Report } from "@/lib/reports";

export async function reportExcel(report: Report) {
  const workbook = new ExcelJS.Workbook();
  workbook.title = report.title;
  const sheet = workbook.addWorksheet("Ganancias", { views: [{ state: "frozen", ySplit: 2 }] });
  sheet.getColumn(1).width = 64;
  sheet.getColumn(2).width = 23;
  sheet.getColumn(2).numFmt = '"₡"#,##0.00;[Red]-"₡"#,##0.00';
  sheet.addRow([report.title]).font = { size: 16, bold: true };
  sheet.mergeCells("A1:B1");
  sheet.addRow([report.subtitle]);
  sheet.addRow([]);

  for (const item of report.rows) {
    const row = sheet.addRow([item.label, item.amount]);
    row.alignment = { vertical: "middle" };
    row.getCell(1).alignment = { vertical: "middle", wrapText: true };
    row.height = 17 + 14 * Math.floor(item.label.length / 61);
    if (item.kind === "heading") {
      row.font = { bold: true, color: { argb: "FF673B15" } };
      row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF5E8D8" } };
    }
    if (item.kind === "total") {
      row.font = { bold: true };
      row.border = { top: { style: "thin", color: { argb: "FFC4AE9C" } } };
    }
  }
  return workbook.xlsx.writeBuffer();
}
