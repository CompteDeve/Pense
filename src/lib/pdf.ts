import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import { Lexer, type Token, type Tokens } from "marked";
import { plainMath } from "@/lib/plain-math";

const FONT_DIR = path.join(/*turbopackIgnore: true*/ process.cwd(), "assets", "fonts");
const FONTS = {
  regular: path.join(FONT_DIR, "DejaVuSans.ttf"),
  bold: path.join(FONT_DIR, "DejaVuSans-Bold.ttf"),
  mono: path.join(FONT_DIR, "DejaVuSansMono.ttf"),
};

const NAVY = "#0F1B3D";
const BLUE = "#2563EB";
const TEXT = "#1F2937";
const MUTED = "#6B7280";
const LINE = "#E5E7EB";

type Doc = PDFKit.PDFDocument;
type Style = { bold?: boolean; mono?: boolean; color?: string };

function decode(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

/* ---------- Texte arabe (droite à gauche) ----------
 * pdfkit relie bien les lettres arabes (fontkit), mais place les mots de gauche à droite.
 * Pour un texte arabe, on coupe nous-mêmes les lignes, puis on remet les mots dans l'ordre
 * visuel (algorithme bidi simplifié : les suites latines / chiffres gardent leur ordre). */
const ARABIC = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const LATIN = /[A-Za-z0-9\u00C0-\u024F]/;

export function hasRtl(s: string) {
  return ARABIC.test(s);
}

function visualOrder(words: string[]) {
  const kind = (w: string) => (ARABIC.test(w) ? "R" : LATIN.test(w) ? "L" : "N");
  const groups: string[][] = [];
  let i = 0;
  while (i < words.length) {
    if (kind(words[i]) === "L") {
      // une suite latine : on garde son ordre (avec les signes neutres entre deux mots latins)
      let j = i + 1;
      let end = i;
      while (j < words.length && kind(words[j]) !== "R") {
        if (kind(words[j]) === "L") end = j;
        j++;
      }
      const run = words.slice(i, end + 1);
      // le point final après un nombre (« 11. ») appartient à la phrase arabe : il va à gauche du nombre
      const m = /^(.*[A-Za-z0-9\u00C0-\u024F])([.,:;!?\u060C\u061B]+)$/.exec(run[run.length - 1]);
      if (m) {
        run[run.length - 1] = m[1];
        groups.push(run, [m[2]]);
      } else groups.push(run);
      i = end + 1;
    } else {
      groups.push([words[i]]);
      i++;
    }
  }
  return groups.reverse().flat();
}

function rtlLines(doc: Doc, text: string, width: number) {
  const lines: string[][] = [];
  for (const para of text.split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    let line: string[] = [];
    for (const w of words) {
      const next = [...line, w];
      if (line.length && doc.widthOfString(next.join(" ")) > width) {
        lines.push(visualOrder(line));
        line = [w];
      } else line = next;
    }
    lines.push(visualOrder(line));
  }
  return lines;
}

function rtlHeight(doc: Doc, text: string, width: number, gap = 2) {
  return rtlLines(doc, text, width).length * (doc.currentLineHeight(true) + gap);
}

/** Écrit un texte arabe aligné à droite dans la zone [x, x + width], à partir de doc.y.
 *  Chaque mot est placé à part : pdfkit déplace les espaces autour des mots arabes. */
function writeRtl(doc: Doc, text: string, x: number, width: number, gap = 2) {
  const space = doc.widthOfString(" ");
  for (const words of rtlLines(doc, text, width)) {
    ensureSpace(doc, doc.currentLineHeight(true) + gap);
    const y = doc.y;
    const widths = words.map((w) => doc.widthOfString(w));
    let cx = x + width - (widths.reduce((a, b) => a + b, 0) + space * Math.max(0, words.length - 1));
    words.forEach((w, i) => {
      doc.text(w, cx, y, { lineBreak: false });
      cx += widths[i] + space;
    });
    doc.x = x;
    doc.y = y + doc.currentLineHeight(true) + gap;
  }
}

/** Aplati les éléments en ligne (gras, code, liens…) en morceaux de texte stylés. */
function flatten(tokens: Token[] | undefined, style: Style = {}): { text: string; style: Style }[] {
  const out: { text: string; style: Style }[] = [];
  for (const t of tokens ?? []) {
    switch (t.type) {
      case "strong":
        out.push(...flatten((t as Tokens.Strong).tokens, { ...style, bold: true }));
        break;
      case "em":
      case "del":
        out.push(...flatten((t as Tokens.Em).tokens, style));
        break;
      case "codespan":
        out.push({ text: decode((t as Tokens.Codespan).text), style: { ...style, mono: true } });
        break;
      case "link":
        out.push(...flatten((t as Tokens.Link).tokens, { ...style, color: BLUE }));
        break;
      case "br":
        out.push({ text: "\n", style });
        break;
      case "text": {
        const tt = t as Tokens.Text;
        if (tt.tokens?.length) out.push(...flatten(tt.tokens, style));
        else out.push({ text: decode(tt.text), style });
        break;
      }
      case "escape":
        out.push({ text: decode((t as Tokens.Escape).text), style });
        break;
      default:
        if ("text" in t && typeof t.text === "string") out.push({ text: decode(t.text), style });
    }
  }
  return out;
}

function writeRuns(doc: Doc, runs: { text: string; style: Style }[], size: number, opts: PDFKit.Mixins.TextOptions = {}, baseColor = TEXT) {
  if (runs.length === 0) return;
  const plain = runs.map((r) => r.text).join("");
  if (hasRtl(plain)) {
    const bold = runs.every((r) => r.style.bold || !r.text.trim());
    doc.font(bold ? FONTS.bold : FONTS.regular).fontSize(size).fillColor(baseColor);
    const width = opts.width ?? doc.page.width - doc.page.margins.right - doc.x;
    writeRtl(doc, plain, doc.x, width);
    return;
  }
  runs.forEach((r, i) => {
    doc
      .font(r.style.mono ? FONTS.mono : r.style.bold ? FONTS.bold : FONTS.regular)
      .fontSize(r.style.mono ? size - 1 : size)
      .fillColor(r.style.color ?? baseColor)
      .text(r.text, { ...opts, continued: i < runs.length - 1, lineGap: 2 });
  });
}

function ensureSpace(doc: Doc, height: number) {
  if (doc.y + height > doc.page.height - doc.page.margins.bottom) doc.addPage();
}

function renderTable(doc: Doc, t: Tokens.Table) {
  const left = doc.page.margins.left;
  const width = doc.page.width - left - doc.page.margins.right;
  const cols = t.header.length || 1;
  const colW = width / cols;
  const pad = 5;
  const cellText = (c: Tokens.TableCell) => flatten(c.tokens).map((r) => r.text).join("");
  // tableau arabe : la première colonne est à droite
  const rtlTable = [t.header, ...t.rows].some((r) => r.some((c) => hasRtl(cellText(c))));

  const row = (cells: Tokens.TableCell[], header: boolean) => {
    const heights = cells.map((c) => {
      doc.font(header ? FONTS.bold : FONTS.regular).fontSize(9.5);
      const text = flatten(c.tokens).map((r) => r.text).join("");
      return (hasRtl(text) ? rtlHeight(doc, text, colW - pad * 2) : doc.heightOfString(text, { width: colW - pad * 2 })) + pad * 2;
    });
    const h = Math.max(...heights, 18);
    ensureSpace(doc, h);
    const y = doc.y;
    if (header) doc.rect(left, y, width, h).fill("#F1F5F9");
    cells.forEach((c, i) => {
      const text = cellText(c);
      const x = left + (rtlTable ? cols - 1 - i : i) * colW + pad;
      doc.font(header ? FONTS.bold : FONTS.regular).fontSize(9.5).fillColor(header ? NAVY : TEXT);
      if (rtlTable) {
        doc.y = y + pad;
        writeRtl(doc, text, x, colW - pad * 2);
      } else doc.text(text, x, y + pad, { width: colW - pad * 2 });
    });
    doc.moveTo(left, y + h).lineTo(left + width, y + h).strokeColor(LINE).lineWidth(0.7).stroke();
    doc.x = left;
    doc.y = y + h;
  };

  row(t.header, true);
  t.rows.forEach((r) => row(r, false));
  doc.moveDown(0.6);
}

function renderList(doc: Doc, list: Tokens.List, depth = 0) {
  const left = doc.page.margins.left + depth * 16;
  const width = doc.page.width - doc.page.margins.right - left - 16;
  const start = typeof list.start === "number" ? list.start : 1;
  list.items.forEach((item, i) => {
    const marker = list.ordered ? `${start + i}.` : "•";
    const inline: Token[] = [];
    const nested: Tokens.List[] = [];
    for (const tok of item.tokens) {
      if (tok.type === "list") nested.push(tok as Tokens.List);
      else if (tok.type === "paragraph" || tok.type === "text") inline.push(...((tok as Tokens.Paragraph).tokens ?? [tok]));
      else inline.push(tok);
    }
    const prefix = item.task ? (item.checked ? "[x] " : "[ ] ") : "";
    ensureSpace(doc, 16);
    const y = doc.y;
    const runs = [{ text: prefix, style: {} }, ...flatten(inline)].filter((r) => r.text);
    const rtl = hasRtl(runs.map((r) => r.text).join(""));
    // en arabe, la puce est à droite et le texte à sa gauche
    const rightEdge = doc.page.width - doc.page.margins.right - depth * 16;
    doc
      .font(list.ordered ? FONTS.bold : FONTS.regular)
      .fontSize(10.5)
      .fillColor(list.ordered ? NAVY : BLUE)
      .text(rtl && list.ordered ? `.${start + i}` : marker, rtl ? rightEdge - 16 : left, y, { width: 16, align: rtl ? "right" : "left" });
    doc.x = rtl ? doc.page.margins.left : left + 16;
    doc.y = y;
    writeRuns(doc, runs, 10.5, { width: rtl ? rightEdge - 16 - doc.page.margins.left - 4 : width });
    doc.x = doc.page.margins.left;
    doc.y = Math.max(doc.y, y) + 3;
    nested.forEach((n) => renderList(doc, n, depth + 1));
  });
  if (depth === 0) doc.moveDown(0.4);
}

function renderTokens(doc: Doc, tokens: Token[]) {
  const left = doc.page.margins.left;
  const width = doc.page.width - left - doc.page.margins.right;
  for (const t of tokens) {
    doc.x = left;
    switch (t.type) {
      case "heading": {
        const h = t as Tokens.Heading;
        const size = h.depth === 1 ? 18 : h.depth === 2 ? 14.5 : 12;
        ensureSpace(doc, size * 3);
        doc.moveDown(h.depth <= 2 ? 0.6 : 0.3);
        writeRuns(doc, flatten(h.tokens, { bold: true }), size, { width }, NAVY);
        if (h.depth === 2) {
          const y = doc.y + 2;
          const x0 = hasRtl(h.text) ? left + width - 40 : left;
          doc.moveTo(x0, y).lineTo(x0 + 40, y).strokeColor(BLUE).lineWidth(1.5).stroke();
          doc.y = y + 4;
        }
        doc.moveDown(0.35);
        break;
      }
      case "paragraph":
        ensureSpace(doc, 30);
        doc.x = left;
        writeRuns(doc, flatten((t as Tokens.Paragraph).tokens), 10.5, { width, align: "left" });
        doc.moveDown(0.6);
        break;
      case "list":
        doc.x = left;
        renderList(doc, t as Tokens.List);
        break;
      case "blockquote": {
        const q = t as Tokens.Blockquote;
        const text = q.tokens.map((x) => ("text" in x ? decode(String(x.text)) : "")).join("\n");
        doc.font(FONTS.regular).fontSize(10.5);
        const rtl = hasRtl(text);
        const h = (rtl ? rtlHeight(doc, text, width - 16) : doc.heightOfString(text, { width: width - 16 })) + 12;
        ensureSpace(doc, h);
        const y = doc.y;
        doc.rect(left, y, width, h).fill("#EFF6FF");
        doc.rect(rtl ? left + width - 2.5 : left, y, 2.5, h).fill(BLUE);
        doc.fillColor(NAVY);
        if (rtl) {
          doc.y = y + 6;
          writeRtl(doc, text, left + 4, width - 16);
        } else doc.text(text, left + 12, y + 6, { width: width - 16, lineGap: 2 });
        doc.x = left;
        doc.y = y + h + 8;
        break;
      }
      case "code": {
        const c = t as Tokens.Code;
        doc.font(FONTS.mono).fontSize(9);
        const h = doc.heightOfString(c.text, { width: width - 16 }) + 12;
        ensureSpace(doc, Math.min(h, 200));
        const y = doc.y;
        doc.rect(left, y, width, h).fill("#F3F4F6");
        doc.fillColor(TEXT).text(c.text, left + 8, y + 6, { width: width - 16 });
        doc.x = left;
        doc.y = Math.max(doc.y, y + h) + 8;
        break;
      }
      case "table":
        renderTable(doc, t as Tokens.Table);
        break;
      case "hr": {
        ensureSpace(doc, 20);
        const y = doc.y + 6;
        doc.moveTo(left, y).lineTo(left + width, y).strokeColor(LINE).lineWidth(0.8).stroke();
        doc.y = y + 12;
        break;
      }
      case "space":
        break;
      default:
        if ("text" in t && typeof t.text === "string" && t.text.trim()) {
          doc.font(FONTS.regular).fontSize(10.5).fillColor(TEXT);
          if (hasRtl(t.text)) writeRtl(doc, decode(t.text), left, width);
          else doc.text(decode(t.text), { width });
          doc.moveDown(0.5);
        }
    }
  }
}

export type CoursePdfInput = {
  title: string;
  subjectName: string;
  level: string;
  teacherName: string;
  markdown: string;
  /** Locale des dates (ex. fr-FR). */
  intl?: string;
};

/** Crée un PDF propre à partir du Markdown écrit avec l'assistant. */
export function renderCoursePdf(input: CoursePdfInput): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 56, bottom: 64, left: 56, right: 56 },
      bufferPages: true,
      font: FONTS.regular,
      info: { Title: input.title, Author: input.teacherName, Creator: "Pensa" },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (c: Buffer) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = doc.page.margins.left;
    const width = doc.page.width - left - doc.page.margins.right;

    // En-tête
    doc.rect(0, 0, doc.page.width, 6).fill(BLUE);
    const kicker = `${input.subjectName.toUpperCase()} · ${input.level}`;
    const byline = `${input.teacherName} · ${new Intl.DateTimeFormat(input.intl ?? "fr-FR", { dateStyle: "long" }).format(new Date())}`;
    doc.font(FONTS.bold).fontSize(9).fillColor(BLUE);
    if (hasRtl(kicker)) {
      doc.y = 40;
      writeRtl(doc, kicker, left, width);
    } else doc.text(kicker, left, 40, { width, characterSpacing: 0.5 });
    doc.moveDown(0.3);
    doc.font(FONTS.bold).fontSize(22).fillColor(NAVY);
    if (hasRtl(input.title)) writeRtl(doc, input.title, left, width);
    else doc.text(input.title, { width, lineGap: 2 });
    doc.moveDown(0.2);
    doc.font(FONTS.regular).fontSize(9.5).fillColor(MUTED);
    if (hasRtl(byline)) writeRtl(doc, byline, left, width);
    else doc.text(byline, { width });
    const y = doc.y + 10;
    doc.moveTo(left, y).lineTo(left + width, y).strokeColor(LINE).lineWidth(0.8).stroke();
    doc.y = y + 14;

    // Si le document commence par le même titre, on ne le répète pas
    const tokens = new Lexer().lex(plainMath(input.markdown).replace(/\r\n/g, "\n"));
    const first = tokens.find((t) => t.type !== "space");
    if (first?.type === "heading" && (first as Tokens.Heading).depth === 1) tokens.splice(tokens.indexOf(first), 1);
    renderTokens(doc, tokens);

    // Pied de page
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const bottom = doc.page.height - 40;
      const oldBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      doc.font(FONTS.regular).fontSize(8).fillColor(MUTED);
      doc.text("Pensa", left, bottom, { width: width / 2, lineBreak: false });
      doc.text(`${i + 1} / ${range.count}`, left + width / 2, bottom, { width: width / 2, align: "right", lineBreak: false });
      doc.page.margins.bottom = oldBottom;
    }
    doc.end();
  });
}
