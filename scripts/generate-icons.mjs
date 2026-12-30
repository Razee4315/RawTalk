import { $ } from 'bun';
import { copyFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';

// Let the same Tauri CLI that packages RawTalk create the ICO and ICNS
// containers. Keep the mobile-only sets in the ignored build directory.
const icons = 'src-tauri/icons';
const output = 'src-tauri/target/generated-icons';
await $`tauri icon src-tauri/icons/logo.svg --output ${output}`.quiet();
for (const item of await readdir(output, { withFileTypes: true })) {
  if (item.isFile() && /\.(png|icns|ico)$/.test(item.name)) {
    await copyFile(join(output, item.name), join(icons, item.name));
  }
}
