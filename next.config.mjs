/** @type {import('next').NextConfig} */
const nextConfig = {
  // Emit a fully static site: every store page becomes its own HTML file.
  output: "export",
  trailingSlash: true,
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
