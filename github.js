/* Minimal GitHub REST client (Contents API) */
(function () {
  const API = "https://api.github.com";
  const enc = (p) => p.split("/").map(encodeURIComponent).join("/");

  const b64ToUtf8 = (b64) =>
    new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, "")), (c) => c.charCodeAt(0)));
  const utf8ToB64 = (str) => {
    const bytes = new TextEncoder().encode(str);
    let bin = "";
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  };

  class GH {
    constructor(token, owner, repo, branch) {
      this.token = token; this.owner = owner; this.repo = repo; this.branch = branch || "main";
    }
    get base() { return `${API}/repos/${encodeURIComponent(this.owner)}/${encodeURIComponent(this.repo)}`; }
    headers(json) {
      return Object.assign({
        Accept: "application/vnd.github+json",
        Authorization: "Bearer " + this.token,
        "X-GitHub-Api-Version": "2022-11-28"
      }, json ? { "Content-Type": "application/json" } : {});
    }
    /* GitHub may throttle bursts of writes ("secondary rate limit"): wait and retry */
    async retry(fn) {
      for (let i = 0; ; i++) {
        try { return await fn(); }
        catch (e) {
          const limited = e.status === 429 || (e.status === 403 && /rate limit|abuse|secondary/i.test(e.message || ""));
          if (!limited || i >= 3) throw e;
          await new Promise((r) => setTimeout(r, (i + 1) * 4000));
        }
      }
    }
    request(url, method, body) { return this.retry(() => this._request(url, method, body)); }
    async _request(url, method, body) {
      const r = await fetch(url, { method: method || "GET", headers: this.headers(!!body), body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
      if (!r.ok) {
        const j = await r.json().catch(() => ({}));
        const e = new Error(j.message || r.statusText); e.status = r.status; throw e;
      }
      return r.status === 204 ? null : r.json();
    }
    repoInfo() { return this.request(this.base); }
    getFile(path) { return this.request(`${this.base}/contents/${enc(path)}?ref=${encodeURIComponent(this.branch)}`); }
    /* PUT with upload progress (XHR) */
    putFile(path, contentB64, message, sha, onProgress) {
      return this.retry(() => this._put(path, contentB64, message, sha, onProgress));
    }
    _put(path, contentB64, message, sha, onProgress) {
      const url = `${this.base}/contents/${enc(path)}`;
      const body = JSON.stringify(Object.assign({ message, content: contentB64, branch: this.branch }, sha ? { sha } : {}));
      return new Promise((resolve, reject) => {
        const x = new XMLHttpRequest();
        x.open("PUT", url);
        const h = this.headers(true);
        Object.keys(h).forEach((k) => x.setRequestHeader(k, h[k]));
        if (onProgress) x.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
        x.onload = () => {
          let j = {}; try { j = JSON.parse(x.responseText); } catch (_) {}
          if (x.status >= 200 && x.status < 300) resolve(j);
          else { const e = new Error(j.message || x.statusText); e.status = x.status; reject(e); }
        };
        x.onerror = () => reject(new Error("Network error"));
        x.send(body);
      });
    }
    deleteFile(path, message, sha) {
      return this.request(`${this.base}/contents/${enc(path)}`, "DELETE", { message, sha, branch: this.branch });
    }
    async readManifest(path) {
      try {
        const f = await this.getFile(path);
        const data = JSON.parse(b64ToUtf8(f.content));
        if (!Array.isArray(data.files)) data.files = [];
        return { data, sha: f.sha };
      } catch (e) {
        if (e.status === 404) return { data: { files: [] }, sha: null };
        throw e;
      }
    }
    /* read-modify-write, retried on conflicts */
    async updateManifest(path, mutator, message) {
      let lastErr;
      for (let i = 0; i < 4; i++) {
        const { data, sha } = await this.readManifest(path);
        const next = mutator(data);
        try {
          return await this.putFile(path, utf8ToB64(JSON.stringify(next, null, 2) + "\n"), message, sha);
        } catch (e) {
          lastErr = e;
          if (e.status !== 409 && e.status !== 422) throw e;
          await new Promise((r) => setTimeout(r, 400 * (i + 1)));
        }
      }
      throw lastErr;
    }
  }
  window.GH = GH;
})();
