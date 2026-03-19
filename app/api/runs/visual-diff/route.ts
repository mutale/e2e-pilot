import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";
import fs from "fs";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";

export async function POST(request: Request) {
  const { artifactId1, artifactId2, threshold } = await request.json();

  const [art1, art2] = await Promise.all([
    prisma.testArtifact.findUnique({ where: { id: artifactId1 } }),
    prisma.testArtifact.findUnique({ where: { id: artifactId2 } }),
  ]);

  if (!art1 || !art2)
    return NextResponse.json({ error: "Artifact not found" }, { status: 404 });
  if (art1.type !== "screenshot" || art2.type !== "screenshot") {
    return NextResponse.json(
      { error: "Both artifacts must be screenshots" },
      { status: 400 }
    );
  }

  try {
    const img1 = PNG.sync.read(fs.readFileSync(art1.filePath));
    const img2 = PNG.sync.read(fs.readFileSync(art2.filePath));

    // Handle different dimensions
    const width = Math.max(img1.width, img2.width);
    const height = Math.max(img1.height, img2.height);

    // Resize images to match if needed (pad smaller one)
    const padImage = (img: PNG, w: number, h: number): PNG => {
      if (img.width === w && img.height === h) return img;
      const padded = new PNG({ width: w, height: h, fill: true });
      PNG.bitblt(img, padded, 0, 0, img.width, img.height, 0, 0);
      return padded;
    };

    const padded1 = padImage(img1, width, height);
    const padded2 = padImage(img2, width, height);

    const diff = new PNG({ width, height });
    const diffPixels = pixelmatch(
      padded1.data,
      padded2.data,
      diff.data,
      width,
      height,
      { threshold: threshold || 0.1 }
    );

    const totalPixels = width * height;
    const diffPercentage = (diffPixels / totalPixels) * 100;

    // Save diff image to a temp file and create an artifact-like path
    const diffDir = art1.filePath.substring(0, art1.filePath.lastIndexOf("/"));
    const diffPath = `${diffDir}/visual-diff-${Date.now()}.png`;
    fs.writeFileSync(diffPath, PNG.sync.write(diff));

    return NextResponse.json({
      diffPixels,
      totalPixels,
      diffPercentage: Math.round(diffPercentage * 100) / 100,
      diffImagePath: diffPath,
      dimensions: { width, height },
      match: diffPercentage < (threshold || 0.1) * 100,
    });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
