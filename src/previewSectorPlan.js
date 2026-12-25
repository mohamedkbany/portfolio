// PREVIEW-ONLY SECTOR REORGANIZATION PLAN (branch: preview/sectors-reorg)
// Does NOT modify production Firestore. Lets the owner visually review the cleaned
// 10-industry classification and ranking (1- Visual Quality, 2- Execution Precision,
// 3- Newest Upload Date) before writing approved changes to Firestore & merging.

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

// Dev-only local Tier-1 + UGC new works from D:\cv17, D:\cv18, D:\cv19.
// Served exclusively by Vite dev middleware (`/__local_video/...` & `/__local_thumb/...`).
// Automatically omitted in `vite build` / Vercel Preview deployments so production has zero dead links.
export const PREVIEW_LOCAL_EXTRAS = import.meta.env.DEV
  ? [
      // Perfume
      { id: "cv17-scenta-asad", title: "SCENTA Beauty - Lattafa Asad (New · cv17)", url: "/__local_video/cv17-scenta-asad.mp4", category: "ai", type: "short", sectors: ["perfume"] },
      { id: "cv17-lattafa-kingdom", title: "Lattafa - The Kingdom (New · cv17)", url: "/__local_video/cv17-lattafa-kingdom.mp4", category: "ai", type: "short", sectors: ["perfume"] },
      { id: "cv18-scenta-v31", title: "SCENTA Beauty - Khamrah Velvet (New · cv18)", url: "/__local_video/cv18-scenta-v31.mp4", category: "ai", type: "short", sectors: ["perfume"] },
      { id: "cv17-lattafa-jusoor", title: "Lattafa - Jusoor Luxury (New · cv17)", url: "/__local_video/cv17-lattafa-jusoor.mp4", category: "ai", type: "short", sectors: ["perfume"] },
      { id: "cv17-perfume-gold", title: "Luxury Gold Perfume Arch (New · cv17)", url: "/__local_video/cv17-perfume-gold.mp4", category: "ai", type: "short", sectors: ["perfume"] },
      { id: "cv17-perfume-cinnamon", title: "Oriental Cinnamon & Dates Perfume (New · cv17)", url: "/__local_video/cv17-perfume-cinnamon.mp4", category: "ai", type: "short", sectors: ["perfume"] },

      // Occasions (+ cross-tags)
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

      // Trends
      { id: "cv18-sama-gta", title: "Sama Pharmacy - GTA Trend (New · cv18)", url: "/__local_video/cv18-sama-gta.mp4", category: "ai", type: "short", sectors: ["trends", "pharmacy"] },
      { id: "cv18-zahra-gta", title: "Zahra Hanen - GTA Trend (New · cv18)", url: "/__local_video/cv18-zahra-gta.mp4", category: "ai", type: "short", sectors: ["trends", "pharmacy"] },
      { id: "cv17-ajman-1", title: "Ajman Heritage to Future - Film 1 (New · cv17)", url: "/__local_video/cv17-ajman-1.mp4", category: "ai", type: "short", sectors: ["trends", "occasions"] },
      { id: "cv17-ajman-2", title: "Ajman Heritage to Future - Film 2 (New · cv17)", url: "/__local_video/cv17-ajman-2.mp4", category: "ai", type: "short", sectors: ["trends"] },
      { id: "cv17-ajman-3", title: "Ajman Heritage to Future - Film 3 (New · cv17)", url: "/__local_video/cv17-ajman-3.mp4", category: "ai", type: "short", sectors: ["trends"] },
      { id: "cv18-virone-v30", title: "Virone Media - Diamond Luxury Trend (New · cv18)", url: "/__local_video/cv18-virone-v30.mp4", category: "ai", type: "long", sectors: ["trends"] },

      // Fashion
      { id: "cv17-lv-dubai", title: "Luxury Fashion Film - Dubai & LV (New · cv17)", url: "/__local_video/cv17-lv-dubai.mp4", category: "ai", type: "short", sectors: ["fashion"] },
      { id: "cv18-bridal-v28", title: "Bridal & Luxury Wedding Fashion (New · cv18)", url: "/__local_video/cv18-bridal-v28.mp4", category: "ai", type: "short", sectors: ["fashion", "occasions"] },

      // Food
      { id: "cv18-nema-1", title: "Ne'ma UAE - 3D Chef Culinary Ad (New · cv18)", url: "/__local_video/cv18-nema-1.mp4", category: "ai", type: "short", sectors: ["food"] },
      { id: "cv18-nema-3", title: "Ne'ma UAE - Artisan Bread & Pizza (New · cv18)", url: "/__local_video/cv18-nema-3.mp4", category: "ai", type: "short", sectors: ["food"] },
      { id: "cv18-nema-2", title: "Ne'ma UAE - Family Table (New · cv18)", url: "/__local_video/cv18-nema-2.mp4", category: "ai", type: "short", sectors: ["food"] },
      { id: "cv17-berry-tea", title: "Berry Tea - Lifestyle Ad (New · cv17)", url: "/__local_video/cv17-berry-tea.mp4", category: "ai", type: "short", sectors: ["food"] },

      // Pharmacy & Beauty
      { id: "cv19-sama-moisturizer", title: "Sama Pharmacy - Winter Moisturizer (New · cv19)", url: "/__local_video/cv19-sama-moisturizer.mp4", category: "ai", type: "short", sectors: ["pharmacy", "beauty"] },
      { id: "cv19-sama-penduline", title: "Sama Pharmacy - Penduline Kids Care (New · cv19)", url: "/__local_video/cv19-sama-penduline.mp4", category: "ai", type: "short", sectors: ["pharmacy", "beauty"] },
      { id: "cv18-sama-haircare", title: "Sama Pharmacy - Vichy Dercos Hair Care (New · cv18)", url: "/__local_video/cv18-sama-haircare.mp4", category: "motion", type: "short", sectors: ["beauty", "pharmacy"] },
      { id: "cv18-sama-eyecare", title: "Sama Pharmacy - Vichy Eye Care (New · cv18)", url: "/__local_video/cv18-sama-eyecare.mp4", category: "motion", type: "short", sectors: ["beauty", "pharmacy"] },
      { id: "cv19-sama-nizoral", title: "Sama Pharmacy - Nizoral Care (New · cv19)", url: "/__local_video/cv19-sama-nizoral.mp4", category: "ai", type: "short", sectors: ["pharmacy", "beauty"] },

      // UGC
      { id: "cv18-zahra-ugc-cleanser", title: "Zahra Hanen - Cleanser UGC (New · cv18)", url: "/__local_video/cv18-zahra-ugc-cleanser.mp4", category: "ai", type: "short", sectors: ["ugc", "beauty"] },
      { id: "cv18-zahra-ugc-qv", title: "Zahra Hanen - QV & Cetaphil UGC (New · cv18)", url: "/__local_video/cv18-zahra-ugc-qv.mp4", category: "ai", type: "short", sectors: ["ugc", "pharmacy"] },
      { id: "cv18-zahra-ugc-sensodyne", title: "Zahra Hanen - Sensodyne UGC (New · cv18)", url: "/__local_video/cv18-zahra-ugc-sensodyne.mp4", category: "ai", type: "short", sectors: ["ugc", "pharmacy"] },
      { id: "cv18-zahra-ugc-bioderma", title: "Zahra Hanen - Bioderma UGC (New · cv18)", url: "/__local_video/cv18-zahra-ugc-bioderma.mp4", category: "ai", type: "short", sectors: ["ugc", "beauty"] },

      // Electronics & Digital Apps
      { id: "cv18-call99-3", title: "CALL 99 - Mobile Auto Mechanic Promo (New · cv18)", url: "/__local_video/cv18-call99-3.mp4", category: "motion", type: "short", sectors: ["electronics"] },
      { id: "cv18-call99-2", title: "CALL 99 - App UI Walkthrough (New · cv18)", url: "/__local_video/cv18-call99-2.mp4", category: "motion", type: "short", sectors: ["electronics"] },
      { id: "cv19-emirati-platform", title: "Emirati HR Council - Digital Platform (New · cv19)", url: "/__local_video/cv19-emirati-platform.mp4", category: "motion", type: "short", sectors: ["electronics", "trends"] },
    ]
  : [];

