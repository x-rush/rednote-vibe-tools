# 资源与仓库体积策略

> 本仓库是**内容型仓库**（20+ 小项目 + 发布素材），已跟踪体积约 823MB、4595 个文件，其中 >1MB 的 204 个。
> 目的：**不再继续膨胀**，并把可清理的部分逐步移出（不在本 PR 里重写历史）。

## 1. 当前审计（2026-12-10，`git ls-tree` 统计）

| 类别 | 文件数 | 体积 | 处置 |
|---|---|---|---|
| `.browser-profile/`（浏览器 profile / 缓存） | 177 | 11.6 MB | **误提交**：`.gitignore` 已封死后续提交；存量取消跟踪建议与历史重写一并做（§3） |
| 其它缓存（`Cache_Data`、`__pycache__` 等） | 7 | 5.8 MB | 同上 |
| 本机截图 `localhost_*` / `iPhone 15…` | 30 | 47.1 MB | 本地验证截图，与发布无关 → gitignore 封死新增，存量同上 |
| `creator-assets/**/*.mp4` | 2 | 29 MB | 创作母版：移 Release 资产或 LFS（待决定） |
| `**/release-assets/*.zip`、`*.png` | 若干 | ~70 MB | 发布包：更适合挂 Release |
| `assets/audio/source/*.mp3` | 2 | 16 MB | 音源母版：LFS |

## 2. 规则（从本 PR 起生效）

1. **新增单个文件 > 5MB 一律拒绝**：`node scripts/check-assets.mjs` 会在 CI 里失败并打印文件与体积。
2. 发布素材放 `projects/<id>/release-assets/`，**单文件 ≤ 5MB**；更大的包挂到 GitHub Release。
3. 创作母版（音频源、视频底片）放 LFS 或私有存储，**不进主分支**。
4. 浏览器 profile / 缓存 / 本机截图已在 `.gitignore` 里封死**新增**；已入库的存量不会因加 gitignore 自动消失。

## 3. 存量体积怎么降（需要一次性决策，未在本 PR 执行）

体积已经进了历史，**删文件不会减小 clone 体积**，必须重写历史：

```bash
# 方案 A（推荐，先备份 + 通知协作者）：把大文件迁到 LFS 并改写历史
git lfs install
git lfs migrate import --include="projects/**/*.mp4,projects/**/*.mp3,**/release-assets/*.zip" --everything
# 方案 B：直接从历史里剔除误提交的缓存（更快、更彻底）
git filter-repo --path-glob '**/.browser-profile/**' --path-glob '**/Cache_Data/**' \
  --path-glob '**/localhost_*' --path-glob '**/CleanShot*' --invert-paths
git push --force-with-lease
```

两种都会改写哈希：需要所有 clone 重新拉取，且 GitHub 上的旧 commit 仍可访问一段时间（可联系支持清理）。

## 4. 为什么先做"止血"而不是直接重写

- 重写历史是**不可逆操作**，需要仓库所有者明确授权 + 协作者同步；
- 本 PR 只做**增量防护 + 文档化**，风险为零；
- 存量清理可以单独执行，届时用同一份 `scripts/check-assets.mjs` 校验结果。

## 5. 校验方式

```bash
node scripts/check-assets.mjs            # 对比 origin/main..HEAD 的新增文件（默认 5MB 阈值）
node scripts/check-assets.mjs --all      # 审计 HEAD 全部大文件（只报告）
```

> 说明：本仓库当前 token 无 `workflow` scope，CI 工作流文件**未能**通过 API 创建；如需自动拦截，
> 用 `workflow` scope 重新授权后把上面的检查加进 `.github/workflows/`，或先用本地 git hook 拦截。
