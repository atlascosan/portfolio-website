# Local asset sources

Assets are bundled locally; the interface does not hotlink images. Organization marks use their original artwork and colors. SVG wordmarks were rasterized to PNG with Sharp without redesigning them.

## Organizations

| Local PNG | Original source |
| --- | --- |
| `logos/sabanci.png` | [Sabancı University's official PNG](https://www.edu.sabanciuniv.edu/sites/edu.sabanciuniv.edu/files/2023-03/logo_sabancirgb.png) |
| `logos/cityu.png` | [Original CityU horizontal PNG](https://static.wixstatic.com/media/7a2418_984d1f800e6b48098a3002df9f6c9f00~mv2.png), published on the SCMUN site |
| `logos/teb.png` | [TEB's official PNG](https://www.teb.com.tr/images/TEB/fLogo.png) |
| `logos/commencis.png` | [Commencis's official dark navy wordmark SVG for light backgrounds](https://www.commencis.com/wp-content/uploads/2018/03/commencis-logo-light-web.svg), rasterized to PNG without changing its colors |
| `logos/deeplearning-ai.png` | [DeepLearning.AI's official PNG wordmark](https://www.deeplearning.ai/dlai/assets/dlai-logo.png), downloaded unchanged from the site's header artwork |
| `logos/flyrank.png` | [FlyRank's official light-background SVG](https://flyrank.ai/api/cdn/logos/flyrank-wordmark-onLight.svg), rasterized to PNG |
| `logos/tacirler.png` | [Tacirler's official white SVG](https://tacirler.com.tr/upload/images/mainpage/tacirler-logo--beyaz.svg), rasterized to PNG and displayed on a dark background |

The source SVGs for the converted marks are retained beside the PNGs. Organization names and logos identify Atlas's education and experience.

## Desktop

The classic [Bliss wallpaper](https://github.com/tdcosta100/WindowsXP/blob/master/images/Wallpapers/Bliss.jpg) is stored as `bliss.jpg` at 800 × 600.

The following XP icons are copied from the [WinXpIcons collection](https://github.com/holylance98/WinXpIcons). Filenames in that repository:

| Local PNG | Original filename |
| --- | --- |
| `icons/computer.png` | My Computer.png |
| `icons/document.png` | Notepad.png |
| `icons/folder.png` | Folder Closed.png |
| `icons/mail.png` | Email.png |
| `icons/minesweeper.png` | Minesweeper.png |
| `icons/msn.png` | MSN Messenger.png |
| `icons/terminal.png` | Command Prompt.png |
| `icons/xp-flag.png` | [Original transparent XP flag from Dashboard Icons](https://raw.githubusercontent.com/homarr-labs/dashboard-icons/main/png/windows-xp.png), 518 × 457 PNG with alpha transparency |

The user avatar and Windows emblem come from [ShizukuIchi/winXP's icon assets](https://github.com/ShizukuIchi/winXP/tree/master/src/assets/windowsIcons). This portfolio is a Windows XP inspired interface.

## Typography and portfolio files

Pixelated MS Sans Serif regular and bold WOFF2 files come from [98.css's converted font files](https://github.com/jdan/98.css/tree/main/fonts/converted). The repository's MIT license is retained at `public/assets/fonts/LICENSE-98css.txt`.

The CV viewer uses [Mozilla PDF.js](https://mozilla.github.io/pdf.js/), loaded locally on demand. Its Apache-2.0 license is retained at `public/assets/licenses/pdfjs-LICENSE.txt`. The selectable text-layer CSS in `src/apps/CV.css` adapts PDF.js's text-layer geometry.

`atlas-deha-cosan-cv.pdf` is the CV supplied by Atlas. Project screenshot placeholders are CSS layouts; they make no claim to depict working project screens. Replace them with genuine screenshots through `src/data/portfolio.ts`.


## Optimisation

The XP icons are stored at 128 × 128 px (the boot logo at 260 px wide), downsampled from the originals listed above with high-quality bicubic filtering. They are never shown larger than 58 CSS px, so this covers 2× displays at roughly a quarter of the original download size. `og.jpg` is a screenshot of this site.
