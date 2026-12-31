"""Read-only production checks. Run with python3 scripts/eval-public.py."""
import concurrent.futures as cf
import json
import re
import urllib.request as http
from html.parser import HTMLParser
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree

BASE = 'https://www.novvideos.online'
HUB = BASE + '/guides/meta-ads'
CASES = {
    'united-states': ('en-US', 'US$50', 'US$350'),
    'canada': ('en-CA', 'C$270', '3.0×'),
    'australia': ('en-AU', 'A$33', 'A$21'),
    'united-kingdom': ('en-GB', '£400', '2.5×'),
    'new-zealand': ('en-NZ', 'NZ$20', 'NZ$140'),
}
BOTS = ['Googlebot', 'Bingbot', 'Claude-SearchBot', 'Claude-User',
        'OAI-SearchBot', 'ChatGPT-User', 'PerplexityBot', 'Perplexity-User']


def read(url, agent='NOVA-Public-Eval'):
    with http.urlopen(http.Request(url, headers={'User-Agent': agent}), timeout=25) as r:
        assert r.status == 200 and r.geturl() == url, url
        assert 'noindex' not in r.headers.get('X-Robots-Tag', '').lower(), url
        return r.read().decode()


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.canonicals, self.ids, self.links, self.content = [], [], [], []
        self.h1 = 0
        self.hidden = False
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == 'h1':
            self.h1 += 1
        if tag == 'link' and d.get('rel') == 'canonical':
            self.canonicals.append(d['href'].rstrip('/'))
        if tag == 'meta' and d.get('name') == 'robots':
            assert 'noindex' not in d['content']
        if tag == 'a':
            self.links.append(d.get('href'))
        if 'id' in d:
            self.ids.append(d['id'])
        if tag in ('script', 'style'):
            self.hidden = True

    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.hidden = False

    def handle_data(self, text):
        if not self.hidden:
            self.content.append(text)


def main():
    urls = [x.text for x in ElementTree.fromstring(read(BASE+'/sitemap.xml')).iterfind('.//{*}loc')]
    assert len(urls) == len(set(urls)) and all(x.startswith(BASE+'/') or x == BASE for x in urls)
    robots = RobotFileParser()
    robots.parse(read(BASE+'/robots.txt').splitlines())
    short, full = [read(BASE + path) for path in ['/llms.txt', '/llms-full.txt']]
    with cf.ThreadPoolExecutor(5) as pool:
        pages = dict(zip(urls, pool.map(read, urls)))
        for url, html in pages.items():
            p = Page(html)
            assert p.h1 == 1 and p.canonicals == [url.rstrip('/')], url
            assert not re.search(r'free audit|10 free credits|\$(99|249|499)/mo|instant free scan', ' '.join(p.content), re.I), url
        print(len(pages), 'public pages with canonical, single H1 and no stale offers tested')
        for slug, (locale, *expected) in CASES.items():
            url = HUB + '/' + slug
            raw = pages[url]
            page = Page(raw)
            for src in [BASE, HUB]:
                assert url[len(BASE):] in Page(pages[src]).links, src
            article = json.loads(re.search(r'<script type="application/ld\+json">(.*?)</script>', raw, re.S)[1])
            assert article['inLanguage'] == locale and article['mainEntityOfPage'] == url
            assert url in short and article['headline'] in full
            body = ' '.join(page.content)
            assert all(x in full and x in body for x in expected), slug
            anchors = re.findall(re.escape(url) + r'#([a-z-]+)', full)
            assert len(set(anchors)) == 3 and all(page.ids.count(a) == 1 for a in anchors), slug
            for bot in BOTS + ['Google-Extended']:
                assert robots.can_fetch(bot, url) and not robots.can_fetch(bot, BASE+'/dashboard/ads'), bot
            for html in pool.map(lambda agent: read(url, agent), BOTS):
                assert article['headline'] in ' '.join(Page(html).content), slug
            print(locale, 'OK', len(anchors), 'section links and', len(BOTS), 'user agents')


if __name__ == '__main__':
    main()
