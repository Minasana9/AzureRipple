# TWICE LOVELYS PETS

[中文版](README_zh.md)

Nine animated virtual pets for [Codex](https://openai.com/codex), inspired by the **TWICE x Sanrio "Lovelys"** collaboration.

## The Pets

![Preview](pets/preview.png)

| Pet | TWICE Member | Personality | Height | Weight |
|-----|--------------|-------------|--------|--------|
| NAVELY | Nayeon | Positive | 23 cm | 1.3 kg |
| JEONGVELY | Jeongyeon | Cool | 22 cm | 1.3 kg |
| MOVELY | Momo | Hardworking | 22 cm | 2.0 kg |
| SAVELY | Sana | Cute and innocent | 22 cm | 1.4 kg |
| JIVELY | Jihyo | Shy | 22 cm | 1.3 kg |
| MIVELY | Mina | Peaceful | 21 cm | 1.9 kg |
| DAVELY | Dahyun | Charismatic | 20 cm | 1.5 kg |
| CHAEVELY | Chaeyoung | Creative | 19 cm | 1.9 kg |
| TZUVELY | Tzuyu | Perfectionist | 19 cm | 1.1 kg |

## Installation

**[Download Latest Release](https://github.com/stanley-at-midnight/TWICE-LOVELYS-PETS/releases/latest)**

### Method 1 — Manual (macOS & Windows)

1. Download or clone this repository
2. Copy the pet folders you want from `pets/` to the Codex pets directory:

| System | Path |
|--------|------|
| macOS | `~/.codex/pets/` |
| Windows | `%USERPROFILE%\.codex\pets\` |

For example, to install NAVELY on macOS:

```
cp -r pets/navely ~/.codex/pets/
```

### Method 2 — macOS Terminal

```sh
git clone https://github.com/stanley-at-midnight/TWICE-LOVELYS-PETS.git
cd TWICE-LOVELYS-PETS
chmod +x install.sh
./install.sh all
```

To install specific pets only:

```sh
./install.sh navely jively movely
```

### Method 3 — Windows (Git Bash / WSL)

The install script also works on Windows via [Git Bash](https://gitforwindows.org/) or [WSL](https://learn.microsoft.com/en-us/windows/wsl/install):

```sh
git clone https://github.com/stanley-at-midnight/TWICE-LOVELYS-PETS.git
cd TWICE-LOVELYS-PETS
chmod +x install.sh
./install.sh all
```

Restart Codex after installation.

## Package Format

Each pet folder contains:

- `pet.json` — metadata and personality description
- `spritesheet.webp` — animation atlas (`1536 x 2288`, 8 columns)

## Made by

[@stanley-at-midnight](https://github.com/stanley-at-midnight)

## Disclaimer

The character designs are based on the official **TWICE x Sanrio "Lovelys"** collaboration. This project is a personal, non-commercial fan work and is not authorized by or affiliated with TWICE, JYP Entertainment, Sanrio, or OpenAI. No profit is being made.
