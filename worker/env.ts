export interface Env {
  CMS_BUCKET: R2Bucket;
  ASSETS: Fetcher;
  CMS_PASSCODE?: string;
  CMS_SESSION_SECRET?: string;
  IMAGE_BASE_URL: string;
  TEMPLATE_VERSION: string;
  MAX_PHOTOS: string;
  MAX_HISTORY: string;
  SUPPORT_CONTACT: string;
}
