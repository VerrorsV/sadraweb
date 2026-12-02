# صدرا فایلز · Sadra Files

سایت دانلود فایل، کاملاً استاتیک و رایگان روی GitHub Pages. مدیر با توکن گیت‌هاب فایل (هر نوع، از جمله ZIP) آپلود می‌کند و بقیه دانلود می‌کنند. دو زبانه (فارسی / English)، حالت روشن و تیره.

A fully static, free download site for GitHub Pages. The admin uploads any file (ZIP included) with a GitHub token; everyone else downloads. Bilingual, light and dark.

> پروژه عمداً خالی است: هیچ فایل نمونه‌ای ندارد. · The project ships empty on purpose: no sample files.

---

## راه‌اندازی (فارسی)

1. اول فایل زیپ را **Extract** کنید (گیت‌هاب زیپ را باز نمی‌کند).
2. در گیت‌هاب یک مخزن **Public** بسازید (مثلاً `sadra-files`).
3. در صفحهٔ مخزن: **Add file › Upload files**. همهٔ فایل‌های داخل پوشهٔ Extract‌شده را انتخاب کنید (پوشه‌ای وجود ندارد، همه فایل‌اند) و بکشید یا انتخاب کنید. پایین صفحه **Commit changes** را بزنید.
4. **Settings › Pages**: گزینهٔ *Deploy from a branch*، شاخهٔ `main` و پوشهٔ `/ (root)` را انتخاب و Save کنید.
5. بعد از حدود یک دقیقه سایت روی `https://USERNAME.github.io/REPO/` بالا می‌آید.
6. توکن بسازید: **Settings › Developer settings › Personal access tokens › Fine-grained tokens › Generate new token**
   - Repository access: فقط همین مخزن
   - Permissions › Repository › **Contents: Read and write**
7. به `https://USERNAME.github.io/REPO/#/admin` بروید (یا پایین صفحه روی «مدیریت» بزنید)، توکن را وارد کنید و فایل‌ها را آپلود کنید.

برای هر فایل می‌توانید عنوان، توضیح و دسته را جداگانه به فارسی و انگلیسی بنویسید؛ هر زبانی که خالی بماند از زبان دیگر استفاده می‌شود. پوشهٔ `files` خودکار با اولین آپلود ساخته می‌شود.

### نکته‌ها
- نام کاربری و مخزن از آدرس سایت خودکار شناسایی می‌شود. با دامنهٔ اختصاصی، `owner` و `repo` را در `config.js` بنویسید.
- هر تغییر یک کامیت است و GitHub Pages حدود یک دقیقه برای نمایش آن زمان می‌برد.
- سقف هر فایل ۵۰ مگابایت است (قابل تغییر تا ۱۰۰ در `config.js`). حجم کل سایت باید زیر ۱ گیگابایت بماند. برای فایل‌های بزرگ‌تر از Releases استفاده کنید.
- **امنیت:** صفحهٔ مدیریت برای همه دیده می‌شود، اما بدون توکنی که به مخزن دسترسی نوشتن دارد هیچ کاری نمی‌شود کرد؛ قفل واقعی خود گیت‌هاب است. توکن فقط در مرورگر خودتان و تا بستن تب می‌ماند (مگر «به خاطر بسپار» را بزنید). سایت یک Content-Security-Policy دارد و فقط به `api.github.com` وصل می‌شود. توکن را هرگز در کد یا مخزن نگذارید.
- چون مخزن Public است، فایل‌های آپلودشده مستقیم از خود مخزن هم برای همه قابل دسترسی‌اند.
- فونت: برای ظاهر بهتر فارسی، فایل Vazirmatn را در `fonts` بگذارید و با `@font-face` در `style.css` معرفی کنید.

---

## Setup (English)

1. **Extract** the zip first (GitHub does not unzip).
2. Create a **public** GitHub repository (e.g. `sadra-files`).
3. In the repo: **Add file › Upload files**. Select all files from the extracted folder (there are no sub-folders) and commit.
4. **Settings › Pages**: *Deploy from a branch*, branch `main`, folder `/ (root)`, Save.
5. About a minute later the site is live at `https://USERNAME.github.io/REPO/`.
6. Create a token: **Settings › Developer settings › Personal access tokens › Fine-grained tokens**
   - Repository access: only this repository
   - Permissions › Repository › **Contents: Read and write**
7. Open `https://USERNAME.github.io/REPO/#/admin` (or the footer link), paste the token and upload.

Each file can carry a Persian and an English title, description and category; an empty language falls back to the other. The `files` folder is created automatically on the first upload.

### Notes
- Owner and repo are auto-detected. On a custom domain set `owner` and `repo` in `config.js`.
- Every change is a commit; Pages needs about a minute to publish it.
- 50 MB per file by default (up to 100 in `config.js`); keep the whole site under about 1 GB. Use Releases for bigger files.
- **Security:** the admin page is visible to everyone, but nothing works without a token with write access; GitHub permissions are the real lock. The token lives in your browser until the tab closes (unless you tick "remember"). A strict Content-Security-Policy limits network access to `api.github.com`. Never commit the token.
- In a public repo, uploaded files are also reachable directly in the repository.

## Structure
```
index.html   app shell + CSP        style.css    styles (RTL/LTR, light/dark)
404.html     not-found page         app.js       the application
config.js    settings               github.js    GitHub client
i18n.js      Persian/English text   boot.js      theme/language before first paint
files.json   list of published files (managed by the admin panel)
files/       created automatically for uploads
```
