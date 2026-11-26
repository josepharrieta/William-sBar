import ExcelJS from "exceljs";
import { decodePDFRawStream, PDFDocument, PDFRawStream } from "pdf-lib";
import { beforeAll, expect, it } from "vitest";
import { GET as profits } from "@/app/api/profits/route";
import { GET as reports } from "@/app/api/reports/route";
import { getDb } from "@/server/firebase-admin";
import { createUser } from "@/server/users";
import { resetEmulators, signIn } from "../helpers/emulator";

let admin: string;
let employee: string;
const db = getDb();
const ctx = { params: Promise.resolve({}) };

beforeAll(async () => {
  await resetEmulators();
  const password = "clave-segura";
  await createUser({ name: "Admin", username: "admin", password, role: "admin" }, null);
  await createUser({ name: "Empleado", username: "empleado", password, role: "empleado" }, null);
  admin = await signIn("admin", password);
  employee = await signIn("empleado", password);
});

const request = (query: string, token?: string) => new Request("http://test/api/reports?" + query, {
  headers: token ? { authorization: "Bearer " + token } : {},
});

it("protege la vista y los archivos y valida el formato y la fecha", async () => {
  for (const query of ["", "format=pdf", "format=xlsx"]) {
    expect((await reports(request(query), ctx)).status).toBe(401);
    expect((await reports(request(query, employee), ctx)).status).toBe(403);
  }
  expect((await reports(request("format=csv", admin), ctx)).status).toBe(400);
  expect((await reports(request("period=day&date=2025-02-29", admin), ctx)).status).toBe(400);
  expect((await reports(request("format=pdf", admin), ctx)).status).toBe(400);
});

it("los totales salen de Ganancias y se conservan al abrir los dos archivos", async () => {
  const batch = db.batch();
  for (let i = 0; i < 80; i++) {
    batch.set(db.doc("ledger/pago-" + i), {
      type: "payment", workDay: "2024-02-15", accountName: i === 0 ? "=2+2" : "Peña 🎉 " + "x".repeat(85), amount: 100,
    });
  }
  batch.set(db.doc("ledger/venta"), { type: "sale", workDay: "2024-02-15", category: "Cervezas", cost: 20000 / 24 });
  batch.set(db.doc("expenses/fixed-2024-02"), { alquiler: 2900 });
  batch.set(db.doc("expenses/hielo"), { type: "other", date: "2024-02-15", description: "Hielo", amount: 200 });
  batch.set(db.doc("shifts/ana"), { date: "2024-02-15", employee: "Ana", hours: 1.5, hourlyRate: 1800 });
  await batch.commit();
  for (const query of ["period=day&date=2024-02-15", "period=month&date=2024-02"]) {
    const profit = await (await profits(request(query, admin), ctx)).json();
    const preview = await reports(request(query, admin), ctx);
    expect(preview.status).toBe(200);
    expect(preview.headers.get("cache-control")).toBe("no-store");
    const { rows, revision } = await preview.json();
    for (const [label, value] of [["Total ingresos", profit.income], ["Total costos de compra", profit.cost], ["Total gastos", profit.expenses], ["GANANCIA NETA", profit.net]]) {
      expect(rows.find((row: { label: string }) => row.label === label)?.amount).toBe(value);
    }
    const file = async (format: string) => reports(request(query + "&format=" + format + "&revision=" + revision, admin), ctx);
    const xlsx = await file("xlsx");
    expect(xlsx.status).toBe(200);
    expect(xlsx.headers.get("content-disposition")).toContain('.xlsx"');
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await xlsx.arrayBuffer());
    const sheet = workbook.getWorksheet("Ganancias")!;
    const labels = sheet.getColumn(1).values;
    expect(sheet.getRow(labels.indexOf("GANANCIA NETA")).getCell(2).value).toBe(profit.net);
    const formulaText = labels.find(label => typeof label === "string" && label.startsWith("=2+2"));
    expect(typeof formulaText).toBe("string");

    const pdf = await file("pdf");
    expect(pdf.status).toBe(200);
    expect(pdf.headers.get("content-type")).toBe("application/pdf");
    const document = await PDFDocument.load(await pdf.arrayBuffer());
    expect(document.getPageCount()).toBeGreaterThan(1);
    const content = document.context.enumerateIndirectObjects().flatMap(([, object]) =>
      object instanceof PDFRawStream ? [new TextDecoder().decode(decodePDFRawStream(object).decode())] : [],
    ).join("\n");
    expect(content).toContain(Buffer.from("GANANCIA NETA").toString("hex").toUpperCase());
    const value = "CRC " + profit.net.toLocaleString("es-CR", { maximumFractionDigits: 2 }).replace(/\s/g, " ");
    expect(content).toContain(Buffer.from(value).toString("hex").toUpperCase());
  }
});

it("pide actualizar la vista si cambian los datos después de cargarla", async () => {
  const query = "period=day&date=2024-02-16";
  const { revision } = await (await reports(request(query, admin), ctx)).json();
  await db.doc("ledger/nuevo").set({ type: "payment", workDay: "2024-02-16", accountName: "Sol", amount: 200 });
  expect((await reports(request(query + "&format=pdf&revision=" + revision, admin), ctx)).status).toBe(409);
});
