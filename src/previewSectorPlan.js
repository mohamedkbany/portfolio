// PREVIEW-ONLY SECTOR & WORKS REORGANIZATION PLAN (branch: preview/sectors-reorg)
// Does NOT modify production Firestore. Lets the owner visually review the cleaned
// 10-industry classification AND /works/ai + /works/motion ranking
// (1- Visual Quality, 2- Execution Precision, 3- Newest Upload Date) before writing to Firestore.

// The two YouTube videos currently living only in the `Logos` collection.
export const PREVIEW_LOGO_EXTRAS = [
  {
    id: "preview-logo-sunsilk",
    title: "Zahra Hanen Pharmacy - Sunsilk Shampoo (AI Ad)",
    url: "https://youtube.com/shorts/VRfw2TQ7Irw",
    category: "ai",
    type: "short",
    sectors: ["beauty", "pharmacy"],
  },
  {
    id: "preview-logo-gallery",
    title: "Gallery - Nada Al-Ateeq Reel 1",
    url: "https://youtube.com/shorts/sDk0hkR3CsQ",
    category: "ai",
    type: "short",
    sectors: ["ugc"],
  },
];

// Dev-only local Tier-1 + UGC + user-added new works from D:\cv17, D:\cv18, D:\cv19 (42 videos).
// Served exclusively by Vite dev middleware (`/__local_video/...` & `/__local_thumb/...`).
// Automatically omitted in `vite build` / Vercel Preview deployments until uploaded to YouTube Unlisted.
export const PREVIEW_LOCAL_EXTRAS = import.meta.env.DEV
  ? [
      // Perfume (AI)
      { id: "cv17-scenta-asad", title: "SCENTA Beauty - Lattafa Asad (New · cv17)", url: "/__local_video/cv17-scenta-asad.mp4", category: "ai", type: "short", sectors: ["perfume"] },
      { id: "cv17-lattafa-kingdom", title: "Lattafa - The Kingdom (New · cv17)", url: "/__local_video/cv17-lattafa-kingdom.mp4", category: "ai", type: "short", sectors: ["perfume"] },
      { id: "cv18-scenta-v31", title: "SCENTA Beauty - Khamrah Velvet (New · cv18)", url: "/__local_video/cv18-scenta-v31.mp4", category: "ai", type: "short", sectors: ["perfume"] },
      { id: "cv17-lattafa-jusoor", title: "Lattafa - Jusoor Luxury (New · cv17)", url: "/__local_video/cv17-lattafa-jusoor.mp4", category: "ai", type: "short", sectors: ["perfume"] },
      { id: "cv17-perfume-gold", title: "Luxury Gold Perfume Arch (New · cv17)", url: "/__local_video/cv17-perfume-gold.mp4", category: "ai", type: "short", sectors: ["perfume"] },
      { id: "cv17-perfume-cinnamon", title: "Oriental Cinnamon & Dates Perfume (New · cv17)", url: "/__local_video/cv17-perfume-cinnamon.mp4", category: "ai", type: "short", sectors: ["perfume"] },

      // Occasions (AI)
      { id: "cv19-opg-newyear3", title: "OPG - Happy New Year (New · cv19)", url: "/__local_video/cv19-opg-newyear3.mp4", category: "ai", type: "short", sectors: ["occasions"] },
      { id: "cv19-opg-christmas", title: "OPG - Merry Christmas (New · cv19)", url: "/__local_video/cv19-opg-christmas.mp4", category: "ai", type: "short", sectors: ["occasions"] },
      { id: "cv19-saur-qatar", title: "Saur Qatar - National Day Film (New · cv19)", url: "/__local_video/cv19-saur-qatar.mp4", category: "ai", type: "long", sectors: ["occasions"] },
      { id: "cv18-sama-national-day", title: "Sama Pharmacy - Qatar National Day (New · cv18)", url: "/__local_video/cv18-sama-national-day.mp4", category: "ai", type: "short", sectors: ["occasions", "pharmacy"] },
      { id: "cv18-uae-union-55-v2", title: "UAE 55th Union Day - Family Film (New · cv18)", url: "/__local_video/cv18-uae-union-55-v2.mp4", category: "ai", type: "short", sectors: ["occasions"] },
      { id: "cv18-uae-union-55-v1", title: "UAE 55th Union Day - Heritage Diorama (New · cv18)", url: "/__local_video/cv18-uae-union-55-v1.mp4", category: "ai", type: "short", sectors: ["occasions"] },
      { id: "cv18-opg-snowman", title: "OPG - New Year Snowman (New · cv18)", url: "/__local_video/cv18-opg-snowman.mp4", category: "ai", type: "short", sectors: ["occasions"] },
      { id: "cv19-zahra-ny-qv", title: "Zahra Hanen - QV New Year Penguins (New · cv19)", url: "/__local_video/cv19-zahra-ny-qv.mp4", category: "ai", type: "short", sectors: ["occasions", "pharmacy"] },
      { id: "cv19-zahra-ny-bioderma", title: "Zahra Hanen - Bioderma Snowman (New · cv19)", url: "/__local_video/cv19-zahra-ny-bioderma.mp4", category: "ai", type: "short", sectors: ["occasions", "pharmacy", "beauty"] },
      { id: "cv19-zahra-ny-laroche", title: "Zahra Hanen - La Roche-Posay New Year (New · cv19)", url: "/__local_video/cv19-zahra-ny-laroche.mp4", category: "ai", type: "short", sectors: ["occasions", "pharmacy", "beauty"] },

      // Trends (AI)
      { id: "cv18-sama-gta", title: "Sama Pharmacy - GTA Trend (New · cv18)", url: "/__local_video/cv18-sama-gta.mp4", category: "ai", type: "short", sectors: ["trends", "pharmacy"] },
      { id: "cv18-zahra-gta", title: "Zahra Hanen - GTA Trend (New · cv18)", url: "/__local_video/cv18-zahra-gta.mp4", category: "ai", type: "short", sectors: ["trends", "pharmacy"] },
      { id: "cv17-ajman-1", title: "Ajman Heritage to Future - Film 1 (New · cv17)", url: "/__local_video/cv17-ajman-1.mp4", category: "ai", type: "short", sectors: ["trends", "occasions"] },
      { id: "cv17-ajman-2", title: "Ajman Heritage to Future - Film 2 (New · cv17)", url: "/__local_video/cv17-ajman-2.mp4", category: "ai", type: "short", sectors: ["trends"] },
      { id: "cv17-ajman-3", title: "Ajman Heritage to Future - Film 3 (New · cv17)", url: "/__local_video/cv17-ajman-3.mp4", category: "ai", type: "short", sectors: ["trends"] },
      { id: "cv18-virone-v30", title: "Virone Media - Diamond Luxury Trend (New · cv18)", url: "/__local_video/cv18-virone-v30.mp4", category: "ai", type: "long", sectors: ["trends"] },

      // Fashion (AI)
      { id: "cv17-lv-dubai", title: "Luxury Fashion Film - Dubai & LV (New · cv17)", url: "/__local_video/cv17-lv-dubai.mp4", category: "ai", type: "short", sectors: ["fashion"] },
      { id: "cv18-bridal-v28", title: "Bridal & Luxury Wedding Fashion (New · cv18)", url: "/__local_video/cv18-bridal-v28.mp4", category: "ai", type: "short", sectors: ["fashion", "occasions"] },

      // Food (AI)
      { id: "cv18-nema-1", title: "Ne'ma UAE - 3D Chef Culinary Ad (New · cv18)", url: "/__local_video/cv18-nema-1.mp4", category: "ai", type: "short", sectors: ["food"] },
      { id: "cv18-nema-3", title: "Ne'ma UAE - Artisan Bread & Pizza (New · cv18)", url: "/__local_video/cv18-nema-3.mp4", category: "ai", type: "short", sectors: ["food"] },
      { id: "cv18-nema-2", title: "Ne'ma UAE - Family Table (New · cv18)", url: "/__local_video/cv18-nema-2.mp4", category: "ai", type: "short", sectors: ["food"] },
      { id: "cv17-berry-tea", title: "Berry Tea - Lifestyle Ad (New · cv17)", url: "/__local_video/cv17-berry-tea.mp4", category: "ai", type: "short", sectors: ["food"] },

      // Pharmacy & Beauty (AI + Motion)
      { id: "cv19-sama-moisturizer", title: "Sama Pharmacy - Winter Moisturizer (New · cv19)", url: "/__local_video/cv19-sama-moisturizer.mp4", category: "ai", type: "short", sectors: ["pharmacy", "beauty"] },
      { id: "cv19-sama-pearl", title: "Sama Pharmacy - The Pearl Branch Opening (New · cv19)", url: "/__local_video/cv19-sama-pearl.mp4", category: "ai", type: "short", sectors: ["pharmacy", "occasions"] },
      { id: "cv19-sama-mum2", title: "Sama Pharmacy - Mium Lab Sugar-Free Gummies (New · cv19)", url: "/__local_video/cv19-sama-mum2.mp4", category: "motion", type: "short", sectors: ["pharmacy", "food"] },
      { id: "cv19-sama-penduline", title: "Sama Pharmacy - Penduline Kids Care (New · cv19)", url: "/__local_video/cv19-sama-penduline.mp4", category: "ai", type: "short", sectors: ["pharmacy", "beauty"] },
      { id: "cv18-sama-haircare", title: "Sama Pharmacy - Vichy Dercos Hair Care (New · cv18)", url: "/__local_video/cv18-sama-haircare.mp4", category: "motion", type: "short", sectors: ["beauty", "pharmacy"] },
      { id: "cv18-sama-eyecare", title: "Sama Pharmacy - Vichy Eye Care (New · cv18)", url: "/__local_video/cv18-sama-eyecare.mp4", category: "motion", type: "short", sectors: ["beauty", "pharmacy"] },
      { id: "cv19-sama-nizoral", title: "Sama Pharmacy - Nizoral Care (New · cv19)", url: "/__local_video/cv19-sama-nizoral.mp4", category: "ai", type: "short", sectors: ["pharmacy", "beauty"] },

      // UGC (AI)
      { id: "cv18-zahra-ugc-cleanser", title: "Zahra Hanen - Cleanser UGC (New · cv18)", url: "/__local_video/cv18-zahra-ugc-cleanser.mp4", category: "ai", type: "short", sectors: ["ugc", "beauty"] },
      { id: "cv18-zahra-ugc-qv", title: "Zahra Hanen - QV & Cetaphil UGC (New · cv18)", url: "/__local_video/cv18-zahra-ugc-qv.mp4", category: "ai", type: "short", sectors: ["ugc", "pharmacy"] },
      { id: "cv18-zahra-ugc-sensodyne", title: "Zahra Hanen - Sensodyne UGC (New · cv18)", url: "/__local_video/cv18-zahra-ugc-sensodyne.mp4", category: "ai", type: "short", sectors: ["ugc", "pharmacy"] },
      { id: "cv18-zahra-ugc-bioderma", title: "Zahra Hanen - Bioderma UGC (New · cv18)", url: "/__local_video/cv18-zahra-ugc-bioderma.mp4", category: "ai", type: "short", sectors: ["ugc", "beauty"] },

      // Electronics & Digital Apps (Motion)
      { id: "cv18-call99-3", title: "CALL 99 - Mobile Auto Mechanic Promo (New · cv18)", url: "/__local_video/cv18-call99-3.mp4", category: "motion", type: "short", sectors: ["electronics"] },
      { id: "cv18-call99-2", title: "CALL 99 - App UI Walkthrough (New · cv18)", url: "/__local_video/cv18-call99-2.mp4", category: "motion", type: "short", sectors: ["electronics"] },
      { id: "cv19-emirati-platform", title: "Emirati HR Council - Digital Platform (New · cv19)", url: "/__local_video/cv19-emirati-platform.mp4", category: "motion", type: "short", sectors: ["electronics", "trends"] },
    ]
  : [];

