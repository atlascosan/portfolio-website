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

The language profiles use the square [United Kingdom](https://github.com/lipis/flag-icons/blob/v7.8.0/flags/1x1/gb.svg) and [Türkiye](https://github.com/lipis/flag-icons/blob/v7.8.0/flags/1x1/tr.svg) flags from flag-icons 7.8.0. The MIT license is retained at `public/assets/licenses/flag-icons-LICENSE.txt`.

## Typography and portfolio files

Interface type is Tahoma, Trebuchet MS and Franklin Gothic where installed. Fallbacks: **Wine Tahoma** regular and bold (`public/assets/fonts/wine-tahoma*.ttf`), taken from [ReactOS's copy of the Wine fonts](https://github.com/reactos/reactos/tree/master/media/fonts), licensed LGPL-2.1 (the licence text is embedded in the font files); and **Libre Franklin**, bundled through `@fontsource/libre-franklin` under the SIL Open Font License.

Chess pieces in `public/assets/chess/` are the **cburnett** set by Colin M. L. Burnett, taken from [lichess](https://github.com/lichess-org/lila/tree/master/public/piece/cburnett) and licensed GPLv2+.

Freedoom in `public/games/doom/` is the Doom engine from [doomgeneric](https://github.com/ozkl/doomgeneric) (GPL-2.0), compiled by `doom/build.sh`, and `freedoom1.wad` from [Freedoom 0.13.0](https://github.com/freedoom/freedoom/releases/tag/v0.13.0) (BSD-3-Clause), gzipped. Both licences are beside them. The Doom desktop icon is original.

The chess engine in `public/engines/stockfish/` is **Stockfish 19** (lite, single-threaded) from the [`stockfish` npm package](https://github.com/nmrugg/stockfish.js), licensed GPLv3; its licence text is `Copying.txt` beside it.

The CV viewer uses [Mozilla PDF.js](https://mozilla.github.io/pdf.js/), loaded locally on demand. Its Apache-2.0 license is retained at `public/assets/licenses/pdfjs-LICENSE.txt`. The selectable text-layer CSS in `src/apps/CV.css` adapts PDF.js's text-layer geometry.

`atlas-deha-cosan-cv.pdf` is the CV supplied by Atlas. Project screenshot placeholders are CSS layouts; they make no claim to depict working project screens. Replace them with genuine screenshots through `src/data/portfolio.ts`.


## Optimisation

The XP icons are stored at 128 × 128 px (the boot logo at 260 px wide), downsampled from the originals listed above with high-quality bicubic filtering. They are never shown larger than 58 CSS px, so this covers 2× displays at roughly a quarter of the original download size. `og.jpg` is a screenshot of this site.
