import {execFileSync} from 'node:child_process';
import {mkdir, readFile, rename, rm} from 'node:fs/promises';
import {resolve} from 'node:path';
import {setTimeout as wait} from 'node:timers/promises';
import {offlineManifest, manifestSource} from './prepare-pwa.mjs';

const sites = ['https://eleven.gicp.fun/', 'https://gicp.fun/s/gprquw/'];
const name = 'learning-island.zip';
const args = process.argv.slice(2);
if (args.length > 1 || (args.length && !['--dry-run', '--verify-only'].includes(args[0]))) {
  throw Error('用法：npm run deploy:hsk [-- --dry-run | -- --verify-only]');
}
const preview = args[0] === '--dry-run' || process.env.npm_config_dry_run === 'true';
const verifyOnly = args[0] === '--verify-only' || process.env.npm_config_verify_only === 'true';

function hosting(...args) {
  const result = execFileSync('npm', ['run', '--silent', 'hsk', '--', 'file-hosting', ...args, '--format', 'json'],
    {encoding:'utf8', stdio:['ignore', 'pipe', 'inherit']});
  // CLI 0.11.26 prints plain text for dry runs even in JSON mode.
  if (args.includes('--dry-run')) return console.log(result.trim());
  const response = JSON.parse(result);
  if (!response.success) throw Error(response.message || '花生壳命令失败');
  return response;
}

async function checkTarget() {
  const id = (await readFile('work/hsk-resource-id', 'utf8').catch(() => '')).trim();
  if (!/^\d+$/.test(id)) throw Error('请先按部署指南配置 work/hsk-resource-id');
  const {items} = hosting('list', '--name', name);
  if (!items.some(item => item.resourceId === id && item.resourceName === name && item.type === 'file_hosting')) {
    throw Error('当前账号没有匹配名称和 ID 的有效托管站点，已停止发布。');
  }
  console.log('花生壳更新目标', name, id);
  return id;
}

async function archive(revision) {
  const dir = 'outputs/hsk/' + revision;
  await mkdir(dir, {recursive:true});
  // Always start with a new archive so removed files cannot survive a rebuild.
  const temp = resolve(dir, process.pid + '.zip');
  const file = dir + '/' + name;
  try {
    execFileSync('zip', ['-q', '-X', '-r', temp, '.', '-x', '*/', '.DS_Store', '*/.DS_Store'], {cwd:'outputs/site'});
    await rename(temp, file);
  } finally {
    await rm(temp, {force:true});
  }
  return file;
}

async function verify(base) {
  for (const path of ['offline-manifest.js', '', 'app.js', 'sw.js', 'manifest.webmanifest']) {
    const url = base + path;
    const local = await readFile('outputs/site/' + (path || 'index.html'));
    for (let attempt = 1; ; attempt++) {
      try {
        const response = await fetch(url, {cache:'no-store', signal:AbortSignal.timeout(30000)});
        if (!response.ok) throw Error('HTTP ' + response.status);
        if (!local.equals(Buffer.from(await response.arrayBuffer()))) throw Error('线上与本地内容不同');
        break;
      } catch (error) {
        if (attempt === 3) throw Error(url + ' 核验失败，先用 --verify-only 复查。', {cause:error});
        await wait(3000 * attempt);
      }
    }
  }
  console.log('线上文件一致', base);
}

const id = verifyOnly ? null : await checkTarget();
if (!verifyOnly) {
  execFileSync('npm', ['run', 'package:site'], {stdio:'inherit'});
  execFileSync('npm', ['test'], {stdio:'inherit'});
}
const manifest = await offlineManifest();
if (await readFile('outputs/site/offline-manifest.js', 'utf8') !== manifestSource(manifest)) {
  throw Error('本地发布包与源码版本不一致，请先运行 npm run package:site');
}
if (!verifyOnly) {
  const file = await archive(manifest.revision);
  const result = hosting('update', file, '--resource-id', id, '--entry-file', 'index.html',
    ...(preview ? ['--dry-run'] : ['--yes']));
  if (preview) process.exit(0);
  if (result.mode !== 'update' || result.resourceId !== id) throw Error('更新回执异常，请核对花生壳控制台。');
  console.log('已更新', result.publicUrl, file);
}
await Promise.all(sites.map(verify));
console.log('已验证发布版本', manifest.revision);
