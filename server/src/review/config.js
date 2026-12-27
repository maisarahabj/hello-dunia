export function reviewConfig(env) {
  const scriptUrl = env.GOOGLE_FORMS_SCRIPT_URL || ''
  if (scriptUrl) {
    const url = new URL(scriptUrl)
    if (url.origin !== 'https://script.google.com' || !/^\/macros\/s\/[\w-]+\/exec$/.test(url.pathname) || url.search || url.hash) throw new Error('Invalid GOOGLE_FORMS_SCRIPT_URL')
  }
  return { formId: env.GOOGLE_FORM_ID || '14qN8ABDxm64AD71a63vn1YkZ2MOqt-B_tJ-ahZTme5A', scriptUrl, secret: env.GOOGLE_FORMS_SHARED_SECRET || '' }
}
