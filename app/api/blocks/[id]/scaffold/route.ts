import { prisma } from "@/lib/db";
import { NextResponse } from "next/server";

interface ScaffoldTest {
  name: string;
  freeText?: string;
}

interface ScaffoldSection {
  name: string;
  tests?: ScaffoldTest[];
}

interface ScaffoldScope {
  name: string;
  sections?: ScaffoldSection[];
}

interface ScaffoldBody {
  scopes: ScaffoldScope[];
}

const MAX_SCOPES = 20;
const MAX_SECTIONS = 50;
const MAX_TESTS = 200;

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;

  const block = await prisma.testBlock.findUnique({ where: { id } });
  if (!block) {
    return NextResponse.json({ error: "Block not found" }, { status: 404 });
  }

  const body = (await req.json()) as ScaffoldBody;

  if (!body.scopes || !Array.isArray(body.scopes)) {
    return NextResponse.json(
      { error: "scopes array is required" },
      { status: 400 },
    );
  }

  // Enforce limits
  if (body.scopes.length > MAX_SCOPES) {
    return NextResponse.json(
      { error: `Maximum ${MAX_SCOPES} scopes allowed per call` },
      { status: 400 },
    );
  }

  let totalSections = 0;
  let totalTests = 0;
  for (const scope of body.scopes) {
    const sections = scope.sections || [];
    totalSections += sections.length;
    for (const section of sections) {
      totalTests += (section.tests || []).length;
    }
  }

  if (totalSections > MAX_SECTIONS) {
    return NextResponse.json(
      { error: `Maximum ${MAX_SECTIONS} sections allowed per call (got ${totalSections})` },
      { status: 400 },
    );
  }

  if (totalTests > MAX_TESTS) {
    return NextResponse.json(
      { error: `Maximum ${MAX_TESTS} tests allowed per call (got ${totalTests})` },
      { status: 400 },
    );
  }

  try {
    // Get current max scope order
    const maxScopeOrder = await prisma.testScope.aggregate({
      where: { blockId: id },
      _max: { order: true },
    });
    let scopeOrder = (maxScopeOrder._max.order ?? -1) + 1;

    // Create everything in a transaction
    const result = await prisma.$transaction(async (tx) => {
      const createdScopes = [];

      for (const scopeInput of body.scopes) {
        const scope = await tx.testScope.create({
          data: {
            blockId: id,
            name: scopeInput.name,
            order: scopeOrder++,
          },
        });

        const createdSections = [];
        let sectionOrder = 0;

        for (const sectionInput of scopeInput.sections || []) {
          const section = await tx.testSection.create({
            data: {
              scopeId: scope.id,
              name: sectionInput.name,
              order: sectionOrder++,
            },
          });

          const createdTests = [];
          let testOrder = 0;

          for (const testInput of sectionInput.tests || []) {
            const testCase = await tx.testCase.create({
              data: {
                sectionId: section.id,
                name: testInput.name,
                freeText: testInput.freeText || "",
                order: testOrder++,
              },
            });
            createdTests.push(testCase);
          }

          createdSections.push({
            ...section,
            testCases: createdTests,
          });
        }

        createdScopes.push({
          ...scope,
          sections: createdSections,
        });
      }

      return createdScopes;
    });

    return NextResponse.json({ scopes: result }, { status: 201 });
  } catch (err: unknown) {
    const error = err as Error;
    return NextResponse.json(
      { error: `Scaffold failed: ${error.message}` },
      { status: 500 },
    );
  }
}
