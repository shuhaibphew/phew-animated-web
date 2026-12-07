// Regenerate the checked-in banner utilities from the project root with
// echo '@tailwind utilities;' | npx tailwindcss@3.4.19 -i - -o components/BrandingHero.css
module.exports = {
  content: ["./components/BrandingHero.jsx"],
  prefix: "bh-",
  corePlugins: { preflight: false },
};
