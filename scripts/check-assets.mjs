#!/usr/bin/env node
/**
 * 资源体积守卫：拒绝新增 > 5MB 的已跟踪文件。
 *
 * 用法：
 *   node scripts/check-assets.mjs                 # 对比 origin/main..HEAD 的新增文件（CI 用）
 *   node scripts/check-assets.mjs --all           # 扫描当前 HEAD 全部文件（审计用，只报告不失败）
 *   node scripts/check-assets.mjs --max-mb 8      # 调整阈值
 *
 * 退出码：0 = 通过；1 = 有超过阈值的新增文件。
 */
import { execFileSync } from 'node:child_process';

const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i > -1 ? Number(argv[i + 1]) : d; };
const MAX_MB = opt('--max-mb', 5);
const LIMIT = MAX_MB * 1024 * 1024;
const ALL = argv.includes('--all');

const git = (args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
// 允许的例外（历史存量或明确需要入库的小素材目录）——只影响 --all 审计输出，不豁免新增检查
const EXEMPT = [/^projects\/\d+-[^/]+\/release-assets\//];

function lsTree(rev) {
  return git(['ls-tree', '-r', '-l', rev]).split('\n').filter(Boolean).map((line) => {
    const [meta, path] = line.split('\t');
    const size = Number(meta.split(' ')[3]);
    return { path, size };
  });
}

let files;
if (ALL) {
  files = lsTree('HEAD').filter((f) => f.size > LIMIT);
  console.log(`HEAD 中 > ${MAX_MB}MB 的已跟踪文件：${files.length} 个`);
  for (const f of files.sort((a, b) => b.size - a.size).slice(0, 40)) {
    console.log(`  ${(f.size / 1048576).toFixed(1)}MB  ${f.path}${EXEMPT.some((re) => re.test(f.path)) ? '  (release-assets 例外)' : ''}`);
  }
  process.exit(0);
} else {
  const base = argv.includes('--base') ? argv[argv.indexOf('--base') + 1] : 'origin/main';
  let changed;
  try { changed = git(['diff', '--name-only', '--diff-filter=A', `${base}...HEAD`]).split('\n').filter(Boolean); }
  catch { console.log(`（无法对比 ${base}，跳过）`); process.exit(0); }
  const tree = Object.fromEntries(lsTree('HEAD').map((f) => [f.path, f.size]));
  files = changed.map((p) => ({ path: p, size: tree[p] ?? 0 })).filter((f) => f.size > LIMIT);
}

if (!files.length) { console.log(`✅ 没有超过 ${MAX_MB}MB 的新增文件`); process.exit(0); }
console.error(`❌ ${files.length} 个新增文件超过 ${MAX_MB}MB：`);
for (const f of files) console.error(`  ${(f.size / 1048576).toFixed(1)}MB  ${f.path}`);
console.error(`\n处置建议：发布包挂 GitHub Release；创作母版走 LFS 或私有存储。规则见 docs/ASSET-POLICY.md`);
process.exit(1);