// Exact curated, cleaned & ranked order per industry (IDs missing from the active pool,
// such as local dev items in a Vercel build, are automatically skipped).
export const PREVIEW_SECTOR_ORDER = {
  perfume: [
    "fVVjmUhTAcMwOF7EdBHh", // SCENTA Beauty - Lattafa Eclaire Pistache (11/21)
    "78iQa3ONcnlxouYDYpst", // SCENTA Beauty - Lattafa Khamrah Pistache (11/21)
    "cv17-scenta-asad",
    "cv17-lattafa-kingdom",
    "cv18-scenta-v31",
    "cv17-lattafa-jusoor",
    "YcYzhUvYGBgNSoU74DQW", // Virone Media - AI Ad 21 (Perfume by the Sea)
    "cv17-perfume-gold",
    "cv17-perfume-cinnamon",
    "A1AWGlmMN2G1Q8OHvIfp", // Rounaq - AI Ad 10
    "RVlloILjex0StqcA018H", // Rounaq - Awad 1 (Perfume, moved from fashion)
    "f7TOoFWsRxdDdjiImqVp", // Abdul Salam Al Ouda - Ramadan 1 (Diffuser)
    "soesy1bMWaSbgRn1tXNr", // Shaker Al Obaidan - Reel 8 (Verda Incense)
    "0fS7skNm4paHowgYs1Mi", // Sara - AI Ad 5
    "56b3vr3mRpnv68ZJI4G7", // Shaker Al Qahtani - AI Ad
  ],

  pharmacy: [
    "cv19-sama-moisturizer",
    "cv19-sama-penduline",
    "cv18-sama-national-day",
    "cv19-sama-nizoral",
    "cv19-zahra-ny-qv",
    "cv19-zahra-ny-bioderma",
    "cv19-zahra-ny-laroche",
    "YjHrzF47akwoqnHMXwcB", // Sama Pharmacy - White Friday (11/27)
    "cv18-sama-haircare",
    "cv18-sama-eyecare",
    "WDwSG6wR3HJtffapfxz1", // Sama Pharmacy - Games (AI Ad) 2 (10/23)
    "dAypuEvRscboPOozfqPJ", // Sama Pharmacy - Veto Cream (10/23)
    "3OLeMMLDh9GhCJpkbrgO", // Zahra Hanen - Magnesium (09/29)
    "LHH1q6pC4cHHVpefTM1p", // Sama Pharmacy - Games (AI Ad) 1 (09/22)
    "TzsgWfpZZdMX7GcuevZa", // Sama Pharmacy - Back to School (09/22)
    "NgDAz6a6KjAuSqXuHOi1", // Sama Pharmacy - By Liter Delivery (09/22)
    "3hGcPf3u7ArbazAEQIkx", // Sama Pharmacy - O'Keeffe's Products (09/18)
    "KqB3EBW13z80HxRs1evG", // Sama Pharmacy - Derma Bella Offers (08/02)
    "0zAPG02RBHPSndmjXKPO", // Ondalenz - AI Ad (3D Pixar)
    "61dRRMKKFq7r5K2vrpM9", // Nubitron - AI Ad 3 (3D Pixar)
    "Gw9NfGYNatCaLcHkX4JF", // Nubitron - AI Ad (3D Pixar)
    "95SUinFLEnZzMh9YAW97", // Sama Pharmacy - By Liter (09/18)
    "bqk6ivLdxUDUCjBVw91b", // Sama Pharmacy - Multivitamin
    "N8DxD2PUd23t6aUYeQhF", // Sama Pharmacy - Rex
    "dZGV9U8JwbpBAn8QQNFS", // Zahra Hanen - Thiocap
    "BrIJ3YGI2OXn0mSvL0cB", // Sama Pharmacy - August Offers
    "fmBrT0R355zj4SKKW44s", // Sama Pharmacy - 30% Off
    "pBx9i4ZWJNClm7epIL4Z", // Sama Pharmacy - Spider-Man
    "1K3zwfSv9lIHivac3nbJ", // Sama Pharmacy - 50% Off
    "B08qy7xktOqzsAEcnuID", // Sama Pharmacy - AI Ad 10
    "hA40dInbLa9acRGEqIYQ", // Sama Pharmacy - Motion Ad 1
    "CQiRltF4mU4FXJ7CRGG0", // Sama Pharmacy - Motion Ad 3
    "uVEyOAdYWd02p8sTVZvW", // Sama Pharmacy - Offers 6
    "frNpCX601Zds9mwEXBus", // Sama Pharmacy - World Cup
    "84RM6EfTmFgMbEupXA7W", // Sama Pharmacy - AI Ad 1
    "MVmvOCXvkWhbVXbrAYni", // Zahra Hanen - Megaton
    "O68m4ZKDJy5aA959Aovs", // Zahra Hanen - Daily Gummy
    "qXaVa7gkZzo9TsuZJS6N", // Zahra Hanen - Memory
    "0sq1939bY40CV3QNoKZy", // Zahra Hanen - Diapers & Milk
    "5ncqqZTJyt9uOXqaYpVx", // Johnson's Baby - AI Ad 2 (alt)
    "preview-logo-sunsilk", // Zahra Hanen - Sunsilk Shampoo (Logos)
    "hbwFmvApkedhcbnIr65W", // Zahra Hanen - Ureseem Skincare
    "WhN9PLWR70EoaMMdn3S7", // Zahra Hanen - Eucerin
    "Qr2iUxembGfxkEwbI3XY", // Zahra Hanen - Ureseem Hands
    "8AGPwl5oZ0eGFTbFm3TI", // Johnson's Baby - AI Ad 2
    "Yq0WKRJppiZN2w0U0ANc", // Zahra Hanen - Gift Bag
    "g5JlmTtfw8Y1m9mskI8S", // Pampers - Motion Ad
    "0nDwoBuUJFk39OXhTmJX", // Pharmacy - Motion Ad 1
  ],

  occasions: [
    "cv19-opg-newyear3",
    "cv19-opg-christmas",
    "cv19-saur-qatar",
    "cv18-sama-national-day",
    "cv18-uae-union-55-v2",
    "cv18-uae-union-55-v1",
    "cv19-zahra-ny-qv",
    "cv19-zahra-ny-bioderma",
    "cv19-zahra-ny-laroche",
    "cv18-opg-snowman",
    "YjHrzF47akwoqnHMXwcB", // Sama Pharmacy - White Friday (11/27)
    "TzsgWfpZZdMX7GcuevZa", // Sama Pharmacy - Back to School (09/22)
    "frNpCX601Zds9mwEXBus", // Sama Pharmacy - World Cup (06/19)
    "f7TOoFWsRxdDdjiImqVp", // Abdul Salam Al Ouda - Ramadan 1
    "iBt8uMUJSQN4mN0ZInLs", // Abdul Salam Al Ouda - Ramadan 2
    "bhK3cEw6g6MRYHod8m7u", // Shaker Al Obaidan - Founding Day
    "atWNPqp2HsUGRNUTtfdN", // Abdul Salam Al Ouda - Founding Day
    "GNZlH71Rn2K2usg0DBVC", // Al Rayyan Club - Sports Day
    "VYf7l0DfS3rU3SWGRTc7", // Qatar Sports Day - Special Needs
    "AomdJFVHVoM1SKFVYz5Y", // Ghada Al Fawzan - Eid
    "eUFvQA3cR007bQjWnFF1", // Issa Al Arifi - AI Ad 3 (Ramadan)
  ],

  trends: [
    "cv18-sama-gta",
    "cv18-zahra-gta",
    "OHkdV3yEbsNBHUsfCDXW", // Virone Media - AI Ad 23 (11/21)
    "vZ8i1FzD5dFeZgNg0l16", // Jad vs Azad | Episode 1: School (11/25)
    "m5PRfTg1JYxkvB754Vaz", // CALL 99 | App Motion Promo (11/24)
    "cv17-ajman-1",
    "cv17-ajman-2",
    "cv17-ajman-3",
    "cv18-virone-v30",
    "rFIxHaJ2tpK0c2SktM8P", // Virone Media - AI Ad 22 (10/30)
    "YcYzhUvYGBgNSoU74DQW", // Virone Media - AI Ad 21 (10/30)
    "Bo8jdDQg2m2j0xsuxUtg", // Virone Media - AI Ad 18 (10/23)
    "1oLGnBayGDfujZRuwuQl", // Virone Media - AI Ad 13 (10/23)
    "W9B8tP08mR3WIxDAaOHJ", // Virone Media - AI Ad 1 (10/23)
    "G72LAWK6sp8Cw0XK5XGN", // Virone Media - AI Ad 12 (10/23)
    "LDCkgpusvbsFXB3H6Iy5", // Skidmo - AI Ad 6 (10/08)
    "f54rkZwJtt0ogobDeMiF", // Rex Pet Lounge - AI Ad (09/25)
    "N8DxD2PUd23t6aUYeQhF", // Sama Pharmacy - Rex (09/22)
    "pBx9i4ZWJNClm7epIL4Z", // Sama Pharmacy - Spider-Man (09/18)
    "BVIlxQ0ox5ku7b59sUNj", // Street Interview - Korean Woman (07/29)
  ],

  fashion: [
    "cv17-lv-dubai",
    "cv18-bridal-v28",
    "Bo8jdDQg2m2j0xsuxUtg", // Virone Media - AI Ad 18 (High Fashion)
    "ANTnIyQAIvStKfVQpe5K", // Rounaq - AI Ad 2 (Month 3)
    "oGE1JKp980Z8wNOW9wAc", // Rounaq - AI Ad 4 (Month 2, previously unclassified)
    "BRAu1CaeWlVYT0DtYLh1", // Rounaq - AI Ad 7 (Month 2)
    "Dv8mungoZEYxWtOZNNNe", // Rounaq - AI Ad 6 (Month 2)
    "vVA9QYlf0Kp985L6UrmM", // Rounaq - AI Ad 2 (Month 2, previously unclassified)
    "8I0A8wX4Vb77n6i59lcl", // Rounaq - AI Ad 5 (Month 2)
    "WhLFHk2JdpECOgfe7pP2", // Rounaq - AI Ad 3 (Month 2)
    "G0KZdL7p3O7wyOArEDb1", // Rounaq - AI Ad 1 (Month 2)
    "e6MSsCtRRKtC34wOBGaa", // Ahmed Al Shahri - AI Ad 9
    "HuamqMxp7iKJfZjF4f1R", // Ahmed Al Shahri - AI Ad 8
    "BoWYY0kCRxdHXk4Y41nf", // Rounaq - AI Ad 25
    "1Zb06AhULVBRjIfkG3Xn", // Rounaq - AI Ad 15
    "rMHIgfqZchymsNmclPBA", // Rounaq - AI Ad 14
    "SOY0F5dRoxX2V02Pkx93", // Rounaq - AI Ad 13
    "l4vbQROMixmynJfxcd5c", // Rounaq - AI Ad 12
    "UeVBcbGY6rpuETzvtrxJ", // Rounaq - AI Ad 11
    "6iNa1l6HFrKNIaOGUJlW", // Rounaq - AI Ad 9
    "CyKhSkOXMZy5QlhKHoX0", // Rounaq - AI Ad 8
    "XtMsNvw5MBDMbdV6iJlV", // Sara - AI Ad 3 (Month 2)
    "Y0e1v4pvGPIw0O8M7r7Y", // Sara - AI Ad 2 (Month 2)
    "1SAv8iXemRTWBM1OINcB", // Rounaq - AI Ad 5
    "e6kky1FgaIytsGKOPiPh", // Shaker Al Qahtani - AI Ad 1 (Heels, moved from perfume)
    "atWNPqp2HsUGRNUTtfdN", // Abdul Salam Al Ouda - Founding Day (Jackets, moved from perfume)
    "iBt8uMUJSQN4mN0ZInLs", // Abdul Salam Al Ouda - Ramadan 2 (Kids Thobe)
    "E2YBRrgXRGXIrbJ92Byg", // Issa Al Arifi - Boutique Store 1
    "ZealsShY9cdcgtDabLkb", // Wonder Store - AI Ad
    "emlkEN3qPRQQnAOoDMhP", // Misho - AI Ad 2 (moved from food)
    "QJv6uAUxdwmQHOftL321", // Ibrahim Bathef - Reel 3
    "66SkyozElMMAT2wFzKSa", // Sara - Content 6
    "22NPO2J7rZrAKkWBhFFm", // Sara - Content Alt
    "Z7BScWIwzyJaQTfb16mH", // Elegance Store - AI Ad (moved from food)
  ],

  beauty: [
    "cv19-sama-moisturizer",
    "cv18-sama-haircare",
    "cv18-sama-eyecare",
    "cv19-sama-penduline",
    "cv19-sama-nizoral",
    "3hGcPf3u7ArbazAEQIkx", // Sama Pharmacy - O'Keeffe's Products (single copy!)
    "95SUinFLEnZzMh9YAW97", // Sama Pharmacy - By Liter (laCabine)
    "KqB3EBW13z80HxRs1evG", // Sama Pharmacy - Derma Bella Offers
    "CQiRltF4mU4FXJ7CRGG0", // Sama Pharmacy - Motion Ad 3 (laCabine Vit-C)
    "wFbNH0k9PxaPZ5x3BeNp", // Rounaq - AI Ad 3 (Glam Makeup, moved from fashion)
    "A8A7UsglbQyfZHZn6ado", // Hair Shampoo - AI Ad
    "eVvsYrluWRbIF6FykJwG", // Rounaq - AI Ad 6 (Skincare Creams, moved from fashion)
    "preview-logo-sunsilk", // Zahra Hanen - Sunsilk Shampoo (Logos)
    "uEPkVniZZbbw7j0HfvWo", // Garnier - AI Ad 2
    "naMpJaZiminEdFQJmdnp", // Vichy Deodorant - AI Ad
    "hbwFmvApkedhcbnIr65W", // Zahra Hanen - Ureseem Skincare
    "bJXtG7DJaMdVJM5WYATs", // Abduljabbar Sharahili - Reel 9
    "uN73Rz0ZwEcpLRHaBi8n", // Hair Dye - AI Ad 1
    "KQHO3aE6JIuLrMwwFjSr", // Garnier - Motion Ad
    "wo5lEiCOqzgBwo1SAagT", // Abduljabbar Sharahili - Motion Ad
  ],

  ugc: [
    "cv18-zahra-ugc-cleanser",
    "cv18-zahra-ugc-qv",
    "cv18-zahra-ugc-bioderma",
    "cv18-zahra-ugc-sensodyne",
    "iYtW71Ng8bgCHYkuX6s1", // Zahra Hanen - Pampers UGC (11/08)
    "01QkZUeKD5FIeUvvpWBf", // Farha - UGC Ad 6 (10/23)
    "sector-zahra-0",       // Zahrat Haneen - Huggies UGC
    "A4uh0M9AU5Md6Wjhi7yy", // Farha - UGC Ad 4 (10/23)
    "sector-zahra-1",       // Zahrat Haneen - Garnier Color Naturals UGC
    "FKmAWEKM9u1iAegtvr83", // Farha - UGC Ad 5 (10/23)
    "sector-zahra-2",       // Zahrat Haneen - Sunsilk UGC
    "eifJYy7hEQ7LJhsnK4eq", // Farha - UGC Ad 3 (09/29)
    "sector-zahra-3",       // Zahrat Haneen - Isilac UGC
    "2epazZK8MBttJn9gy7X8", // Farha - UGC Ad 2 (09/29)
    "sector-zahra-4",       // Zahrat Haneen - NAN Optipro UGC
    "zuqtPXILpuQwC4NYbh3d", // Farha - UGC Ad 1 (09/24)
    "sector-zahra-5",       // Zahrat Haneen - Bambi UGC
    "preview-logo-gallery", // Gallery - Nada Al-Ateeq Reel 1 (Logos)
  ],

  food: [
    "cv18-nema-1",
    "cv18-nema-3",
    "cv18-nema-2",
    "cv17-berry-tea",
    "XFYCSrci6QDqtqAXMuZ6", // Evan Coffee - AI Ad 4 (09/29)
    "VTHWTkmuPbUVfJDkxBGm", // Evan Coffee - AI Ad 3 (09/29)
    "RLKlQ8PYLSCF4e2mnqjV", // Evan Coffee - AI Ad 2 (09/22)
    "WmIlW69awGEEDjLPd0nH", // Evan Coffee - AI Ad 1 (09/22)
    "0DZtxYA4YAekjVQEomB6", // Via Michi Pizza - AI Ad 3
    "Y0nXjg4X3XHanlPWezwO", // Green Mix - AI Ad (Salad, moved from fashion)
    "AomdJFVHVoM1SKFVYz5Y", // Ghada Al Fawzan - Eid (Arabic Coffee & Maamoul, moved from fashion)
    "Ez9rYO015B3FxH2dwTIY", // Snacks Products - Video Edit
    "BVIlxQ0ox5ku7b59sUNj", // Street Interview - Korean Woman
  ],

  electronics: [
    "m5PRfTg1JYxkvB754Vaz", // CALL 99 | App Motion Promo (11/24)
    "cv18-call99-3",
    "cv18-call99-2",
    "cv19-emirati-platform",
    "LVLrPDHPriS2FlnEwLMD", // Abdul Salam Al Ouda - Steam Iron 1500W (moved from perfume)
    "5KjyMlLimys0b7fMwaUJ", // Smartwatch Promo - Motion Ad
    "9Kkhc39qcjLTfBq6AUDR", // Infinix XBUDS 3 Loop - Motion Ad
    "AIdpFFFwvmIZP4b2IDwe", // Infinix XWATCH XW4E - Motion Ad
    "Gohp8IObE7dy2V3Pipei", // Infinix XBUDS N4 Pro (XE32)
    "Le9Q4uQcfZCR6L48q7s3", // Shaker Al Obaidan - Reel 1 (Electric Toothbrush)
    "MyprpGEYAC8ekP9WYjRf", // Verda Store - Home Products (Hand Blender)
    "SvRLzcSaC0ybU6R3v4Hb", // Infinix XWATCH H4 (XW4L)
    "VuJRWJM95QjP6uxtr4oh", // Infinix XBUDS 3 Loop - Motion Ad 2
    "cI2Uo5skBXyfh1hEmg3I", // Infinix XWATCH 3 Plus - Motion Ad 2
    "ngAV1rUR5feX4T2G1O9d", // Infinix Smart Watches - Motion Ad
    "nlgl3K7icutCYhiytqhU", // Infinix XBUDS XE30s - Motion Ad
    "vGgTn70rcNSmuUcgyvnI", // Infinix XWATCH 3 Plus - Motion Ad 1
    "Mic8KPMPgeAbyhTO4xQY", // Social Media Promo - Motion Ad
  ],

  sports: [
    "qrFp2h3DivDq3O82ig3k", // ARROWS - AI Sportswear Ad (11/22)
    "GNZlH71Rn2K2usg0DBVC", // Al Rayyan Club - Sports Day
    "VYf7l0DfS3rU3SWGRTc7", // Qatar Sports Day - Special Needs
    "XyFEnaH0VwlsKduk2uCD", // Sports Event Coverage
    "frNpCX601Zds9mwEXBus", // Sama Pharmacy - World Cup
    "QWkrGvBblOJWOyzNvaAp", // Workout Store - Products
    "fTPhakpw8YesNjdxJXjW", // Abduljabbar Sharahili - Reel 8
    "bkNl8phg5FERc2rDOgFV", // Workout Store - Sports Products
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
