import { createRequire } from "module";
import { NextResponse } from "next/server";
import mammoth from "mammoth";

export const runtime = "nodejs";

const require = createRequire(import.meta.url);
const MAX_BYTES = 5 * 1024 * 1024;

type PdfParseFn = (buf: Buffer) => Promise<{ text?: string }>;

export async function POST(request: Request) {
  const formData = await request.formData().catch(() => null);
  const file = formData?.get("file");

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Please attach a .pdf, .docx, or .txt file." },
      { status: 400 }
    );
  }

  if (file.size === 0 || file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "File must be between 1 byte and 5 MB." },
      { status: 400 }
    );
  }

  const name = file.name.toLowerCase();
  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    let text = "";

    if (name.endsWith(".txt") || name.endsWith(".md")) {
      text = buffer.toString("utf8");
    } else if (name.endsWith(".docx")) {
      const result = await mammoth.extractRawText({ buffer });
      text = result.value || "";
    } else if (name.endsWith(".pdf")) {
      const loaded = require("pdf-parse") as
        | PdfParseFn
        | { default?: PdfParseFn };
      const parsePdf = typeof loaded === "function" ? loaded : loaded.default;
      if (!parsePdf) {
        return NextResponse.json(
          { error: "PDF parser is unavailable on the server." },
          { status: 500 }
        );
      }
      const parsed = await parsePdf(buffer);
      text = parsed.text || "";
    } else {
      return NextResponse.json(
        { error: "Unsupported format. Use .pdf, .docx, or .txt." },
        { status: 400 }
      );
    }

    const cleaned = text.replace(/\r\n/g, "\n").trim();
    if (!cleaned) {
      return NextResponse.json(
        {
          error:
            "No readable text found. Scanned image PDFs need OCR before upload.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      fileName: file.name,
      characters: cleaned.length,
      text: cleaned.slice(0, 25000),
    });
  } catch {
    return NextResponse.json(
      { error: "Could not read this file. Verify it is not password-locked." },
      { status: 500 }
    );
  }
}