// Duplicate Firestore doc hidden from /works/ai (exact duplicate of 3hGcPf3u7ArbazAEQIkx in motion).
export const PREVIEW_HIDDEN_DUPLICATES = new Set(["My7eFIOcz9D1Ce6areKC"]);

// Exact curated, cleaned & ranked order per industry.
export const PREVIEW_SECTOR_ORDER = {
  perfume: [
    "fVVjmUhTAcMwOF7EdBHh",
    "78iQa3ONcnlxouYDYpst",
    "cv17-scenta-asad",
    "cv17-lattafa-kingdom",
    "cv18-scenta-v31",
    "cv17-lattafa-jusoor",
    "YcYzhUvYGBgNSoU74DQW",
    "cv17-perfume-gold",
    "cv17-perfume-cinnamon",
    "A1AWGlmMN2G1Q8OHvIfp",
    "RVlloILjex0StqcA018H",
    "f7TOoFWsRxdDdjiImqVp",
    "soesy1bMWaSbgRn1tXNr",
    "0fS7skNm4paHowgYs1Mi",
    "56b3vr3mRpnv68ZJI4G7",
  ],

  pharmacy: [
    "cv19-sama-moisturizer",
    "cv19-sama-mum2",
    "cv19-sama-pearl",
    "cv19-sama-penduline",
    "cv18-sama-national-day",
    "cv19-sama-nizoral",
    "cv19-zahra-ny-qv",
    "cv19-zahra-ny-bioderma",
    "cv19-zahra-ny-laroche",
    "YjHrzF47akwoqnHMXwcB",
    "cv18-sama-haircare",
    "cv18-sama-eyecare",
    "WDwSG6wR3HJtffapfxz1",
    "dAypuEvRscboPOozfqPJ",
    "3OLeMMLDh9GhCJpkbrgO",
    "LHH1q6pC4cHHVpefTM1p",
    "TzsgWfpZZdMX7GcuevZa",
    "NgDAz6a6KjAuSqXuHOi1",
    "3hGcPf3u7ArbazAEQIkx",
    "KqB3EBW13z80HxRs1evG",
    "0zAPG02RBHPSndmjXKPO",
    "61dRRMKKFq7r5K2vrpM9",
    "Gw9NfGYNatCaLcHkX4JF",
    "95SUinFLEnZzMh9YAW97",
    "bqk6ivLdxUDUCjBVw91b",
    "N8DxD2PUd23t6aUYeQhF",
    "dZGV9U8JwbpBAn8QQNFS",
    "BrIJ3YGI2OXn0mSvL0cB",
    "fmBrT0R355zj4SKKW44s",
    "pBx9i4ZWJNClm7epIL4Z",
    "1K3zwfSv9lIHivac3nbJ",
    "B08qy7xktOqzsAEcnuID",
    "hA40dInbLa9acRGEqIYQ",
    "CQiRltF4mU4FXJ7CRGG0",
    "uVEyOAdYWd02p8sTVZvW",
    "frNpCX601Zds9mwEXBus",
    "84RM6EfTmFgMbEupXA7W",
    "MVmvOCXvkWhbVXbrAYni",
    "O68m4ZKDJy5aA959Aovs",
    "qXaVa7gkZzo9TsuZJS6N",
    "0sq1939bY40CV3QNoKZy",
    "5ncqqZTJyt9uOXqaYpVx",
    "preview-logo-sunsilk",
    "hbwFmvApkedhcbnIr65W",
    "WhN9PLWR70EoaMMdn3S7",
    "Qr2iUxembGfxkEwbI3XY",
    "8AGPwl5oZ0eGFTbFm3TI",
    "Yq0WKRJppiZN2w0U0ANc",
    "g5JlmTtfw8Y1m9mskI8S",
    "0nDwoBuUJFk39OXhTmJX",
  ],

  occasions: [
    "cv19-opg-newyear3",
    "cv19-opg-christmas",
    "cv19-saur-qatar",
    "cv19-sama-pearl",
    "cv18-sama-national-day",
    "cv18-uae-union-55-v2",
    "cv18-uae-union-55-v1",
    "cv19-zahra-ny-qv",
    "cv19-zahra-ny-bioderma",
    "cv19-zahra-ny-laroche",
    "cv18-opg-snowman",
    "YjHrzF47akwoqnHMXwcB",
    "TzsgWfpZZdMX7GcuevZa",
    "frNpCX601Zds9mwEXBus",
    "f7TOoFWsRxdDdjiImqVp",
    "iBt8uMUJSQN4mN0ZInLs",
    "bhK3cEw6g6MRYHod8m7u",
    "atWNPqp2HsUGRNUTtfdN",
    "GNZlH71Rn2K2usg0DBVC",
    "VYf7l0DfS3rU3SWGRTc7",
    "AomdJFVHVoM1SKFVYz5Y",
    "eUFvQA3cR007bQjWnFF1",
  ],

  trends: [
    "cv18-sama-gta",
    "cv18-zahra-gta",
    "OHkdV3yEbsNBHUsfCDXW",
    "vZ8i1FzD5dFeZgNg0l16",
    "m5PRfTg1JYxkvB754Vaz",
    "cv17-ajman-1",
    "cv17-ajman-2",
    "cv17-ajman-3",
    "cv18-virone-v30",
    "rFIxHaJ2tpK0c2SktM8P",
    "YcYzhUvYGBgNSoU74DQW",
    "Bo8jdDQg2m2j0xsuxUtg",
    "1oLGnBayGDfujZRuwuQl",
    "W9B8tP08mR3WIxDAaOHJ",
    "G72LAWK6sp8Cw0XK5XGN",
    "LDCkgpusvbsFXB3H6Iy5",
    "f54rkZwJtt0ogobDeMiF",
    "N8DxD2PUd23t6aUYeQhF",
    "pBx9i4ZWJNClm7epIL4Z",
    "BVIlxQ0ox5ku7b59sUNj",
  ],

  fashion: [
    "cv17-lv-dubai",
    "cv18-bridal-v28",
    "Bo8jdDQg2m2j0xsuxUtg",
    "ANTnIyQAIvStKfVQpe5K",
    "oGE1JKp980Z8wNOW9wAc",
    "BRAu1CaeWlVYT0DtYLh1",
    "Dv8mungoZEYxWtOZNNNe",
    "vVA9QYlf0Kp985L6UrmM",
    "8I0A8wX4Vb77n6i59lcl",
    "WhLFHk2JdpECOgfe7pP2",
    "G0KZdL7p3O7wyOArEDb1",
    "e6MSsCtRRKtC34wOBGaa",
    "HuamqMxp7iKJfZjF4f1R",
    "BoWYY0kCRxdHXk4Y41nf",
    "1Zb06AhULVBRjIfkG3Xn",
    "rMHIgfqZchymsNmclPBA",
    "SOY0F5dRoxX2V02Pkx93",
    "l4vbQROMixmynJfxcd5c",
    "UeVBcbGY6rpuETzvtrxJ",
    "6iNa1l6HFrKNIaOGUJlW",
    "CyKhSkOXMZy5QlhKHoX0",
    "XtMsNvw5MBDMbdV6iJlV",
    "Y0e1v4pvGPIw0O8M7r7Y",
    "1SAv8iXemRTWBM1OINcB",
    "e6kky1FgaIytsGKOPiPh",
    "atWNPqp2HsUGRNUTtfdN",
    "iBt8uMUJSQN4mN0ZInLs",
    "E2YBRrgXRGXIrbJ92Byg",
    "ZealsShY9cdcgtDabLkb",
    "emlkEN3qPRQQnAOoDMhP",
    "QJv6uAUxdwmQHOftL321",
    "66SkyozElMMAT2wFzKSa",
    "22NPO2J7rZrAKkWBhFFm",
    "Z7BScWIwzyJaQTfb16mH",
  ],

  beauty: [
    "cv19-sama-moisturizer",
    "cv18-sama-haircare",
    "cv18-sama-eyecare",
    "cv19-sama-penduline",
    "cv19-sama-nizoral",
    "3hGcPf3u7ArbazAEQIkx",
    "95SUinFLEnZzMh9YAW97",
    "KqB3EBW13z80HxRs1evG",
    "CQiRltF4mU4FXJ7CRGG0",
    "wFbNH0k9PxaPZ5x3BeNp",
    "A8A7UsglbQyfZHZn6ado",
    "eVvsYrluWRbIF6FykJwG",
    "preview-logo-sunsilk",
    "uEPkVniZZbbw7j0HfvWo",
    "naMpJaZiminEdFQJmdnp",
    "hbwFmvApkedhcbnIr65W",
    "bJXtG7DJaMdVJM5WYATs",
    "uN73Rz0ZwEcpLRHaBi8n",
    "KQHO3aE6JIuLrMwwFjSr",
    "wo5lEiCOqzgBwo1SAagT",
  ],

  ugc: [
    "cv18-zahra-ugc-cleanser",
    "cv18-zahra-ugc-qv",
    "cv18-zahra-ugc-bioderma",
    "cv18-zahra-ugc-sensodyne",
    "iYtW71Ng8bgCHYkuX6s1",
    "01QkZUeKD5FIeUvvpWBf",
    "sector-zahra-0",
    "A4uh0M9AU5Md6Wjhi7yy",
    "sector-zahra-1",
    "FKmAWEKM9u1iAegtvr83",
    "sector-zahra-2",
    "eifJYy7hEQ7LJhsnK4eq",
    "sector-zahra-3",
    "2epazZK8MBttJn9gy7X8",
    "sector-zahra-4",
    "zuqtPXILpuQwC4NYbh3d",
    "sector-zahra-5",
    "preview-logo-gallery",
  ],

  food: [
    "cv18-nema-1",
    "cv18-nema-3",
    "cv18-nema-2",
    "cv19-sama-mum2",
    "cv17-berry-tea",
    "XFYCSrci6QDqtqAXMuZ6",
    "VTHWTkmuPbUVfJDkxBGm",
    "RLKlQ8PYLSCF4e2mnqjV",
    "WmIlW69awGEEDjLPd0nH",
    "0DZtxYA4YAekjVQEomB6",
    "Y0nXjg4X3XHanlPWezwO",
    "AomdJFVHVoM1SKFVYz5Y",
    "Ez9rYO015B3FxH2dwTIY",
    "BVIlxQ0ox5ku7b59sUNj",
  ],

  electronics: [
    "m5PRfTg1JYxkvB754Vaz",
    "cv18-call99-3",
    "cv18-call99-2",
    "cv19-emirati-platform",
    "LVLrPDHPriS2FlnEwLMD",
    "5KjyMlLimys0b7fMwaUJ",
    "9Kkhc39qcjLTfBq6AUDR",
    "AIdpFFFwvmIZP4b2IDwe",
    "Gohp8IObE7dy2V3Pipei",
    "Le9Q4uQcfZCR6L48q7s3",
    "MyprpGEYAC8ekP9WYjRf",
    "SvRLzcSaC0ybU6R3v4Hb",
    "VuJRWJM95QjP6uxtr4oh",
    "cI2Uo5skBXyfh1hEmg3I",
    "ngAV1rUR5feX4T2G1O9d",
    "nlgl3K7icutCYhiytqhU",
    "vGgTn70rcNSmuUcgyvnI",
    "Mic8KPMPgeAbyhTO4xQY",
  ],

  sports: [
    "qrFp2h3DivDq3O82ig3k",
    "GNZlH71Rn2K2usg0DBVC",
    "VYf7l0DfS3rU3SWGRTc7",
    "XyFEnaH0VwlsKduk2uCD",
    "frNpCX601Zds9mwEXBus",
    "QWkrGvBblOJWOyzNvaAp",
    "fTPhakpw8YesNjdxJXjW",
    "bkNl8phg5FERc2rDOgFV",
  ],
};

