/** @type {import('next').NextConfig} */

// `npm run build` menyetel AXIOMA_STATIC=1 → static export untuk GitHub Pages
// dengan basePath /PT-Axioma-Nusantara. `npm run dev` (preview Arena) tetap
// tanpa basePath agar akses di root tetap berfungsi.
const isStatic = process.env.AXIOMA_STATIC === "1";
const base = isStatic ? "/PT-Axioma-Nusantara" : "";

const nextConfig = {
  reactStrictMode: true,
  allowedDevOrigins: ["https://*.e2b.app", "http://*.e2b.app"],
  env: { NEXT_PUBLIC_BASE_PATH: base },
  ...(isStatic
    ? {
        output: "export",
        basePath: base,
        images: { unoptimized: true },
      }
    : {}),
};

export default nextConfig;
