import { head, put } from "@vercel/blob";
import config from "@/lib/config";

export const vercelBlobStorage = {
  async upload({
    pathname,
    body,
    contentType,
    multipart = false,
    addRandomSuffix = true,
    allowOverwrite = false,
  }) {
    const options = {
      access: "public",
      addRandomSuffix,
      allowOverwrite,
      contentType,
      multipart,
    };

    if (config.storage.vercelBlobReadWriteToken) {
      options.token = config.storage.vercelBlobReadWriteToken;
    }

    return put(pathname, body, options);
  },

  async getMetadata(urlOrPathname) {
    const options = {};

    if (config.storage.vercelBlobReadWriteToken) {
      options.token = config.storage.vercelBlobReadWriteToken;
    }

    return head(urlOrPathname, options);
  },
};
