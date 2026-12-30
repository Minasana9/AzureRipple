import type { PetSummary } from "./appTypes";

export type PetSpecialActionId = "copy" | "paste" | "mute";

export type BuiltInLovelyPetSlug =
  | "navely"
  | "jeongvely"
  | "movely"
  | "savely"
  | "jively"
  | "mively"
  | "davely"
  | "chaevely"
  | "tzuvely";

export type PetActionAssetSpec = {
  /** Expected static filename under `src-tauri/assets/pets/<pet-slug>/` (also supports `.webp`). */
  copy: string;
  paste: string;
  mute: string;
};

/**
 * Static action image mapping reserved for all 9 built-in TWICE Lovely pets.
 *
 * Drop `copy.png` (or `.webp`), `paste.png` (or `.webp`), and `mute.png` (or `.webp`)
 * into `src-tauri/assets/pets/<slug>/` — the Rust backend (`pet_package::collect_pet_living_frames`)
 * automatically discovers them at runtime and exposes them via `pet.livingFrames`.
 * Until a file is added, the UI smoothly falls back to the pet's existing animated spritesheet
 * paired with CSS spring/breathing motion so nothing ever breaks or flickers.
 */
export const LOVELY_SPECIAL_ACTION_ASSETS: Record<
  BuiltInLovelyPetSlug,
  PetActionAssetSpec
> = {
  navely: {
    copy: "src-tauri/assets/pets/navely/copy.png",
    paste: "src-tauri/assets/pets/navely/paste.png",
    mute: "src-tauri/assets/pets/navely/mute.png",
  },
  jeongvely: {
    copy: "src-tauri/assets/pets/jeongvely/copy.png",
    paste: "src-tauri/assets/pets/jeongvely/paste.png",
    mute: "src-tauri/assets/pets/jeongvely/mute.png",
  },
  movely: {
    copy: "src-tauri/assets/pets/movely/copy.png",
    paste: "src-tauri/assets/pets/movely/paste.png",
    mute: "src-tauri/assets/pets/movely/mute.png",
  },
  savely: {
    copy: "src-tauri/assets/pets/savely/copy.png",
    paste: "src-tauri/assets/pets/savely/paste.png",
    mute: "src-tauri/assets/pets/savely/mute.png",
  },
  jively: {
    copy: "src-tauri/assets/pets/jively/copy.png",
    paste: "src-tauri/assets/pets/jively/paste.png",
    mute: "src-tauri/assets/pets/jively/mute.png",
  },
  mively: {
    copy: "src-tauri/assets/pets/mively/copy.png",
    paste: "src-tauri/assets/pets/mively/paste.png",
    mute: "src-tauri/assets/pets/mively/mute.png",
  },
  davely: {
    copy: "src-tauri/assets/pets/davely/copy.png",
    paste: "src-tauri/assets/pets/davely/paste.png",
    mute: "src-tauri/assets/pets/davely/mute.png",
  },
  chaevely: {
    copy: "src-tauri/assets/pets/chaevely/copy.png",
    paste: "src-tauri/assets/pets/chaevely/paste.png",
    mute: "src-tauri/assets/pets/chaevely/mute.png",
  },
  tzuvely: {
    copy: "src-tauri/assets/pets/tzuvely/copy.png",
    paste: "src-tauri/assets/pets/tzuvely/paste.png",
    mute: "src-tauri/assets/pets/tzuvely/mute.png",
  },
};

export function resolvePetActionFrameSrc(
  pet: PetSummary,
  action: PetSpecialActionId,
): string | undefined {
  if (action === "copy") return pet.livingFrames?.copySrc;
  if (action === "paste") return pet.livingFrames?.pasteSrc;
  return pet.livingFrames?.muteSrc;
}
