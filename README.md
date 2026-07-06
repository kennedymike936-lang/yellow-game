# 隠居魔女との30日間 / 隐居魔女的三十日 savedata21 一键导入

这是一个给游戏 `隠居魔女との30日間 / 隐居魔女的三十日` 的 `savedata21.json` 用的一键导入脚本。

## 使用方法

1. 下载并解压整个文件夹。
2. 双击 `install_savedata21.cmd`。
3. 看到 `Import success` 后打开游戏，到第 21 个存档位查看。

## 脚本会做什么

- 自动定位保存目录：
  `C:\Users\你的用户名\AppData\LocalLow\eroflashclub\witch30\Savedata`
- 如果原来已经有 `savedata21.json`，会先备份到：
  `Savedata\Backup_by_save_injector`
- 然后把本文件夹里的 `savedata21.json` 放进去。

## 如果导入失败

1. 先打开游戏。
2. 开始游戏，等开头剧情过去。
3. 在游戏里手动保存一次。
4. 关闭游戏或回到标题，再重新双击 `install_savedata21.cmd`。

如果还是不行，可以手动导入：

1. 按 `Win + R`。
2. 输入：
   `%USERPROFILE%\AppData\LocalLow\eroflashclub\witch30\Savedata`
3. 把本文件夹里的 `savedata21.json` 拖进去覆盖。

## 注意

- 这个包只替换第 21 个存档位。
- 覆盖前会自动备份原来的第 21 个存档。
- 不需要管理员权限。
- 魔力值可能不太够用，需要用 CE 修改继续改，后面再说吧。
- 本作还是值得玩的。
