# Yellow Game 工具合集 / Tool Collection

本仓库收录单机游戏的便利工具，并尽量提供可恢复的安装与卸载流程。
This repository contains convenience tools for single-player games, with backup and uninstall support whenever possible.

## 《和存在感薄弱的妹妹一起的简单生活》训练器

**日本語タイトル：** 存在感薄い妹との簡単生活

**适配版本 / Tested version:** RPG Maker MV / NW.js，约 `1.0.9REV.6`

**视频介绍 / Video:** [哔哩哔哩](https://b23.tv/zNihPnT)

[下载训练器 ZIP / Download trainer ZIP](./和存在感薄弱的妹妹一起的简单生活_存在感薄い妹との簡単生活_作弊器/和存在感薄弱的妹妹一起的简单生活存在感薄い妹との簡単生活作弊器-哔哩哔哩.zip)

### 中文使用方法

1. 下载并完整解压 ZIP，不要直接在压缩软件里运行。
2. 双击 `install_trainer.cmd`。
3. 安装器会自动检查正在运行的游戏、桌面与开始菜单快捷方式，并扫描所有固定磁盘中的作品目录 `RJ01175290`。
4. 找到目录后，安装器会自动备份 `www\js\plugins.js`、复制训练器插件并启用它。
5. 出现 `Installed successfully` 后即可启动游戏；按 `F1` 或 `Insert` 显示面板。

如果仍然找不到游戏：先启动游戏再运行安装器，或把游戏文件夹直接拖到 `install_trainer.cmd` 上。游戏目录必须包含 `Game.exe` 和 `www\js\plugins.js`。

### English instructions

1. Download and fully extract the ZIP. Do not run it from inside an archive manager.
2. Double-click `install_trainer.cmd`.
3. The installer checks the running game, Desktop and Start Menu shortcuts, then scans fixed drives for the product folder `RJ01175290`.
4. Once found, it backs up `www\js\plugins.js`, copies the trainer plugin, and enables it automatically.
5. After `Installed successfully` appears, launch the game and press `F1` or `Insert` to open the panel.

If detection fails, start the game and run the installer again, or drag the game folder onto `install_trainer.cmd`. A valid folder contains `Game.exe` and `www\js\plugins.js`.

### 自动寻找与“注入”原理 / How detection and installation work

这里的“注入”不是向运行中的进程写入 DLL。安装器只会在本地 RPG Maker 游戏目录中执行以下操作：

- 从正在运行的 `Game.exe` / `nw.exe` 反查目录；
- 查找名称匹配的桌面、开始菜单和固定快捷方式；
- 检查各磁盘常见游戏目录，并有限深度寻找 `RJ01175290`；
- 将 `KNG_SimpleCheatPanel.js` 复制到 `www\js\plugins`；
- 在 `plugins.js` 中加入并启用插件条目。

This is not DLL injection into a running process. The installer only locates the local RPG Maker game, copies `KNG_SimpleCheatPanel.js` into `www\js\plugins`, and adds an enabled entry to `plugins.js`.

高级用户也可以设置环境变量 `YELLOW_GAME_DIR`，让它直接指向游戏目录。
Advanced users may set `YELLOW_GAME_DIR` to the game folder.

### 备份与卸载 / Backup and uninstall

安装前会自动把原文件备份到：

`www\js\Backup_by_trainer_installer`

运行 `uninstall_trainer.cmd` 即可移除插件。游戏更新后如果功能异常，请先卸载再重新安装。
Run `uninstall_trainer.cmd` to remove the plugin. After a game update, uninstall and reinstall the trainer if needed.

### 主要按键 / Main hotkeys

- `F1` / `Insert`：显示或隐藏面板 / Show or hide the panel
- `F2`–`F11`：单项功能 / Individual features
- `F12` / `Numpad0`：推荐轻松模式 / Recommended easy mode
- 小键盘 `1`–`9`：对应快捷功能 / Matching feature shortcuts

所有功能在每次重新打开游戏时默认关闭。
All trainer toggles start OFF whenever the game is reopened.

---

## 《隐居魔女的三十日》savedata21 一键导入

**日本語タイトル：** 隠居魔女との30日間

### 中文

1. 下载并解压整个仓库或工具文件夹。
2. 双击 `install_savedata21.cmd`。
3. 脚本会定位 `%USERPROFILE%\AppData\LocalLow\eroflashclub\witch30\Savedata`。
4. 如果原来已有 `savedata21.json`，会先备份到 `Backup_by_save_injector`，再导入新存档。

### English

1. Download and extract the complete tool folder.
2. Double-click `install_savedata21.cmd`.
3. The script locates `%USERPROFILE%\AppData\LocalLow\eroflashclub\witch30\Savedata`.
4. An existing `savedata21.json` is backed up to `Backup_by_save_injector` before the new save is copied.

如果导入失败，请先进入游戏并手动保存一次，再重新运行脚本。
If importing fails, create one manual save in the game and run the script again.
