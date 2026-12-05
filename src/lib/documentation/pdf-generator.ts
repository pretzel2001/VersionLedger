interface PdfLine {
  text: string;
  bold: boolean;
  fontSize: number;
  leading: number;
}

function toAsciiSafe(input: string): string {
  return input
    .replace(/\u2014/g, "--")
    .replace(/\u2013/g, "-")
    .replace(/\u00b7/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[^\x20-\x7e]/g, "?");
}

function escapePdfLiteral(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function wrapText(text: string, maxChars: number): string[] {
  if (text.length <= maxChars) return [text];
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxChars) {
      current += ` ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [""];
}

function markdownToPdfLines(markdown: string): PdfLine[] {
  const result: PdfLine[] = [];
  const rawLines = markdown.replace(/\r\n/g, "\n").split("\n");

  for (const rawLine of rawLines) {
    const cleanLine = toAsciiSafe(
      rawLine
        .replace(/\*\*([^*]+)\*\*/g, "$1")
        .replace(/`([^`]+)`/g, "$1")
        .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1 ($2)")
    );

    const heading = /^(#{1,3})\s+(.+)$/.exec(cleanLine);
    if (heading) {
      const level = heading[1].length;
      const fontSize = level === 1 ? 15 : level === 2 ? 12.5 : 11;
      const maxChars = level === 1 ? 58 : 70;
      if (result.length > 0) {
        result.push({ text: "", bold: false, fontSize: 10, leading: 8 });
      }
      for (const wrapped of wrapText(heading[2].trim(), maxChars)) {
        result.push({ text: wrapped, bold: true, fontSize, leading: fontSize + 5 });
      }
      continue;
    }

    if (!cleanLine.trim()) {
      result.push({ text: "", bold: false, fontSize: 10, leading: 7 });
      continue;
    }

    for (const wrapped of wrapText(cleanLine, 86)) {
      result.push({ text: wrapped, bold: false, fontSize: 10, leading: 14 });
    }
  }

  return result;
}

export function renderMarkdownToPdfBuffer(markdown: string): Buffer {
  const lines = markdownToPdfLines(markdown);
  const pageHeight = 792;
  const marginTop = 50;
  const marginBottom = 50;
  const marginLeft = 48;

  // Paginate lines into page content streams
  const pagesContent: string[] = [];
  let y = pageHeight - marginTop;
  let ops: string[] = [];

  const flushPage = () => {
    pagesContent.push(ops.join("\n"));
    ops = [];
    y = pageHeight - marginTop;
  };

  for (const line of lines) {
    if (y - line.leading < marginBottom) {
      flushPage();
    }
    if (line.text) {
      const fontRef = line.bold ? "/F2" : "/F1";
      ops.push(
        `BT ${fontRef} ${line.fontSize} Tf 1 0 0 1 ${marginLeft} ${y} Tm (${escapePdfLiteral(line.text)}) Tj ET`
      );
    }
    y -= line.leading;
  }
  if (ops.length > 0 || pagesContent.length === 0) {
    flushPage();
  }

  // Assemble PDF objects: 1=Catalog, 2=Pages, 3=Helvetica, 4=Helvetica-Bold, 5..=Page+Stream pairs
  const objects: string[] = [];
  const pageObjNumbers: number[] = [];

  // Placeholder for 1 and 2
  objects.push("");
  objects.push("");
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>");

  for (const streamBody of pagesContent) {
    const pageObjNum = objects.length + 1;
    const contentObjNum = pageObjNum + 1;
    pageObjNumbers.push(pageObjNum);

    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObjNum} 0 R >>`
    );
    const streamLen = Buffer.byteLength(streamBody, "latin1");
    objects.push(
      `<< /Length ${streamLen} >>\nstream\n${streamBody}\nendstream`
    );
  }

  objects[0] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[1] = `<< /Type /Pages /Kids [${pageObjNumbers.map((n) => `${n} 0 R`).join(" ")}] /Count ${pageObjNumbers.length} >>`;

  const chunks: string[] = ["%PDF-1.4\n"];
  const offsets: number[] = [0];
  let byteOffset = Buffer.byteLength(chunks[0], "latin1");

  for (let i = 0; i < objects.length; i++) {
    offsets.push(byteOffset);
    const entry = `${i + 1} 0 obj\n${objects[i]}\nendobj\n`;
    chunks.push(entry);
    byteOffset += Buffer.byteLength(entry, "latin1");
  }

  const xrefOffset = byteOffset;
  chunks.push(`xref\n0 ${objects.length + 1}\n`);
  chunks.push("0000000000 65535 f \n");
  for (let i = 1; i <= objects.length; i++) {
    chunks.push(`${String(offsets[i]).padStart(10, "0")} 00000 n \n`);
  }
  chunks.push(
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`
  );

  return Buffer.from(chunks.join(""), "latin1");
}
