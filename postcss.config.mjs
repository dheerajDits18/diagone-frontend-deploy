// Turbopack (the default `next build`) runs Tailwind through the loader rule in
// next.config.ts. The webpack build used for the single-file export needs the
// PostCSS plugin instead, so it is enabled only for that build.
const config = {
  plugins: process.env.DIAGONE_WEBPACK === "1" ? { "@tailwindcss/postcss": {} } : {},
};

export default config;
