import { withWorkflow } from "workflow/next";

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Workflow's local-world fallback imports Vercel's CLI config helper.
  // Keeping it external preserves its Node.js path detection during builds.
  serverExternalPackages: ["@vercel/cli-config", "env-paths"],
};

export default withWorkflow(nextConfig);
