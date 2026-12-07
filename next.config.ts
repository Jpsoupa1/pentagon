import { withSerwist } from "@serwist/turbopack";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Na imagem Docker: servidor mínimo em .next/standalone. Na Vercel continua o padrão.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
};

export default withSerwist(nextConfig);
