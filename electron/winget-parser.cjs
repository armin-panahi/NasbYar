function stripAnsi(value) {
  return value.replace(/\u001b\[[0-?]*[ -/]*[@-~]/g, '').replace(/\r/g, '');
}

function parseWingetTable(raw) {
  const lines = stripAnsi(raw).split('\n');
  let headerIndex = -1;
  let separatorIndex = -1;

  for (let index = 0; index < lines.length - 1; index += 1) {
    const line = lines[index];
    const next = lines[index + 1];
    const looksLikeTableHeader = /\bName\b/i.test(line) && /\bId\b/i.test(line);
    const looksLikeLocalizedHeader = line.trim().split(/\s{2,}/).filter(Boolean).length >= 2;
    if ((looksLikeTableHeader || looksLikeLocalizedHeader) && /^[\s-]+$/.test(next) && next.includes('-')) {
      headerIndex = index;
      separatorIndex = index + 1;
      break;
    }
  }

  if (headerIndex < 0) return [];

  const header = lines[headerIndex];
  const headers = [...header.matchAll(/(?:^|\s{2,})(\S.*?)(?=\s{2,}|$)/g)];
  const starts = headers.map((match) => match.index + match[0].lastIndexOf(match[1]));
  const labels = headers.map((match) => match[1].trim().toLowerCase());
  if (starts.length < 2) return [];

  const rows = [];
  for (const line of lines.slice(separatorIndex + 1)) {
    if (!line.trim()) continue;
    if (/^\s*(\d+\s+upgrades? available|no installed package|no package found|no applicable upgrade)/i.test(line)) continue;
    const values = starts.map((start, index) => line.slice(start, starts[index + 1] ?? undefined).trim());
    const name = values[labels.indexOf('name')] || values[0];
    const id = values[labels.indexOf('id')] || values[1];
    if (!name || !id || id.startsWith('-')) continue;

    rows.push({
      name,
      id,
      version: values[labels.indexOf('version')] || values[2] || '',
      availableVersion: values[labels.indexOf('available')] || values[3] || '',
      source: values[labels.indexOf('source')] || values[4] || 'winget',
    });
  }
  return rows;
}

module.exports = { parseWingetTable, stripAnsi };
