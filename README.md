# Packsmith

Packsmith 可以从 Minecraft 实机中采集 Mod、配置和脚本，也可以用 Pakku 构建正式整合包。附带的示例使用 Minecraft 1.21.1 和 Fabric Loader 0.16.14，包含三份配置，分别演示公共、客户端和服务端文件如何随包分发。

## 用模板构建第一份整合包

从 GitHub 的 **Use this template** 创建项目并克隆到本地。打开直接包含 `workspace.json`、`packs/` 和 `.github/` 的仓库根目录。准备 Node.js 24、pnpm 10.28.2、Java 21 和 Git，运行：

```sh
pnpm install --frozen-lockfile
pnpm bootstrap
pnpm build
```

模板只有一个实例，上面的命令会选中它。构建从 `packs/fabric-1.21.1/` 读取包源，自动检查锁文件与各侧覆盖资源。终端给出的 `dist/fabric-1.21.1/build-*/` 是本次结果，里面有可导入启动器的 `.mrpack`、给已装好对应游戏和 Loader 的服务器使用的 ZIP、构建报告和 `SHA256SUMS`。在 `packs/fabric-1.21.1/pakku.json` 里改成自己的包名和版本，即可开始维护。

模板从 `vendor/` 安装固定版本的 `@packsmith/cli`，无需全局安装或另行克隆工具源码。这个预览版还没有发布到 npm，请将压缩包、`package.json` 和 `pnpm-lock.yaml` 一起保留。可运行 `pnpm --silent mp --version` 查看实际安装的工具版本。

`pnpm bootstrap` 下载 Pakku 1.5.0 并验证 SHA-256，之后复用本地缓存。要指定 Java 可执行文件，可设置 `PACKSMITH_JAVA`。

## 本地维护工作台

安装依赖后，在仓库根目录运行 `pnpm menu`。想省去 pnpm 的启动提示，可用 `pnpm --silent menu`。运行 `pnpm mp help` 查看可供脚本和 CI 调用的命令。

在 Packsmith 里，**实机**指启动器实际运行 Minecraft 的游戏目录，**实例**指 `packs/` 下登记的一个整合包版本。一个工程可以维护多个实例。

首页显示工具版本、工程目录和当前实例。移动焦点即可查看本地状态，窄窗口把详情放到列表下方。首页只读取本地信息，不联网、不启动 Java，也不会重新扫描实机。

| 操作 | 按键 |
| --- | --- |
| 选择任务 | ↑、↓ 移动，Enter 选择。也可以输入编号再按 Enter。 |
| 切换实例 | 有多个实例时，在首页按 Tab。只影响本次会话。 |
| 筛选 | 直接输入文字即可实时筛选。要搜索数字或多选快捷键，先输入 `/`。输入 `/关键词` 后按 Enter 可保留筛选，再按编号或勾选。 |
| 多选 | 空格勾选当前项，`a` 全选当前结果，`i` 反选当前结果。也可输入多个编号，用逗号或空格分隔。 |
| 查看长路径 | 详情超出窗口时，按 PgUp、PgDn 上下查看。 |
| 返回与退出 | Esc 先清除筛选，再逐级返回。输入 `0` 并回车可离开列表。在首页返回即退出，Ctrl+C 可直接退出。 |

应用预览前，先看文件差异，再核对确认页的实例、目标路径、完整预览编号和变更数量。默认选“否”，直接回车即可放弃写入。`TERM=dumb` 下用编号加回车选择，多选也支持输入 `a` 或 `i` 后回车。

