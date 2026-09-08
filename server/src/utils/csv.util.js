// ponytail: naive comma-split parser — no quoted-field/embedded-comma support.
// Fine for numeric/date price data; swap for `csv-parse` if source files get messier.
function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim().length > 0);
  if (lines.length === 0) return [];

  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const values = line.split(',').map((v) => v.trim());
    return headers.reduce((row, header, i) => {
      row[header] = values[i];
      return row;
    }, {});
  });
}

module.exports = { parseCsv };
