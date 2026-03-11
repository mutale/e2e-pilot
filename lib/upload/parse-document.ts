import fs from "fs";
import path from "path";

export async function parseDocument(filePath: string, mimeType: string): Promise<string> {
  const ext = path.extname(filePath).toLowerCase();

  // Plain text formats — read directly
  if ([".txt", ".md", ".csv"].includes(ext)) {
    return fs.readFileSync(filePath, "utf-8");
  }

  // Office formats (PDF, DOCX, PPTX, XLSX, XLS, ODT, ODP, ODS) — use officeparser
  const { parseOffice } = await import("officeparser");
  const result = await parseOffice(filePath);
  const text = typeof result === "string" ? result : String(result);

  if (!text.trim()) {
    throw new Error(`Could not extract text from ${ext} file`);
  }

  return text;
}
