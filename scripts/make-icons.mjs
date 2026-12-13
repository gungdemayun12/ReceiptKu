/* Renders the brand icon to PNG at 192 and 512 px using the installed
   Playwright Chromium, so the PWA has real raster icons without a
   design tool. Run: node scripts/make-icons.mjs */
import { chromium } from 'playwright'
import fs from 'node:fs/promises'

const svg = await fs.readFile('public/favicon.svg', 'utf8')

const browser = await chromium.launch()

for (const size of [192, 512]) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 })
  await page.setContent(
    `<html><body style="margin:0;padding:0;width:${size}px;height:${size}px;overflow:hidden">
       <div style="width:${size}px;height:${size}px">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</div>
     </body></html>`,
  )
  await page.screenshot({ path: `public/icon-${size}.png`, omitBackground: true })
  await page.close()
  console.log(`wrote public/icon-${size}.png`)
}

await browser.close()
