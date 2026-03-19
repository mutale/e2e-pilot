import { prisma } from "@/lib/db"
import { NextResponse } from "next/server"
import fs from "fs"
import path from "path"

const mimeTypes: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webm": "video/webm",
  ".zip": "application/zip",
}

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; artifactId: string }> },
) {
  const { artifactId } = await params
  const artifact = await prisma.testArtifact.findUnique({ where: { id: artifactId } })

  if (!artifact) {
    return NextResponse.json({ error: "Not found" }, { status: 404 })
  }

  // Validate artifact path is within the artifacts directory
  const artifactsBase = path.join(process.cwd(), "tests", ".artifacts")
  const resolved = path.resolve(artifact.filePath)
  if (!resolved.startsWith(artifactsBase)) {
    return NextResponse.json({ error: "Invalid artifact path" }, { status: 403 })
  }

  if (!fs.existsSync(artifact.filePath)) {
    return NextResponse.json({ error: "File not found on disk" }, { status: 404 })
  }

  const ext = path.extname(artifact.filePath).toLowerCase()
  const contentType = mimeTypes[ext] || "application/octet-stream"
  const fileBuffer = fs.readFileSync(artifact.filePath)

  const safeName = artifact.label.replace(/["\r\n]/g, "_")
  return new NextResponse(fileBuffer, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `inline; filename="${safeName}"`,
    },
  })
}
