# Project Tandem — Google Keep Links Persistence Rule

**Directive**: Whenever a new important URL is created, published, or updated for Project Tandem (e.g., production/preview URLs, Google Play Console / Closed Testing opt-in links, Product Hunt / Reddit launch threads, Cloudflare dashboards, or privacy/legal pages), automatically append it to the user's Google Keep note.

## Target Note
- **Service**: Google Keep (`https://keep.google.com`)
- **Account**: `ibram.tszs@gmail.com`
- **Note Title**: `Project Tandem — Live Links`

## Guidelines
1. Always append new links as clean `Label: https://...` lines inside the existing **`Project Tandem — Live Links`** note rather than creating duplicate notes.
2. Keep existing links intact unless a URL is explicitly replaced or retired.
3. Never store secrets, API tokens, passwords, or keystore passphrases in the note — only safe reference links.
