// Copy this snippet into the prototype's head (or a deployment-specific config file)
// and replace the values with your Supabase project's URL, publishable/anon key,
// and optional public Google OAuth Web Client ID (for direct GIS signInWithIdToken).
// Never place the Supabase service_role key, Google OAuth client secret, or OpenAI API key in browser code.
window.MEDHOOKS_SUPABASE_CONFIG = {
  url: 'https://YOUR_PROJECT_REF.supabase.co',
  anonKey: 'YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY',
  googleClientId: 'YOUR_GOOGLE_OAUTH_WEB_CLIENT_ID.apps.googleusercontent.com'
};
