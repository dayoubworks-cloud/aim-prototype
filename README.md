# AIM dealer prototype

An interactive code prototype of the AIM dealer accessory tool, built from the Figma file *Portfolio-DS* (section "AIM dealer side prototype for claude"). It's made to sit inside a case study on a portfolio site.

- **No framework, no build step.** Plain HTML, CSS and JavaScript (about 190 KB for everything the page loads, 75 KB of it photos; GitHub Pages compresses the code further when it serves it).
- **Renders at 1440Ã—1024 and scales to fit** whatever box you put it in, so it always looks like the Figma frames.
- **The browser's back button is left alone.** Moving between screens doesn't add history entries to your portfolio page.

## Run it locally

```bash
node serve.js
```

Then open http://localhost:5173. Any static server works; you just can't open `index.html` straight from disk, because the scripts are ES modules.

## Embed it in a case study

```html
<div style="position:relative;width:100%;aspect-ratio:1440/1024;border-radius:12px;overflow:hidden;border:1px solid #dbdbdb">
  <iframe
    src="https://dayoubworks-cloud.github.io/aim-prototype/#dashboard"
    title="AIM dealer prototype"
    loading="lazy"
    style="position:absolute;inset:0;width:100%;height:100%;border:0">
  </iframe>
</div>
```

`loading="lazy"` means the prototype only loads when the reader scrolls to it.

### Start on a specific screen

Change the part after `#` to open a different screen. You can use this to embed a different screen in each section of the case study.

| Screen | Link ending |
|---|---|
| Dashboard | `#dashboard` |
| Products | `#products` |
| Product page | `#product/p-tint` |
| Add product | `#productNew` |
| Edit product | `#productEdit` |
| Pricing & Profit | `#pricing` |
| Coupons | `#coupons` |
| Orders | `#orders` |
| Order detail | `#order/3164314` |
| Addendums | `#addendums` |
| Addendum detail | `#addendum/3164314` |
| Analytics | `#analytics` |

## Project layout

```
index.html        page shell
css/styles.css    design tokens (top of file) and all component styles
js/app.js         screens, navigation, interactions
js/data.js        all sample data: edit names, numbers, statuses here
js/icons.js       icons exported from Figma
assets/img/       compressed product and vehicle photos
serve.js          local preview server
```

## Notes

- **Font:** Figtree from Google Fonts stands in for Toyota Type. To swap it, change `--font` in `css/styles.css` and the font link in `index.html`.
- **Mobile:** on phones the prototype shrinks to fit. That's fine to look at but small to use, so consider a "best viewed on desktop" caption.
- **Not in the prototype:** controls with no designed screen (Inbox, Support, Dealership, Power BI, Product Stats, Presentation Mode and similar) show a small "isn't part of this prototype" message instead of doing nothing.
