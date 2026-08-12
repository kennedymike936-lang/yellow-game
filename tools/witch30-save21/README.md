# 《隐居魔女的三十日》第 21 号存档导入器

日本語：隠居魔女との30日間

English: Witch 30 Days — save slot 21 importer

## 中文使用方法

1. 完整解压 `witch30-save21.zip`，不要在压缩软件里直接运行。
2. 双击 `install_savedata21.cmd`。
3. 看到 `Import success` 后进入游戏，检查第 21 个存档位。

脚本会自动定位：

`%USERPROFILE%\AppData\LocalLow\eroflashclub\witch30\Savedata`

如果原来已有 `savedata21.json`，会先备份到 `Backup_by_save_injector`，然后再导入新存档。

如果导入后游戏里没有显示，请先正常进入游戏、通过开场并手动保存一次，然后关闭游戏并重新运行安装器。

## English instructions

1. Fully extract `witch30-save21.zip`. Do not run it inside an archive manager.
2. Double-click `install_savedata21.cmd`.
3. After `Import success` appears, open the game and check save slot 21.

The script automatically locates `%USERPROFILE%\AppData\LocalLow\eroflashclub\witch30\Savedata`. If slot 21 already exists, it is backed up to `Backup_by_save_injector` before the replacement is copied.

If the save does not appear, start the game normally, pass the opening, create one manual save, close the game, and run the importer again.

## 文件 / Files

- `install_savedata21.cmd`: 双击入口 / double-click launcher
- `install_savedata21.ps1`: 导入和备份逻辑 / import and backup logic
- `savedata21.json`: 第 21 号存档 / save-slot data
- `README_使用说明.txt`: 中文纯文本说明 / Chinese plain-text guide
