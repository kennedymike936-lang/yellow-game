# 一键训练器 / One-click Trainer

适用于《和存在感薄弱的妹妹一起的简单生活》（存在感薄い妹との簡単生活）的 RPG Maker MV / NW.js 版本，测试版本约为 `1.0.9REV.6`。

This trainer is made for the RPG Maker MV / NW.js edition of *Simple Life with a Sister Who Has a Weak Presence* (存在感薄い妹との簡単生活), tested around version `1.0.9REV.6`.

## 中文安装说明

1. 完整解压本 ZIP，不要直接在压缩软件里运行。
2. 双击 `install_trainer.cmd`。
3. 安装器会自动检查：
   - 正在运行的 `Game.exe` / `nw.exe`；
   - 桌面、开始菜单及固定快捷方式；
   - 所有固定磁盘中的常见游戏目录和 `RJ01175290` 文件夹。
4. 找到游戏后，脚本会自动备份 `www\js\plugins.js`，复制 `KNG_SimpleCheatPanel.js`，并在 `plugins.js` 中启用插件。
5. 显示 `Installed successfully` 后即可进入游戏。

如果没找到：先启动游戏再运行脚本，或者把游戏文件夹直接拖到 `install_trainer.cmd` 上。有效目录必须包含 `Game.exe` 和 `www\js\plugins.js`。

## English installation guide

1. Fully extract this ZIP. Do not run the installer from inside an archive manager.
2. Double-click `install_trainer.cmd`.
3. The installer automatically checks:
   - a running `Game.exe` / `nw.exe` process;
   - Desktop, Start Menu, and pinned shortcuts;
   - common game locations and folders named `RJ01175290` on every fixed drive.
4. After locating the game, it backs up `www\js\plugins.js`, copies `KNG_SimpleCheatPanel.js`, and enables the plugin in `plugins.js`.
5. Launch the game after `Installed successfully` appears.

If detection fails, start the game and rerun the installer, or drag the game folder onto `install_trainer.cmd`. If multiple matching game folders are found, the installer stops instead of choosing one blindly. A valid folder contains `Game.exe` and `www\js\plugins.js`.

## 这不是 DLL 注入 / This is not DLL injection

这里的“注入”只是修改本地 RPG Maker 插件配置，不会向运行中的进程写入 DLL。
“Injection” here only means installing and enabling a local RPG Maker plugin. It does not write a DLL into a running process.

高级用户可以设置 `YELLOW_GAME_DIR` 环境变量，直接指定游戏目录。
Advanced users can set the `YELLOW_GAME_DIR` environment variable to the game folder.

## 备份与卸载 / Backup and uninstall

备份目录 / Backup folder:

`www\js\Backup_by_trainer_installer`

双击 `uninstall_trainer.cmd` 即可卸载。游戏更新后如果出现异常，请卸载并重新安装。
Double-click `uninstall_trainer.cmd` to remove the trainer. If a game update causes problems, uninstall and reinstall it.

## 快捷键 / Hotkeys

- `F1` / `Insert`: 显示或隐藏面板 / Show or hide the panel
- `F2` / `Numpad1`: 走路速度 +2 / Walk speed +2
- `F3` / `Numpad2`: 走路速度 +4 / Walk speed +4
- `F4` / `Numpad3`: 一击必杀 / One-hit kill
- `F5` / `Numpad4`: 攻击、魔攻 x2 / ATK and MAT x2
- `F6` / `Numpad5`: 装备无耐久损失 / No equipped-item durability loss
- `F7` / `Numpad6`: 无限生命 / Infinite HP
- `F8` / `Numpad7`: 保留至少 1 HP / Keep at least 1 HP
- `F9` / `Numpad8`: 无限 MP / TP / Infinite MP and TP
- `F10` / `Numpad9`: 增加 999999 金钱 / Add 999999 gold
- `F11`: 防掉坑 / Prevent pit falls
- `F12` / `Numpad0`: 推荐轻松模式 / Recommended easy mode

所有开关在每次重新打开游戏时默认关闭。
All toggles start OFF whenever the game is reopened.

有问题请联系 / Contact: `哔哩哔哩的逻辑の沙漏`
