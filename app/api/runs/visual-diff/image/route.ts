import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const filePath = url.searchParams.get("path");

  if (!filePath)
    return NextResponse.json({ error: "path required" }, { status: 400 });

  // Security: only serve from artifacts directory (use realpathSync to defeat symlinks)
  const artifactsBase = fs.realpathSync(path.join(process.cwd(), "tests", ".artifacts"));
  const resolved = fs.realpathSync(path.resolve(filePath));
  if (!resolved.startsWith(artifactsBase)) {
    return NextResponse.json({ error: "Invalid path" }, { status: 403 });
  }

  if (!fs.existsSync(resolved)) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const buffer = fs.readFileSync(resolved);
  return new NextResponse(buffer, {
    headers: { "Content-Type": "image/png" },
  });
}
