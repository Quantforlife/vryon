export function resolveAssetUrl(path: string): string {
  const publicPath = path.startsWith("assets/") ? path.slice("assets/".length) : path;
  return new URL(publicPath, document.baseURI).href;
}
