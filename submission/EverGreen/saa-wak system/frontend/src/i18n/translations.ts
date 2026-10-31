// ============================================================
// saa-wak bilingual dictionary — English (en) / Urdu (ur)
// Used by LanguageContext for app-wide translation + RTL.
// ============================================================

export type Language = 'en' | 'ur';

export const translations = {
  en: {
    // Brand
    'brand.tagline': 'Know the market. Grow with confidence.',

    // Navigation
    'nav.overview': 'Overview',
    'nav.prices': 'Crop Prices',
    'nav.insights': '14-Day Insights',
    'nav.marketplace': 'Produce Market',
    'nav.stock': 'Stock & Inventory',
    'nav.alerts': 'Price Alerts',
    'nav.calculator': 'Profit Estimator',
    'nav.myListings': 'My Listings',
    'nav.messages': 'Messages',
    'nav.ai': 'AI Advisory',

    // Page titles
    'title.overview': 'Marketplace Intelligence',
    'title.prices': 'Daily Mandi Quotations',
    'title.insights': '14-Day Price Trends & Comparison',
    'title.marketplace': 'Sindh Produce Marketplace',
    'title.stockFarmer': 'Farm Produce Stock & Storage',
    'title.stockBuyer': 'Procurement & Warehouse Inventory',
    'title.alerts': 'Price Threshold Alerts',
    'title.calculator': 'Harvest Profit & Scenario Estimator',
    'title.myListings': 'Manage Your Produce Batches',
    'title.messages': 'Direct Mandi Messages',
    'title.ai': 'Sindh Agri Advisory AI',

    // User / profile
    'user.activeProfile': 'Active Profile',
    'user.switchProfile': 'Switch Profile',
    'user.switchDemoProfile': 'Switch Demo Profile',
    'user.changeRole': 'Change Role (Farmer / Buyer)',

    // Common
    'common.refresh': 'Refresh Prices',
    'common.langButton': 'اردو',

    // Mobile bottom nav
    'mobile.prices': 'Prices',
    'mobile.trends': 'Trends',
    'mobile.market': 'Market',
    'mobile.alerts': 'Alerts',
    'mobile.calc': 'Calc',

    // Demo banner
    'banner.demoMode': 'Demo Mode',
    'banner.disclaimer': 'Sample demo prices — not live market data.',
    'banner.simulated': 'Simulated agricultural quotations for Hyderabad, Sukkur & Mirpur Khas.',
    'banner.datasetSpec': 'Dataset Spec',
    'banner.resetSeed': 'Reset Seed',
    'banner.resetDone': 'Reset Done',
    'banner.synced': 'Synced',
    'banner.close': 'Close',

    // Onboarding
    'ob.demoAccess': 'Demo Access',
    'ob.register': 'Register',
    'ob.login': 'Login',
    'ob.enter': 'Enter saa-wak (ساوڪ)',
    'ob.signingIn': 'Signing in...',
    'ob.step1': '1. Select Demo Experience',
    'ob.step2': '2. Choose Demo Profile',

    // AI assistant
    'ai.title': 'AI Market Assistant',
    'ai.thinking': 'Thinking...',
    'ai.placeholder': 'Ask about prices, markets, listings...',
    'ai.suggested': 'Suggested questions',
    'ai.sendHint': 'Press Enter to send · Shift+Enter for new line',
    'ai.dismiss': 'Dismiss',
    'ai.powered': 'Powered by Gemini · Sample data only',
    'ai.backendRequired': 'Backend required',
    'ai.demoBanner': 'AI responses use sample demo prices only — not live market data.',

    // Status badges (dictionary completeness for badges & tables)
    'badges.lowStock': 'Low Stock',
    'badges.inStorage': 'In Storage',
    'badges.reserved': 'Reserved',
    'badges.dispatched': 'Dispatched',
    'badges.belowMarket': 'Below Market',
    'badges.nearMarket': 'Near Market',
    'badges.aboveMarket': 'Above Market',
    'badges.unavailable': 'Market comparison unavailable',
    'badges.viewOnly': 'View only — stock managed by farmers',
    'badges.viewOnlyShort': 'View only',

    // Table headers
    'table.commodity': 'Commodity / Lot',
    'table.storageFacility': 'Storage Facility',
    'table.quantity': 'Quantity on Hand',
    'table.grade': 'Grade',
    'table.valuation': 'Est. Valuation',
    'table.status': 'Status',
    'table.actions': 'Actions',
    'table.market': 'Market / District',
    'table.todayPrice': "Today's Price",
    'table.change': 'Day Change',

    // Dashboard metrics
    'metrics.latestPrice': 'Latest Mandi Price',
    'metrics.dayChange': 'Day-over-Day Change',
    'metrics.marketAvg': 'Market Average',
    'metrics.triggeredAlerts': 'Triggered Alerts',
    'metrics.stockValuation': 'Estimated Stock Valuation',
  },

  ur: {
    // Brand
    'brand.tagline': 'مارکیٹ جانیں۔ اعتماد کے ساتھ بڑھیں۔',

    // Navigation
    'nav.overview': 'جائزہ',
    'nav.prices': 'فصلوں کے نرخ',
    'nav.insights': '14 روزہ تجزیہ',
    'nav.marketplace': 'پیداوار منڈی',
    'nav.stock': 'اسٹاک اور ذخیرہ',
    'nav.alerts': 'نرخ الرٹس',
    'nav.calculator': 'منافع کا تخمینہ',
    'nav.myListings': 'میری لسٹنگز',
    'nav.messages': 'پیغامات',
    'nav.ai': 'زرعی مشورہ',

    // Page titles
    'title.overview': 'منڈی کی ذہانت',
    'title.prices': 'روزانہ منڈی کے نرخ',
    'title.insights': '14 روزہ رجحان اور موازنہ',
    'title.marketplace': 'سندھ زرعی پیداوار منڈی',
    'title.stockFarmer': 'فارم اسٹاک اور گودام ذخیرہ',
    'title.stockBuyer': 'خریداری اور گودام اسٹاک',
    'title.alerts': 'نرخ الرٹ کی حدیں',
    'title.calculator': 'فصل منافع کا تخمینہ',
    'title.myListings': 'اپنی فصلوں کی لسٹنگز',
    'title.messages': 'براہ راست پیغامات',
    'title.ai': 'سندھ زرعی مشورہ',

    // User / profile
    'user.activeProfile': 'فعال پروفائل',
    'user.switchProfile': 'پروفائل تبدیل کریں',
    'user.switchDemoProfile': 'ڈیمو پروفائل تبدیل کریں',
    'user.changeRole': 'کردار تبدیل کریں (کسان / خریدار)',

    // Common
    'common.refresh': 'نرخ تازہ کریں',
    'common.langButton': 'English',

    // Mobile bottom nav
    'mobile.prices': 'نرخ',
    'mobile.trends': 'رجحان',
    'mobile.market': 'منڈی',
    'mobile.alerts': 'الرٹس',
    'mobile.calc': 'حساب',

    // Demo banner
    'banner.demoMode': 'ڈیمو موڈ',
    'banner.disclaimer': 'نمونے کے ڈیمو نرخ — لائیو مارکیٹ ڈیٹا نہیں۔',
    'banner.simulated': 'حیدرآباد، سکھر اور میرپور خاص کے لیے مصنوعی زرعی نرخ۔',
    'banner.datasetSpec': 'ڈیٹا سیٹ کی تفصیلات',
    'banner.resetSeed': 'ڈیٹا ری سیٹ',
    'banner.resetDone': 'ری سیٹ مکمل',
    'banner.synced': 'مطابقت شدہ',
    'banner.close': 'بند کریں',

    // Onboarding
    'ob.demoAccess': 'ڈیمو رسائی',
    'ob.register': 'رجسٹر کریں',
    'ob.login': 'لاگ ان',
    'ob.enter': 'saa-wak میں داخل ہوں (ساوڪ)',
    'ob.signingIn': 'سائن ان ہو رہا ہے...',
    'ob.step1': '۱۔ ڈیمو تجربہ منتخب کریں',
    'ob.step2': '۲۔ ڈیمو پروفائل منتخب کریں',

    // AI assistant
    'ai.title': 'اے آئی مارکیٹ معاون',
    'ai.thinking': 'سوچ رہا ہے...',
    'ai.placeholder': 'نرخوں، منڈیوں اور لسٹنگز کے بارے میں پوچھیں...',
    'ai.suggested': 'تجویز کردہ سوالات',
    'ai.sendHint': 'بھیجنے کے لیے Enter دبائیں · نئی لائن کے لیے Shift+Enter',
    'ai.dismiss': 'بند کریں',
    'ai.powered': 'جیمنائی سے چلایا گیا · صرف نمونہ ڈیٹا',
    'ai.backendRequired': 'بیک اینڈ درکار ہے',
    'ai.demoBanner': 'اے آئی جوابات صرف نمونے کے ڈیمو نرخ استعمال کرتے ہیں — لائیو مارکیٹ ڈیٹا نہیں۔',

    // Status badges
    'badges.lowStock': 'اسٹاک کم',
    'badges.inStorage': 'گودام میں',
    'badges.reserved': 'محفوظ شدہ',
    'badges.dispatched': 'روانہ شدہ',
    'badges.belowMarket': 'مارکیٹ سے کم',
    'badges.nearMarket': 'مارکیٹ کے قریب',
    'badges.aboveMarket': 'مارکیٹ سے زیادہ',
    'badges.unavailable': 'مارکیٹ موازنہ دستیاب نہیں',
    'badges.viewOnly': 'صرف دیکھنے کے لیے — اسٹاک کسانوں کے زیر انتظام',
    'badges.viewOnlyShort': 'صرف دیکھنے کے لیے',

    // Table headers
    'table.commodity': 'اجناس / لاٹ',
    'table.storageFacility': 'گودام کی سہولت',
    'table.quantity': 'موجودہ مقدار',
    'table.grade': 'گریڈ',
    'table.valuation': 'تخمینی قیمت',
    'table.status': 'حالت',
    'table.actions': 'اقدامات',
    'table.market': 'منڈی / ضلع',
    'table.todayPrice': 'آج کا نرخ',
    'table.change': 'روزانہ تبدیلی',

    // Dashboard metrics
    'metrics.latestPrice': 'تازہ ترین منڈی نرخ',
    'metrics.dayChange': 'روزانہ تبدیلی',
    'metrics.marketAvg': 'مارکیٹ اوسط',
    'metrics.triggeredAlerts': 'متحرک الرٹس',
    'metrics.stockValuation': 'تخمینی اسٹاک مالیت',
  },
} as const;

export type TranslationKey = keyof typeof translations.en;
