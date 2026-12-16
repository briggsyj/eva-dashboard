# Third-party notices

eva-dashboard is licensed under the GNU General Public License v3.0 or later (see [LICENSE](LICENSE)). It includes or uses the following third-party work, which keeps its own license.

## Evangelion UI (EVA-UI)

Components and stylesheets in `app/components/evangelion/` are copied, with changes, from [Evangelion UI](https://www.ff.bio/ui/evangelion) by Soham Waychal.

```
MIT License

Copyright (c) the EVA-UI authors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Simple Icons

Service icons come from the [`simple-icons`](https://simpleicons.org) package, released under [CC0 1.0](https://github.com/simple-icons/simple-icons/blob/develop/LICENSE.md). The logos are trademarks of their owners. Showing them does not imply endorsement.

## Material Design Icons

Icons named `mdi-…` come from the [`@mdi/js`](https://pictogrammers.com/library/mdi/) package by Pictogrammers, released under the [Apache License 2.0](https://github.com/Templarian/MaterialDesign-JS/blob/master/LICENSE).

## selfh.st icons and Dashboard Icons

Icons named `sh-…` and `hl-…` are not included in this repository or its image. The dashboard downloads the ones named in `services.yaml` at run time, from [selfh.st icons](https://github.com/selfhst/icons) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), by selfh.st) and [Dashboard Icons](https://github.com/homarr-labs/dashboard-icons) ([Apache License 2.0](https://github.com/homarr-labs/dashboard-icons/blob/main/LICENSE), by Homarr Labs), and shows them in one colour. The logos are trademarks of their owners. Showing them does not imply endorsement.

## Fonts

The page loads Archivo, Barlow Condensed, Courier Prime, Geist, Geist Mono, League Gothic, Newsreader, Share Tech Mono and Shippori Mincho B1 from Google Fonts at runtime. They are licensed under the [SIL Open Font License 1.1](https://openfontlicense.org). No font files are included in this repository.

## npm dependencies

Runtime dependencies installed from npm, including those in the container image, are under MIT, ISC, BSD-3-Clause, Apache-2.0, MPL-2.0 (`@resvg/resvg-js`, which draws the home-screen icon), CC0-1.0 or Unlicense, all compatible with GPLv3. Each package's license is in its folder under `node_modules/`.
