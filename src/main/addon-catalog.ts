export interface CatalogAddon {
  id: string;
  name: string;
  version: string;
  category: string;
  description: string;
  view: string;
  icon: string;
  commands: {
    id: string;
    name: string;
    description: string;
    prefix: string;
    priority: number;
    category: string;
    match: string;
  }[];
}

function entry(
  id: string,
  name: string,
  category: string,
  description: string,
  match: string,
  color: string,
  label: string,
): CatalogAddon {
  return {
    id,
    name,
    version: "1.0.0",
    category,
    description,
    view: "view.tsx",
    icon: `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${color}"/><text x="32" y="40" text-anchor="middle" font-family="Segoe UI" font-size="${label.length > 3 ? 17 : 24}" font-weight="700" fill="#fff">${label}</text></svg>`,
    )}`,
    commands: [
      {
        id,
        name,
        description,
        prefix: "",
        priority: 82,
        category,
        match,
      },
    ],
  };
}

export const addonCatalog: CatalogAddon[] = [
  entry(
    "regex-tester",
    "Regex Tester",
    "Tools",
    "Test regular expressions and inspect matches.",
    "(regex|regexp)|[.*+?^${}()|\\[\\]\\\\]",
    "#7c5cff",
    ".*",
  ),
  entry(
    "diff-checker",
    "Diff Checker",
    "Tools",
    "Compare text and show additions and removals.",
    "diff(erence)?|compare (text|lines)",
    "#d97706",
    "≠",
  ),
  entry(
    "apply-patch",
    "Apply Patch",
    "Development",
    "Apply standard and AI-generated patches to source code.",
    "apply patch|patch file|patch source",
    "#0f766e",
    "±",
  ),
  entry(
    "json-formatter",
    "JSON Formatter",
    "Tools",
    "Format, validate, and minify JSON.",
    "json|\\{.*\\}|\\[.*\\]",
    "#0ea5a0",
    "{}",
  ),
  entry(
    "uuid-generator",
    "UUID Generator",
    "Tools",
    "Generate random UUID values.",
    "uuid|guid",
    "#64748b",
    "#",
  ),
  entry(
    "regex-patterns",
    "Regex Patterns",
    "Tools",
    "Ready-made regex patterns.",
    "regex patterns|patterns",
    "#9333ea",
    "R",
  ),
  entry(
    "image-converter",
    "Image Converter",
    "Images",
    "Convert between PNG, JPEG, WebP, and AVIF.",
    "convert (image|png|jpeg|jpg|webp|avif)|image convert",
    "#2563eb",
    "↔",
  ),
  entry(
    "image-resizer",
    "Image Resizer",
    "Images",
    "Resize images locally.",
    "resize (image|png|jpeg|jpg)|image resize",
    "#0891b2",
    "⇲",
  ),
  entry(
    "word-counter",
    "Word Counter",
    "Text",
    "Count words, characters, lines, and paragraphs.",
    "word (count|counter)|count (words|characters)",
    "#6366f1",
    "W",
  ),
  entry(
    "case-converter",
    "Case Converter",
    "Text",
    "Convert text between letter cases.",
    "case converter|uppercase|lowercase|title case|sentence case",
    "#8b5cf6",
    "Aa",
  ),
  entry(
    "markdown-editor",
    "Markdown Editor",
    "Text",
    "Write and preview Markdown.",
    "markdown|md editor",
    "#475569",
    "M↓",
  ),
  entry(
    "latex-editor",
    "LaTeX Editor",
    "Text",
    "Write and inspect LaTeX source.",
    "latex|tex",
    "#16a34a",
    "TeX",
  ),
  entry(
    "text-cleaner",
    "Text Cleaner",
    "Text",
    "Normalize whitespace and clean text.",
    "clean text|text cleaner|normalize whitespace",
    "#ca8a04",
    "T",
  ),
  entry(
    "duplicate-lines",
    "Remove Duplicate Lines",
    "Text",
    "Remove repeated lines from text.",
    "duplicate lines|remove duplicates|unique lines",
    "#dc2626",
    "≠",
  ),
  entry(
    "svg-viewer",
    "SVG Viewer",
    "Design",
    "Preview and inspect SVG markup.",
    "svg(<| viewer)?|<svg",
    "#ea580c",
    "SVG",
  ),
  entry(
    "color-picker",
    "Color Picker",
    "Design",
    "Pick and convert colors.",
    "#[0-9a-f]{3,8}|rgb\\(|hsl\\(|color picker",
    "#ec4899",
    "●",
  ),
  entry(
    "html-to-pdf",
    "HTML to PDF",
    "Design",
    "Render HTML and print it to PDF.",
    "html to pdf|print pdf",
    "#ef4444",
    "PDF",
  ),
  entry(
    "gradient-generator",
    "Gradient Generator",
    "Design",
    "Create CSS gradients.",
    "gradient|linear-gradient|radial-gradient",
    "#a855f7",
    "G",
  ),
  entry(
    "unit-converter",
    "Unit Converter",
    "Utilities",
    "Convert common units.",
    "unit converter|convert (km|miles|kg|pounds|celsius|fahrenheit)",
    "#0f766e",
    "=",
  ),
];
