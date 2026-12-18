/** @type {import('next').NextConfig} */
const BACKEND_URL = process.env.BACKEND_URL || "http://127.0.0.1:8000";

const nextConfig = {
  // Browser calls /api/* on the Next.js origin; Next forwards it to FastAPI.
  // This avoids CORS and mixed-content (https page -> http backend) problems.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND_URL}/:path*` }];
  },
};

export default nextConfig;
