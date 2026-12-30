import { $ } from 'bun';
import { dirname, join } from 'node:path';
import { readdir, readFile, writeFile } from 'node:fs/promises';

// Build the Windows attribution file from the local, locked dependencies.
// Run after bun install --frozen-lockfile and cargo fetch --locked.
const metadata =
  await $`cargo metadata --locked --offline --format-version 1 --filter-platform x86_64-pc-windows-msvc --manifest-path src-tauri/Cargo.toml`.json();
const packages = new Map(metadata.packages.map((p) => [p.id, p]));
const graph = new Map(metadata.resolve.nodes.map((n) => [n.id, n.deps]));
const root = metadata.resolve.root;
const runtime = new Set([root]);
for (const id of runtime) {
  for (const dep of graph.get(id)) {
    if (dep.dep_kinds.some((d) => d.kind === null)) runtime.add(dep.pkg);
  }
}
runtime.delete(root);

const blocks = new Map();
const index = [];
async function add(label, source, directory, files) {
  index.push(label + '\n' + source);
  for (const file of files.sort()) {
    const text = (await readFile(join(directory, file), 'utf8'))
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+$/gm, '')
      .trim();
    if (text.length === 0) continue;
    if (!blocks.has(text)) blocks.set(text, new Set());
    blocks.get(text).add(label);
  }
}

for (const name of [
  '@fontsource-variable/geist',
  '@fontsource-variable/jetbrains-mono',
  '@tauri-apps/api',
  '@phosphor-icons/react',
  'react',
  'react-dom',
  'scheduler',
]) {
  const directory = join('node_modules', name);
  const pkg = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));
  await add(
    `${name} ${pkg.version} (${pkg.license})`,
    `https://www.npmjs.com/package/${name}/v/${pkg.version}`,
    directory,
    name === '@tauri-apps/api' ? ['LICENSE-MIT'] : ['LICENSE'],
  );
}

for (const id of [...runtime].sort()) {
  const pkg = packages.get(id);
  const directory = dirname(pkg.manifest_path);
  const files = (await readdir(directory, { withFileTypes: true }))
    .filter((e) => e.isFile() && /^(licen[cs]e|notice|copyright|copying)/i.test(e.name))
    .map((e) => e.name);
  await add(
    `${pkg.name} ${pkg.version} (${pkg.license})`,
    `https://crates.io/crates/${pkg.name}/${pkg.version}` +
      (pkg.repository ? '  ' + pkg.repository : ''),
    directory,
    files,
  );
}

const attribution = [
  'RawTalk for Windows — third-party components',
  'Source packages and declared licenses follow. The notices below reproduce license files distributed with the dependencies. Identical texts are grouped. Some crates provide their license in the source repository linked in the index.',
  ...index.sort(),
  ...[...blocks.entries()].map(
    ([text, names]) => '---\n' + [...names].sort().join('\n') + '\n\n' + text,
  ),
];
await writeFile('THIRD_PARTY_NOTICES.txt', attribution.join('\n\n') + '\n');
console.log(`Included ${index.length} components and ${blocks.size} distinct notice texts.`);
