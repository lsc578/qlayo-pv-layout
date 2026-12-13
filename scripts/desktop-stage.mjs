import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const stage = new URL('.desktop-stage/', root);
const source = name => new URL(name, root);
const destination = name => new URL(name, stage);
const { name, version, description, license } = JSON.parse(await readFile(source('package.json'), 'utf8'));

await rm(stage, { recursive: true, force: true });
await mkdir(destination('electron/'), { recursive: true });
await cp(source('dist/'), destination('dist/'), { recursive: true });
for (const name of ['main.cjs', 'preload.cjs', 'qlayo.ico']) {
  await cp(source('electron/' + name), destination('electron/' + name));
}
await writeFile(destination('package.json'), JSON.stringify({
  name, version, description, license, author: 'qinzeiwang', main: 'electron/main.cjs',
}, null, 2));
