import { describe, it, expect, beforeAll, afterAll } from 'vitest'
import { mkdtempSync, writeFileSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import path from 'path'
import { parseFeedStreaming } from '../feedParser'

// Feed producenta zaczyna się od setek drzwi wejściowych; drzwi wewnętrzne
// są dalej. Limit importu ma liczyć tylko oferty, które przejdą filtr.
function offer(id: string, category: string): string {
  return `<o><external_id>${id}</external_id><name><![CDATA[Drzwi ${id}]]></name>` +
    `<category_main><![CDATA[${category}]]></category_main>` +
    `<url_img>https://example.com/${id}.png</url_img><price>100</price></o>`
}

let dir: string
let feedPath: string

beforeAll(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'feed-'))
  feedPath = path.join(dir, 'feed.xml')
  const offers = [
    ...Array.from({ length: 5 }, (_, i) => offer(`ext-${i}`, 'Drzwi wejściowe do mieszkania')),
    ...Array.from({ length: 4 }, (_, i) => offer(`int-${i}`, 'Drzwi wewnętrzne')),
  ]
  writeFileSync(feedPath, `<?xml version="1.0" encoding="UTF-8"?><offers>${offers.join('')}</offers>`)
})

afterAll(() => {
  rmSync(dir, { recursive: true, force: true })
})

const isInterior = (p: { categoryMain?: string }) => p.categoryMain === 'Drzwi wewnętrzne'

describe('parseFeedStreaming — limit z filtrem accept', () => {
  it('liczy do limitu tylko oferty przyjęte przez accept', async () => {
    const { products, stoppedEarly, rejected } = await parseFeedStreaming(feedPath, {
      limit: 3,
      accept: isInterior,
    })
    expect(products.map((p) => p.id)).toEqual(['int-0', 'int-1', 'int-2'])
    expect(stoppedEarly).toBe(true)
    expect(rejected).toBe(5)
  })

  it('bez stopu, gdy przyjętych ofert jest mniej niż limit', async () => {
    const { products, stoppedEarly } = await parseFeedStreaming(feedPath, {
      limit: 10,
      accept: isInterior,
    })
    expect(products).toHaveLength(4)
    expect(stoppedEarly).toBe(false)
  })

  it('bez accept zachowuje się jak dotąd (limit liczy wszystkie oferty)', async () => {
    const { products, rejected } = await parseFeedStreaming(feedPath, { limit: 3 })
    expect(products.map((p) => p.id)).toEqual(['ext-0', 'ext-1', 'ext-2'])
    expect(rejected).toBe(0)
  })
})
