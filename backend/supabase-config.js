// Public Supabase & Google Sign-In browser configuration for MedHooks.
// Only public identifiers belong here (Supabase publishable key and Google OAuth Web Client ID).
// Never place server-side secret keys in browser code. RLS is enabled on all public tables.
window.MEDHOOKS_SUPABASE_CONFIG = Object.freeze({
  url: 'https://nyfmtjewncporixcowcf.supabase.co',
  anonKey: 'sb_publishable_69jJmaJapI4V-hNYaBI0JA_9XgfnDoQ',
  googleClientId: '772664876395-ualiununc7006dgr7ffr1ebil63bkvsb.apps.googleusercontent.com',
  turnstileEnabled: false,
  turnstileSiteKey: '0x4AAAAAAHLdFSj0Xd-P1lw-'
});
