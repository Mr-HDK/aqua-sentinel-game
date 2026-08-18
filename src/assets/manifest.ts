export const assetManifest = {
  version: 3,
  generated: ["grass", "soil", "paving", "road", "water-normal", "world-labels"],
  models: [] as string[],
  audio: [] as string[],
  compression: { gltf: "draco-ready", textures: "ktx2-ready" },
  fallback: "procedural-geometry"
} as const;
