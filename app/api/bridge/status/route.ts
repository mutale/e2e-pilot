import { prisma } from "@/lib/db"
import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"

export async function GET() {
  const settings = await prisma.settings.findUnique({ where: { id: 1 } })
  const extPath = settings?.defaultExtensionPath || "../iframe-bridge-extension"
  const resolved = path.resolve(process.cwd(), extPath)

  if (!fs.existsSync(resolved)) {
    return NextResponse.json({
      valid: false,
      path: resolved,
      error: "Extension directory not found",
    })
  }

  const manifestPath = path.join(resolved, "manifest.json")
  if (!fs.existsSync(manifestPath)) {
    return NextResponse.json({
      valid: false,
      path: resolved,
      error: "manifest.json not found in extension directory",
    })
  }

  try {
    const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf-8"))
    return NextResponse.json({
      valid: true,
      path: resolved,
      manifest: { name: manifest.name, version: manifest.version },
    })
  } catch {
    return NextResponse.json({
      valid: false,
      path: resolved,
      error: "Invalid manifest.json",
    })
  }
}