// Re-ranked /works/ai (Short + Long) and /works/motion (Short) top showcase order.
// Follows the same criteria: 1- Visual Quality, 2- Execution Precision, 3- Newest Upload Date.
export const PREVIEW_WORKS_ORDER = {
  // Top hero order for /works/ai (Short) — newest & highest-impact pieces across every sector up front!
  ai_short: [
    "fVVjmUhTAcMwOF7EdBHh", // SCENTA - Lattafa Eclaire Pistache
    "cv18-sama-gta",        // Sama - GTA Trend (New)
    "cv17-scenta-asad",     // SCENTA - Lattafa Asad (New)
    "OHkdV3yEbsNBHUsfCDXW", // Virone Media - AI Ad 23
    "cv19-opg-newyear3",    // OPG - Happy New Year (New)
    "qrFp2h3DivDq3O82ig3k", // ARROWS - AI Sportswear
    "cv17-lv-dubai",        // Luxury Fashion Film - Dubai & LV (New)
    "78iQa3ONcnlxouYDYpst", // SCENTA - Lattafa Khamrah Pistache
    "cv18-zahra-gta",       // Zahra Hanen - GTA Trend (New)
    "cv19-sama-pearl",      // Sama - The Pearl Branch Opening (New)
    "cv17-lattafa-kingdom", // Lattafa - The Kingdom (New)
    "cv19-sama-moisturizer",// Sama - Winter Moisturizer (New)
    "cv18-nema-1",          // Ne'ma UAE - 3D Chef (New)
    "cv18-sama-national-day",// Sama - Qatar National Day (New)
    "cv19-opg-christmas",   // OPG - Merry Christmas (New)
    "W9B8tP08mR3WIxDAaOHJ", // Virone Media - AI Ad 1
    "Bo8jdDQg2m2j0xsuxUtg", // Virone Media - AI Ad 18
    "cv18-scenta-v31",      // SCENTA - Khamrah Velvet (New)
    "cv18-uae-union-55-v2", // UAE 55th Union Day (New)
    "cv19-sama-penduline",  // Sama - Penduline Kids Care (New)
    "cv17-ajman-1",         // Ajman Heritage to Future 1 (New)
    "rFIxHaJ2tpK0c2SktM8P", // Virone Media - AI Ad 22
    "YcYzhUvYGBgNSoU74DQW", // Virone Media - Coastal Perfume Film (AI Ad 21)
    "iYtW71Ng8bgCHYkuX6s1", // Zahra Hanen - Pampers UGC
    "cv18-bridal-v28",      // Bridal & Luxury Wedding (New)
    "cv17-lattafa-jusoor",  // Lattafa - Jusoor (New)
    "cv19-zahra-ny-qv",     // Zahra Hanen - QV New Year Penguins (New)
    "cv19-zahra-ny-bioderma",// Zahra Hanen - Bioderma Snowman (New)
    "cv19-sama-nizoral",    // Sama - Nizoral Care (New)
    "cv18-nema-3",          // Ne'ma UAE - Artisan Bread & Pizza (New)
    "3OLeMMLDh9GhCJpkbrgO", // Zahra Hanen - Magnesium (upgraded from #29!)
    "WDwSG6wR3HJtffapfxz1", // Sama - Games 2
    "LHH1q6pC4cHHVpefTM1p", // Sama - Games 1
    "TzsgWfpZZdMX7GcuevZa", // Sama - Back to School
    "XFYCSrci6QDqtqAXMuZ6", // Evan Coffee 4 (upgraded from #32!)
    "G72LAWK6sp8Cw0XK5XGN", // Virone Media - AI Ad 12
    "f54rkZwJtt0ogobDeMiF", // Rex Pet Lounge (upgraded from #35!)
    "LDCkgpusvbsFXB3H6Iy5", // Skidmo - AI Ad 6
    "dAypuEvRscboPOozfqPJ", // Sama - Veto Cream
    "eifJYy7hEQ7LJhsnK4eq", // Farha - UGC Ad 3
    "01QkZUeKD5FIeUvvpWBf", // Farha - UGC Ad 6
    "A4uh0M9AU5Md6Wjhi7yy", // Farha - UGC Ad 4
    "ANTnIyQAIvStKfVQpe5K", // Rounaq - AI Ad 2 (Month 3, upgraded from #37!)
    "cv18-zahra-ugc-cleanser",
    "cv18-zahra-ugc-qv",
    "cv18-zahra-ugc-bioderma",
    "cv18-zahra-ugc-sensodyne",
    "cv17-perfume-gold",
    "cv17-perfume-cinnamon",
    "cv18-uae-union-55-v1",
    "cv18-opg-snowman",
    "cv19-zahra-ny-laroche",
    "cv17-ajman-2",
    "cv17-ajman-3",
    "cv18-nema-2",
    "cv17-berry-tea",
    "preview-logo-sunsilk",
    "preview-logo-gallery",
  ],

  // /works/ai (Long) — Saur_Qatar 2 right at #1 alongside Jad vs Azad & Virone 13!
  ai_long: [
    "cv19-saur-qatar",      // Saur Qatar - National Day Film (New · Dec 2026)
    "vZ8i1FzD5dFeZgNg0l16", // Jad vs Azad | Episode 1: School (Nov 2026)
    "cv18-virone-v30",      // Virone Media - Diamond Luxury Trend (New · Nov 2026)
    "1oLGnBayGDfujZRuwuQl", // Virone Media - AI Ad 13 (Oct 2026)
    "0zAPG02RBHPSndmjXKPO", // Ondalenz - AI Ad (3D Pixar)
    "61dRRMKKFq7r5K2vrpM9", // Nubitron - AI Ad 3 (3D Pixar)
    "Gw9NfGYNatCaLcHkX4JF", // Nubitron - AI Ad (3D Pixar)
    "0DZtxYA4YAekjVQEomB6", // Via Michi Pizza - AI Ad 3
  ],

  // Re-ranked /works/motion (Short) — Sama mum 2 + Vichy + CALL 99 + Emirati Platform + top Sama/Infinix!
  motion_short: [
    "cv19-sama-mum2",       // Sama Pharmacy - Mium Lab Gummies (New · Dec 2026)
    "YjHrzF47akwoqnHMXwcB", // Sama Pharmacy - White Friday (Nov 2026)
    "m5PRfTg1JYxkvB754Vaz", // CALL 99 | App Motion Promo (Nov 2026)
    "cv18-sama-haircare",   // Sama Pharmacy - Vichy Dercos Hair Care (New · Nov 2026)
    "cv19-emirati-platform",// Emirati HR Council - Digital Platform (New · Dec 2026)
    "KqB3EBW13z80HxRs1evG", // Sama Pharmacy - Derma Bella Offers
    "3hGcPf3u7ArbazAEQIkx", // Sama Pharmacy - O'Keeffe's Products
    "cv18-sama-eyecare",    // Sama Pharmacy - Vichy Eye Care (New · Nov 2026)
    "cv18-call99-3",        // CALL 99 - Mobile Auto Mechanic Promo (New · Dec 2026)
    "95SUinFLEnZzMh9YAW97", // Sama Pharmacy - By Liter (laCabine)
    "CQiRltF4mU4FXJ7CRGG0", // Sama Pharmacy - Motion Ad 3 (laCabine Vit-C — upgraded from #20!)
    "1K3zwfSv9lIHivac3nbJ", // Sama Pharmacy - 50% Off (upgraded from #22!)
    "cv18-call99-2",        // CALL 99 - App UI Walkthrough (New · Nov 2026)
    "uVEyOAdYWd02p8sTVZvW", // Sama Pharmacy - Offers 6
    "BrIJ3YGI2OXn0mSvL0cB", // Sama Pharmacy - August Offers (upgraded from #18!)
    "hA40dInbLa9acRGEqIYQ", // Sama Pharmacy - Motion Ad 1 (DNA Helix — upgraded from #15!)
    "5KjyMlLimys0b7fMwaUJ", // Smartwatch Promo
    "AIdpFFFwvmIZP4b2IDwe", // Infinix XWATCH XW4E
    "Gohp8IObE7dy2V3Pipei", // Infinix XBUDS N4 Pro (XE32)
    "SvRLzcSaC0ybU6R3v4Hb", // Infinix XWATCH H4 (XW4L)
    "9Kkhc39qcjLTfBq6AUDR", // Infinix XBUDS 3 Loop
    "VuJRWJM95QjP6uxtr4oh", // Infinix XBUDS 3 Loop 2
    "Se6fAvwcvmiqyO1jRwm4", // Omar Elfarouk - Motion Ad
    "vGgTn70rcNSmuUcgyvnI", // Infinix XWATCH 3 Plus 1
    "cI2Uo5skBXyfh1hEmg3I", // Infinix XWATCH 3 Plus 2
    "ngAV1rUR5feX4T2G1O9d", // Infinix Smart Watches
    "nlgl3K7icutCYhiytqhU", // Infinix XBUDS XE30s
    "KQHO3aE6JIuLrMwwFjSr", // Garnier - Motion Ad
    "MxW5nRFtKXZY4ONrLT0N", // Abduljabbar Sharahili - Motion Ad (Month 2)
    "wo5lEiCOqzgBwo1SAagT", // Abduljabbar Sharahili - Motion Ad
    "15X0ejP4hVsni7cHzJ0S", // V3 - Motion Ad 3 (demoted from #8)
    "mF3osi5NtE1oJnQtXocB", // Khalees Store (demoted from #11)
    "Mic8KPMPgeAbyhTO4xQY", // Social Media Promo (demoted from #17)
    "Yq0WKRJppiZN2w0U0ANc", // Zahra Hanen - Gift Bag
    "g5JlmTtfw8Y1m9mskI8S", // Pampers - Motion Ad
    "0nDwoBuUJFk39OXhTmJX", // Pharmacy - Motion Ad 1
    "jSdu1rJcD7NpUxsjP44V", // Shaker - Motion Ad (Month 2)
  ],
};

