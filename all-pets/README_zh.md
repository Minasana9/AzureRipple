# TWICE LOVELYS PETS

[English](README.md)

九只动态虚拟宠物，适用于 [Codex](https://openai.com/codex)，灵感源自 **TWICE x 三丽鸥 "Lovelys"** 联名系列。

## 宠物一览

![Preview](pets/preview.png)

| 宠物 | 对应成员 | 性格 | 身高 | 体重 |
|------|----------|------|------|------|
| NAVELY | Nayeon | 积极开朗 | 23 cm | 1.3 kg |
| JEONGVELY | Jeongyeon | 酷 | 22 cm | 1.3 kg |
| MOVELY | Momo | 努力家 | 22 cm | 2.0 kg |
| SAVELY | Sana | 可爱天真 | 22 cm | 1.4 kg |
| JIVELY | Jihyo | 羞涩 | 22 cm | 1.3 kg |
| MIVELY | Mina | 平和 | 21 cm | 1.9 kg |
| DAVELY | Dahyun | 有魅力 | 20 cm | 1.5 kg |
| CHAEVELY | Chaeyoung | 有创意 | 19 cm | 1.9 kg |
| TZUVELY | Tzuyu | 完美主义者 | 19 cm | 1.1 kg |

## 安装方式

**[下载最新版本](https://github.com/stanley-at-midnight/TWICE-LOVELYS-PETS/releases/latest)**

### 方式一 — 手动安装（macOS & Windows）

1. 下载或克隆本仓库
2. 将需要的宠物文件夹从 `pets/` 复制到 Codex 的宠物目录：

| 系统 | 路径 |
|------|------|
| macOS | `~/.codex/pets/` |
| Windows | `%USERPROFILE%\.codex\pets\` |

macOS 示例：

```
cp -r pets/navely ~/.codex/pets/
```

### 方式二 — macOS 终端

```sh
git clone https://github.com/stanley-at-midnight/TWICE-LOVELYS-PETS.git
cd TWICE-LOVELYS-PETS
chmod +x install.sh
./install.sh all
```

只安装指定宠物：

```sh
./install.sh navely jively movely
```

### 方式三 — Windows（Git Bash / WSL）

安装脚本也可在 Windows 上通过 [Git Bash](https://gitforwindows.org/) 或 [WSL](https://learn.microsoft.com/en-us/windows/wsl/install) 运行：

```sh
git clone https://github.com/stanley-at-midnight/TWICE-LOVELYS-PETS.git
cd TWICE-LOVELYS-PETS
chmod +x install.sh
./install.sh all
```

安装完成后重启 Codex 即可。

## 包格式

每只宠物文件夹包含：

- `pet.json` — 元数据和性格描述
- `spritesheet.webp` — 动画图集（`1536 x 2288`，8 列）

## 制作者

[@stanley-at-midnight](https://github.com/stanley-at-midnight)

## 声明

角色设计基于官方 **TWICE x 三丽鸥 "Lovelys"** 联名系列。本项目为个人非商业粉丝作品，未经 TWICE、JYP Entertainment、三丽鸥或 OpenAI 授权或认可，不存在任何盈利行为。
