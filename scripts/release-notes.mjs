#!/usr/bin/env node
/** Prints CHANGELOG.md's section for a version, for the GitHub Release body. */
import {readFile} from 'node:fs/promises';

export function releaseNotes(changelog, version) {
  const lines = changelog.split('\n');
  const start = lines.findIndex(line =>
    new RegExp(`^## \\[?v?${version.replaceAll('.', '\\.')}\\]?(\\s|$)`).test(
      line,
    ),
  );
  if (start === -1) {
    return null;
  }
  const end = lines.findIndex(
    (line, index) => index > start && line.startsWith('## '),
  );
  return lines
    .slice(start + 1, end === -1 ? undefined : end)
    .join('\n')
    .trim();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const version = process.argv[2];
  const notes = releaseNotes(await readFile('CHANGELOG.md', 'utf8'), version);
  if (!notes) {
    console.error(`CHANGELOG.md has no section for ${version}.`);
    process.exit(1);
  }
  const install = `https://github.com/reclaimprotocol/reclaim-design/releases/download/v${version}/reclaimprotocol-design-${version}.tgz`;
  console.log(
    `${notes}\n\n### Install\n\n\`\`\`sh\nnpm install ${install}\n\`\`\``,
  );
}
