import { test, expect } from '@playwright/test'

import { SAMPLE_SERVICE_PATH_EN } from '../helpers/sampleContent'

// No public text renders below 12px (TECHSPEC §6.11, the 2026-07-21 mobile
// legibility slice that raised every sub-12px label to 0.75rem).
//
// This used to be Lighthouse's `font-size` audit, asserted in lighthouserc.cjs.
// Lighthouse 13 removed that audit with no replacement ("This audit has been
// removed as of Lighthouse 13", developer.chrome.com/docs/lighthouse/seo/font-size),
// so the rule is checked here instead, and more strictly: Lighthouse only
// failed a page when 40% of its text was under 12px, while this fails on ANY
// visible text under 12px. Measured at the mobile viewport Lighthouse used
// (412×823), since that is where small text matters.

const BASE = 'http://localhost:3000'
const MIN_PX = 12

const PAGES = [
  '/en',
  '/en/projects',
  '/en/about',
  '/en/careers',
  '/en/contact',
  '/en/legal',
  '/en/privacy',
  SAMPLE_SERVICE_PATH_EN,
  '/fr',
  '/de',
]

test.use({ viewport: { width: 412, height: 823 } })

test.describe('Legible font sizes (mobile, every visible text node ≥ 12px)', () => {
  for (const path of PAGES) {
    test(`no text under ${MIN_PX}px on ${path}`, async ({ page }) => {
      const res = await page.goto(`${BASE}${path}`)
      expect(res?.status(), `${path} should render`).toBeLessThan(400)
      await expect(page.locator('main#main')).toBeVisible()

      const small = await page.evaluate((min) => {
        const found: string[] = []
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const text = node.textContent?.trim()
          const el = node.parentElement
          if (!text || !el) continue
          // Not rendered, or only for screen readers: neither is read on screen.
          if (el.closest('script, style, noscript, template, [hidden], [aria-hidden="true"]')) continue
          const style = getComputedStyle(el)
          if (style.display === 'none' || style.visibility === 'hidden') continue
          const rect = el.getBoundingClientRect()
          if (rect.width <= 1 || rect.height <= 1) continue // visually-hidden pattern
          const size = parseFloat(style.fontSize)
          if (size < min) {
            const tag = el.tagName.toLowerCase() + (el.className ? `.${String(el.className).split(' ')[0]}` : '')
            found.push(`${size}px <${tag}> "${text.slice(0, 40)}"`)
          }
        }
        return found
      }, MIN_PX)

      expect(small, `Text under ${MIN_PX}px on ${path}:\n${small.join('\n')}`).toEqual([])
    })
  }
})
