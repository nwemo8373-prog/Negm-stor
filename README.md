# NEGM STORE — متجر الألعاب وتطبيقات Android الاحترافي

منصة متكاملة لعرض وتحميل ألعاب وتطبيقات Android مع لوحة تحكم كاملة للمالك، تعمل كموقع ثابت **Static Website** بنسبة 100% وقابلة للنشر مباشرة على **GitHub Pages** مع دعم Custom Domain وHash Routing (`/#/app/<slug>`).

---

## المعمارية الأمنية والأنظمة المرتبطة

1. **Firebase Authentication & Firestore (`firebase-applet-config.json` + `firestore.rules`)**:
   - تسجيل دخول حقيقي بحساب Google (`signInWithPopup`).
   - التحقق من صلاحية المالك عبر `tiknegm@gmail.com` (`email_verified == true`) وسجل `/admins/{uid}` داخل قواعد Firebase الأمنية (وليس مجرد إخفاء أزرار في الواجهة).
   - عدادات التقييمات واللايكات والتحميلات محمية بـ Atomic Batch + `existsAfter` / `getAfter` لمنع التكرار أو التلاعب.
   - يتوفر أيضاً ملف `database.rules.json` كمرجع محصّن لقواعد Realtime Database إذا رغبت في ربطه مستقبلاً.

2. **Supabase Storage للصور فقط (`supabase/schema_and_rls.sql`)**:
   - 5 Buckets منظمة: `app-icons`, `app-screenshots`, `game-covers`, `banners`, `tutorial-images`.
   - قراءة عامة للصور فقط، ومنع الرفع والتعديل والحذف من المتصفح لغير المالك.
   - الرفع يتم إما عبر Cloudflare Worker (باستخدام `SUPABASE_SERVICE_ROLE_KEY` مخفي على الخادم) أو جلسة Supabase موثقة.

3. **GitHub Releases لملفات APK (`cloudflare-worker/worker.js` + `apk-upload-relay/server.ts`)**:
   - **لا يتم وضع أي GitHub Personal Access Token داخل كود المتصفح**.
   - يتحقق Cloudflare Worker من Firebase ID Token للمالك عبر Google Public JWKs، ثم ينشئ Release وTag ويرفع ملف APK إلى مستودع منفصل مثل `negm-store-files`.
   - **تنبيه تقني مهم حول حدود الحجم**:
     - حد GitHub Release Asset هو **أقل من 2 GiB**.
     - حد Cloudflare Workers لحجم الطلب الواحد هو **100 MB** (الحد الآمن في الـ Worker مضبوط على **95 MB**).
     - للملفات الأكبر من **95 MB** وحتى **2 GiB**، يجب تشغيل خدمة البث الخارجية `apk-upload-relay/server.ts` على Cloud Run أو Fly.io أو VPS، وتعيين رابطها في `VITE_LARGE_APK_RELAY_URL`.

4. **حدود المعاينة الاجتماعية (Open Graph) على GitHub Pages**:
   - لأن GitHub Pages يخدم ملف `index.html` ثابتاً ويستخدم Hash Routing (`/#/app/slug`)، فإن زواحف منصات التواصل (WhatsApp / Facebook / Telegram) لا تنفذ JavaScript ولا ترى `#/app/slug` عند جلب المعاينة الأولية.
   - يقوم التطبيق بتحديث `document.title` ووسوم `meta` ديناميكياً داخل المتصفح، ويدعم `navigator.share` ونسخ الرابط والمشاركة المباشرة مع نص مخصص لاسم التطبيق ووصفه. ولتحقيق معاينة OG مخصصة لكل رابط على السيرفر مستقبلاً، يمكن إضافة Worker وسيط يقرأ مساراً مثل `/share/:slug` ويعيد HTML بوسوم OG من Firestore ثم يوجّه إلى `/#/app/:slug`.

---

## خطوات التشغيل والنشر على GitHub Pages

### 1. التشغيل المحلي
```bash
npm install
npm run dev
```

### 2. إعداد Firebase
- في Firebase Console > Authentication > Settings > **Authorized domains**، أضف:
  - `localhost`
  - `<your-github-username>.github.io`
  - الدومين المخصص (إن وُجد).
- انشر قواعد الأمان من الملف `firestore.rules`.

### 3. إعداد Supabase Storage
1. أنشئ مشروعاً في Supabase.
2. نفّذ محتوى `supabase/schema_and_rls.sql` داخل **SQL Editor**.
3. أضف `VITE_SUPABASE_URL` و`VITE_SUPABASE_ANON_KEY` في إعدادات المستودع أو لوحة تحكم المالك.

### 4. إعداد Cloudflare Worker (للرفع الآمن للصور وملفات APK)
```bash
cd cloudflare-worker
npx wrangler login
npx wrangler secret put GITHUB_TOKEN
npx wrangler secret put SUPABASE_URL
npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY
npx wrangler deploy
```
حدّث `ALLOWED_ORIGINS` و`GITHUB_REPO` في `cloudflare-worker/wrangler.toml`.

### 5. النشر التلقائي عبر GitHub Actions
1. ارفع المشروع إلى مستودع GitHub على فرع `main`.
2. من **Settings > Pages** اختر Source: **GitHub Actions**.
3. من **Settings > Secrets and variables > Actions > Variables** أضف:
   - `VITE_OWNER_EMAIL`
   - `VITE_OWNER_UID`
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_WORKER_URL`
   - `VITE_GITHUB_RELEASES_REPO`
4. لدعم **Custom Domain**: انسخ `public/CNAME.example` إلى `public/CNAME` وضع الدومين بداخله.
