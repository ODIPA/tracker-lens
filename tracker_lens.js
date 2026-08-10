#!/usr/bin/env node
/**
 * ODIPA Tracker Lens
 * ===================
 * Maps all third-party trackers, analytics scripts, and ad networks
 * detected on a given URL. Uses Playwright to load the page, intercepts
 * all network requests, and classifies each by tracker category using the
 * EasyList / EasyPrivacy tracker database patterns.
 *
 * Usage:
 *   node tracker_lens.js https://example.com
 *   node tracker_lens.js https://example.com --format json --output report.json
 *   node tracker_lens.js https://example.com --screenshot
 *
 * Requirements:
 *   npm install playwright
 *   npx playwright install chromium
 *
 * License: MIT, ODIPA (odipa.org)
 */

'use strict'

const { chromium } = require('playwright')
const fs = require('fs')
const path = require('path')
const { URL } = require('url')

// ── Tracker fingerprint database ──────────────────────────────────────────────
// Condensed from EasyPrivacy and Disconnect.me tracker lists.
const TRACKER_DB = [
  // Analytics
  { pattern: /google-analytics\.com/,        name: 'Google Analytics',      category: 'analytics',    company: 'Google' },
  { pattern: /googletagmanager\.com/,        name: 'Google Tag Manager',    category: 'tag_manager',  company: 'Google' },
  { pattern: /googlesyndication\.com/,       name: 'Google AdSense',        category: 'advertising',  company: 'Google' },
  { pattern: /doubleclick\.net/,             name: 'Google DoubleClick',    category: 'advertising',  company: 'Google' },
  { pattern: /connect\.facebook\.net/,       name: 'Facebook Pixel',        category: 'advertising',  company: 'Meta' },
  { pattern: /graph\.facebook\.com/,         name: 'Facebook Graph API',    category: 'social',       company: 'Meta' },
  { pattern: /platform\.twitter\.com/,       name: 'Twitter Widget',        category: 'social',       company: 'X (Twitter)' },
  { pattern: /static\.ads-twitter\.com/,     name: 'Twitter Ads',           category: 'advertising',  company: 'X (Twitter)' },
  { pattern: /analytics\.tiktok\.com/,       name: 'TikTok Pixel',          category: 'advertising',  company: 'ByteDance' },
  { pattern: /sc-static\.net/,              name: 'Snapchat Pixel',         category: 'advertising',  company: 'Snap' },
  { pattern: /cdn\.amplitude\.com/,          name: 'Amplitude Analytics',   category: 'analytics',    company: 'Amplitude' },
  { pattern: /api\.amplitude\.com/,          name: 'Amplitude Analytics',   category: 'analytics',    company: 'Amplitude' },
  { pattern: /cdn\.segment\.com/,            name: 'Segment',               category: 'analytics',    company: 'Twilio' },
  { pattern: /api\.segment\.io/,             name: 'Segment',               category: 'analytics',    company: 'Twilio' },
  { pattern: /cdn\.heapanalytics\.com/,      name: 'Heap Analytics',        category: 'analytics',    company: 'Heap' },
  { pattern: /cdn\.mxpnl\.com/,             name: 'Mixpanel',              category: 'analytics',    company: 'Mixpanel' },
  { pattern: /api\.mixpanel\.com/,           name: 'Mixpanel',              category: 'analytics',    company: 'Mixpanel' },
  { pattern: /static\.hotjar\.com/,          name: 'Hotjar',                category: 'session_replay', company: 'Hotjar' },
  { pattern: /vars\.hotjar\.com/,            name: 'Hotjar',                category: 'session_replay', company: 'Hotjar' },
  { pattern: /bat\.bing\.com/,               name: 'Microsoft Clarity/Ads', category: 'advertising',  company: 'Microsoft' },
  { pattern: /clarity\.ms/,                  name: 'Microsoft Clarity',     category: 'session_replay', company: 'Microsoft' },
  { pattern: /snap\.licdn\.com/,             name: 'LinkedIn Insight Tag',  category: 'advertising',  company: 'LinkedIn' },
  { pattern: /px\.ads\.linkedin\.com/,       name: 'LinkedIn Ads',          category: 'advertising',  company: 'LinkedIn' },
  { pattern: /plausible\.io/,                name: 'Plausible Analytics',   category: 'analytics_privacy', company: 'Plausible' },
  { pattern: /fathom\.com/,                  name: 'Fathom Analytics',      category: 'analytics_privacy', company: 'Fathom' },
  { pattern: /cdn\.optimizely\.com/,         name: 'Optimizely',            category: 'ab_testing',   company: 'Optimizely' },
  { pattern: /d\.turn\.com/,                 name: 'Turn/Amobee',           category: 'advertising',  company: 'Amobee' },
  { pattern: /pixel\.quantserve\.com/,       name: 'Quantcast',             category: 'advertising',  company: 'Quantcast' },
  { pattern: /secure\.adnxs\.com/,           name: 'AppNexus/Xandr',        category: 'advertising',  company: 'Microsoft' },
  { pattern: /cdn\.cookielaw\.org/,          name: 'OneTrust CMP',          category: 'consent',      company: 'OneTrust' },
  { pattern: /consent\.cookiebot\.com/,      name: 'Cookiebot CMP',         category: 'consent',      company: 'Usercentrics' },
  { pattern: /widget\.intercom\.io/,         name: 'Intercom',              category: 'customer_support', company: 'Intercom' },
  { pattern: /js\.hs-scripts\.com/,          name: 'HubSpot',               category: 'marketing',    company: 'HubSpot' },
  { pattern: /js\.hsforms\.net/,             name: 'HubSpot Forms',         category: 'marketing',    company: 'HubSpot' },
  { pattern: /cdn\.moengage\.com/,           name: 'MoEngage',              category: 'marketing',    company: 'MoEngage' },
  { pattern: /cdn\.branch\.io/,              name: 'Branch.io',             category: 'attribution',  company: 'Branch' },
  { pattern: /trk\.pinterest\.com/,          name: 'Pinterest Tag',         category: 'advertising',  company: 'Pinterest' },
  { pattern: /ct\.pinterest\.com/,           name: 'Pinterest Conversion',  category: 'advertising',  company: 'Pinterest' },
  { pattern: /cdn\.fullstory\.com/,          name: 'FullStory',             category: 'session_replay', company: 'FullStory' },
  { pattern: /logr-ingest\.com/,             name: 'LogRocket',             category: 'session_replay', company: 'LogRocket' },
]

