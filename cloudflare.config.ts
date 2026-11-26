import type { CloudflareConfig } from "cf/config";

export default {
  worker: {
    "name": "setrilek",
    "compatibilityDate": "2026-11-23",
    "previewUrls": false,
    "observability": {
      "enabled": true
    },
    "assets": {
      "notFoundHandling": "single-page-application"
    }
  }
} satisfies CloudflareConfig;
