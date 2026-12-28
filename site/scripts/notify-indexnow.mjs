// After a deploy, tells the search engines that share IndexNow which pages there are. The key is public by
// design: `public/<key>.txt` only shows that the sender runs the site. A search engine that does not answer is
// no reason to fail a deploy that went out.
import { readFile } from 'node:fs/promises'

const KEY = 'ebc67adec98a49dcf06b1195ca92f1d8'
const sitemap = await readFile(new URL('../publish/sitemap.xml', import.meta.url), 'utf8')
const urlList = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => url)
try {
    const answer = await fetch('https://api.indexnow.org/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ host: new URL(urlList[0]).host, key: KEY, urlList }),
        signal: AbortSignal.timeout(20_000),
    })
    console.log(`IndexNow: ${urlList.length} pages, ${answer.status}`)
    if (!answer.ok) console.log(`::warning::IndexNow answered ${answer.status}`)
} catch (error) {
    console.log(`::warning::IndexNow could not be reached: ${error.message}`)
}
