import { parse } from "csv-parse/sync";

export class CsvValidationError extends Error {}

export function parseVocabularyCsv(content: string): Array<[string, string]> {
  let rows: unknown[][];

  try {
    rows = parse(content, {
      bom: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }) as unknown[][];
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid CSV data";
    throw new CsvValidationError(`Could not read CSV: ${message}`);
  }

  if (rows.length === 0) {
    throw new CsvValidationError("The CSV file does not contain any words.");
  }

  return rows.map((row, index) => {
    if (row.length !== 2) {
      throw new CsvValidationError(`Row ${index + 1} must contain exactly two columns.`);
    }

    const first = typeof row[0] === "string" ? row[0].trim() : "";
    const second = typeof row[1] === "string" ? row[1].trim() : "";
    if (!first || !second) {
      throw new CsvValidationError(`Both columns must have a word in row ${index + 1}.`);
    }

    return [first, second];
  });
}
