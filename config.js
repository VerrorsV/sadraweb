/*
 * Sadra Files – configuration
 * If the site is served from https://USER.github.io/REPO/ the owner and repo
 * are detected automatically. Fill them in only for a custom domain.
 */
window.SADRA_CONFIG = {
  owner: "",            // GitHub username or organisation
  repo: "",             // repository name
  defaultLang: "fa",    // "fa" or "en"
  manifestPath: "files.json",
  filesDir: "files",
  maxFileMB: 50         // GitHub's API limit is 100 MB; 50 keeps browsers stable
};
