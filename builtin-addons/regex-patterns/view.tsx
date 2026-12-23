import React, { useMemo, useState } from "react";

type Pattern = {
  name: string;
  category: string;
  description: string;
  pattern: string;
  flags?: string;
};

const patterns: Pattern[] = [
  {
    name: "Email address",
    category: "Web",
    description: "Common email address format",
    pattern: String.raw`^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$`,
    flags: "i",
  },
  {
    name: "URL",
    category: "Web",
    description: "HTTP and HTTPS URLs",
    pattern: String.raw`https?:\/\/[^\s/$.?#].[^\s]*`,
    flags: "i",
  },
  {
    name: "Domain",
    category: "Web",
    description: "Domain name with optional subdomain",
    pattern: String.raw`^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$`,
    flags: "i",
  },
  {
    name: "IPv4 address",
    category: "Network",
    description: "IPv4 with valid octet ranges",
    pattern: String.raw`^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$`,
  },
  {
    name: "IPv6 address",
    category: "Network",
    description: "Basic IPv6 address format",
    pattern: String.raw`^(?:[A-F0-9]{1,4}:){7}[A-F0-9]{1,4}$`,
    flags: "i",
  },
  {
    name: "MAC address",
    category: "Network",
    description: "Colon or hyphen separated MAC",
    pattern: String.raw`^(?:[A-F0-9]{2}[:-]){5}[A-F0-9]{2}$`,
    flags: "i",
  },
  {
    name: "UUID",
    category: "Identifiers",
    description: "UUID versions 1–5",
    pattern: String.raw`^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`,
    flags: "i",
  },
  {
    name: "Hex color",
    category: "Colors",
    description: "3, 4, 6, or 8 digit hex colors",
    pattern: String.raw`^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$`,
    flags: "i",
  },
  {
    name: "RGB color",
    category: "Colors",
    description: "RGB and RGBA function syntax",
    pattern: String.raw`^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$`,
    flags: "i",
  },
  {
    name: "ISO date",
    category: "Date & Time",
    description: "YYYY-MM-DD date shape",
    pattern: String.raw`^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$`,
  },
  {
    name: "Time (24-hour)",
    category: "Date & Time",
    description: "HH:MM or HH:MM:SS",
    pattern: String.raw`^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$`,
  },
  {
    name: "Date and time",
    category: "Date & Time",
    description: "ISO date-time with optional timezone",
    pattern: String.raw`^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?$`,
  },
  {
    name: "Integer",
    category: "Numbers",
    description: "Signed whole number",
    pattern: String.raw`^[+-]?\d+$`,
  },
  {
    name: "Decimal",
    category: "Numbers",
    description: "Signed decimal number",
    pattern: String.raw`^[+-]?(?:\d+\.?\d*|\.\d+)$`,
  },
  {
    name: "Scientific notation",
    category: "Numbers",
    description: "Number with exponent",
    pattern: String.raw`^[+-]?(?:\d+\.?\d*|\.\d+)[eE][+-]?\d+$`,
  },
  {
    name: "Percentage",
    category: "Numbers",
    description: "Percentage with optional decimals",
    pattern: String.raw`^[+-]?(?:\d+\.?\d*|\.\d+)\s*%$`,
  },
  {
    name: "Hexadecimal",
    category: "Numbers",
    description: "Hexadecimal integer",
    pattern: String.raw`^(?:0x)?[0-9a-f]+$`,
    flags: "i",
  },
  {
    name: "Credit card shape",
    category: "Validation",
    description: "13–19 digits with optional separators",
    pattern: String.raw`^(?:\d[ -]*?){13,19}$`,
  },
  {
    name: "US ZIP code",
    category: "Validation",
    description: "Five digits or ZIP+4",
    pattern: String.raw`^\d{5}(?:-\d{4})?$`,
  },
  {
    name: "US phone",
    category: "Validation",
    description: "Optional country code and area code",
    pattern: String.raw`^(?:\+?1[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]?\d{3}[-.\s]?\d{4}$`,
  },
  {
    name: "Username",
    category: "Validation",
    description: "Letters, digits, and underscores",
    pattern: String.raw`^[A-Za-z0-9_]{3,20}$`,
  },
  {
    name: "Slug",
    category: "Text",
    description: "Lowercase URL-friendly slug",
    pattern: String.raw`^[a-z0-9]+(?:-[a-z0-9]+)*$`,
  },
  {
    name: "HTML tag",
    category: "Text",
    description: "Opening or closing HTML tag",
    pattern: String.raw`<\/?[A-Za-z][A-Za-z0-9-]*(?:\s[^<>]*)?>`,
  },
  {
    name: "HTML comment",
    category: "Text",
    description: "HTML comment block",
    pattern: String.raw`<!--[\s\S]*?-->`,
  },
  {
    name: "Whitespace",
    category: "Text",
    description: "One or more whitespace characters",
    pattern: String.raw`\s+`,
  },
  {
    name: "Repeated words",
    category: "Text",
    description: "Adjacent repeated words",
    pattern: String.raw`\b(\w+)\s+\1\b`,
    flags: "gi",
  },
  {
    name: "Quoted string",
    category: "Text",
    description: "Single or double quoted string",
    pattern: String.raw`(["']).*?\1`,
  },
  {
    name: "Markdown link",
    category: "Text",
    description: "Markdown link syntax",
    pattern: String.raw`\[([^\]]+)\]\((https?:\/\/[^)]+)\)`,
  },
  {
    name: "Semantic version",
    category: "Development",
    description: "SemVer version string",
    pattern: String.raw`^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$`,
  },
  {
    name: "Environment variable",
    category: "Development",
    description: "Uppercase environment variable name",
    pattern: String.raw`^[A-Z_][A-Z0-9_]*$`,
  },
  {
    name: "CSS hex value",
    category: "Development",
    description: "CSS hexadecimal color token",
    pattern: String.raw`#[0-9a-f]{3,8}\b`,
    flags: "i",
  },
  {
    name: "JavaScript identifier",
    category: "Development",
    description: "Basic JavaScript identifier",
    pattern: String.raw`^[A-Za-z_$][\w$]*$`,
  },
  {
    name: "File extension",
    category: "Development",
    description: "Filename extension",
    pattern: String.raw`\.[a-z0-9]{1,10}$`,
    flags: "i",
  },
  {
    name: "Windows path",
    category: "Development",
    description: "Drive-letter absolute path",
    pattern: String.raw`^[A-Za-z]:\\(?:[^<>:"|?*\r\n]+\\?)*$`,
  },
  {
    name: "Unix path",
    category: "Development",
    description: "Absolute Unix-style path",
    pattern: String.raw`^\/(?:[^/\0]+\/?)*$`,
  },
  {
    name: "Base64",
    category: "Development",
    description: "Base64 encoded data",
    pattern: String.raw`^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$`,
  },
];

