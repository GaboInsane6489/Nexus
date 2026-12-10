export type SpreadsheetCellValue = string | number | null;

const UTF8_BOM = '\uFEFF';
const FORMULA_INJECTION_RE = /^[=+\-@\t\r]/;
const INVALID_XML_CONTROL_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
const INVALID_SHEET_NAME_RE = /[\\/?*\[\]:]/g;
const INVALID_FILENAME_RE = /[<>:"/\\|?*\u0000-\u001F]/g;

const textEncoder = new TextEncoder();

const CRC32_TABLE: Uint32Array = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let crc = i;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 1) !== 0 ? (0xedb88320 ^ (crc >>> 1)) >>> 0 : crc >>> 1;
    }
    table[i] = crc >>> 0;
  }
  return table;
})();

function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    const byte = bytes[i] ?? 0;
    const tableEntry = CRC32_TABLE[(crc ^ byte) & 0xff] ?? 0;
    crc = (tableEntry ^ (crc >>> 8)) >>> 0;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function neutralizeFormulaString(value: string): string {
  if (FORMULA_INJECTION_RE.test(value)) {
    return `'${value}`;
  }
  return value;
}

function formatCsvCell(value: SpreadsheetCellValue): string {
  if (value === null || value === undefined) {
    return '';
  }
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  const safe = neutralizeFormulaString(String(value));
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

function normalizeDownloadFilename(filename: string, extension: '.csv' | '.xlsx'): string {
  const cleaned = filename.trim().replace(INVALID_FILENAME_RE, '_') || 'export';
  const lower = cleaned.toLowerCase();
  return lower.endsWith(extension) ? cleaned : `${cleaned}${extension}`;
}

function triggerBrowserDownload(blob: Blob, filename: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return;
  }
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

/**
 * Construye una cadena CSV compatible con Microsoft Excel usando BOM UTF-8
 * y mitigación contra inyección de fórmulas en celdas de texto.
 */
export function buildCsvWithBom(
  headers: string[],
  rows: Array<Array<SpreadsheetCellValue>>,
): string {
  const lines: string[] = [];
  if (headers.length > 0) {
    lines.push(headers.map((header) => formatCsvCell(header)).join(','));
  }
  for (const row of rows) {
    lines.push(row.map((cell) => formatCsvCell(cell)).join(','));
  }
  return `${UTF8_BOM}${lines.join('\r\n')}`;
}

/**
 * Descarga un archivo CSV con codificación UTF-8 BOM para apertura limpia en Excel.
 */
export function downloadCsvWithBom(
  filename: string,
  headers: string[],
  rows: Array<Array<SpreadsheetCellValue>>,
): void {
  const csvContent = buildCsvWithBom(headers, rows);
  const normalizedName = normalizeDownloadFilename(filename, '.csv');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  triggerBrowserDownload(blob, normalizedName);
}

function escapeXml(value: string): string {
  return value
    .replace(INVALID_XML_CONTROL_RE, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeSheetName(sheetName: string): string {
  const cleaned = sheetName
    .replace(INVALID_SHEET_NAME_RE, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^'+|'+$/g, '');
  const truncated = cleaned.slice(0, 31).trim();
  return truncated || 'Registro';
}

function toColumnLetters(zeroBasedIndex: number): string {
  let index = zeroBasedIndex + 1;
  let letters = '';
  while (index > 0) {
    const remainder = (index - 1) % 26;
    letters = String.fromCharCode(65 + remainder) + letters;
    index = Math.floor((index - 1) / 26);
  }
  return letters;
}

function computeColumnWidths(
  headers: string[],
  rows: Array<Array<SpreadsheetCellValue>>,
): number[] {
  const colCount = Math.max(
    headers.length,
    ...rows.map((row) => row.length),
    0,
  );
  const widths: number[] = [];

  for (let colIdx = 0; colIdx < colCount; colIdx++) {
    const headerLen = (headers[colIdx] ?? '').length;
    let maxLen = headerLen;

    for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
      const cell = rows[rowIdx]?.[colIdx];
      if (cell === null || cell === undefined) {
        continue;
      }
      const len = String(cell).length;
      if (len > maxLen) {
        maxLen = len;
      }
    }

    const padded = Math.min(44, Math.max(11, maxLen + 4));
    widths.push(padded);
  }

  return widths;
}

function buildContentTypesXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">',
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>',
    '<Default Extension="xml" ContentType="application/xml"/>',
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>',
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>',
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>',
    '</Types>',
  ].join('');
}

function buildRootRelsXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>',
    '</Relationships>',
  ].join('');
}

function buildWorkbookXml(sheetName: string): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">',
    '<sheets>',
    `<sheet name="${escapeXml(sanitizeSheetName(sheetName))}" sheetId="1" r:id="rId1"/>`,
    '</sheets>',
    '</workbook>',
  ].join('');
}

function buildWorkbookRelsXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">',
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>',
    '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>',
    '</Relationships>',
  ].join('');
}

function buildStylesXml(): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    '<fonts count="2">',
    '<font><sz val="10"/><color rgb="FF090B0F"/><name val="Calibri"/><family val="2"/></font>',
    '<font><b/><sz val="10"/><color rgb="FFFFFFFF"/><name val="Calibri"/><family val="2"/></font>',
    '</fonts>',
    '<fills count="3">',
    '<fill><patternFill patternType="none"/></fill>',
    '<fill><patternFill patternType="gray125"/></fill>',
    '<fill><patternFill patternType="solid"><fgColor rgb="FF090B0F"/><bgColor indexed="64"/></patternFill></fill>',
    '</fills>',
    '<borders count="2">',
    '<border><left/><right/><top/><bottom/><diagonal/></border>',
    '<border><left style="thin"><color rgb="FFE2E7EF"/></left><right style="thin"><color rgb="FFE2E7EF"/></right><top style="thin"><color rgb="FFE2E7EF"/></top><bottom style="thin"><color rgb="FFE2E7EF"/></bottom><diagonal/></border>',
    '</borders>',
    '<cellStyleXfs count="1">',
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>',
    '</cellStyleXfs>',
    '<cellXfs count="4">',
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
    '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>',
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>',
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>',
    '</cellXfs>',
    '<cellStyles count="1">',
    '<cellStyle name="Normal" xfId="0" builtinId="0"/>',
    '</cellStyles>',
    '</styleSheet>',
  ].join('');
}

