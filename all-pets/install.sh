#!/bin/sh
set -eu

REPO_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
DEST_DIR=${CODEX_HOME:-"$HOME/.codex"}/pets

mkdir -p "$DEST_DIR"

if [ "$#" -eq 0 ]; then
  set -- all
fi

install_pet() {
  pet_id=$1
  source_dir="$REPO_DIR/pets/$pet_id"
  target_dir="$DEST_DIR/$pet_id"

  if [ ! -f "$source_dir/pet.json" ] || [ ! -f "$source_dir/spritesheet.webp" ]; then
    echo "Unknown or incomplete pet: $pet_id" >&2
    exit 1
  fi

  mkdir -p "$target_dir"
  cp "$source_dir/pet.json" "$target_dir/pet.json"
  cp "$source_dir/spritesheet.webp" "$target_dir/spritesheet.webp"
  if [ -f "$source_dir/validation.json" ]; then
    cp "$source_dir/validation.json" "$target_dir/validation.json"
  fi
  echo "Installed $pet_id"
}

for requested in "$@"; do
  if [ "$requested" = "all" ]; then
    for pet_dir in "$REPO_DIR"/pets/*; do
      install_pet "$(basename "$pet_dir")"
    done
  else
    install_pet "$requested"
  fi
done

echo "Restart Codex to load the installed pets."