// Clearer preview titles for videos whose Firestore title was generic or mismatched.
export const PREVIEW_TITLE_OVERRIDES = {
  LVLrPDHPriS2FlnEwLMD: "Abdul Salam Al Ouda - Steam Iron 1500W (AI Ad)",
  e6kky1FgaIytsGKOPiPh: "Shaker Al Qahtani - Women's Heels (AI Ad)",
  atWNPqp2HsUGRNUTtfdN: "Abdul Salam Al Ouda - Founding Day Jackets (AI Ad)",
  bhK3cEw6g6MRYHod8m7u: "Shaker Al Obaidan - Founding Day Decor (AI Ad)",
  RVlloILjex0StqcA018H: "Rounaq - Perfume Ad (AI Ad)",
  Y0nXjg4X3XHanlPWezwO: "Green Mix - Healthy Salad (AI Ad)",
  eVvsYrluWRbIF6FykJwG: "Rounaq - Skincare Routine (AI Ad)",
  wFbNH0k9PxaPZ5x3BeNp: "Rounaq - Glam Beauty (AI Ad)",
  AomdJFVHVoM1SKFVYz5Y: "Ghada Al Fawzan - Eid Coffee & Maamoul (AI Ad)",
  Le9Q4uQcfZCR6L48q7s3: "Verda Store - Electric Toothbrush (AI Ad)",
  YcYzhUvYGBgNSoU74DQW: "Virone Media - Coastal Perfume Film (AI Ad)",
};

