import { cp, mkdir, readdir, rm } from 'node:fs/promises';
// 把根目录的静态页面和资源复制到 dist/，用于部署；不发布依赖、配置、docs 和服务端代码。
const skip = new Set(['dist', 'node_modules', 'docs', 'scripts', 'server']);
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const entry of await readdir('.', { withFileTypes: true })) {
  if (entry.name.startsWith('.') || skip.has(entry.name)) continue;
  if (entry.isDirectory() || entry.name.endsWith('.html')) {
    await cp(entry.name, `dist/${entry.name}`, { recursive: true });
  }
}
console.log('静态部署文件已生成到 dist/，入口 index.html');