- 选**从实机采集**，粘贴启动器中打开的游戏目录。用 ↑ ↓ 选择是否采集存档数据包。采集成功后，每个实例都会记住自己的游戏目录和存档选择。下次可直接**重新采集**，也可**更换目录**或**清除记录**。清除只会忘记该实例的选择和比较依据，保留当前采集结果。
- **对照与应用**支持离线对照，也可以联网查询 Mod 来源。一次修改涉及多个 Mod、配方或脚本时，可以请助手整理成功能提案，再勾选要保留的功能。[按功能预览和应用](#把选中的功能写入实例)
- **检查与构建**可以检查或构建当前实例。多实例项目可以勾选几个一起运行，按 `a` 全选。各实例分别报告结果。想找之前导出的包，选**查看最近构建产物**即可看到本地文件路径。
- 先在 Git 或编辑器中暂存文件，再选**提交改动**打开[提交助手](#可选的提交助手)。
- **管理工程**可以切换、创建或登记实例，设置默认实例，从本地 `.mrpack` 导入，也可以[批量维护依赖](#批量维护依赖)或[从旧实例创建新版](#从旧实例创建新版)。
- **管理当前实例**可以[管理平台依赖](#管理平台依赖)，也可以[导入配置或查看已托管配置的变化](#配置管理)。

采集可独立运行。对照时会核对采集批次和实例。如果只是锁文件、配置或实例文件有变化，沿用本次采集重新对照即可。旧版审查记录缺少文件校验信息时也要重新对照一次。

在 CI、管道或重定向输出时，直接运行 `pnpm targets`、`pnpm check` 或所需的其他命令。这些命令只用参数接收输入。`pnpm menu` 需要交互式终端，在上述环境会提示用法并退出。终端支持颜色时，设置 `NO_COLOR=1` 可关闭着色。CI、重定向和 `TERM=dumb` 使用纯文本状态标记，例如 `[ok]` 和 `[fail]`。

## 从实机采集

使用 Node.js 24 和 pnpm 10.28.2，在模板根目录安装依赖。在启动器里打开**要采集的游戏目录**，把直接包含 `mods/`、`config/` 或 `kubejs/` 的那一层路径传给 `intake`。采集可离线运行，无需 Java、Pakku 或已选实例。

```powershell
pnpm install --frozen-lockfile
pnpm intake "D:\Minecraft\.minecraft\versions\我的整合包" --target fabric-1.21.1
```

上例对应把每个版本的 Mod 放在 `versions/<版本名>/mods/` 的隔离布局。[HMCL 目录示例](https://docs.hmcl.net/launcher/isolation.html)

如果 Mod 在 `Instances/Dev/.minecraft/mods/`，就传 `Instances/Dev/.minecraft`。如果多个版本共用外层 `.minecraft/mods/`，就传外层 `.minecraft`。传入外层目录时，Packsmith 只采集共享内容，跳过 `versions/` 里的各个版本目录。

省略 `--target` 时沿用工程的默认实例或唯一实例。多个实例且未设默认值时，仍可按路径采集，工具不会把路径记到任何实例上。用菜单时可先在首页按 Tab 选择实例。

### 阅读采集报告

在编辑器中用 Markdown 预览打开 `.intake/current/report.md`。采集时只做离线对照，尚未联网查询的 Mod 可以稍后用 `pnpm review` 核实来源。

- **首次采集时**，先看实机现状。选了实例后，还能核对已锁定的依赖和已托管的配置。更换游戏目录或存档范围后，会以这次采集为起点重新比较。
- **再次采集时**，先看本轮实机改了什么，再看哪些改动尚未进入实例。能确认是同一个 Mod 时，报告会标明版本变化、启用或禁用。实机未检出某个文件，可能是换了版本或只在服务端使用。核对后再决定是否移除。
- **想查具体文件时**，展开对应分类的明细。解压后的资源包和光影按整包汇总。报告只列当前实例已托管的配置，未托管配置可在[配置管理](#配置管理)中按需查看。

### 采集范围

| 游戏目录中的内容 | 采集结果 |
| --- | --- |
| `mods/` 下的 JAR，包括 `.jar.disabled`、`.jar.disable` | 静态读取 Fabric、Forge 和 NeoForge 的 Mod ID、版本和依赖声明。按文件名后缀标记禁用副本。缺少声明或损坏的 JAR 也保留路径和哈希。 |
| `config/`、`defaultconfigs/` | 记录路径和内容指纹等文件信息，按需读取原文件，不保存配置正文快照。 |
| `kubejs/`、`scripts/`、`datapacks/`、`resourcepacks/`、`shaderpacks/` | 记录候选。脚本、配方和包内元数据等受支持的 UTF-8 文本在 256 KiB 以内时复制到 `files/`。同内容共用一份快照。归档、图片和大型文件只记文件信息。资源包和光影 ZIP 还会计算 SHA-1 和 SHA-512，便于离线核对锁内文件。 |

要采集某个世界里的数据包，在同一命令末尾加 `--world "存档目录名"`，会额外读取 `saves/<存档目录名>/datapacks/`。扫描跳过启动器数据、日志、缓存、符号链接和已知凭据，也跳过以 `.old`、`.bak`、`.backup` 结尾的文件和目录，包括 `.jar.bak`。实机文件仅供静态读取。

脚本和 AI 助手可读取 `.intake/current/manifest.json` 中的路径、大小、修改时间和 SHA-256。同内容的不同路径分别保留，`duplicateOf` 指向首项。`sources.json` 在本机为各实例保留上次的目录、存档选择和文件索引。

**整个工程共用一批采集文件。新的采集成功后会替换上一批文件和各实例的审查、提案。** 需留档时请先复制 `.intake/current/`。取消或采集失败会保留上次结果。`.intake/` 由 Git 忽略。

若进程被强制结束并遗留 `.intake/.pending/`，先确认没有其他采集在运行。若 `current/` 缺失且 `.pending/previous/` 存在，将它改名移回 `current/`，再清理 `.pending/` 并重新运行采集。

## 从采集结果挑选要保留的功能

在同一仓库里运行 `pnpm review`。它将最近一次采集与选定实例的锁文件、公共覆盖、客户端覆盖和服务端覆盖逐项对照。只有一个实例时可省略参数。指定其他实例时，带上它在 `workspace.json` 中的 ID。

```powershell
pnpm review --target fabric-1.21.1
```

命中 Pakku 锁内哈希的 JAR 会标为已锁定。其余 JAR 按指纹批量查询 Modrinth。环境变量 `CURSEFORGE_API_KEY` 有值时也查询 CurseForge。平台只接收哈希或指纹。报告会区分精确发布文件、查无匹配和查询失败，并单列同一 Mod ID、同一版本却有不同 SHA-256 的文件。要只看本地证据，用 `pnpm review --offline`。[Modrinth 文件哈希查询](https://docs.modrinth.com/api/operations/versionsfromhashes/) · [CurseForge 指纹查询](https://docs.curseforge.com/rest-api/#get-fingerprints-matches-by-game-id)

打开 `.intake/current/targets/<id>/report.md` 查看所选实例的对照报告。脚本和助手可读取同目录的 `review.json`。要对照另一个实例，换一个 `--target` 再运行 `pnpm review` 即可。切换实例后，工具沿用同一批实机变化记录，按所选实例判断哪些配置已托管。各实例的审查和提案分别保存，无需再次采集。

联网审查后，如果有来源明确且兼容的 Mod，可在**对照与应用 → 从实机采纳依赖**里勾选新增或更新的项目。核对 Pakku 解析出的版本、连带依赖和差异，确认后写入并构建。来源冲突或无法验证的文件不会列入可勾选项。

要查看某个候选的文本和各侧正式版本，传入清单里的游戏相对路径。脚本优先读取采集时的快照。没有快照的配置需要原来的实机仍可访问，工具会核对内容哈希。

```powershell
pnpm review --file "kubejs/server_scripts/press.js" --target fabric-1.21.1
```

要在脚本里读取结果，用 `pnpm --silent review --file "<游戏相对路径>"` 获取 JSON。这会省去 pnpm 自身的脚本启动提示。

接着可以告诉 AI 助手（例如 Codex 或 DSH）**“保留这次测试的配方，先给我方案。”** 如果助手没有自动发现项目里的维护说明，可以让它先读下面的维护工作流。提案会列出配方用到的 Mod、实例已满足的依赖、脚本应放的位置和需要确认的问题。[维护工作流](.agents/skills/modpack-maintainer/SKILL.md)

## 配置管理

想让玩家沿用你调整过的 `config/jade/jade.json`，可以把它导入实例。以后采集就会检查这个文件的变化。其他 Mod 自动生成的默认配置可以留在实机。

Packsmith 按**游戏相对路径**判断配置是否已托管。例如，实例里的 `.pakku/client-overrides/config/jade/jade.json` 对应实机的 `config/jade/jade.json`。同名的 `defaultconfigs/jade/jade.json` 是另一个文件。手动放入实例分发目录的文件也会纳入对照，无需维护额外清单。仅在 `pakku.json` 里声明 `config/` 目录，并不会把实机的所有配置都列入报告。

在工作台选择**管理当前实例 → 配置管理**。没有采集记录时，可以查看实例已托管的配置和分发位置。要对照或导入，先采集实机。打开配置管理时，工具会复用有效审查，或用当前采集做离线对照。也可以从**对照与应用 → 按文件查看与采纳配置**进入。

| 入口 | 用法 |
| --- | --- |
| 已托管配置 | 查看实机与实例的逐行差异。一个文件分发到多个位置时，分别核对公共、客户端和服务端版本。选好要更新的位置后，回到列表顶部预览。实机未检出的文件单独列出。 |
| 导入配置 | 已知文件名或目录时，输入路径片段筛选未托管的文本配置。首次采集也可以使用。 |
| 近期变化的未托管配置 | 在游戏中改了设置但不知道它存在哪里时，再次采集同一目录和存档范围，查看自上次采集以来新增或内容有变化的文件。首次采集没有可比较的记录。 |

导入时用空格勾选一份或多份配置，按 Enter 为这批文件选择公共、客户端或服务端。不同范围的文件分批导入。核对差异、写入位置和实例后再确认，工具会写入并构建。

**导入预览会在本机保存整份配置。** 用户名缓存、设备指纹、玩家音量和特定世界的记录可能只适合留在本机。看到个人数据提示时，先核对文件内容，取消勾选不想共享的文件。

菜单支持 256 KiB 以内的 UTF-8 文本配置。查看或导入时请保持实机目录可访问。若采集后又修改了文件，请重新采集。未托管配置的历史指纹能告诉你哪个文件变了，无法还原上次的配置值。

只想保留某些设置时，可以告诉助手 **“我在游戏里改了 Jade 的显示设置。帮我找出相关配置，只保留工具提示的调整，先给我看差异。”** 助手可以用下面的功能提案合并你想保留的改动。

## 把选中的功能写入实例

告诉助手 **“只保留压板配方，地图设置先放着。”** 它会把功能清单记在 `.intake/current/targets/<id>/proposal.json`，然后只为所选功能生成差异。你也可以手写这份文件。例如，下面的提案将一份 KubeJS 配方放进公共覆盖目录。把 `<id>` 换成 `fabric-1.21.1`，`scanId` 换成当前 `manifest.json` 中的值，路径换成这次采集的实际文件。

```json
{
  "schema": 1,
  "scanId": "本次采集的 scanId",
  "target": "fabric-1.21.1",
  "features": [{
    "id": "plate",
    "title": "压板配方",
    "description": "增加用一个铁锭制作铁测重压力板的配方。",
    "evidence": ["press.js 的 ServerEvents.recipes 新增 minecraft:heavy_weighted_pressure_plate 配方。"],
    "alternatives": ["沿用原版配方，暂缓修改这个脚本。"],
    "operations": [{
      "type": "file",
      "path": "kubejs/server_scripts/press.js",
      "destination": ".pakku/overrides/kubejs/server_scripts/press.js",
      "side": "common"
    }]
  }]
}
```

`description`、`evidence` 和 `alternatives` 都可省略。工作台和命令行会展示说明、依据和备选方案，只有 `operations` 里的操作会执行。上例复制整个文件，如果同一脚本还有不需要的配方，请用下面的 `content` 写法。

先预览，想一起纳入多个功能时重复 `--feature`。工具把文件复制到实例的临时副本，在那里调用 Pakku 处理所选依赖。终端列出文件变更及连带依赖，完整差异在 `.work/prepared/<编号>/changes.diff`。

```powershell
pnpm preview --feature plate --target fabric-1.21.1
```

想调整范围时，可以直接说 **“只留铁压板，去掉金压板和调试配置，重新给我看差异。”** 助手会修改提案并生成新预览。所选功能的说明、依据、备选或操作有变化时，旧编号不能再写入。其他未选功能可以继续讨论。脚本和助手可用 `pnpm --silent preview … --json` 和 `pnpm --silent apply … --json` 读取结构化结果。

核对后，将完整的预览编号交给助手，或运行下面的命令。写入前会重新核对所选实机文件和正式文件。若实机改变，重新采集并审查。若是实例改变，重新对照并预览。写入完成后自动检查并构建所选实例，终端会给出产物目录。

```powershell
pnpm apply --prepared "刚才输出的完整预览编号" --target fabric-1.21.1
```

| 提案中的操作 | 要填写的内容 |
| --- | --- |
| 复制配置、脚本或资源 | `type: "file"`，`path` 为实机路径，`destination` 为实例内的相对源路径。分发侧别 `side` 取 `common`、`client` 或 `server`。二进制资源在确认分发许可后写 `redistributable: true`。 |
| 合并部分文本改动 | 同上，另填 `content`，值为批准后要写入的完整 UTF-8 文本，最多 256 KiB。预览会展示相对正式版本实际增删的行。 |
| 新增或更新平台 Mod | `type: "dependency"`，`action` 取 `add` 或 `update`。填写候选 JAR 的 `path` 和有精确匹配的 `platform`（`modrinth` 或 `curseforge`）。更新时用 `from` 指定原锁定项目的 `pakku_id`。 |
| 替换或移除依赖 | 对审查已关联的原项目用 `action: "replace"`，其余字段同更新。替换成另一独立项目时，在同一功能里写一条 `remove` 和一条 `add`。显式移除只需 `type: "dependency"`、`action: "remove"` 和 `from`。 |

写入时，仓库的 `.work/` 和 `packs/` 需要位于同一个支持硬链接的卷，例如 NTFS。实机可以放在其他卷。若发布进程被强制结束，先确认 `.work/publish/<target>.lock` 中的进程已退出，移走该锁文件后重跑同一条 `apply`。工具会根据相邻的 `<target>.journal/` 目录恢复写入。若只是构建失败，已批准的文件已写入，可直接用 `pnpm build --target <id>` 重试。

## 维护自己的包

每个 `packs/<id>/` 都是独立的 Pakku 工程。示例的 `pakku.json` 声明了包名、版本和公共 `config/`，`pakku-lock.json` 由 Pakku 维护。三个示例配置都可以替换成自己的文件。

| 放置位置（相对于实例） | 分发范围 |
| --- | --- |
| `config/`（已在示例中声明）或 `.pakku/overrides/` | 客户端与服务端 |
| `.pakku/client-overrides/` | 仅客户端 |
| `.pakku/server-overrides/` | 仅服务端 |

覆盖目录中的文件按游戏相对路径打包。例如 `.pakku/server-overrides/config/rules.toml` 会成为服务端包中的 `config/rules.toml`。需要随包分发的本地 JAR、资源包或光影也可放入相应侧别的覆盖目录。

例如，把有权分发的客户端 Mod 放在 `.pakku/client-overrides/mods/my-mod.jar`，材质包放在 `.pakku/client-overrides/resourcepacks/my-pack.zip`。将这些文件随工程提交。构建会按内容核对归档和分发侧别。它们不会参与平台自动更新，迁移时要重新核对兼容性。

## 管理平台依赖

在工作台按 `6` 进入**管理当前实例**。先核对顶部的实例 ID。查询 CurseForge 需要设置 `CURSEFORGE_API_KEY`。

- **添加依赖**接受项目名称、ID、slug 或项目主页链接。例如输入 `Lithium, Faithful 32x`，用逗号分隔项目。搜索结果会列出作者、平台和类型。按项目选择发布文件，菜单优先显示兼容的稳定版。Mod 同时匹配 Minecraft 和加载器，资源包与光影按 Minecraft 版本筛选。
- **检查更新**按发布时间查找较新的兼容稳定版。选“可更新”，按空格勾选部分项目，或按 `a` 全选当前列表。禁用更新的项目会跳过。使用 `FLEXVER` 比较文件名、日期不明或同时锁定两个平台的项目会列为“待核对”。查询失败和暂无适配会分别列出原因。
- **Mod、资源包、光影**按类型列出已锁定的项目。选择项目可以指定版本或移除。该类有多个项目时也可以批量移除。如果其他项目仍需要某项依赖，菜单会列出依赖关系。

Pakku 在临时副本解析勾选项。确认前可查看直接和连带变更、发布文件、分发侧别及完整差异。按 Esc 取消解析时，会等当前 Pakku 命令结束后清理副本。确认后只写入当前实例的 `pakku-lock.json`。需要导出时，在**检查与构建**里构建该实例。

### 用命令维护依赖

在工程根目录运行 `pnpm mp deps --help`。例如先对照已有依赖，查找 Lithium 的项目 ID，再查这个实例可以使用的发布文件。

```powershell
pnpm mp deps compare
pnpm mp deps search lithium
pnpm mp deps search gvQqBUqZ --target fabric-1.21.1
```

以下命令各自生成预览。默认平台为 Modrinth，查询或指定 CurseForge 项目时加 `--platform curseforge`。添加也接受 slug 和项目链接。更新和移除使用平台项目 ID。添加或更新一个项目时，可用 `--release` 指定 Modrinth 版本 ID 或 CurseForge 文件 ID。

```powershell
pnpm mp deps add --project lithium --target fabric-1.21.1
pnpm mp deps update --project gvQqBUqZ --target fabric-1.21.1
pnpm mp deps update --all --target fabric-1.21.1
pnpm mp deps remove --project gvQqBUqZ --target fabric-1.21.1
```

重复 `--project` 可选择多个项目，重复 `--target` 可选择多个实例。省略实例时，`compare` 对照全部实例，增删更新只针对默认或唯一实例。每个实例单独生成编号。核对 `.work/dependencies/<编号>/changes.diff` 后，运行 `pnpm mp deps apply --prepared <编号>` 写入对应实例的依赖锁。需要构建时另行运行 `pnpm build --target <id>`。

在脚本中使用 `pnpm --silent mp deps … --json`。按实例查看 `results` 中的状态、`issues` 和 `preview`。查询或解析失败时命令返回非零退出码，其他项目可能已有可用的预览。

## 维护多个实例

### 批量维护依赖

工程登记了至少两个实例时，进入**管理工程 → 多实例依赖**。先勾选要一起维护的实例，再选择操作。

| 操作 | 用法 |
| --- | --- |
| 对照依赖 | 按发布平台和项目 ID 对照。优先列出只在部分实例安装的项目，右侧显示各实例锁定的文件名和发布 ID。同名但 ID 不同的项目分别列出。 |
| 添加依赖 | 输入项目名称、链接或 ID，多个项目用逗号分隔。每个实例单独匹配兼容稳定版。 |
| 从其他实例添加 | 所选实例有缺项时显示。只为还没安装该项目的实例查找兼容版本。 |
| 检查更新 | 勾选要检查的项目，按 `a` 全选。只检查各实例已经安装的依赖，沿用各自的版本策略。 |
| 移除依赖 | 选择要移除的项目。其他项目仍需要它时，对应实例会列出原因。 |

例如，三个版本的建筑包都用了地图 Mod，其中一个版本换了另一个项目。打开**对照依赖**核对差异，更新原项目时会跳过只有替代项目的实例。若用**从其他实例添加**补齐缺项，请在预览中跳过有意保留替代项目的实例。

Pakku 会分别在副本中解析。先看各实例的直接和连带变更，再勾选要写入的实例。暂无适配、已固定或查询失败的项目会单列说明。确认后只更新获批实例的 `pakku-lock.json`，每个实例独立写入。如果其中一个失败，请按提示处理该实例，其他已经成功的改动会保留。需要导出时选**检查与构建 → 构建多个实例**。

### 从旧实例创建新版

只想先看迁移工作量时，运行下面的只读命令。它列出平台依赖、仓库文件来源、游戏路径、分发侧别及待适配项。加 `--offline` 可跳过平台查询，加 `--json` 可让助手读取包含文件哈希的清单。

```powershell
pnpm mp migration --from fabric-1.21.1 --mc 1.21.4 --loader fabric --loader-version 0.16.14
```

可以让助手按功能列出哪些项目已有适配版、哪些需要替代、哪些还要实测。确认要建新版时，在工作台完成以下操作。

1. 进入**管理工程 → 从旧实例创建新版**。有多个实例时，先选择旧实例。填写新实例 ID、Minecraft 版本、加载器和加载器版本。新实例沿用原包名称、整合包版本、发布平台和产物格式。
2. 查看**平台依赖**。工具按项目 ID 重新查询并勾选匹配新环境的稳定版。按空格调整选择。**待核对**会列出暂无适配、查询失败、已固定、多平台、需要手动处理的规则及未分发的文件。
3. 在**本地文件**中勾选确认要沿用的配置、脚本和资源。默认不勾选。选中的文件按原游戏路径写入新实例的 `.pakku/overrides/`、`.pakku/client-overrides/` 或 `.pakku/server-overrides/`。脚本和资源是否适配新版需要你判断。
4. 选**预览新实例**，核对 Pakku 从空锁解析出的实际依赖、连带依赖、文件和分发位置。确认后创建 `packs/<新实例 ID>/`，登记到 `workspace.json` 并切换到新版。取消或返回修改选择时不会创建新实例。

旧实例和工程的默认选择会保留。构建并用启动器验证新版后，如果决定结束旧版维护，选**管理工程 → 停止维护实例**。这会移除登记并保留旧目录。需要恢复时可以重新登记。

### 新建、导入与登记

在 `pnpm menu` 的第 5 项**管理工程** 里选择**从零新建实例**。例如，同时维护 Fabric 1.20.1 时，实例 ID 可以填 `fabric-1.20.1`，Minecraft 版本填 `1.20.1`，选择 Fabric，再填写你要用的 Loader 版本。选择分发格式并确认后，菜单会生成 `packs/fabric-1.20.1/pakku.json` 和 `pakku-lock.json`，更新 `workspace.json`，并切换到新实例。

创建可以离线完成。Minecraft 和 Loader 的版本号按输入原文保存，由你决定这组版本是否适用。新实例以 ID 为包名，整合包自身的起始版本为 `0.1.0`，可直接构建空包。以后要加入公共配置，可把文件放进 `.pakku/overrides/config/`。

如果 `packs/` 下已经有自己的 Pakku 工程，选择**登记已有实例**即可复用已有文件。**停止维护实例**会移除登记并保留实例目录，之后可以重新登记。团队成员要使用新实例时，把实例文件和 `workspace.json` 一起提交。

手头只有发布包时，选**从本地 MRPACK 导入**，输入文件路径和新实例 ID。菜单会在临时目录转换成 Modrinth 工程，并重新导出，核对 Minecraft、Loader、依赖文件的哈希、路径和分发侧别，以及覆盖文件的内容。包内列有平台下载项时需要联网。核对通过后再确认登记。若某个下载项没有可精确匹配的发布文件，或带有 Pakku 无法表达的可选侧别（`optional`），菜单会指出对应条目。

`workspace.json` 中的 `artifacts` 记录选择的产物。可用格式有 Modrinth 整合包（`modrinth`）、CurseForge 整合包（`curseforge`）和服务端 ZIP（`serverpack`）。登记后可在菜单中检查和构建，也可以在仓库根目录运行以下命令。

```sh
pnpm targets
pnpm build --target fabric-1.20.1
```

只有一个实例时会自动选中。多个实例共存时，首页按 Tab 可切换本次会话的实例。在**管理工程 → 设置默认实例**里保存或清除默认值会修改 `workspace.json` 的 `defaultTarget`，影响下次启动、未指定 `--target` 的本地命令以及共享这份文件的维护者。

示例模板运行 `pnpm --silent targets` 时，会列出可以构建的格式。窄终端或重定向到文件时也使用这个布局。

```text
PACKSMITH / TARGETS
fabric-1.21.1  （唯一实例，自动选中）
  实例目录：packs/fabric-1.21.1
  产物：modrinth, serverpack
```

## 可选的提交助手

可以照常用 `git commit` 或编辑器提交。想用 Gitmoji 和 Conventional Commits 时，把要提交的文件暂存好，再运行 `pnpm commit`。选一个类型，按需填写范围，写一句改动说明，确认后提交。

| 类型 | 什么时候用 | 提交示例 |
| --- | --- | --- |
| `feat` | 增减玩法内容或调整平衡 | `✨ feat(KubeJS): 保留 KubeJS 的压板配方` |
| `fix` | 修复已有内容的问题 | `🐛 fix(fabric-1.21.1): 修复服务端启动崩溃` |
| `chore` | 例行升级 Mod、调整包版本或维护工具 | `🔧 chore: 升级 Sodium 到 0.6.13` |
| `docs` | 修改安装说明、指南或更新日志 | `📝 docs: 补充服务端安装步骤` |

范围可以留空，也可以写配方、Mod 名或实例 ID。每个项目都可以在 [cz.config.cjs](cz.config.cjs) 调整菜单和表情。CI 按文件改动选择实例，发布仍由 Git 标签触发。

## 从 GitHub Actions 下载预览包

把整合包改动提交并推送到任意开发分支。在仓库的 **Actions → CI** 打开这次 push 对应的运行，在 **Artifacts** 下载 `preview-<实例 ID>`。解开下载的 ZIP 后，把里面的 `.mrpack` 导入启动器。附件还包含该实例声明的其他产物、`build-report.json` 和 `SHA256SUMS`，预览保留 14 天。

CI 按 Git 中的改动选择任务：

| 本次改动 | 会运行什么 |
| --- | --- |
| 一个实例的配置、锁文件、脚本或其他包源 | 构建这个实例。文件从一个实例移到另一个时，两边都构建。 |
| 工作区登记、工具包、工具链或依赖锁文件 | 在 Windows 和 Linux 上验证命令入口，在 Windows 检查各实例，在 Linux 为全部实例出包。 |
| 仅修改根目录说明 | CI 汇总结果，跳过出包。放在正式覆盖目录里的文档仍属于包源。 |

PR 会检查相对目标分支共同祖先的累计改动。首次推送分支，或在 **Actions → CI → Run workflow** 手动运行时，会验证全部实例。使用分支保护的仓库可以将 **Required checks** 设为必需检查。

含 CurseForge 项目的实例也会尝试构建。如果 Pakku 导出时需要访问受限 API，可在仓库的 Actions secrets 中配置 `CURSEFORGE_API_KEY`。默认分支或受保护分支的 push 和手动预览可以使用该密钥。PR 使用公开可用的数据，导出失败时可在构建日志中查看 Pakku 的报错。

## 创建发布草稿

只有一个实例时，将发布标签推送到 GitHub 即可生成草稿。例如下面两条命令使用当前提交和原样的标签 `A1.4`。

```sh
git tag A1.4
git push origin refs/tags/A1.4
```

你也可以用 `a1.4`、`nightly/2026-11-27` 或自己的其他 Git 标签。包版本取标签指向的提交中该实例的 `pakku.json`。例如包版本是 `0.1.0` 时，`A1.4` 的草稿会同时列出标签、包版本、实例和提交。工作流核对报告、附件哈希，以及 MRPACK 或 CurseForge 包内的版本。

多实例项目推送标签后，到 **Actions → Draft Release → Run workflow**，选择包含这份工作流的分支，在 `tag` 填已有标签原名，在 `target` 填该标签对应的实例 ID。即使本地设了默认实例，发布时也由你选包。手动运行入口需要默认分支上有这份工作流。[GitHub 手动运行工作流说明](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)

在 **Releases** 里核对草稿、填写更新说明，按需勾选预发布后手动公开。如果同一标签已有草稿或 Release，工作流会保留它。上传中断时可从该次 Actions 运行下载已校验的发布附件，核对已有草稿并补全。

## 验证本地改动

运行 `pnpm check` 检查工程、锁文件和覆盖映射。用 `pnpm build` 构建并核对归档，打开输出目录中的 `build-report.json` 查看详情。有多个实例时，可在工作台的**检查与构建**里一次勾选多个实例。工具自身的测试和临时工程验收在独立的 CLI 项目中运行。

模板使用 [CC0 1.0](LICENSE)。第三方 Mod 和素材按各自许可证分发。