function buildWorksheetXml(
  headers: string[],
  rows: Array<Array<SpreadsheetCellValue>>,
  metadataRows: Array<Array<SpreadsheetCellValue>> = [],
): string {
  const widths = computeColumnWidths(headers, [...metadataRows, ...rows]);
  const totalCols = Math.max(widths.length, 1);
  const metaCount = metadataRows.length;
  const headerOffset = metaCount + (headers.length > 0 ? 1 : 0);
  const totalRows = Math.max(headerOffset + rows.length, 1);
  const lastColLetter = toColumnLetters(totalCols - 1);
  const dimensionRef = `A1:${lastColLetter}${totalRows}`;

  const colsXml =
    widths.length > 0
      ? `<cols>${widths
          .map(
            (width, idx) =>
              `<col min="${idx + 1}" max="${idx + 1}" width="${width}" customWidth="1"/>`,
          )
          .join('')}</cols>`
      : '';

  const rowChunks: string[] = [];

  for (let metaIdx = 0; metaIdx < metaCount; metaIdx++) {
    const excelRowNum = metaIdx + 1;
    const metaRow = metadataRows[metaIdx] ?? [];
    const metaCells = Array.from({ length: totalCols }, (_, colIdx) => {
      const ref = `${toColumnLetters(colIdx)}${excelRowNum}`;
      const value = metaRow[colIdx];
      if (value === null || value === undefined || value === '') {
        return `<c r="${ref}" s="2"/>`;
      }
      if (typeof value === 'number' && Number.isFinite(value)) {
        return `<c r="${ref}" s="3"><v>${value}</v></c>`;
      }
      const safe = escapeXml(neutralizeFormulaString(String(value)));
      return `<c r="${ref}" s="2" t="inlineStr"><is><t xml:space="preserve">${safe}</t></is></c>`;
    }).join('');
    rowChunks.push(`<row r="${excelRowNum}" ht="20" customHeight="1">${metaCells}</row>`);
  }

  if (headers.length > 0) {
    const headerRowNum = metaCount + 1;
    const headerCells = headers
      .map((header, colIdx) => {
        const ref = `${toColumnLetters(colIdx)}${headerRowNum}`;
        const escaped = escapeXml(header);
        return `<c r="${ref}" s="1" t="inlineStr"><is><t xml:space="preserve">${escaped}</t></is></c>`;
      })
      .join('');
    rowChunks.push(`<row r="${headerRowNum}" ht="26" customHeight="1">${headerCells}</row>`);
  }

  for (let rowIdx = 0; rowIdx < rows.length; rowIdx++) {
    const excelRowNum = headerOffset + 1 + rowIdx;
    const row = rows[rowIdx] ?? [];
    const cellsXml: string[] = [];

    for (let colIdx = 0; colIdx < totalCols; colIdx++) {
      const ref = `${toColumnLetters(colIdx)}${excelRowNum}`;
      const value = row[colIdx];

      if (typeof value === 'number' && Number.isFinite(value)) {
        cellsXml.push(`<c r="${ref}" s="3"><v>${value}</v></c>`);
      } else if (value === null || value === undefined || value === '') {
        cellsXml.push(`<c r="${ref}" s="2"/>`);
      } else {
        const safeString = neutralizeFormulaString(String(value));
        const escaped = escapeXml(safeString);
        cellsXml.push(
          `<c r="${ref}" s="2" t="inlineStr"><is><t xml:space="preserve">${escaped}</t></is></c>`,
        );
      }
    }

    rowChunks.push(
      `<row r="${excelRowNum}" ht="20" customHeight="1">${cellsXml.join('')}</row>`,
    );
  }

  const freezeY = Math.max(headerOffset, 1);
  const freezeTopCell = `A${freezeY + 1}`;

  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">',
    `<dimension ref="${dimensionRef}"/>`,
    '<sheetViews>',
    '<sheetView tabSelected="1" workbookViewId="0">',
    `<pane ySplit="${freezeY}" topLeftCell="${freezeTopCell}" activePane="bottomLeft" state="frozen"/>`,
    '</sheetView>',
    '</sheetViews>',
    '<sheetFormatPr defaultRowHeight="20"/>',
    colsXml,
    '<sheetData>',
    rowChunks.join(''),
    '</sheetData>',
    '</worksheet>',
  ].join('');
}

interface ZipEntryRecord {
  pathBytes: Uint8Array;
  data: Uint8Array;
  crc32: number;
  localHeaderOffset: number;
}

function encodeDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getFullYear());
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = date.getHours();
  const minutes = date.getMinutes();
  const seconds = Math.floor(date.getSeconds() / 2);

  const dosTime = ((hours & 0x1f) << 11) | ((minutes & 0x3f) << 5) | (seconds & 0x1f);
  const dosDate = (((year - 1980) & 0x7f) << 9) | ((month & 0x0f) << 5) | (day & 0x1f);
  return { dosTime, dosDate };
}