const CATEGORY_LABELS = {
  analytics:           { label: 'Analytics',          risk: 'medium' },
  analytics_privacy:   { label: 'Privacy-Friendly Analytics', risk: 'low' },
  advertising:         { label: 'Advertising / Targeting',    risk: 'high' },
  social:              { label: 'Social Media Widgets',        risk: 'medium' },
  session_replay:      { label: 'Session Replay',              risk: 'high' },
  tag_manager:         { label: 'Tag Manager',                 risk: 'medium' },
  ab_testing:          { label: 'A/B Testing',                 risk: 'low' },
  consent:             { label: 'Consent Management',          risk: 'low' },
  customer_support:    { label: 'Customer Support',            risk: 'low' },
  marketing:           { label: 'Marketing Automation',        risk: 'medium' },
  attribution:         { label: 'Attribution / Deep Linking',  risk: 'medium' },
  unknown:             { label: 'Unknown Third-Party',         risk: 'unknown' },
}

function classifyRequest(url) {
  for (const entry of TRACKER_DB) {
    if (entry.pattern.test(url)) {
      return { ...entry, pattern: entry.pattern.toString() }
    }
  }
  return null
}

function extractDomain(url) {
  try { return new URL(url).hostname } catch { return url }
}

function targetDomain(url) {
  try {
    const u = new URL(url)
    const parts = u.hostname.split('.')
    return parts.slice(-2).join('.')
  } catch { return url }
}

async function scanPage(url, { screenshot = false, waitMs = 4000 } = {}) {
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
  })
  const page = await context.newPage()

  const requests = []

  page.on('request', req => {
    requests.push({
      url:    req.url(),
      method: req.method(),
      type:   req.resourceType(),
    })
  })

  console.error(`  → Loading ${url} …`)
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 })
  } catch (e) {
    if (!e.message.includes('Timeout')) throw e
    console.error('  ⚠ networkidle timeout, using partial results')
  }

  if (waitMs > 0) {
    console.error(`  → Waiting ${waitMs}ms for deferred requests …`)
    await page.waitForTimeout(waitMs)
  }

  let screenshotPath = null
  if (screenshot) {
    screenshotPath = `tracker-lens-${Date.now()}.png`
    await page.screenshot({ path: screenshotPath, fullPage: true })
    console.error(`  → Screenshot saved: ${screenshotPath}`)
  }

  await browser.close()
  return { requests, screenshotPath }
}

