import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST:
      process.env.NODE_ENV === "development" ? process.env.FIRESTORE_EMULATOR_HOST : undefined,
  },
};

export default nextConfig;