function buildZipArchive(files: Array<{ path: string; content: string }>): Uint8Array {
  const { dosTime, dosDate } = encodeDosDateTime(new Date());
  const encodedFiles = files.map((file) => {
    const pathBytes = textEncoder.encode(file.path);
    const data = textEncoder.encode(file.content);
    const crc32 = computeCrc32(data);
    return { pathBytes, data, crc32 };
  });

  let localTotalSize = 0;
  let centralDirSize = 0;

  for (const item of encodedFiles) {
    localTotalSize += 30 + item.pathBytes.length + item.data.length;
    centralDirSize += 46 + item.pathBytes.length;
  }

  const totalSize = localTotalSize + centralDirSize + 22;
  const output = new Uint8Array(totalSize);
  const view = new DataView(output.buffer);

  const records: ZipEntryRecord[] = [];
  let offset = 0;

  for (const item of encodedFiles) {
    const localHeaderOffset = offset;
    const nameLen = item.pathBytes.length;
    const dataLen = item.data.length;

    view.setUint32(offset, 0x04034b50, true);
    view.setUint16(offset + 4, 20, true);
    view.setUint16(offset + 6, 0x0800, true);
    view.setUint16(offset + 8, 0, true);
    view.setUint16(offset + 10, dosTime, true);
    view.setUint16(offset + 12, dosDate, true);
    view.setUint32(offset + 14, item.crc32, true);
    view.setUint32(offset + 18, dataLen, true);
    view.setUint32(offset + 22, dataLen, true);
    view.setUint16(offset + 26, nameLen, true);
    view.setUint16(offset + 28, 0, true);

    output.set(item.pathBytes, offset + 30);
    output.set(item.data, offset + 30 + nameLen);

    offset += 30 + nameLen + dataLen;
    records.push({
      pathBytes: item.pathBytes,
      data: item.data,
      crc32: item.crc32,
      localHeaderOffset,
    });
  }

  const centralDirOffset = offset;

  for (const rec of records) {
    const nameLen = rec.pathBytes.length;
    const dataLen = rec.data.length;

    view.setUint32(offset, 0x02014b50, true);
    view.setUint16(offset + 4, 20, true);
    view.setUint16(offset + 6, 20, true);
    view.setUint16(offset + 8, 0x0800, true);
    view.setUint16(offset + 10, 0, true);
    view.setUint16(offset + 12, dosTime, true);
    view.setUint16(offset + 14, dosDate, true);
    view.setUint32(offset + 16, rec.crc32, true);
    view.setUint32(offset + 20, dataLen, true);
    view.setUint32(offset + 24, dataLen, true);
    view.setUint16(offset + 28, nameLen, true);
    view.setUint16(offset + 30, 0, true);
    view.setUint16(offset + 32, 0, true);
    view.setUint16(offset + 34, 0, true);
    view.setUint16(offset + 36, 0, true);
    view.setUint32(offset + 38, 0, true);
    view.setUint32(offset + 42, rec.localHeaderOffset, true);

    output.set(rec.pathBytes, offset + 46);
    offset += 46 + nameLen;
  }

  view.setUint32(offset, 0x06054b50, true);
  view.setUint16(offset + 4, 0, true);
  view.setUint16(offset + 6, 0, true);
  view.setUint16(offset + 8, records.length, true);
  view.setUint16(offset + 10, records.length, true);
  view.setUint32(offset + 12, centralDirSize, true);
  view.setUint32(offset + 16, centralDirOffset, true);
  view.setUint16(offset + 20, 0, true);

  return output;
}

/**
 * Construye un libro OOXML (.xlsx) válido en memoria (Uint8Array) sin dependencias externas.
 * Isomórfico: ejecutable tanto en navegador como en Node.js.
 */
export function buildXlsxBytes(
  sheetName: string,
  headers: string[],
  rows: Array<Array<SpreadsheetCellValue>>,
  metadataRows: Array<Array<SpreadsheetCellValue>> = [],
): Uint8Array {
  return buildZipArchive([
    { path: '[Content_Types].xml', content: buildContentTypesXml() },
    { path: '_rels/.rels', content: buildRootRelsXml() },
    { path: 'xl/workbook.xml', content: buildWorkbookXml(sheetName) },
    { path: 'xl/_rels/workbook.xml.rels', content: buildWorkbookRelsXml() },
    { path: 'xl/styles.xml', content: buildStylesXml() },
    { path: 'xl/worksheets/sheet1.xml', content: buildWorksheetXml(headers, rows, metadataRows) },
  ]);
}

/**
 * Genera y descarga un libro Excel (.xlsx) nativo directamente en el navegador.
 */
export function downloadXlsxWorkbook(
  filename: string,
  sheetName: string,
  headers: string[],
  rows: Array<Array<SpreadsheetCellValue>>,
  metadataRows: Array<Array<SpreadsheetCellValue>> = [],
): void {
  const bytes = buildXlsxBytes(sheetName, headers, rows, metadataRows);
  const normalizedName = normalizeDownloadFilename(filename, '.xlsx');
  const bufferCopy = new Uint8Array(bytes.byteLength);
  bufferCopy.set(bytes);
  const blob = new Blob([bufferCopy.buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBrowserDownload(blob, normalizedName);
}
