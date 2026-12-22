import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Workers consumes the control files during deployment and never serves them.
const excluded = new Set(['sw.js', '_headers', '_redirects']);
const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter(
    (entry) =>
      entry.isFile() &&
      !excluded.has(entry.name) &&
      !entry.name.endsWith('.map'),
  )
  .map((entry) =>
    `${entry.parentPath}/${entry.name}`.replaceAll('\\', '/').slice(4),
  )
  .sort();
const code = readFileSync('scripts/worker.js', 'utf8');
const digest = createHash('sha256').update(code);
for (const file of files)
  digest.update(file).update(readFileSync(`dist${file}`));
const cache = `lumina-${digest.digest('hex').slice(0, 16)}`;
writeFileSync(
  'dist/sw.js',
  `const version="${cache}", files=${JSON.stringify(files)};\n${code}`,
);
