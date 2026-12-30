// Copy this snippet into the prototype's head (or a deployment-specific config file)
// and replace the values with your Supabase project's URL and publishable/anon key.
// Never place the Supabase service_role key or OpenAI API key in browser code.
window.MEDHOOKS_SUPABASE_CONFIG = {
  url: 'https://YOUR_PROJECT_REF.supabase.co',
  anonKey: 'YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY'
};
