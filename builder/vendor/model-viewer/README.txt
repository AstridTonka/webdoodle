Model Viewer 4.4.0 (Google), bundled UMD build.
Three.js 0.183.0 decoder files.
Sources: https://github.com/google/model-viewer and https://github.com/mrdoob/three.js
The source-map URL was removed from the bundled viewer; code is otherwise unchanged.
meshopt_decoder.module.js is the original upstream ES module. meshopt_decoder.js
is a local classic-script adapter for the viewer's existing decoder loader:
the final named export is replaced with globalThis.MeshoptDecoder = MeshoptDecoder.
The decoder implementation is unchanged. Both variants are included in exports.
Licenses and embedded copyright notices are included.
