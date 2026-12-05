export const SITE_ORIGIN = "https://www.seedancex.app";

export function publicMetadata(path, title, description) {
  return { title, description, alternates: { canonical: new URL(path, SITE_ORIGIN).href } };
}

export const workspaceRobots = { index: false, follow: false };