export function applyPreviewWorksOrder(docs) {
  const seen = new Set();
  const merged = [];
  for (const v of [...(docs || []), ...PREVIEW_LOGO_EXTRAS, ...PREVIEW_LOCAL_EXTRAS]) {
    if (!v || !v.id || PREVIEW_HIDDEN_DUPLICATES.has(v.id) || seen.has(v.id)) continue;
    seen.add(v.id);
    const title = PREVIEW_TITLE_OVERRIDES[v.id] || v.title;
    merged.push(title !== v.title ? { ...v, title } : v);
  }

  const rankMaps = {
    ai_short: new Map(PREVIEW_WORKS_ORDER.ai_short.map((id, i) => [id, i])),
    ai_long: new Map(PREVIEW_WORKS_ORDER.ai_long.map((id, i) => [id, i])),
    motion_short: new Map(PREVIEW_WORKS_ORDER.motion_short.map((id, i) => [id, i])),
  };

  return merged.sort((a, b) => {
    const ka = `${a.category}_${a.type || "short"}`;
    const kb = `${b.category}_${b.type || "short"}`;
    if (ka === kb && rankMaps[ka]) {
      const ra = rankMaps[ka].has(a.id) ? rankMaps[ka].get(a.id) : 10000 + (a.order ?? 9999);
      const rb = rankMaps[kb].has(b.id) ? rankMaps[kb].get(b.id) : 10000 + (b.order ?? 9999);
      if (ra !== rb) return ra - rb;
    }
    return (a.order ?? 0) - (b.order ?? 0);
  });
}