const categories = ["All", ...new Set(patterns.map((item) => item.category))];

export default function RegexPatternsView() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [copied, setCopied] = useState("");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return patterns.filter((item) => {
      const matchesCategory = category === "All" || item.category === category;
      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.pattern.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });
  }, [search, category]);

  const copy = async (item: Pattern) => {
    await navigator.clipboard.writeText(`/${item.pattern}/${item.flags ?? ""}`);
    setCopied(item.name);
    setTimeout(() => setCopied(""), 1200);
  };

  return (
    <div className="addon-tool">
      <div className="tool-heading">
        <div>
          <h2>Regex library</h2>
          <p>Reusable regular expressions for common tasks.</p>
        </div>
        <span className="tool-muted">{patterns.length} patterns</span>
      </div>

      <div className="regex-toolbar">
        <input
          className="tool-input"
          style={{ flex: 1 }}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search patterns..."
        />
        <select
          className="tool-select"
          style={{ width: 145 }}
          value={category}
          onChange={(event) => setCategory(event.target.value)}
        >
          {categories.map((item) => (
            <option key={item}>{item}</option>
          ))}
        </select>
      </div>

      <div className="regex-grid">
        {filtered.map((item) => (
          <article className="regex-card" key={item.name}>
            <div className="regex-card-top">
              <strong>{item.name}</strong>
              <button className="tool-button" onClick={() => void copy(item)}>
                {copied === item.name ? "Copied" : "Copy"}
              </button>
            </div>
            <p>{item.description}</p>
            <code
              title={item.pattern}
            >{`/${item.pattern}/${item.flags ?? ""}`}</code>
          </article>
        ))}
        {!filtered.length && (
          <div className="empty-state" style={{ gridColumn: "1 / -1" }}>
            No patterns match your search.
          </div>
        )}
      </div>
    </div>
  );
}
