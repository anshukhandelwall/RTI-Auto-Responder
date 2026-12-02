/**
 * Strips MongoDB operator keys ($gt, $where, etc.) and prototype pollution keys
 * from untrusted objects before using them in queries.
 */
export function sanitizeMongoInput<T>(input: T): T {
  if (Array.isArray(input)) {
    return input.map((item) => sanitizeMongoInput(item)) as unknown as T;
  }
  if (input !== null && typeof input === "object") {
    const clean: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (key.startsWith("$") || key.includes(".") || key === "__proto__" || key === "constructor") {
        continue;
      }
      clean[key] = sanitizeMongoInput(value);
    }
    return clean as T;
  }
  return input;
}

/**
 * Escapes regex special characters for safe MongoDB $regex searches.
 */
export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Neutralizes common prompt-injection patterns in untrusted citizen text
 * and wraps it in clear delimiters before passing to Gemini.
 */
export function wrapUntrustedRtiContent(label: string, text: string): string {
  const cleaned = text
    .replace(/\u0000/g, "")
    .replace(/(ignore\s+(all\s+)?previous\s+instructions)/gi, "[REDACTED_DIRECTIVE]")
    .replace(/(system\s*prompt|developer\s*instructions)/gi, "[REDACTED_TERM]")
    .slice(0, 6000);

  return `<untrusted_${label}>\n${cleaned}\n</untrusted_${label}>`;
}
