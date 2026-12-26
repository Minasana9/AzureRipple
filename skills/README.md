# AzureRose Skills

AzureRose-specific Skill packages. Each Skill documents one global AzureRose pack type and is installable on its own.

Today there are two AzureRose Skills:

- [`azurerose-sound`](./azurerose-sound/SKILL.md) creates global 11-clip MP3 sound packs.
- [`azurerose-gen`](./azurerose-gen/SKILL.md) creates AzureRose pet packages by delegating generation to `$hatch-pet`, allowing its subagents, and installing the result.

Only `azurerose-gen` installs pet spritesheets and `pet.json`; it does so by requiring the upstream `$hatch-pet` Skill to generate and validate the source package first.

## Global Package Layout

```text
$HOME/.azurerose/
├── pets/
│   └── <pet-id>/
│       ├── pet.json
│       └── spritesheet.webp
├── sounds/
│   └── <sound-pack-id>/
│       ├── sound.json
│       ├── click.mp3
│       ├── surprised.mp3
│       ├── purr.mp3
│       ├── sigh.mp3
│       ├── wheee.mp3
│       ├── hmm.mp3
│       ├── tap.mp3
│       ├── peek.mp3
│       ├── wait.mp3
│       ├── yay.mp3
│       └── oof.mp3
```

Pack ids are kebab-case slugs derived from `displayName`. If a slug collides in its target global directory, append `-2`, `-3`, and continue until the destination is unique.

## The Skills

| Folder | `name` | `displayName` | Owns |
|---|---|---|---|
| [`azurerose-sound/`](./azurerose-sound/SKILL.md) | `azurerose-sound` | AzureRose Sound | `$HOME/.azurerose/sounds/<sound-pack-id>/`, `sound.json`, and the 11 required MP3 clips. |
| [`azurerose-gen/`](./azurerose-gen/SKILL.md) | `azurerose-gen` | AzureRose Gen | `$HOME/.azurerose/pets/<pet-id>/`, `pet.json`, and `spritesheet.webp` copied from a completed `$hatch-pet` package. |

## Single-Responsibility Policy

Each Skill folder is self-contained. No file inside a Skill folder may link to files outside its own folder. A pack author or runtime implementer only needs to read the Skill for the domain they are working on; installing either Skill in isolation must give complete documentation for that pack type.

Outbound references may be sibling-Skill references such as `$hatch-pet` or public URLs, but each such reference must document a public-URL fallback so consumers can install the dependency if it is not present locally.

The Skills here are documentation artifacts. They describe pack formats and runtime contracts, not executable application code.
