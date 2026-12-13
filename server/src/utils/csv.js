const { parse } = require('csv-parse/sync');

function parseCsvText(csvText) {
  return parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  });
}

function escapeCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers, rows) {
  const headLine = headers.map((h) => escapeCell(h.label || h.key)).join(',');
  const bodyLines = rows.map((row) =>
    headers.map((h) => escapeCell(typeof h.value === 'function' ? h.value(row) : row[h.key])).join(',')
  );
  return [headLine, ...bodyLines].join('\n');
}

module.exports = { parseCsvText, toCsv };
