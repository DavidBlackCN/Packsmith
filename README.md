# Packsmith

Packsmith 是一个 Minecraft 整合包开发模板，自带中文终端工作台。你可以在本地试用 Mod、调整配置、修改配方，再从游戏目录里挑选要发布的改动，预览差异后写入整合包。

同一个仓库可以维护多个 Minecraft 版本，分别管理依赖和配置，导出 Modrinth、CurseForge 整合包或服务端 ZIP。

## 构建第一个包

准备好 Git、Node.js 24、pnpm 10+ 和 Java 21。在 GitHub 上选择 **Use this template** 创建仓库并克隆到本地后，运行命令：

```sh
pnpm install --frozen-lockfile
pnpm menu
```

用方向键选择 **检查与构建 → 构建当前实例** 并确认。首次构建时，按提示下载并校验打包工具 Pakku。

模板附带一个 Minecraft 1.21.1 的 Fabric 示例，包含三份示例配置，未预装 Mod。构建完成后，打开终端提示的 `dist/fabric-1.21.1/build-*/` 目录，把 `.mrpack` 导入启动器即可。

## 开始制作自己的整合包

| 想做什么 | 从哪里开始 |
| --- | --- |
| [新建整合包、导入 MRPACK 或迁移到新版](docs/instances.md) | 管理工程 |
| [添加或更新 Mod、资源包、光影和数据包](docs/content.md) | 管理当前实例 |
| [导入已经测试过的 Mod](docs/intake.md) | 从实机采集 → 对照与应用 |
| [找到刚在游戏里改过的配置](docs/intake.md#查找和导入配置) | 管理当前实例 → 配置管理 |
| [让 AI 助手只保留指定配方或设置](docs/intake.md#只保留部分配方或设置) | 对照与应用 → 按功能提案选择 |
| [构建、下载预览包和发布](docs/release.md) | 检查与构建 · GitHub Actions |

常用操作也可以直接用命令完成，运行 `pnpm mp help` 查看用法。

[CLI 源码](https://github.com/DavidBlackCN/Packsmith-CLI) · [模板许可 CC0 1.0](LICENSE)
