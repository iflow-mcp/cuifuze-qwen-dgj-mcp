#!/usr/bin/env node
const path = require('path');
const fs = require('fs-extra');

async function main() {
  const projectRoot = path.resolve(__dirname, '..');
  const distDir = path.join(projectRoot, 'dist');

  const tasks = [
    // Copy config schema.json
    {
      src: path.join(projectRoot, 'src', 'config', 'schema.json'),
      dest: path.join(distDir, 'config', 'schema.json')
    },
    // Copy tool schemas directory
    {
      src: path.join(projectRoot, 'src', 'tools', 'schemas'),
      dest: path.join(distDir, 'tools', 'schemas')
    }
  ];

  for (const { src, dest } of tasks) {
    const stat = await fs.stat(src).catch(() => null);
    if (!stat) continue;
    await fs.ensureDir(path.dirname(dest));
    // If src is directory, copy recursively
    if (stat.isDirectory()) {
      await fs.copy(src, dest, { overwrite: true });
    } else {
      await fs.copyFile(src, dest);
    }
    console.log(`Copied ${src} -> ${dest}`);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
