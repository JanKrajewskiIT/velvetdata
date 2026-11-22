import { cellText, type CsvCell, downloadBlob, rowValue, toCsvText } from '@jankrajewskiit/ui/common';

const csvValue = (value: unknown): CsvCell =>
  typeof value === 'string' || typeof value === 'number' ? value : cellText(value);

export interface CsvColumn {
  key: string;
  header: string;
}

/** Spreadsheet-safe CSV: formula-like text is prefixed with an apostrophe; numeric values stay numeric. */
export const toCsv = (rows: object[], columns: CsvColumn[]): string =>
  toCsvText(
    rows.map((r) => columns.map((c) => csvValue(rowValue(r, c.key)))),
    columns.map((c) => c.header),
  );

/** Triggers a browser download of `text` as `fileName`. */
export const downloadCsv = (text: string, fileName: string): void => {
  downloadBlob(new Blob([text], { type: 'text/csv' }), fileName);
};
