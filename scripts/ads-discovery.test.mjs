import assert from "node:assert/strict";
import { test } from "node:test";
import { base, guides, hub } from "../src/lib/ads/guides";
import { GET as summary } from "../src/app/llms.txt/route";
import { GET as reference } from "../src/app/llms-full.txt/route";
import sitemapModule from "../src/app/sitemap";
import { paidPath } from "../src/lib/ads/access";
const sitemap = sitemapModule.default ?? sitemapModule;

test("Sitemap only lists distinct public HTML pages", () => {
  const urls = sitemap().map(entry => entry.url);
  assert.equal(new Set(urls).size, urls.length);
  assert.ok(urls.includes(base + hub));
  for (const url of urls) {
    const target = new URL(url);
    assert.equal(target.origin, base);
    assert.ok(!paidPath(target.pathname) && !target.pathname.endsWith(".txt"), url);
  }
});

for (const locale of ["en-US", "en-CA", "en-AU", "en-GB", "en-NZ"]) {
  test(locale + " answers match both the published index and retrieval sources", async () => {
    const g = guides.find(item => item.locale === locale);
    const url = base + hub + "/" + g.slug;
    assert.ok(sitemap().some(item => item.url === url));
    assert.ok((await summary().text()).includes(url));
    const text = await reference().text();
    assert.ok(text.includes(g.question) && text.includes(g.answer));
    assert.equal(new Set(g.sections.map(([id]) => id)).size, 3);
    for (const [id, question, answer] of g.sections) {
      assert.match(id, /^[a-z-]+$/);
      assert.ok(text.includes(question + "\n" + answer + "\nSource: " + url + "#" + id));
    }
  });
}
