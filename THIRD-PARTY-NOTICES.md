# Third-party notices

webdoodle contains the following work by others. Each part keeps its own license. The full license texts are in the files listed here.

| Component | Used for | License | License text |
|---|---|---|---|
| [Font Awesome Free 6.4.2](https://fontawesome.com) | icons | Icons: CC BY 4.0, fonts: SIL OFL 1.1, code: MIT | `assets/fonts/fontawesome-free-6.4.2-web/LICENSE.txt` |
| [Material Symbols](https://github.com/google/material-design-icons) (Outlined, Rounded, Sharp) | icons | Apache 2.0 | `assets/fonts/Material_Symbols_*/LICENSE.txt` |
| [model-viewer 4.4.0](https://github.com/google/model-viewer) | 3D models | Apache 2.0 | `builder/vendor/model-viewer/LICENSE-model-viewer.txt` |
| [three.js 0.183.0](https://github.com/mrdoob/three.js) and its decoder files | 3D models | MIT | `builder/vendor/model-viewer/LICENSE-three.txt` |
| [Draco](https://github.com/google/draco) | 3D model decoder | Apache 2.0 | same text as `LICENSE-model-viewer.txt` |
| [Basis Universal](https://github.com/BinomialLLC/basis_universal) | 3D texture decoder | Apache 2.0 | same text as `LICENSE-model-viewer.txt` |
| [meshoptimizer](https://github.com/zeux/meshoptimizer) | 3D model decoder | MIT | notice at the start of `builder/vendor/model-viewer/meshopt_decoder.js` |
| [Motion](https://motion.dev) | animations | MIT | `motionLicense` in `builder/motion-source.mjs` |

**Google Fonts:** The studio contains a list of the available font families and their license texts, but no Google font files. When you export a website, webdoodle downloads the fonts you use and adds their license (SIL Open Font License, Apache 2.0 or Ubuntu Font License).

An exported website that uses one of these components includes the matching license file. Keep it when you publish the website.

The packages in `package.json` under `devDependencies` are only needed for development. They are not part of this repository.

**webdoodle name, logo and owl:** The license of the source code does not grant trademark rights. If you publish your own modified version of the editor, please use your own name and logo.
