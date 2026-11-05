/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL?: string;
  readonly VITE_SUPABASE_ANON_KEY?: string;
  /** Public Stream customer code (the `<code>` in customer-<code>.cloudflarestream.com). Not a secret. Enables Preview episode. */
  readonly VITE_STREAM_CUSTOMER_CODE?: string;
  /** Public base URL of the consumer web app, for Preview in app. Optional. */
  readonly VITE_APP_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
