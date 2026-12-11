import terser from "@rollup/plugin-terser";

export default {
  input: "app/src/index.js",
  output: [
    {file: "app/dist/mobile-viz.mjs", format: "es", indent: false},
    {file: "app/dist/mobile-viz.min.mjs", format: "es", indent: false, plugins: [terser()]}
  ]
};
