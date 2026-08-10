# ODIPA Tracker Lens

**ODIPA Open-Source Privacy Tool** · [odipa.org](https://odipa.org) · MIT License

Loads a target URL in a headless Chromium browser, intercepts all network requests, identifies third-party trackers using a fingerprint database derived from EasyPrivacy and Disconnect.me, and produces a risk-rated report of every tracker loaded by the page.

---

## Development Transparency

This tool was developed by ODIPA with AI-assisted development and is maintained by ODIPA, which accepts community contributions and is responsible for keeping the tracker database current.

The tracker fingerprint database embedded in this tool is derived from pattern data originating in the EasyPrivacy and Disconnect.me projects, both of which publish their data under open licenses. ODIPA's implementation is independent but owes a conceptual and data debt to those projects.

---

## Quick Start

```bash
npm install playwright
npx playwright install chromium

node tracker_lens.js https://example.com
node tracker_lens.js https://example.com --format json --output report.json
node tracker_lens.js https://example.com --screenshot
```

---

## Output

For each tracker detected, the report includes:

- Tracker name and parent company
- Category (advertising, analytics, session replay, social, consent, etc.)
- Risk rating (high / medium / low)
- Number of requests made to that tracker during page load
- Sample URLs

An overall risk score (0–100) is calculated based on the number of high and medium risk trackers present.

---

## Risk Categories

| Category | Risk | Description |
|---|---|---|
| Advertising / Targeting | High | Builds behavioral profiles for ad targeting across sites |
| Session Replay | High | Records mouse movements, keystrokes, and page interactions |
| Analytics | Medium | Measures site usage; may involve cross-site tracking |
| Social Media Widgets | Medium | Allows social platform to track visits even without interaction |
| Tag Manager | Medium | Loads other scripts; actual risk depends on what is loaded |
| Marketing Automation | Medium | CRM and email marketing tracking |
| Attribution / Deep Linking | Medium | Cross-app and cross-device tracking |
| A/B Testing | Low | Randomized experiment assignment; typically first-party |
| Consent Management | Low | Cookie consent infrastructure |
| Customer Support | Low | Chat and helpdesk widgets |
| Privacy-Friendly Analytics | Low | Cookieless, non-cross-site analytics (Plausible, Fathom) |

---

## Legal Implications

**Before using this tool, read this section carefully.**

### Scanning your own site
Scanning a site you own or are authorized to audit is lawful. This is the primary intended use.

### Scanning third-party sites
This tool loads the target page exactly as a regular browser would. It does not bypass access controls or interact with authenticated content. However:

- **CFAA (United States)**: Automated access to websites can implicate the Computer Fraud and Abuse Act if it violates the site's Terms of Service. The legal boundary is contested, *hiQ Labs v. LinkedIn* (9th Cir. 2022) found scraping publicly accessible pages did not violate the CFAA, but this ruling is narrow and fact-specific. Use judgment, particularly for bulk or commercial scanning.
- **GDPR (EU)**: Loading a page to analyze its trackers may incidentally process personal data (e.g., an IP address logged by a tracker). If you are conducting this analysis in a professional or research capacity within the EU, document your lawful basis under Article 6.
- **Terms of Service**: Many websites prohibit automated access in their ToS. This tool makes no attempt to circumvent ToS restrictions, but violating ToS may have contractual or legal consequences depending on your relationship with the site.

### What this tool does NOT do
- Does not interact with the page beyond loading it
- Does not log in or access authenticated content
- Does not submit forms or alter the site in any way
- Does not store or transmit data about the page's end users

### Tracker database accuracy
The tracker database identifies trackers by URL pattern matching. It may produce false positives (a URL matching a tracker pattern that is actually first-party) or false negatives (a new or obscure tracker not yet in the database). The database reflects known trackers as of the tool's last update and will become stale over time without community maintenance.

### Not legal advice
This tool does not constitute legal advice. Risk ratings are technical assessments, not legal conclusions. What constitutes a privacy violation depends on the data controller's disclosures, user consent, and applicable law, none of which this tool evaluates. Consult a privacy attorney for compliance determinations.

---

## Options

```
node tracker_lens.js <url> [options]

Options:
  --format json|text    Output format (default: text)
  --output <file>       Save to file
  --screenshot          Save a full-page screenshot
  --wait <ms>           Additional wait time in ms after load (default: 4000)
```

---

## Contributing

The tracker fingerprint database in `tracker_lens.js` is the most time-sensitive part of this tool. New trackers, company acquisitions, and URL changes mean the database drifts from reality over time. Community contributions to keep it current are the highest-value contribution you can make.

---

---

## Disclaimer & Limitation of Liability

**By downloading, installing, or using this tool, you acknowledge that you have read this disclaimer and accept full responsibility for your use of the tool.**

### User responsibility
You are solely responsible for how you use this tool, including any consequences arising from scanning websites you do not own or are not authorized to audit. ODIPA provides this tool as-is for educational, research, and authorized audit purposes. ODIPA does not control how you deploy it.

### ODIPA is not liable for misuse
ODIPA, its board members, officers, volunteers, and contributors are not liable for:
- Any legal action taken against you by a website operator, data broker, or third party as a result of your use of this tool
- Violations of any website's Terms of Service that result from your use of this tool
- Any civil or criminal liability arising from your use of this tool in jurisdictions where such use may be restricted
- Any damages, direct, indirect, incidental, consequential, or punitive, resulting from your use of or inability to use this tool

### Third-party Terms of Service
Many websites prohibit automated access in their Terms of Service. **It is your responsibility to review and comply with the Terms of Service of any website you scan using this tool before doing so.** ODIPA does not warrant that use of this tool is permissible under any particular website's terms, and ODIPA will not defend or indemnify you in any dispute arising from a ToS violation.

### Jurisdictional variation
Laws governing automated access to websites, data collection, and privacy vary by country, state, and context. What is lawful in one jurisdiction may not be lawful in another. **You are responsible for ensuring your use of this tool complies with all applicable laws in your jurisdiction.**

### No endorsement of misuse
ODIPA's mission is to protect digital privacy. This tool is intended to help users understand and audit data practices on websites they own or are authorized to review. Any use of this tool to harass, surveil, or harm individuals or organizations is explicitly prohibited and contrary to ODIPA's mission.

## License

MIT License. Free for personal, research, and commercial use with attribution.