function buildReport(url, requests) {
  const target = targetDomain(url)
  const trackers = new Map()     // url → tracker entry
  const thirdPartyDomains = new Set()
  const firstPartyRequests = []

  for (const req of requests) {
    const domain = extractDomain(req.url)
    const reqTarget = domain.split('.').slice(-2).join('.')

    if (reqTarget === target) {
      firstPartyRequests.push(req)
      continue
    }

    thirdPartyDomains.add(domain)

    const match = classifyRequest(req.url)
    const key = match ? match.name : domain

    if (!trackers.has(key)) {
      trackers.set(key, {
        name:     match?.name     ?? domain,
        company:  match?.company  ?? 'Unknown',
        category: match?.category ?? 'unknown',
        requests: [],
        identified: !!match,
      })
    }
    trackers.get(key).requests.push({ url: req.url, type: req.type })
  }

  const trackerList = [...trackers.values()]
    .sort((a, b) => b.requests.length - a.requests.length)

  // Risk score
  const highRisk   = trackerList.filter(t => CATEGORY_LABELS[t.category]?.risk === 'high').length
  const mediumRisk = trackerList.filter(t => CATEGORY_LABELS[t.category]?.risk === 'medium').length
  const riskScore  = Math.min(100, highRisk * 15 + mediumRisk * 5)
  const riskLevel  = riskScore >= 60 ? 'High' : riskScore >= 25 ? 'Medium' : 'Low'

  return {
    meta: {
      tool:      'ODIPA Tracker Lens',
      version:   '1.0.0',
      source:    'https://github.com/odipa/tracker-lens',
      scanned_url: url,
      scanned_at:  new Date().toISOString(),
    },
    summary: {
      total_requests:       requests.length,
      first_party_requests: firstPartyRequests.length,
      third_party_domains:  thirdPartyDomains.size,
      trackers_identified:  trackerList.filter(t => t.identified).length,
      unknown_third_party:  trackerList.filter(t => !t.identified).length,
      risk_score:           riskScore,
      risk_level:           riskLevel,
    },
    trackers: trackerList.map(t => ({
      name:       t.name,
      company:    t.company,
      category:   t.category,
      category_label: CATEGORY_LABELS[t.category]?.label ?? t.category,
      risk:       CATEGORY_LABELS[t.category]?.risk ?? 'unknown',
      request_count: t.requests.length,
      sample_urls: t.requests.slice(0, 3).map(r => r.url),
    })),
  }
}

function printReport(report) {
  const { meta, summary, trackers } = report
  const lines = [
    '',
    '═'.repeat(64),
    '  ODIPA Tracker Lens',
    `  URL:     ${meta.scanned_url}`,
    `  Scanned: ${meta.scanned_at}`,
    '═'.repeat(64),
    `  Total requests:       ${summary.total_requests}`,
    `  First-party:          ${summary.first_party_requests}`,
    `  Third-party domains:  ${summary.third_party_domains}`,
    `  Trackers identified:  ${summary.trackers_identified}`,
    `  Unknown third-party:  ${summary.unknown_third_party}`,
    `  Risk level:           ${summary.risk_level} (score: ${summary.risk_score}/100)`,
    '',
    '  Trackers detected:',
  ]

  const riskOrder = { high: 0, medium: 1, low: 2, unknown: 3 }
  const sorted = [...trackers].sort((a, b) => (riskOrder[a.risk] ?? 3) - (riskOrder[b.risk] ?? 3))

  for (const t of sorted) {
    lines.push(`    ${t.name.padEnd(32)} [${t.risk.toUpperCase()}]  ${t.request_count} req(s)`)
    lines.push(`       ${t.category_label}, ${t.company}`)
  }

  lines.push('═'.repeat(64), '')
  console.log(lines.join('\n'))
}

// ── CLI ────────────────────────────────────────────────────────────────────────
;(async () => {
  const args = process.argv.slice(2)
  if (!args.length || args.includes('--help')) {
    console.log(`
ODIPA Tracker Lens, third-party tracker mapper

Usage:
  node tracker_lens.js <url> [options]

Options:
  --format json|text    Output format (default: text)
  --output <file>       Save to file instead of stdout
  --screenshot          Save a full-page screenshot
  --wait <ms>           Additional wait time in ms (default: 4000)
  --help                Show this help
`)
    process.exit(0)
  }

  const url       = args[0].startsWith('http') ? args[0] : `https://${args[0]}`
  const fmt       = args.includes('--format') ? args[args.indexOf('--format') + 1] : 'text'
  const outFile   = args.includes('--output') ? args[args.indexOf('--output') + 1] : null
  const screenshot = args.includes('--screenshot')
  const waitIdx   = args.indexOf('--wait')
  const waitMs    = waitIdx >= 0 ? parseInt(args[waitIdx + 1], 10) : 4000

  console.error(`\nODIPA Tracker Lens, scanning ${url}`)

  const { requests } = await scanPage(url, { screenshot, waitMs })
  const report = buildReport(url, requests)

  if (fmt === 'json') {
    const out = JSON.stringify(report, null, 2)
    if (outFile) { fs.writeFileSync(outFile, out); console.error(`Saved to ${outFile}`) }
    else process.stdout.write(out + '\n')
  } else {
    printReport(report)
    if (outFile) {
      const lines = []
      const orig = console.log
      console.log = (...a) => lines.push(a.join(' '))
      printReport(report)
      console.log = orig
      fs.writeFileSync(outFile, lines.join('\n'))
      console.error(`Saved to ${outFile}`)
    }
  }
})()
