// Centralized verified portfolio details, contact builders, and content blocks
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

export function mailtoLink(subject, body) {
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

// Optional links & testimonials — populate with verified URLs/quotes to display automatically.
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

// Grounded directly in public/mohamed_kbany.pdf
export const CASE_STUDIES = [
  {
    id: "perfume-ai",
    sector: "perfume",
    route: "/works/ai",
    en: {
      tag: "UAE & KSA · AI Commercials",
      title: "Luxury Perfume & Product AI Ads",
      client: "Virone Media, Scenta Beauty & Regional Fragrance Brands",
      goal: "Launch cinema-grade fragrance and retail ads without studio shoot delays or heavy production budgets.",
      execution: "Built an end-to-end AI + After Effects pipeline (Veo, Runway, Midjourney) tailored for 9:16 Reels, TikTok & Snapchat.",
      deliverable: "High-impact vertical AI spots ready for paid social campaigns.",
      cta: "Watch Perfume & AI Work",
    },
    ar: {
      tag: "الإمارات والسعودية · إعلانات AI",
      title: "إعلانات عطور ومنتجات فاخرة بالذكاء الاصطناعي",
      client: "Virone Media و Scenta Beauty وبراندات عطور خليجية",
      goal: "إنتاج إعلانات بمستوى سينمائي لبراندات العطور والتجزئة بسرعة عالية وبدون تكاليف وتعقيد التصوير التقليدي.",
      execution: "تطبيق خط إنتاج كامل بالذكاء الاصطناعي والموشن (Veo و Runway و Midjourney + After Effects) بمقاس 9:16 للريلز وتيك توك وسناب شات.",
      deliverable: "إعلانات طولية جاهزة للحملات الممولة وجذابة من أول ثانية.",
      cta: "شاهد أعمال العطور والـ AI",
    },
  },
  {
    id: "pharmacy-ksa",
    sector: "pharmacy",
    route: "/works/motion",
    en: {
      tag: "Saudi Arabia · Pharmacy & UGC",
      title: "Zahrat Haneen “100% Authentic” Campaigns",
      client: "Zahrat Haneen Pharmacies (KSA)",
      goal: "Build instant shopper trust and stop the scroll across Saudi social feeds for beauty & pharmacy products.",
      execution: "Developed localized Saudi visual styling combining authentic UGC hooks, sharp motion callouts, and rapid pacing.",
      deliverable: "Consistent vertical ad library optimized for product recall and offers.",
      cta: "Watch Pharmacy Ads",
    },
    ar: {
      tag: "السعودية · الصيدليات والـ UGC",
      title: "حملات «أصلي 100%» لصيدليات زهرة حنين",
      client: "صيدليات زهرة حنين (السعودية)",
      goal: "بناء ثقة سريعة مع العميل السعودي وتوضيح أصالة المنتجات والعروض في وسط زحمة السوشيال ميديا.",
      execution: "تطوير هوية بصرية متوافقة مع الذوق السعودي تجمع بين فيديوهات UGC والذكاء الاصطناعي والموشن السريع.",
      deliverable: "سلسلة إعلانات طولية متناسقة مخصصة لزيادة التفاعل وتذكّر العروض.",
      cta: "شاهد إعلانات الصيدليات",
    },
  },
  {
    id: "samaa-qatar",
    sector: "pharmacy",
    brandMatch: "sama",
    route: "/works/motion",
    en: {
      tag: "Doha, Qatar · Motion & Promo",
      title: "Localized Promotional Ads for Qatari Retail",
      client: "SAMAA Pharmacies (Doha, Qatar)",
      goal: "Turn routine pharmacy offers into energetic, thumb-stopping promotional films tailored to Qatari audiences.",
      execution: "End-to-end post-production with cultural localization, clean typography, and dynamic motion transitions.",
      deliverable: "Weekly promotional video streams built for maximum viewer retention.",
      cta: "Explore Motion Magic",
    },
    ar: {
      tag: "الدوحة، قطر · موشن وإعلانات عروض",
      title: "إعلانات ترويجية مخصصة للسوق القطري",
      client: "صيدليات سما (الدوحة، قطر)",
      goal: "تحويل عروض الصيدليات والمنتجات إلى فيديوهات ترويجية حيوية توقف التمرير وتناسب الجمهور القطري.",
      execution: "إنتاج متكامل من الفكرة والمونتاج السريع والموشن جرافيك مع مراعاة الهوية والذوق المحلي في قطر.",
      deliverable: "إعلانات عروض أسبوعية بإيقاع ديناميكي يرفع وقت المشاهدة.",
      cta: "شاهد أعمال الموشن",
    },
  },
  {
    id: "broadcast-tv",
    sector: null,
    route: "/works/tv",
    en: {
      tag: "Qatar & Broadcast · TV & Events",
      title: "Broadcast Commercials & Sports Storytelling",
      client: "Al Rayyan Club (Qatar) & TV Commercial Campaigns",
      goal: "Deliver broadcast-standard brand spots and event films with emotional pacing and crisp finishing.",
      execution: "Full post-production lifecycle covering narrative cut, sound design, color grading, and broadcast-ready mastering.",
      deliverable: "16:9 TV commercials and sports documentary edits ready for air and streaming.",
      cta: "Watch TV & Broadcast",
    },
    ar: {
      tag: "قطر والبث · إعلانات TV وفعاليات",
      title: "إعلانات تلفزيونية وتغطيات رياضية سينمائية",
      client: "نادي الريان القطري وحملات إعلانات TV",
      goal: "تقديم سبوتات إعلانية وأفلام فعاليات بجودة بث تلفزيوني وسرد بصري متماسك.",
      execution: "إدارة مرحلة ما بعد الإنتاج بالكامل: بناء القصة، المونتاج، تصحيح الألوان، هندسة الصوت، والتسليم الجاهز للبث.",
      deliverable: "إعلانات تلفزيونية 16:9 وأفلام تغطيات جاهزة للعرض على القنوات والمنصات.",
      cta: "شاهد أعمال التلفزيون",
    },
  },
];

export const EXPERIENCE_HIGHLIGHTS = [
  {
    company: "Virone Media",
    locationEn: "UAE · Remote",
    locationAr: "الإمارات · عن بُعد",
    roleEn: "Video Editor & AI Content Creator",
    roleAr: "مونتير وصانع إعلانات AI",
  },
  {
    company: "SAMAA Pharmacies",
    locationEn: "Doha, Qatar · Remote",
    locationAr: "الدوحة، قطر · عن بُعد",
    roleEn: "Video Editor & Motion Designer",
    roleAr: "مونتير ومصمم موشن جرافيك",
  },
  {
    company: "ADFAZ",
    locationEn: "Saudi Arabia · Remote",
    locationAr: "السعودية · عن بُعد",
    roleEn: "Creative Video Editor & AI Specialist",
    roleAr: "مونتير إبداعي ومختص ذكاء اصطناعي",
  },
  {
    company: "Zahrat Haneen Pharmacies",
    locationEn: "Saudi Arabia · Remote",
    locationAr: "السعودية · عن بُعد",
    roleEn: "Video Editor & Motion Designer",
    roleAr: "مونتير ومصمم موشن جرافيك",
  },
  {
    company: "Al Rayyan Club",
    locationEn: "Doha, Qatar · On-Site",
    locationAr: "الدوحة، قطر · حضوري",
    roleEn: "Video Editor & Content Creator",
    roleAr: "مونتير وصانع محتوى مرئي",
  },
  {
    company: "Uni Group & Infinix",
    locationEn: "Egypt",
    locationAr: "مصر",
    roleEn: "Freelance Video Editor",
    roleAr: "مونتير فيديو لإعلانات السوشيال",
  },
];

export const PRODUCTION_TOOLS = [
  "Adobe After Effects",
  "Adobe Premiere Pro",
  "Photoshop & Illustrator",
  "Google Veo & Flow",
  "Runway / Pika",
  "Seedance 2.0",
  "HeyGen AI",
  "Midjourney",
];

export const PROCESS_STEPS = [
  {
    n: "01",
    en: {
      title: "Brief & Goal",
      desc: "Share your product, target audience (Egypt or Gulf), platform, and campaign goal in under 2 minutes.",
    },
    ar: {
      title: "الفكرة والهدف",
      desc: "تبعتلي تفاصيل المنتج والسوق المستهدف (مصر أو الخليج) والهدف من الإعلان في أقل من دقيقتين.",
    },
  },
  {
    n: "02",
    en: {
      title: "Hook & Storyboard",
      desc: "We align on the opening 3-second hook, script direction, dialect, and visual style before production starts.",
    },
    ar: {
      title: "الهوك والستوري بورد",
      desc: "نتفق على خطّاف أول 3 ثواني، السكربت واللهجة، والتصور البصري قبل ما نبدأ التنفيذ.",
    },
  },
  {
    n: "03",
    en: {
      title: "Production & Polish",
      desc: "AI scene creation, motion graphics, fast-paced editing, sound design, and color grading built for retention.",
    },
    ar: {
      title: "التنفيذ والمونتاج",
      desc: "توليد مشاهد AI وموشن جرافيك ومونتاج سريع وهندسة صوت وتصحيح ألوان لرفع الاحتفاظ بالمشاهد.",
    },
  },
  {
    n: "04",
    en: {
      title: "Fast Delivery",
      desc: "Receive launch-ready exports (9:16 or 16:9) in typically 3–5 days, with smooth refinements until approved.",
    },
    ar: {
      title: "تسليم سريع وتعديلات",
      desc: "تستلم الفيديو جاهز للنشر والإعلان (9:16 أو 16:9) خلال 3–5 أيام في المتوسط مع تعديلات سلسة حتى الاعتماد.",
    },
  },
];

export const ENGAGEMENT_PACKAGES = [
  {
    key: "single",
    popular: false,
    en: {
      badge: "Best to Start",
      title: "Single Hero Ad",
      subtitle: "Test a new AI ad or launch one flagship product.",
      points: [
        "1 high-impact video (AI Ad, Motion, or Pro Edit)",
        "9:16 vertical for Reels, TikTok & Snapchat (or 16:9)",
        "Sound design, pacing & localized Arabic/English copy",
        "Fast turnaround + revision round included",
      ],
      cta: "Select Single Ad",
    },
    ar: {
      badge: "الأفضل للبداية",
      title: "إعلان واحد تجريبي",
      subtitle: "مثالي لتجربة إعلانات الـ AI أو إطلاق منتج جديد بقوة.",
      points: [
        "فيديو إعلاني واحد عالي التأثير (AI أو موشن أو مونتاج)",
        "مقاس 9:16 جاهز لريلز وتيك توك وسناب شات (أو 16:9)",
        "هندسة صوت ومؤثرات مع صياغة مناسبة للسوق الخليجي أو المصري",
        "تسليم سريع مع جولة تعديلات مضمونة",
      ],
      cta: "اختار إعلان واحد",
    },
  },
  {
    key: "monthly",
    popular: true,
    en: {
      badge: "Most Popular",
      title: "Monthly Brand Partner",
      subtitle: "For e-commerce, perfume & pharmacy brands scaling ads.",
      points: [
        "4 to 8 performance-focused videos every month",
        "Consistent visual identity tailored to KSA, UAE, Qatar or Egypt",
        "Mix of AI ads, motion offers & high-retention UGC edits",
        "Priority turnaround & direct WhatsApp workflow",
      ],
      cta: "Select Monthly Retainer",
    },
    ar: {
      badge: "الأكثر طلباً للبراندات",
      title: "باقة شهرية للبراندات",
      subtitle: "لمتاجر العطور والصيدليات والبراندات اللي بتشتغل إعلانات باستمرار.",
      points: [
        "من 4 إلى 8 فيديوهات إعلانية عالية الأداء شهرياً",
        "هوية بصرية موحدة ومتوافقة مع السوق السعودي أو الخليجي أو المصري",
        "تنوع بين إعلانات AI وموشن عروض ومونتاج UGC",
        "أولوية في التنفيذ ومتابعة مباشرة على واتساب",
      ],
      cta: "اختار الباقة الشهرية",
    },
  },
  {
    key: "campaign",
    popular: false,
    en: {
      badge: "Full Production",
      title: "Campaign / TV Launch",
      subtitle: "End-to-end production for seasonal launches & broadcast.",
      points: [
        "Multi-video campaign (hero commercial + social cutdowns)",
        "Storyboard, voiceover direction, AI visuals & motion graphics",
        "Broadcast-ready 16:9 TV masters + 9:16 digital versions",
        "Dedicated creative direction from concept to final export",
      ],
      cta: "Select Campaign Launch",
    },
    ar: {
      badge: "إنتاج متكامل",
      title: "حملة إطلاق / إعلان TV",
      subtitle: "للحملات الموسمية وإطلاق البراندات والإعلانات التلفزيونية.",
      points: [
        "حملة متعددة الفيديوهات (إعلان رئيسي + نسخ قصيرة للسوشيال)",
        "ستوري بورد وتوجيه تعليق صوتي ومشاهد AI وموشن جرافيك",
        "نسخ 16:9 بجودة البث التلفزيوني + نسخ 9:16 للمنصات",
        "إشراف إبداعي كامل من الفكرة لحد التسليم النهائي",
      ],
      cta: "اختار حملة متكاملة",
    },
  },
];

export const BRIEF_SERVICES = [
  { key: "ai", en: "AI Video Ad", ar: "إعلان بالذكاء الاصطناعي" },
  { key: "motion", en: "Motion Graphics", ar: "موشن جرافيك" },
  { key: "editing", en: "Video Editing / Reels", ar: "مونتاج فيديو / ريلز" },
  { key: "tv", en: "TV & Broadcast", ar: "إعلان تلفزيوني / بث" },
];

export const BRIEF_MARKETS = [
  { key: "ksa", en: "Saudi Arabia", ar: "السعودية" },
  { key: "uae", en: "UAE", ar: "الإمارات" },
  { key: "qatar", en: "Qatar", ar: "قطر" },
  { key: "egypt", en: "Egypt", ar: "مصر" },
  { key: "other", en: "Other / Global", ar: "سوق آخر / عالمي" },
];

export function buildBriefMessage({ ar, service, industry, pkg, market, brandName, note, refVideo }) {
  const svcObj = BRIEF_SERVICES.find((s) => s.key === service) || BRIEF_SERVICES[0];
  const pkgObj = ENGAGEMENT_PACKAGES.find((p) => p.key === pkg) || ENGAGEMENT_PACKAGES[0];
  const mktObj = BRIEF_MARKETS.find((m) => m.key === market) || BRIEF_MARKETS[0];

  if (ar) {
    const lines = [
      "مرحباً محمد، عايز نبدأ شغل على مشروع فيديو جديد:",
      `• نوع الخدمة: ${svcObj.ar}`,
      industry ? `• مجال النشاط: ${industry}` : null,
      `• نظام العمل: ${pkgObj.ar.title}`,
      `• السوق المستهدف: ${mktObj.ar}`,
      brandName?.trim() ? `• اسم البراند: ${brandName.trim()}` : null,
      refVideo ? `• فيديو مرجعي من البورتفوليو: ${refVideo}` : null,
      note?.trim() ? `• تفاصيل إضافية: ${note.trim()}` : null,
    ].filter(Boolean);
    return lines.join("\n");
  }

  const lines = [
    "Hi Mohamed, I'd like to start a new video project:",
    `• Service: ${svcObj.en}`,
    industry ? `• Industry: ${industry}` : null,
    `• Scope: ${pkgObj.en.title}`,
    `• Target Market: ${mktObj.en}`,
    brandName?.trim() ? `• Brand: ${brandName.trim()}` : null,
    refVideo ? `• Reference from portfolio: ${refVideo}` : null,
    note?.trim() ? `• Notes: ${note.trim()}` : null,
  ].filter(Boolean);
  return lines.join("\n");
}
