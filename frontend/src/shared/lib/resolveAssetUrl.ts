export function resolveAssetUrl(url: string): string {
  if (/^(?:https?:|data:|blob:)/.test(url)) return url;
  return url.startsWith("/") ? url : `/${url}`;
}
