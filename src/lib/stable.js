/** JSON with object keys sorted, so a row compares equal however Postgres (jsonb) or the app ordered its keys. */
export function stable(v) {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v).sort().filter(k => v[k] !== undefined).map(k => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
  }
  return v === undefined ? 'null' : JSON.stringify(v);
}
