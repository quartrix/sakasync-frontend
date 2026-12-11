// One switch for all pages. Set in .env: VITE_USE_SAMPLE_DATA=true | false
export const USE_SAMPLE_DATA = import.meta.env.VITE_USE_SAMPLE_DATA === "true";

// KYC photo step at registration (valid ID upload + live selfie). Disabled for now:
// set VITE_ENABLE_KYC_PHOTOS=true in .env to turn it back on.
export const KYC_PHOTOS_ENABLED =
  import.meta.env.VITE_ENABLE_KYC_PHOTOS === "true";
