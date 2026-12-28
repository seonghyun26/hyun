<img class="modal-img-icon" src="{{ site.baseurl }}/projects/scholar2bibtex/icon.png" alt="" />**Scholar → BibTeX** — drag-select a paper title, hit a shortcut, and its BibTeX is on your clipboard. A Chromium extension (Manifest V3) that grabs the top Google Scholar result's citation without the manual *Cite → BibTeX → copy* dance.

{% include project-image.html hero=true %}

## How to use

- **Select + shortcut** — highlight a title on any page and press `⌃⌘B` (macOS) / `Ctrl+Shift+B`.
- **Right-click** — or pick *Copy Scholar BibTeX for "…"* from the context menu.
- **Popup** — or type a title into the toolbar popup.

## Search and clipboard

The lookup runs in a background Scholar tab; the toolbar badge shows progress (`...` running · `✓` copied · `!` failed). The extension sends the title to Google Scholar and never reads your clipboard.

**Tech**: JavaScript · Chromium Extension (Manifest V3) · v1.5.0
