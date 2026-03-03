// Loads sprite images from /assets/ and returns them as a Map
// Sprites are not yet purchased — this loader will be used once assets land in client/public/assets/

export type SpriteMap = Map<string, HTMLImageElement>;

/** Load a list of sprite images by name. Each name maps to /assets/{name}.png */
export function loadSprites(names: string[]): Promise<SpriteMap> {
  const entries = names.map(
    (name) =>
      new Promise<[string, HTMLImageElement]>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve([name, img]);
        img.onerror = () => reject(new Error(`Failed to load sprite: ${name}`));
        img.src = `/assets/${name}.png`;
      })
  );

  return Promise.all(entries).then((pairs) => new Map(pairs));
}
