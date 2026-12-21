/*
 * JSON text of the edited files. Saving keeps the style of the file that was read (indentation,
 * line ends, final line break), so a diff shows only what really changed.
 */

export interface JsonFormat {
  indent: string;
  eol: "\n" | "\r\n";
  finalNewline: boolean;
}

export const defaultJsonFormat: JsonFormat = {
  indent: "  ",
  eol: "\n",
  finalNewline: true,
};

/** the style of a JSON text */
export function detectJsonFormat(text: string): JsonFormat {
  const indented: RegExpMatchArray | null = text.match(/\n([ \t]+)\S/);
  return {
    indent: indented ? indented[1] : defaultJsonFormat.indent,
    eol: text.includes("\r\n") ? "\r\n" : "\n",
    finalNewline: text.length == 0 ? true : /\r?\n$/.test(text),
  };
}

/** a value as JSON text in the given style */
export function formatJson(
  value: unknown,
  format: JsonFormat = defaultJsonFormat,
): string {
  const text: string = JSON.stringify(value, null, format.indent);
  return (
    (format.eol == "\n" ? text : text.replace(/\n/g, "\r\n")) +
    (format.finalNewline ? format.eol : "")
  );
}

export type JsonCheck =
  | { ok: true; value: unknown }
  | { ok: false; message: string; line?: number; column?: number };

/** parses a JSON text; on errors names line and column */
export function checkJson(text: string): JsonCheck {
  // files written by Visual Studio may start with a byte order mark
  const clean: string = text.replace(/^\uFEFF/, "");
  try {
    return { ok: true, value: JSON.parse(clean) };
  } catch (e: any) {
    const message: string = String(e?.message ?? e);
    const lineColumn: RegExpMatchArray | null = message.match(
      /line (\d+) column (\d+)/,
    );
    const position: RegExpMatchArray | null = message.match(/position (\d+)/);
    let line: number | undefined;
    let column: number | undefined;
    if (lineColumn) {
      line = Number(lineColumn[1]);
      column = Number(lineColumn[2]);
    } else if (position) {
      const before: string[] = clean.slice(0, Number(position[1])).split("\n");
      line = before.length;
      column = before[before.length - 1].length + 1;
    } else if (/end of JSON input/i.test(message)) {
      const lines: string[] = clean.split("\n");
      line = lines.length;
      column = lines[lines.length - 1].length + 1;
    }
    return {
      ok: false,
      message: message
        .replace(/^JSON\.parse: /, "")
        .replace(/( in JSON)? at position \d+( \(line \d+ column \d+\))?/, "")
        .replace(/ at line \d+ column \d+ of the JSON data$/, "")
        .replace(/^Unexpected end of JSON input$/, "The text ends too early"),
      line,
      column,
    };
  }
}
