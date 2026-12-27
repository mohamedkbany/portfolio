import { useState } from "react";
import { db, CV_DOC } from "../firebase";
import { doc, setDoc, updateDoc, deleteField, serverTimestamp } from "firebase/firestore";
import { SITE_CONFIG_DOC_ID } from "../sectors";
import { copyText, GA4_ID, GA4_DASHBOARD_URL } from "../siteConfig";
import { invalidateVideosCache } from "../dataCache";
import { resolveGeo } from "../analytics";
import { isValidGa4Id } from "../ga4";
import {
  generateSecretTopic,
  isValidTopic,
  requestOsNotificationPermission,
  sendTestPhonePush,
  showOsNotification,
} from "../pushNotify";

const CV_MAX_BYTES = 700 * 1024;

export default function SettingsView({ cv, videos, reload, msg, setMsg, ar }) {
  const t = (en, arabic) => (ar ? arabic : en);
  const siteConfig = videos.find((v) => v.id === SITE_CONFIG_DOC_ID) || {};
  const deletedVideos = videos.filter((v) => !v.id.startsWith("_") && v.deleted);

  const [clarityId, setClarityId] = useState(siteConfig.clarityId || "");
  const [ga4Id, setGa4Id] = useState(siteConfig.ga4Id !== undefined ? siteConfig.ga4Id : GA4_ID || "");
  const [showreelUrl, setShowreelUrl] = useState(siteConfig.showreelUrl || "");
  const [showreelPoster, setShowreelPoster] = useState(siteConfig.showreelPoster || "");
  const [pushEnabled, setPushEnabled] = useState(Boolean(siteConfig.pushEnabled));
  const [ntfyTopic, setNtfyTopic] = useState(() => siteConfig.ntfyTopic || generateSecretTopic());
  const [pushVisits, setPushVisits] = useState(siteConfig.pushVisits !== false);
  const [pushExitReport, setPushExitReport] = useState(siteConfig.pushExitReport !== false);
  const [pushClientLinks, setPushClientLinks] = useState(siteConfig.pushClientLinks !== false);
  const [pushWhatsapp, setPushWhatsapp] = useState(siteConfig.pushWhatsapp !== false);
  const [pushBriefs, setPushBriefs] = useState(siteConfig.pushBriefs !== false);
  const [pushCv, setPushCv] = useState(siteConfig.pushCv !== false);
  const [pushViews, setPushViews] = useState(siteConfig.pushViews === true);
  const [excludeOwnerIps, setExcludeOwnerIps] = useState(siteConfig.excludeOwnerIps !== false);
  const [topicCopied, setTopicCopied] = useState(false);
  const [noTrackCopied, setNoTrackCopied] = useState(false);
  const ownerIps = Array.isArray(siteConfig.ownerIps) ? siteConfig.ownerIps : [];
  const noTrackUrl = "https://mohamedkbany.vercel.app/ar?notrack=1";
  const testPushUrl = "https://mohamedkbany.vercel.app/ar?testpush=1";
  const [osPerm, setOsPerm] = useState(() =>
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "unsupported"
  );
  const [file, setFile] = useState(null);
  const [busy, setBusy] = useState(false);

  const stored = !!(cv && cv.fileData);

  async function savePhonePush(e) {
    e.preventDefault();
    const cleanTopic = ntfyTopic.trim();
    if (pushEnabled && !isValidTopic(cleanTopic)) {
      setMsg(
        t(
          "Channel name must be 6–64 English letters, numbers, - or _.",
          "اسم القناة يجب أن يكون 6 إلى 64 حرف/رقم إنجليزي فقط (بدون مسافات)."
        )
      );
      return;
    }
    setBusy(true);
    try {
      await setDoc(
        doc(db, "videos", SITE_CONFIG_DOC_ID),
        {
          category: "_config",
          pushEnabled,
          ntfyTopic: cleanTopic,
          pushVisits,
          pushExitReport,
          pushClientLinks,
          pushWhatsapp,
          pushBriefs,
          pushCv,
          pushViews,
          excludeOwnerIps,
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      invalidateVideosCache();
      setMsg(
        pushEnabled
          ? t(
              "Phone lock-screen alerts saved & active! Now click 'Send Test Alert' to verify on your phone.",
              "تم حفظ وتفعيل إشعارات الهاتف الفورية! اضغط «أرسل إشعار تجريبي لهاتفي» للتأكد."
            )
          : t("Phone push alerts paused.", "تم إيقاف إشعارات الهاتف مؤقتاً.")
      );
      reload();
    } catch (err) {
      setMsg("Error: " + (err.message || "failed"));
    }
    setBusy(false);
  }

  async function handleTestPush() {
    setBusy(true);
    try {
      await sendTestPhonePush(ntfyTopic);
      setMsg(
        t(
          "Test alert sent! Check your phone's notification bar right now 🔔",
          "تم إرسال إشعار تجريبي! شوف شريط الإشعارات على تليفونك دلوقتي 🔔"
        )
      );
    } catch (err) {
      setMsg(t("Test failed: ", "فشل الإرسال: ") + (err.message || "error"));
    }
    setBusy(false);
  }

  async function handleEnableOsNotifs() {
    const p = await requestOsNotificationPermission();
    setOsPerm(p);
    if (p === "granted") {
      showOsNotification(
        t("Kbany Portfolio Alerts Active 🔔", "تم تفعيل إشعارات لوحة قباني 🔔"),
        t("You'll get native OS popups outside the browser.", "ستصلك إشعارات خارج المتصفح على هذا الجهاز.")
      );
      setMsg(t("Device browser notifications enabled ✓", "تم تفعيل إشعارات النظام على هذا الجهاز ✓"));
    } else if (p === "denied") {
      setMsg(
        t(
          "Blocked by browser settings — allow notifications for this site or use the ntfy app above.",
          "المتصفح مانع الإشعارات حالياً — فعّلها من إعدادات المتصفح أو استخدم تطبيق ntfy فوق (أقوى ويعمل والهاتف مغلق)."
        )
      );
    }
  }

  async function registerMyIpNow() {
    setBusy(true);
    try {
      const geo = await resolveGeo();
      if (!geo || !geo.ip) {
        setMsg(t("Could not detect current IP.", "لم يتمكن من قراءة الـ IP الحالي."));
        setBusy(false);
        return;
      }
      const next = [geo.ip, ...ownerIps.filter((x) => x !== geo.ip)].slice(0, 6);
      await setDoc(
        doc(db, "videos", SITE_CONFIG_DOC_ID),
        { category: "_config", ownerIps: next, excludeOwnerIps: true, updatedAt: serverTimestamp() },
        { merge: true }
      );
      invalidateVideosCache();
      setExcludeOwnerIps(true);
      setMsg(t(`Excluded current network IP (${geo.ip}) ✓`, `تم استبعاد شبكة جهازك الحالية (${geo.ip}) نهائياً ✓`));
      reload();
    } catch (err) {
      setMsg("Error: " + (err.message || "failed"));
    }
    setBusy(false);
  }

  async function clearOwnerIps() {
    setBusy(true);
    try {
      await setDoc(
        doc(db, "videos", SITE_CONFIG_DOC_ID),
        { category: "_config", ownerIps: [], updatedAt: serverTimestamp() },
        { merge: true }
      );
      invalidateVideosCache();
      setMsg(t("Cleared saved IPs.", "تم مسح قائمة الـ IPs المحفوظة."));
      reload();
    } catch (err) {
      setMsg("Error: " + (err.message || "failed"));
    }
    setBusy(false);
  }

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

  async function saveGa4(e) {
    e.preventDefault();
    const cleaned = ga4Id.trim().toUpperCase();
    if (cleaned && !isValidGa4Id(cleaned)) {
      setMsg(t("Enter a valid Google Analytics 4 Measurement ID (starts with G-, e.g. G-XXXXXXXXXX).", "أدخل كود قياس Google Analytics 4 صحيح (يبدأ بـ G- مثل G-XXXXXXXXXX)."));
      return;
    }
    setBusy(true);
    try {
      await setDoc(
        doc(db, "videos", SITE_CONFIG_DOC_ID),
        { category: "_config", ga4Id: cleaned, updatedAt: serverTimestamp() },
        { merge: true }
      );
      invalidateVideosCache();
      setMsg(
        cleaned
          ? t("Google Analytics 4 (GA4) activated live! Real-time reports & full events are now tracking.", "تم تفعيل Google Analytics 4 لايف! هتبدأ كل التحليلات والأحداث تظهر في لوحة جوجل خلال دقائق.")
          : t("Google Analytics 4 disabled.", "تم إيقاف Google Analytics 4.")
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
        <h3>⚙️ {t("Settings, Analytics & CV", "الإعدادات والتحليلات و CV")}</h3>
      </div>

      {msg && <p className="msg">{msg}</p>}

      {/* 24/7 Phone Lock-Screen Push Notifications (Works even when browser is closed!) */}
      <div className="panel push-panel">
        <div className="view-head">
          <h4>📱 {t("24/7 Phone Lock-Screen Alerts (Like WhatsApp)", "إشعارات الهاتف الفورية (تظهر برا على شاشة القفل زي واتساب)")}</h4>
          <span className={`lead-pill ${siteConfig.pushEnabled && siteConfig.ntfyTopic ? "hot" : ""}`}>
            {siteConfig.pushEnabled && siteConfig.ntfyTopic ? `🔔 ${t("Live on Phone", "مفعّل على الهاتف")}` : t("Setup in 30s", "تفعيل في 30 ثانية")}
          </span>
        </div>
        <p className="muted" style={{ marginBottom: 10 }}>
          {t(
            "Receive instant pop-up alerts on your phone lock screen for every visit, WhatsApp click, and project brief — even when all browsers are closed (Android & iPhone, 100% free).",
            "استقبل إشعارات فورية تظهر برا على شاشة القفل بالصوت مع كل زيارة أو نقرة واتساب أو بريف جديد — حتى لو المتصفح مقفول تماماً (أندرويد وآيفون، مجاناً 100%)."
          )}
        </p>

        <ol className="clarity-steps" style={{ marginBottom: 14 }}>
          <li>
            {t("Install the free app", "نزّل تطبيق")} <strong>ntfy</strong>{" "}
            {t("on your phone (no account needed):", "المجاني على موبايلك (بدون حساب أو تسجيل):")}{" "}
            <a href="https://play.google.com/store/apps/details?id=io.heckel.ntfy" target="_blank" rel="noreferrer" style={{ color: "#5eead4", textDecoration: "underline" }}>
              Android (Google Play)
            </a>{" "}
            ·{" "}
            <a href="https://apps.apple.com/app/ntfy/id1625396347" target="_blank" rel="noreferrer" style={{ color: "#5eead4", textDecoration: "underline" }}>
              iPhone (App Store)
            </a>
          </li>
          <li>
            {t("Open ntfy, tap (+), paste your private channel name below, and tap Subscribe.", "افتح تطبيق ntfy، اضغط علامة (+) والصق اسم قناتك السرية الموجود تحت واضغط Subscribe.")}
          </li>
          <li>
            {t("Enable alerts below, click Save, then tap Send Test Alert to see it pop up on your phone!", "فعّل الإشعارات تحت واضغط «حفظ وتفعيل»، ثم اضغط «أرسل إشعار تجريبي» وهتشوفه ظهر فوراً على تليفونك!")}
          </li>
        </ol>

        <form onSubmit={savePhonePush}>
          <div className="add-form" style={{ marginBottom: 10 }}>
            <input
              dir="ltr"
              value={ntfyTopic}
              onChange={(e) => setNtfyTopic(e.target.value)}
              placeholder="kbany-xxxxxxxxxxxx"
            />
            <button
              type="button"
              className="btn"
              onClick={async () => {
                await copyText(ntfyTopic.trim());
                setTopicCopied(true);
                setTimeout(() => setTopicCopied(false), 1800);
              }}
            >
              {topicCopied ? t("Copied ✓", "تم النسخ ✓") : t("Copy Channel", "نسخ اسم القناة")}
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => setNtfyTopic(generateSecretTopic())}
            >
              ↻ {t("New Secret", "توليد قناة جديدة")}
            </button>
          </div>

          <div className="push-toggles">
            <label className="push-check master">
              <input type="checkbox" checked={pushEnabled} onChange={(e) => setPushEnabled(e.target.checked)} />
              <span><strong>{t("Enable instant phone notifications", "تفعيل إشعارات الهاتف الفورية")}</strong></span>
            </label>
            <label className="push-check">
              <input type="checkbox" checked={pushVisits} onChange={(e) => setPushVisits(e.target.checked)} />
              <span>👁 {t("Every visit & returning visitors", "كل زيارة جديدة + عودة الزائر")}</span>
            </label>
            <label className="push-check">
              <input type="checkbox" checked={pushExitReport} onChange={(e) => setPushExitReport(e.target.checked)} />
              <span>📋 {t("Exit summary report (what they did inside)", "تقرير ملخص بعد خروج الزائر (عمل إيه جوا)")}</span>
            </label>
            <label className="push-check">
              <input type="checkbox" checked={pushClientLinks} onChange={(e) => setPushClientLinks(e.target.checked)} />
              <span>🎯 {t("Custom client link opens", "فتح روابط العملاء المخصصة")}</span>
            </label>
            <label className="push-check">
              <input type="checkbox" checked={pushWhatsapp} onChange={(e) => setPushWhatsapp(e.target.checked)} />
              <span>💬 {t("WhatsApp & Package clicks", "نقرات واتساب والباقات")}</span>
            </label>
            <label className="push-check">
              <input type="checkbox" checked={pushBriefs} onChange={(e) => setPushBriefs(e.target.checked)} />
              <span>🔥 {t("New 15s Project Briefs", "طلبات البريف السريع الجديدة")}</span>
            </label>
            <label className="push-check">
              <input type="checkbox" checked={pushCv} onChange={(e) => setPushCv(e.target.checked)} />
              <span>📄 {t("CV Downloads", "تحميلات الـ CV")}</span>
            </label>
            <label className="push-check">
              <input type="checkbox" checked={pushViews} onChange={(e) => setPushViews(e.target.checked)} />
              <span>▶ {t("Every video view (5s+)", "كل مشاهدة فيديو (اختياري)")}</span>
            </label>
            <label className="push-check">
              <input type="checkbox" checked={excludeOwnerIps} onChange={(e) => setExcludeOwnerIps(e.target.checked)} />
              <span>🛡 {t("Auto-exclude my PC/Phone IP & bots", "استبعاد أجهزتك والـ IP والبوتات تلقائياً")}</span>
            </label>
          </div>

          <div className="order-actions" style={{ marginTop: 12 }}>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? t("Saving...", "جارٍ الحفظ...") : t("Save & Activate Phone Alerts", "حفظ وتفعيل إشعارات الهاتف")}
            </button>
            <button type="button" className="btn" disabled={busy || !isValidTopic(ntfyTopic)} onClick={handleTestPush}>
              🔔 {t("Send Test Alert to Phone", "أرسل إشعار تجريبي لهاتفي الآن")}
            </button>
            {osPerm !== "unsupported" && (
              <button type="button" className="btn" onClick={handleEnableOsNotifs}>
                {osPerm === "granted"
                  ? `✓ ${t("Browser OS Alerts On", "إشعارات المتصفح مفعّلة")}`
                  : `🖥 ${t("Enable Browser/PWA Alerts", "تفعيل إشعارات المتصفح/PWA")}`}
              </button>
            )}
          </div>
        </form>

        <div className="owner-shield-box">
          <p className="muted" style={{ marginBottom: 8 }}>
            <strong>🛡 {t("Never Count Yourself or AI Agents:", "عدم احتساب زياراتك أو زيارات المساعد نهائياً:")}</strong>{" "}
            {t(
              "Localhost, preview links, bots/agents, and your saved network IPs are auto-excluded. Open this link once on your phone browser to lock permanent exclusion even on mobile data:",
              "بيتم استبعاد اللوكال والـ Preview والبوتات والمساعد و IP شبكتك تلقائياً. ولأقصى ضمان على باقة الموبايل، افتح الرابط ده مرة واحدة على متصفح موبايلك:"
            )}
          </p>
          <div className="order-actions" style={{ marginTop: 6 }}>
            <button
              type="button"
              className="btn"
              onClick={async () => {
                await copyText(noTrackUrl);
                setNoTrackCopied(true);
                setTimeout(() => setNoTrackCopied(false), 2000);
              }}
            >
              {noTrackCopied ? t("Copied ✓", "تم النسخ ✓") : t("Copy Permanent Exclude Link (?notrack=1)", "نسخ رابط استبعاد الموبايل الدائم")}
            </button>
            <button type="button" className="btn" disabled={busy} onClick={registerMyIpNow}>
              🛡 {t("Exclude Current Network IP", "استبعاد شبكة هذا الجهاز الآن")} ({ownerIps.length})
            </button>
            <a
              className="btn"
              href={testPushUrl}
              target="_blank"
              rel="noreferrer"
            >
              🧪 {t("Live Test Visit (Rings Phone Once)", "اختبار زيارة حية الآن (يرن على تليفونك مرة)")}
            </a>
            {ownerIps.length > 0 && (
              <button type="button" className="btn danger" disabled={busy} onClick={clearOwnerIps}>
                {t("Clear IPs", "مسح IPs")}
              </button>
            )}
          </div>
        </div>
      </div>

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
          {siteConfig.clarityId && (
            <a
              className="btn"
              href={`https://clarity.microsoft.com/projects/view/${siteConfig.clarityId}/dashboard`}
              target="_blank"
              rel="noreferrer"
            >
              ↗ {t("Open Clarity", "افتح Clarity")}
            </a>
          )}
        </form>
      </div>

      {/* Google Analytics 4 (GA4) Panel */}
      <div className="panel">
        <div className="view-head">
          <h4>📊 Google Analytics 4 ({t("Full Traffic, Sources & Conversions", "تحليل شامل للزوار والمصادر والتحويلات")})</h4>
          <span className={`lead-pill ${(siteConfig.ga4Id !== undefined ? siteConfig.ga4Id : GA4_ID) ? "hot" : ""}`}>
            {(siteConfig.ga4Id !== undefined ? siteConfig.ga4Id : GA4_ID) ? `✓ ${t("Active", "مفعّل")}` : t("Not connected yet", "بانتظار الكود")}
          </span>
        </div>
        <p className="muted" style={{ marginBottom: 10 }}>
          {t(
            "Tracks countries, traffic sources, pages, video plays, showreel engagement, WhatsApp clicks, 15s briefs (generate_lead), and CV downloads — while excluding your own visits & bots automatically.",
            "يحلل الدول ومصادر الزيارات (إنستجرام / جوجل / واتساب) والصفحات ومشاهدات الفيديوهات ونقرات واتساب والبريف السريع وتحميلات CV — مع استبعاد زياراتك والبوتات تلقائياً."
          )}
        </p>
        <form className="add-form" onSubmit={saveGa4} style={{ marginTop: 10 }}>
          <input
            dir="ltr"
            placeholder="GA4 Measurement ID (e.g. G-XXXXXXXXXX)"
            value={ga4Id}
            onChange={(e) => setGa4Id(e.target.value)}
          />
          <button type="submit" className="btn primary" disabled={busy}>
            {t("Save GA4 ID", "حفظ وتفعيل GA4")}
          </button>
          <a
            className="btn"
            href={GA4_DASHBOARD_URL}
            target="_blank"
            rel="noreferrer"
          >
            ↗ {t("Open GA4", "افتح Google Analytics")}
          </a>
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
