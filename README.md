# Yellow Game 小工具合集 / Game Tool Collection

两个游戏、两个独立工具。请按游戏名下载，别下错啦。

Two separate games, two separate tools. Download the package matching your game.

> **小白下载提示：不要点网页右上角的 `Code → Download ZIP`。请直接进入 [Releases 下载页](https://github.com/kennedymike936-lang/yellow-game/releases/latest)，在 Assets 中选择下面对应的 ZIP。**
>
> **Beginner tip: do not use `Code → Download ZIP`. Open the [latest release](https://github.com/kennedymike936-lang/yellow-game/releases/latest) and choose the correct ZIP under Assets.**

## 下载选择 / Which package should I download?

| 游戏 / Game | 工具类型 / Tool type | 下载文件 / Download |
| --- | --- | --- |
| 和存在感薄弱的妹妹一起的简单生活 / 存在感薄い妹との簡単生活 | 训练器 / RPG Maker plugin trainer | [`yellow-game-trainer.zip`](https://github.com/kennedymike936-lang/yellow-game/releases/latest/download/yellow-game-trainer.zip) |
| 隐居魔女的三十日 / 隠居魔女との30日間 | 第 21 号存档导入器 / save slot 21 importer | [`witch30-save21.zip`](https://github.com/kennedymike936-lang/yellow-game/releases/latest/download/witch30-save21.zip) |

每个 ZIP 都是独立工具，只下载自己游戏对应的那个即可。

Each ZIP is standalone. Download only the package for your game.

## 1. 和存在感薄弱的妹妹一起的简单生活

日本語：存在感薄い妹との簡単生活

### [点这里下载训练器 / Download trainer](https://github.com/kennedymike936-lang/yellow-game/releases/latest/download/yellow-game-trainer.zip)

文件名 / Filename: `yellow-game-trainer.zip`

这是 RPG Maker MV / NW.js 版训练器，适配版本约为 `1.0.9REV.6`。

1. 下载 `yellow-game-trainer.zip` 并完整解压。
2. 双击 `install_trainer.cmd`。
3. 安装器会自动检查运行中的游戏、快捷方式和所有固定磁盘，找到游戏后自动备份并安装插件。
4. 出现 `Installed successfully` 后进入游戏，按 `F1` 或 `Insert` 打开面板。

如果没找到游戏，先打开游戏再运行安装器，或把游戏文件夹拖到 `install_trainer.cmd` 上。

English: extract `yellow-game-trainer.zip`, then double-click `install_trainer.cmd`. The installer automatically finds the game, creates a backup, and enables the trainer. Press `F1` or `Insert` in game.

[查看训练器完整说明与源码 / Full trainer guide and source](./tools/yellow-game-trainer/)

## 2. 隐居魔女的三十日

日本語：隠居魔女との30日間

### [点这里下载第 21 号存档 / Download save slot 21](https://github.com/kennedymike936-lang/yellow-game/releases/latest/download/witch30-save21.zip)

文件名 / Filename: `witch30-save21.zip`

这是 `savedata21.json` 第 21 号存档的一键导入器。

1. 下载 `witch30-save21.zip` 并完整解压。
2. 双击 `install_savedata21.cmd`。
3. 出现 `Import success` 后进入游戏，检查第 21 个存档位。

脚本会自动定位存档目录；覆盖前会把原存档备份到 `Backup_by_save_injector`。

English: extract `witch30-save21.zip`, then double-click `install_savedata21.cmd`. The old slot-21 save is backed up before the replacement is copied.

[查看存档工具完整说明与源码 / Full save-tool guide and source](./tools/witch30-save21/)

## 仓库结构 / Repository layout

```text
tools/
├─ yellow-game-trainer/   妹妹游戏训练器 / trainer
└─ witch30-save21/        隐居魔女第 21 号存档 / save importer
```

每个工具都可以独立维护和打包。面向普通玩家的成品 ZIP 放在 GitHub Releases，不需要下载整个源码仓库。

Each tool is self-contained. Ready-to-use ZIP packages are published in GitHub Releases, so players do not need the complete source repository.

## 安全与恢复 / Safety and recovery

- 训练器安装前备份 `www\js\plugins.js`，并提供 `uninstall_trainer.cmd`。
- 存档导入器覆盖前备份原来的 `savedata21.json`。
- 这里的训练器“注入”只是安装 RPG Maker 插件，不是 DLL 进程注入。

- The trainer backs up `plugins.js` and includes an uninstaller.
- The save importer backs up the existing `savedata21.json`.
- Trainer “injection” means local RPG Maker plugin installation, not DLL process injection.

视频介绍 / Video: [哔哩哔哩](https://b23.tv/zNihPnT)
