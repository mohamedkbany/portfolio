import { useState } from "react";
import { db, CV_DOC } from "../firebase";
import { doc, setDoc, updateDoc, deleteField, serverTimestamp } from "firebase/firestore";
import { SITE_CONFIG_DOC_ID } from "../sectors";
import { invalidateVideosCache } from "../dataCache";

const CV_MAX_BYTES = 700 * 1024;

export default function SettingsView({ cv, videos, reload, msg, setMsg, ar }) {
  const t = (en, arabic) => (ar ? arabic : en);
  const siteConfig = videos.find((v) => v.id === SITE_CONFIG_DOC_ID) || {};
  const deletedVideos = videos.filter((v) => !v.id.startsWith("_") && v.deleted);

  const [clarityId, setClarityId] = useState(siteConfig.clarityId || "");
  const [showreelUrl, setShowreelUrl] = useState(siteConfig.showreelUrl || "");
  const [showreelPoster, setShowreelPoster] = useState(siteConfig.showreelPoster || "");
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const stored = !!(cv && cv.fileData);

  async function saveClarity(e) {
    e.preventDefault();
    const cleaned = clarityId.trim();
    if (cleaned && !/^[a-z0-9]{6,24}$/i.test(cleaned)) {
      setMsg(t("Enter a valid Clarity Project ID (letters & numbers, e.g. q8ab12cd34).", "أدخل كود Clarity صحيح (حروف وأرقام فقط مثل q8ab12cd34)."));
      return;
    }
    setBusy(true);
    try {
      await setDoc(
        doc(db, "videos", SITE_CONFIG_DOC_ID),
        { category: "_config", clarityId: cleaned, updatedAt: serverTimestamp() },
        { merge: true }
      );
      invalidateVideosCache();
      setMsg(
        cleaned
          ? t("Microsoft Clarity activated live! Heatmaps & recordings will start appearing in Clarity within minutes.", "تم تفعيل Microsoft Clarity لايف! ستبدأ الخرائط الحرارية والتسجيلات بالظهور خلال دقائق.")
          : t("Microsoft Clarity disabled.", "تم إيقاف Microsoft Clarity.")
      );
      reload();
    } catch (err) {
      setMsg("Error: " + (err.message || "failed"));
    }
    setBusy(false);
  }

  async function saveShowreel(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await setDoc(
        doc(db, "videos", SITE_CONFIG_DOC_ID),
        {
          category: "_config",
          showreelUrl: showreelUrl.trim(),
          showreelPoster: showreelPoster.trim(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      invalidateVideosCache();
      setMsg(t("Showreel config saved live (no deploy needed) ✓", "تم حفظ إعدادات الشوريل لايف بدون إعادة رفع ✓"));
      reload();
    } catch (err) {
      setMsg("Error: " + (err.message || "failed"));
    }
    setBusy(false);
  }

  async function saveCv(e) {
    e.preventDefault();
    setMsg("");
    if (!file) {
      setMsg(t("Choose a PDF file first.", "اختر ملف PDF أولاً."));
      return;
    }
    const isPdf = file.type === "application/pdf" || /\.pdf$/i.test(file.name || "");
    if (!isPdf) {
      setMsg(t("File must be a PDF.", "الملف يجب أن يكون بصيغة PDF."));
      return;
    }
    if (file.size > CV_MAX_BYTES) {
      setMsg(t(`PDF is ${Math.round(file.size / 1024)} KB. Keep it under 700 KB.`, `حجم الملف ${Math.round(file.size / 1024)} KB. يرجى أن يكون أقل من 700 KB.`));
      return;
    }
    setBusy(true);
    try {
      const dataUrl = await new Promise((res, rej) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result || ""));
        r.onerror = () => rej(r.error || new Error("Read failed"));
        r.readAsDataURL(file);
      });
      const base64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
      await setDoc(
        doc(db, "Cv", CV_DOC),
        {
          fileData: base64,
          fileName: file.name || "Mohamed_Kbany_CV.pdf",
          fileSize: file.size,
          fileType: "application/pdf",
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setFile(null);
      setMsg(t("CV updated live ✓", "تم تحديث السيرة الذاتية لايف ✓"));
      reload();
    } catch (err) {
      setMsg("Error: " + (err.message || "failed"));
    }
    setBusy(false);
  }

  async function removeStoredCv() {
    if (!window.confirm(t("Revert to the original built-in CV PDF?", "الرجوع لملف الـ CV الأصلي؟"))) return;
    setBusy(true);
    try {
      await setDoc(
        doc(db, "Cv", CV_DOC),
        { fileData: deleteField(), fileName: deleteField(), fileSize: deleteField(), fileType: deleteField(), updatedAt: deleteField() },
        { merge: true }
      );
      setMsg(t("Reverted to original CV.", "تم الرجوع للملف الأصلي."));
      reload();
    } catch (err) {
      setMsg("Error: " + (err.message || "failed"));
    }
    setBusy(false);
  }

  function previewCv() {
    if (!stored) return;
    const bin = atob(cv.fileData);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const url = URL.createObjectURL(new Blob([bytes], { type: cv.fileType || "application/pdf" }));
    window.open(url, "_blank", "noopener");
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  async function restoreVideo(v) {
    setBusy(true);
    try {
      await updateDoc(doc(db, "videos", v.id), { deleted: false });
      invalidateVideosCache();
      setMsg(t(`Restored "${v.title || v.id}" ✓`, `تم استرجاع "${v.title || v.id}" ✓`));
      reload();
    } catch (err) {
      setMsg("Error: " + (err.message || "failed"));
    }
    setBusy(false);
  }

  return (
    <div>
      <div className="view-head">
        <h3>⚙️ {t("Settings, Clarity & CV", "الإعدادات و Clarity و CV")}</h3>
      </div>

      {msg && <p className="msg">{msg}</p>}

      {/* Microsoft Clarity Panel */}
      <div className="panel">
        <div className="view-head">
          <h4>🔍 Microsoft Clarity ({t("Free Heatmaps & Recordings", "خرائط حرارية وتسجيلات الزوار مجاناً")})</h4>
          <span className={`lead-pill ${siteConfig.clarityId ? "hot" : ""}`}>
            {siteConfig.clarityId ? `✓ ${t("Active", "مفعّل")}` : t("Not connected yet", "بانتظار الكود")}
          </span>
        </div>
        <p className="muted" style={{ marginBottom: 10 }}>
          {t(
            "Watch silent session replays and heatmaps of real visitors (automatically skipped when you browse as owner).",
            "شاهد تسجيلات صامتة وخرائط ضغطات للزوار الحقيقيين (يتعطل تلقائياً في زياراتك كمالك حتى لا يلوث البيانات)."
          )}
        </p>
        <ol className="clarity-steps">
          <li>
            {t("Open", "افتح")}{" "}
            <a href="https://clarity.microsoft.com/" target="_blank" rel="noreferrer" style={{ color: "#e07bf2", textDecoration: "underline" }}>
              clarity.microsoft.com
            </a>{" "}
            {t("and sign in with Microsoft / Google (100% free).", "وسجّل بحساب Google أو Microsoft (مجاني بالكامل).")}
          </li>
          <li>
            {t("Create a project for", "أنشئ مشروع جديد لموقع")} <code>https://mohamedkbany.vercel.app</code>.
          </li>
          <li>
            {t("Copy the Project ID from Settings → Overview (looks like q8ab12cd34) and paste it below.", "انسخ الـ Project ID من Settings → Overview (كود حروف وأرقام قصير) والصقه هنا واضغط حفظ.")}
          </li>
        </ol>
        <form className="add-form" onSubmit={saveClarity} style={{ marginTop: 12 }}>
          <input
            dir="ltr"
            placeholder="Clarity Project ID (e.g. q8ab12cd34)"
            value={clarityId}
            onChange={(e) => setClarityId(e.target.value)}
          />
          <button type="submit" className="btn primary" disabled={busy}>
            {t("Save Clarity ID", "حفظ وتفعيل Clarity")}
          </button>
        </form>
      </div>

      {/* Showreel Quick Override */}
      <div className="panel">
        <h4>🎬 {t("Showreel Live Override (Optional)", "تغيير رابط الشوريل السريع (اختياري)")}</h4>
        <p className="muted" style={{ marginBottom: 10 }}>
          {t(
            "Leave empty to use the built-in optimized 2026 Showreel (9.89 MB). Paste Cloudinary URLs here any time to swap live with zero deploy.",
            "اتركه فارغاً لاستخدام الشوريل الجديد المضغوط (9.89 MB). أو الصق رابط Cloudinary جديد في أي وقت لتبديل الشوريل فوراً بدون تعديل كود."
          )}
        </p>
        <form className="add-form" onSubmit={saveShowreel}>
          <input
            dir="ltr"
            placeholder={t("Custom Showreel .mp4 URL (leave empty for default)", "رابط فيديو الشوريل .mp4 (فارغ = الافتراضي)")}
            value={showreelUrl}
            onChange={(e) => setShowreelUrl(e.target.value)}
          />
          <input
            dir="ltr"
            placeholder={t("Custom Poster .jpg URL (leave empty for default)", "رابط صورة الغلاف .jpg (فارغ = الافتراضي)")}
            value={showreelPoster}
            onChange={(e) => setShowreelPoster(e.target.value)}
          />
          <button type="submit" className="btn primary" disabled={busy}>
            {t("Save Showreel", "حفظ الشوريل")}
          </button>
        </form>
      </div>

      {/* CV Manager */}
      <div className="panel">
        <div className="view-head">
          <h4>📄 {t("CV / Résumé PDF", "ملف السيرة الذاتية (CV)")}</h4>
          <span className="muted">{stored ? t("Custom stored CV", "ملف مرفوع") : t("Built-in CV", "الملف الأصلي")}</span>
        </div>
        <p className="muted" style={{ marginBottom: 10 }}>
          {stored
            ? `${cv.fileName || "Mohamed_Kbany_CV.pdf"} · ${Math.round((cv.fileSize || 0) / 1024)} KB`
            : t("Serving the built-in mohamed_kbany.pdf.", "يتم تقديم الملف الأصلي mohamed_kbany.pdf حالياً.")}
        </p>
        <form className="add-form" onSubmit={saveCv}>
          <label className="btn" style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer" }}>
            {file ? t("Change PDF", "تغيير الملف") : t("Choose PDF (≤700 KB)", "اختر ملف PDF (أقل من 700 KB)")}
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={(e) => { setFile(e.target.files[0] || null); setMsg(""); }}
              style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }}
            />
          </label>
          <button className="btn primary" type="submit" disabled={busy || !file}>
            {busy ? t("Saving...", "جارٍ الحفظ...") : t("Upload CV", "رفع وتحديث CV")}
          </button>
          <button className="btn" type="button" onClick={previewCv} disabled={!stored}>
            {t("Preview CV", "معاينة")}
          </button>
          <button className="btn danger" type="button" onClick={removeStoredCv} disabled={!stored || busy}>
            {t("Reset", "استرجاع الأصلي")}
          </button>
        </form>
        {file && <p className="muted" style={{ marginTop: 8 }}>{file.name} · {Math.round(file.size / 1024)} KB</p>}
      </div>

      {/* Deleted Videos Trash / Restore */}
      <div className="panel">
        <h4>♻️ {t("Hidden / Deleted Videos", "الفيديوهات المخفية (سلة الاسترجاع)")} ({deletedVideos.length})</h4>
        {deletedVideos.length === 0 ? (
          <p className="muted">{t("No hidden videos.", "لا توجد فيديوهات مخفية حالياً.")}</p>
        ) : (
          <div className="admin-list">
            {deletedVideos.map((v) => (
              <div key={v.id} className="order-row">
                <span className="order-title">
                  {v.title || v.url || v.id} <span className="muted">· {v.category}</span>
                </span>
                <button type="button" className="btn primary" disabled={busy} onClick={() => restoreVideo(v)}>
                  {t("Restore", "استرجاع")}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
