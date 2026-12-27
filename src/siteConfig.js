// Centralized verified portfolio details, contact builders, and streamlined content
// grounded in Mohamed Kbany's CV and live portfolio library.

export const WHATSAPP_NUMBER = "201025510624";
export const PHONE_DISPLAY = "+20 102 551 0624";
export const EMAIL = "melkbany27@gmail.com";

export function waLink(message) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}

export function defaultWaLink(ar = false) {
  return waLink(
    ar
      ? "مرحباً محمد! مهتم بخدمات إعلانات الفيديو والمونتاج والذكاء الاصطناعي."
      : "Hello! I'm interested in professional video editing and AI ad creation services."
  );
}

export function mailtoLink(subject, body = "") {
  return `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    ta.style.pointerEvents = "none";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

// Optional links & analytics integrations.
// CLARITY_ID and GA4_ID can be set here OR saved live from Admin -> Settings (stored in videos/_siteConfig).
export const CLARITY_ID = "";
export const GA4_ID = "G-R5V7Q6W1CQ";
export const GA4_DASHBOARD_URL = "https://analytics.google.com/analytics/web/#/a422040227p571725589/reports/intelligenthome";
export const BOOKING_URL = "";
export const SOCIAL_LINKS = [
  // { id: "youtube", label: "YouTube", href: "https://youtube.com/@..." },
  // { id: "instagram", label: "Instagram", href: "https://instagram.com/..." },
  // { id: "tiktok", label: "TikTok", href: "https://tiktok.com/@..." },
  // { id: "linkedin", label: "LinkedIn", href: "https://linkedin.com/in/..." },
  // { id: "behance", label: "Behance", href: "https://behance.net/..." },
];
export const TESTIMONIALS = [
  // { name: "", role: "", market: "", quoteEn: "", quoteAr: "" },
];

export const SERVICE_ITEMS = [
  {
    n: "01",
    cat: "ai",
    img: "/ai.webp",
    en: {
      title: "AI Creative Solutions",
      short: "AI Creation",
      desc: "AI-powered workflows that accelerate production and unlock new creative possibilities.",
    },
    ar: {
      title: "حلول إبداعية بالذكاء الاصطناعي",
      short: "الذكاء الاصطناعي",
      desc: "إنتاج بالذكاء الاصطناعي يفتح أفكارًا إبداعية جديدة ويختصر وقت وتكلفة التصوير.",
    },
  },
  {
    n: "02",
    cat: "motion",
    img: "/motion.webp",
    en: {
      title: "Motion Magic",
      short: "Motion Magic",
      desc: "Cinematic motion graphics that strengthen brand identity and enhance clarity.",
    },
    ar: {
      title: "موشن جرافيك",
      short: "موشن جرافيك",
      desc: "موشن جرافيك سينمائي يوضح رسالتك ويقوّي هوية علامتك التجارية.",
    },
  },
  {
    n: "03",
    cat: "editing",
    img: "/editing.webp",
    en: {
      title: "Video Editing",
      short: "Video Editing",
      desc: "High-end editing for YouTube, ads and branded content — optimized for retention.",
    },
    ar: {
      title: "مونتاج الفيديو",
      short: "مونتاج",
      desc: "مونتاج احترافي ليوتيوب والإعلانات والريلز مع إيقاع سريع يرفع الاحتفاظ بالمشاهد.",
    },
  },
  {
    n: "04",
    cat: "tv",
    img: "/tv.webp",
    en: {
      title: "TV & Broadcast",
      short: "TV & Broadcast",
      desc: "Broadcast-quality production for TV, streaming and live events.",
    },
    ar: {
      title: "التلفزيون والبث",
      short: "تلفزيون وبث",
      desc: "إنتاج بجودة البث التلفزيوني للإعلانات والقنوات والمنصات الرقمية.",
    },
  },
];

export const PROCESS_STEPS = [
  {
    n: "01",
    en: { title: "Brief & Goal", desc: "Share your product & target market." },
    ar: { title: "الفكرة والهدف", desc: "تفاصيل المنتج والسوق المستهدف." },
  },
  {
    n: "02",
    en: { title: "Hook & Direction", desc: "Align on script, dialect & visual hook." },
    ar: { title: "الهوك والسكربت", desc: "الاتفاق على أول 3 ثواني واللهجة." },
  },
  {
    n: "03",
    en: { title: "Production", desc: "AI visuals, motion, edit, color & sound." },
    ar: { title: "التنفيذ والمونتاج", desc: "AI وموشن جرافيك ومونتاج وصوت." },
  },
  {
    n: "04",
    en: { title: "Delivery (3–5 days)", desc: "Launch-ready exports + revisions." },
    ar: { title: "تسليم خلال 3–5 أيام", desc: "جاهز للنشر مع التعديلات." },
  },
];

export const ENGAGEMENT_PACKAGES = [
  {
    key: "single",
    popular: false,
    en: {
      badge: "Start Here",
      title: "Single Hero Ad",
      subtitle: "Launch one product or test AI ads.",
      points: [
        "1 high-impact video (AI, Motion or Edit)",
        "9:16 Reels / TikTok / Snapchat or 16:9",
        "Sound design, pacing & revision round",
      ],
      cta: "Ask on WhatsApp",
      waMsg: "Hi Mohamed! I'm interested in the Single Hero Ad option for my brand.",
    },
    ar: {
      badge: "للبداية السريعة",
      title: "إعلان واحد تجريبي",
      subtitle: "لإطلاق منتج جديد أو تجربة إعلانات الـ AI.",
      points: [
        "فيديو إعلاني واحد (AI أو موشن أو مونتاج)",
        "مقاس 9:16 لريلز وتيك توك وسناب شات (أو 16:9)",
        "هندسة صوت وتعديل مضمون حتى الاعتماد",
      ],
      cta: "اطلب عبر واتساب",
      waMsg: "مرحباً محمد! مهتم بباقة «إعلان واحد تجريبي» لبراندنا.",
    },
  },
  {
    key: "monthly",
    popular: true,
    en: {
      badge: "Most Popular",
      title: "Monthly Brand Partner",
      subtitle: "Steady ad content for growing brands.",
      points: [
        "4 to 8 performance videos per month",
        "Tailored to KSA, UAE, Qatar or Egypt",
        "Priority turnaround & direct workflow",
      ],
      cta: "Ask on WhatsApp",
      waMsg: "Hi Mohamed! I'm interested in the Monthly Brand Partner package (4–8 videos/month).",
    },
    ar: {
      badge: "الأكثر طلباً",
      title: "باقة شهرية للبراندات",
      subtitle: "محتوى إعلاني مستمر لبراندات العطور والصيدليات والتجزئة.",
      points: [
        "من 4 إلى 8 فيديوهات إعلانية شهرياً",
        "مصممة للسوق السعودي أو الخليجي أو المصري",
        "أولوية تنفيذ ومتابعة مباشرة على واتساب",
      ],
      cta: "اطلب عبر واتساب",
      waMsg: "مرحباً محمد! مهتم بـ «الباقة الشهرية للبراندات» (4 إلى 8 فيديوهات شهرياً).",
    },
  },
  {
    key: "campaign",
    popular: false,
    en: {
      badge: "Full Production",
      title: "Campaign / TV Launch",
      subtitle: "Seasonal launches & broadcast commercials.",
      points: [
        "Hero commercial + social cutdowns",
        "Storyboard, AI visuals & motion graphics",
        "Broadcast 16:9 & digital 9:16 masters",
      ],
      cta: "Ask on WhatsApp",
      waMsg: "Hi Mohamed! I'd like to discuss a Campaign / TV Launch production.",
    },
    ar: {
      badge: "إنتاج متكامل",
      title: "حملة إطلاق / إعلان TV",
      subtitle: "للحملات الموسمية والإعلانات التلفزيونية.",
      points: [
        "إعلان رئيسي + نسخ قصيرة للسوشيال ميديا",
        "ستوري بورد ومشاهد AI وموشن جرافيك",
        "نسخ 16:9 للبث التلفزيوني + 9:16 للمنصات",
      ],
      cta: "اطلب عبر واتساب",
      waMsg: "مرحباً محمد! عايز نتكلم عن تنفيذ «حملة إطلاق / إعلان TV».",
    },
  },
];
