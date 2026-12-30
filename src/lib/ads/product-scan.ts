// Ad copy follows the campaign language, independently of the operator's browser.
export const adLanguage = "en" as const;

export function productScanBody(url: string) {
  return JSON.stringify({ url: url.trim(), language: adLanguage });
}
