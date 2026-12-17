// Les petits modèles IA écrivent parfois les formules en LaTeX ($\frac{3}{4}$)
// alors qu'on leur demande du texte simple. On les remet en texte lisible
// (3/4, ×, √…) pour l'affichage et le PDF.

const SYMBOLS: Record<string, string> = {
  times: "×", cdot: "·", div: "÷", pm: "±", le: "≤", leq: "≤", ge: "≥", geq: "≥",
  neq: "≠", ne: "≠", approx: "≈", infty: "∞", pi: "π", alpha: "α", beta: "β",
  theta: "θ", Delta: "Δ", degree: "°", circ: "°", rightarrow: "→", to: "→",
  Rightarrow: "⇒", in: "∈", percent: "%", ldots: "…", dots: "…", quad: " ", qquad: "  ",
};
const SUP: Record<string, string> = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻", n: "ⁿ" };

function group(s: string) {
  return s.length > 1 && /[+\-×÷ ]/.test(s) ? `(${s})` : s;
}

function convert(tex: string): string {
  let s = tex;
  for (let i = 0; i < 5; i++) {
    const before = s;
    s = s
      .replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, a, b) => `${group(a.trim())}/${group(b.trim())}`)
      .replace(/\\sqrt\s*\{([^{}]*)\}/g, (_, a) => `√${group(a.trim())}`)
      .replace(/\\(?:text|mathrm|mathbf|operatorname)\s*\{([^{}]*)\}/g, "$1")
      .replace(/\^\{([^{}]*)\}/g, (_, a) => ([...a].every((c) => SUP[c]) ? [...a].map((c) => SUP[c]).join("") : `^(${a})`))
      .replace(/\^([0-9n])/g, (_, a) => SUP[a]);
    if (s === before) break;
  }
  return s
    .replace(/\\left|\\right/g, "")
    .replace(/\\([a-zA-Z]+)/g, (m, name) => SYMBOLS[name] ?? m)
    .replace(/\\[,;! ]/g, " ")
    .replace(/\\%/g, "%")
    .replace(/[{}]/g, "")
    .replace(/ {2,}/g, " ")
    .trim();
}

export function plainMath(text: string): string {
  if (!/[\\$]/.test(text)) return text;
  return text
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, m) => convert(m))
    .replace(/\\\[([\s\S]+?)\\\]/g, (_, m) => convert(m))
    .replace(/\\\(([\s\S]+?)\\\)/g, (_, m) => convert(m))
    .replace(/\$([^$\n]*\\[^$\n]*|[^$\n]*[\^_{}][^$\n]*)\$/g, (_, m) => convert(m))
    .replace(/\$([^$\n\s](?:[^$\n]{0,40}?[^$\n\s])?)\$/g, (m, inner) => (/^[\d.,]+(\s+[\d.,]+)+$/.test(inner) ? m : convert(inner)));
}
