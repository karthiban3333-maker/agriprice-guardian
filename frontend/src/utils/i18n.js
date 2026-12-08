// Centralized Tamil & English localization dictionary and helpers for AgriPrice Guardian.
// Tamil ("ta") is the default fallback when no language preference is stored.

const CROP_TA_FALLBACK = {
  tomato: "தக்காளி",
  onion: "வெங்காயம்",
  "small onion": "சின்ன வெங்காயம்",
  shallot: "சின்ன வெங்காயம்",
  potato: "உருளைக்கிழங்கு",
  brinjal: "கத்திரிக்காய்",
  eggplant: "கத்திரிக்காய்",
  paddy: "நெல்",
  rice: "அரிசி",
  banana: "வாழை",
  maize: "மக்காச்சோளம்",
  corn: "மக்காச்சோளம்",
  groundnut: "நிலக்கடலை",
  peanut: "நிலக்கடலை",
  turmeric: "மஞ்சள்",
  coconut: "தேங்காய்",
  chilli: "மிளகாய்",
  chili: "மிளகாய்",
  okra: "வெண்டைக்காய்",
  "ladies finger": "வெண்டைக்காய்",
  bhindi: "வெண்டைக்காய்",
  carrot: "கேரட்",
  cabbage: "முட்டைக்கோஸ்",
  beans: "பீன்ஸ்",
  cotton: "பருத்தி",
  sugarcane: "கரும்பு",
  garlic: "பூண்டு",
  ginger: "இஞ்சி",
  tapioca: "மரவள்ளிக்கிழங்கு",
  drumstick: "முருங்கைக்காய்",
  coriander: "கொத்தமல்லி",
  lemon: "எலுமிச்சை",
};

const MANDI_TA_MAP = {
  "coimbatore uzhavar sandhai": "கோயம்புத்தூர் உழவர் சந்தை",
  "coimbatore wholesale market": "கோயம்புத்தூர் மொத்த சந்தை",
  "coimbatore (tk market)": "கோயம்புத்தூர் (டி.கே. மார்க்கெட்)",
  "coimbatore tk market": "கோயம்புத்தூர் டி.கே. மார்க்கெட்",
  "coimbatore": "கோயம்புத்தூர் சந்தை",
  "pollachi market": "பொள்ளாச்சி சந்தை",
  "pollachi": "பொள்ளாச்சி",
  "mettupalayam market": "மேட்டுப்பாளையம் சந்தை",
  "mettupalayam": "மேட்டுப்பாளையம்",
  "udumalpet market": "உடுமலைப்பேட்டை சந்தை",
  "udumalpet": "உடுமலைப்பேட்டை",
  "erode market": "ஈரோடு சந்தை",
  "erode": "ஈரோடு",
  "salem market": "சேலம் சந்தை",
  "salem": "சேலம்",
  "madurai market": "மதுரை சந்தை",
  "madurai": "மதுரை",
  "trichy market": "திருச்சி சந்தை",
  "trichy": "திருச்சி",
  "tiruchirappalli": "திருச்சிராப்பள்ளி",
  "tiruppur market": "திருப்பூர் சந்தை",
  "tiruppur": "திருப்பூர்",
  "oddanchatram market": "ஒட்டன்சத்திரம் சந்தை",
  "oddanchatram": "ஒட்டன்சத்திரம்",
  "ottanchathiram": "ஒட்டன்சத்திரம்",
  "dindigul market": "திண்டுக்கல் சந்தை",
  "dindigul": "திண்டுக்கல்",
  "krishnagiri market": "கிருஷ்ணகிரி சந்தை",
  "krishnagiri": "கிருஷ்ணகிரி",
  "hosur market": "ஓசூர் சந்தை",
  "hosur": "ஓசூர்",
  "dharmapuri": "தர்மபுரி",
  "karur": "கரூர்",
  "namakkal": "நாமக்கல்",
  "thanjavur": "தஞ்சாவூர்",
  "vellore": "வேலூர்",
  "tirunelveli": "திருநெல்வேலி",
  "nagercoil": "நாகர்கோவில்",
  "perambalur": "பெரம்பலூர்",
};

const DISTRICT_TA_MAP = {
  coimbatore: "கோயம்புத்தூர்",
  pollachi: "பொள்ளாச்சி",
  mettupalayam: "மேட்டுப்பாளையம்",
  kinathukadavu: "கிணத்துக்கடவு",
  tiruppur: "திருப்பூர்",
  udumalpet: "உடுமலைப்பேட்டை",
  erode: "ஈரோடு",
  salem: "சேலம்",
  madurai: "மதுரை",
  trichy: "திருச்சி",
  tiruchirappalli: "திருச்சிராப்பள்ளி",
  dindigul: "திண்டுக்கல்",
  karur: "கரூர்",
  namakkal: "நாமக்கல்",
  thanjavur: "தஞ்சாவூர்",
  krishnagiri: "கிருஷ்ணகிரி",
  dharmapuri: "தர்மபுரி",
  vellore: "வேலூர்",
  tirunelveli: "திருநெல்வேலி",
  kanyakumari: "கன்னியாகுமரி",
  chennai: "சென்னை",
  thoothukudi: "தூத்துக்குடி",
  cuddalore: "கடலூர்",
  villupuram: "விழுப்புரம்",
};

const UNIT_WORDS_TA = {
  kg: "கிலோ",
  kilogram: "கிலோ",
  quintal: "குவிண்டால்",
  day: "நாள்",
  days: "நாட்கள்",
  km: "கி.மீ",
};

export const MESSAGES = {
  ta: {
    // Core & Language Picker
    brand: "AgriPrice Guardian",
    langPickerHeading: "மொழியைத் தேர்வு செய்யுங்கள் / Choose your language",
    langTamilLabel: "தமிழ்",
    langEnglishLabel: "English",
    langSpeakTamil: "தமிழ்",
    langSpeakEnglish: "English",
    langSwitchToEn: "English",
    langSwitchToTa: "தமிழ்",
    languageLabel: "மொழி",

    // Common UI & Actions
    back: "பின் செல்",
    retry: "மீண்டும் முயற்சி",
    loadingText: "சந்தை விவரங்கள் ஏற்றப்படுகிறது...",
    unableToLoad: "விவரங்களை பெற முடியவில்லை",
    close: "மூடு",
    save: "சேமி",
    cancel: "ரத்து செய்",
    confirm: "உறுதி செய்",
    yesAccept: "ஏற்கிறேன்",
    noDecline: "வேண்டாம்",
    showMore: "மேலும் காட்டு",
    showLess: "சுருக்கு",
    search: "தேடு",
    voiceHelpAria: "குரல் உதவி",
    speakAloud: "சத்தமாக கேள்",
    cachedPriceBadge: "பழைய விலை",
    cachedNotice: "இப்போது இணையம் மெதுவாக உள்ளது. சேமித்த பழைய விலை காட்டப்படுகிறது.",
    serverWaking: "சர்வர் எழுந்து வருகிறது, சில வினாடிகள் பொறுங்கள்",
    offlineBanner: "இணையம் இல்லை — பழைய விலை ({time}) காட்டப்படுகிறது. சேமிப்பு வசதிகள் தற்காலிகமாக நிறுத்தப்பட்டுள்ளன.",
    installBanner: "இணையம் இல்லாத போதும் விலைகளை பார்க்க செயலியை மொபைலில் சேர்க்கவும்.",
    installBtn: "நிறுவு",
    earlier: "முன்பு",
    logout: "வெளியேறு",
    login: "உள்நுழை",
    register: "பதிவு செய்",
    tryWithoutLogin: "உள்நுழையாமல் பார்க்க",
    perKgUnit: "/கிலோ",
    kgUnit: "கிலோ",
    kmAway: "{km} கி.மீ",
    callDealer: "அழைப்பு",
    whatsappDealer: "வாட்ஸ்அப்",
    shareOnWhatsapp: "வாட்ஸ்அப்பில் பகிர்",
    listenPrompt: "கேள்வியை கேளுங்கள்",
    demoBadge: "டெமோ தரவு (Coimbatore Pilot)",
    pendingApprovalBanner: "உங்கள் வியாபாரி கணக்கு நிர்வாகியின் ஒப்புதலுக்காக காத்திருக்கிறது.",
    demoNotice: "கவனிக்கவும்: சோதனைக்காக உருவாக்கப்பட்ட மாதிரி தரவு.",
    noSocialFeedNotice: "முதலில் உங்கள் சரக்கை பதிந்தால் மட்டுமே வாங்குபவர்கள் காட்டப்படும்.",
    estimateNotice: "இவை சந்தை நிலவரத்தின் அடிப்படையில் தோராய மதிப்பீடுகள் மட்டுமே.",
    rsPerKgHelper: "கிலோ விலை (சுமார்)",
    saveProfile: "சுயவிவரத்தை சேமி",
    darkMode: "இரவு பார்வை",
    lightMode: "பகல் பார்வை",
    reduceEffects: "அசைவுகளைக் குறை",

    // Bottom Navigation & More
    navHome: "முகப்பு",
    navSell: "விற்க",
    navPrices: "விலை",
    navMore: "மேலும்",
    farmerPortalSubtitle: "தமிழ்நாடு விவசாயி தளம்",
    guestModeTag: "விருந்தினர் முறை (உள்நுழைவு தேவையில்லை)",
    quickGuestChip: "விருந்தினர்",
    moreTitle: "மேலும் வசதிகள்",
    moreSubtitle: "அனைத்து மண்டி கருவிகள் மற்றும் அமைப்புகள்",
    myCrops: "என் பயிர்கள்",
    myStock: "என் சரக்கு",
    bestBuyers: "சிறந்த வாங்குபவர்கள்",
    nearbyMandis: "அருகிலுள்ள சந்தைகள்",
    latestPrices: "இன்றைய மண்டி விலைகள்",
    compareMarkets: "சந்தை ஒப்பீடு",
    pricePrediction: "விலை கணிப்பு",
    sellOrHoldAdvisor: "விற்கலாமா / காத்திருக்கலாமா",
    profitCalculator: "வருமான கணக்கு",
    glutAlerts: "அதிக வரத்து எச்சரிக்கை",
    priceAlerts: "விலை எச்சரிக்கைகள்",
    notifications: "அறிவிப்புகள்",
    sharedTransport: "கூட்டு வண்டி",
    farmerOverviewTitle: "முழு விவரப் பலகை",
    profileSettings: "சுயவிவரம் & அமைப்புகள்",
    savePhoneBtn: "மொபைல் எண் சேமிக்கவும் (30 நாள் உள்நுழைவு)",

    // Farmer Home (/farmer)
    homeGreetingGuest: "வணக்கம்!",
    homeGreetingNamed: "வணக்கம், {name}!",
    homeHeaderSubtitle: "இன்றைய விலை பார்த்து எளிதாக விற்கலாம்",
    homeSellBigBtn: "விற்க வேண்டும்",
    homeSellBigSub: "சில தட்டல்களில் நல்ல வாங்குபவரைப் பெறுங்கள்",
    homeTokenAccepted: "ஏற்கப்பட்டது!",
    homeTokenFormat: "ஏற்கப்பட்டது! {mandi}, {date}, {slot}, டோக்கன் {token}",
    homeTokenNoSlot: "இன்று",
    homeTodayPricesTitle: "இன்றைய விலை (ஒரு கிலோ)",
    homeViewAllPrices: "அனைத்து விலைகளும்",
    homeNoPrices: "இன்றைய விலை விவரம் இல்லை.",
    homeWaitAdvice: "{days} நாள் காத்திருங்கள்: +₹{gain}/கிலோ",
    homeSellTodayAdvice: "இன்று விற்கலாம்: விலை நிலையாக உள்ளது",
    homeDowngradeTitle: "தரம் குறைப்பு தகவல்",
    homeDowngradeQuestion: "வியாபாரி உங்கள் {crop} சரக்கின் தரத்தை {oldGrade}-லிருந்து {newGrade} என மாற்றியுள்ளார். புதிய விலை: ₹{price}/கிலோ. ஏற்கிறீர்களா?",
    homeDowngradeReason: "காரணம்: {reason}",
    homeDowngradeRefuseSafe: "வேண்டாம் என்று சொன்னால் எந்த அபராதமும் இல்லை.",
    homeMarketRefLabel: "இன்றைய சந்தை விலை ஒப்பீடு:",

    // Farmer Prices (/farmer/prices)
    pricesHeaderTitle: "இன்றைய சந்தை விலைகள்",
    pricesHeaderSub: "உங்கள் அருகிலுள்ள மண்டி கிலோ விலைகள்",
    pricesSearchPlaceholder: "பயிர் அல்லது சந்தை தேடுங்கள்",
    pricesMicListening: "கேட்கிறேன்... பயிர் பெயர் சொல்லுங்கள்",
    pricesMicUnsupported: "உங்கள் உலாவியில் குரல் தேடல் இல்லை",
    pricesAllCrops: "அனைத்து பயிர்கள்",
    pricesSortHighest: "அதிக விலை",
    pricesSortNearby: "அருகில்",
    pricesBestProfitBadge: "⭐ இங்கே விற்றால் அதிக லாபம்",
    pricesHighestBadge: "⭐ அதிக விலை",
    pricesMoreCount: "மேலும் {count} சந்தைகள் காட்டு",
    pricesNoResults: "தேடிய பயிர் அல்லது சந்தை கிடைக்கவில்லை.",
    pricesVoiceResultSpoken: "{crop} அதிக விலை {mandi} சந்தையில் ஒரு கிலோ {price} ரூபாய்.",
    pricesVoiceNoMatch: "அந்த பயிர் விலை இப்போது கிடைக்கவில்லை.",
    pricesDistanceUnknown: "தூரம் இல்லை",
    pricesSellRequestBtn: "விற்க கோரிக்கை",
    directionsLabel: "வழி",

    // Notification Bell
    notifBellAria: "அறிவிப்புகள்",
    notifMarkAllRead: "எல்லாம் படித்தேன்",
    notifViewAll: "அனைத்தும் பார்",
    notifEmptyShort: "புதிய அறிவிப்புகள் இல்லை",
    notifTokenTapHint: "டோக்கன் விவரம் காண தட்டவும்",

    // Sell Wizard (/farmer/sell)
    sellHeaderTitle: "பயிர் விற்க",
    sellHeaderSub: "4 எளிய படிகளில் சிறந்த வாங்குபவரை பெறுங்கள்",
    sellStepOf: "படி {step} / 4",
    sellStep1Title: "என்ன பயிர் விற்க வேண்டும்?",
    sellStep2Title: "எவ்வளவு கிலோ?",
    sellStep3Title: "பயிரின் தரம் & படம்",
    sellStep4Title: "சிறந்த வாங்குபவர்",
    sellMinus50: "-50 கிலோ",
    sellPlus50: "+50 கிலோ",
    sellGradeA: "🌟 சிறந்தது (A)",
    sellGradeASample: "பெரியது, புள்ளி இல்லை",
    sellGradeB: "👍 நல்லது (B)",
    sellGradeBSample: "நல்ல தரம், சுத்தமானது",
    sellGradeC: "🙂 சாதாரணம் (C)",
    sellGradeCSample: "சிறியது / கலப்பு தரம்",
    sellTakePhotoBtn: "📷 பயிர் படம் எடு",
    sellPhotoMandatory: "கட்டாயம்",
    sellPhotoAdded: "✅ படம் சேர்க்கப்பட்டது",
    sellRetakePhoto: "மீண்டும் எடு",
    sellChooseGallery: "கேலரியில் இருந்து படம் எடு",
    sellCameraDeniedHint: "கேமரா அனுமதி கிடைக்கவில்லை அல்லது கேமரா இல்லை. செட்டிங்ஸில் அனுமதி தரலாம் அல்லது கீழே உள்ள கேலரியில் இருந்து படம் எடுக்கலாம்.",
    sellQualityNote: "வியாபாரி மண்டியில் தரத்தை பார்ப்பார். தரம் குறைந்தால் நீங்கள் வேண்டாம் என்று சொல்லலாம்.",
    sellFindBuyer: "வாங்குபவரைத் தேடு",
    sellTakePhotoFirstHint: "முதலில் பயிர் படம் எடுக்கவும்",
    sellUploadingStock: "சரக்கு & படம் அனுப்பப்படுகிறது...",
    sellUploadFailed: "படம் அனுப்ப முடியவில்லை",
    sellUploadFailedHint: "இணையம் வந்ததும் மீண்டும் அனுப்பலாம். படம் பாதுகாப்பாக உள்ளது.",
    sellRetryUpload: "படத்தை மீண்டும் அனுப்பு",
    sellAutoRetrying: "இணையம் திரும்பியதும் தானாக அனுப்ப முயற்சிக்கிறோம்...",
    sellBestBuyerBadge: "சிறந்த வாங்குபவர்",
    sellTotalForKg: "{kg} கிலோவுக்கு மொத்தம்:",
    sellToThisBuyer: "இவருக்கு விற்கிறேன்",
    sellSentToDealer: "வியாபாரிக்கு அனுப்பப்பட்டது!",
    sellSentSub: "வியாபாரி ஏற்றவுடன் முகப்பு திரையில் டோக்கன் வரும்.",
    sellBackToHome: "முகப்புக்குச் செல்",
    sellSeeOtherBuyers: "மற்ற வாங்குபவர்களைப் பார்",
    sellNoBuyerToday: "இன்று வாங்குபவர் இல்லை, நாளை பாருங்கள்",
    sellCheckPrices: "இன்றைய விலை பார்",
    sellNeedAccountContinue: "வாங்குபவருக்கு அனுப்ப உங்கள் மொபைல் எண்ணை உறுதி செய்யவும். உங்கள் படம் பாதுகாப்பாக உள்ளது.",
    sellVoicePromptCrop: "என்ன பயிர் விற்க வேண்டும்? சொல்லுங்கள் அல்லது தட்டுங்கள்.",
    sellVoicePromptQty: "எவ்வளவு கிலோ? எண்களைச் சொல்லுங்கள் அல்லது தட்டுங்கள்.",
    sellSortProfit: "அதிக லாபம்",
    sellSortNearby: "அருகில்",
    sellBestBadgeNum1: "⭐ #1 சிறந்தது",
    sellMinGradeLabel: "குறைந்த தரம்:",
    sellValidUntilLabel: "செல்லுபடி:",
    sellPhoneLockedNote: "🔒 ஏற்றதும் எண் தெரியும",
    sellSendRequestBtn: "கோரிக்கை அனுப்பு",
    sellRequestSentBtn: "✅ அனுப்பப்பட்டது",
    sellTopCountTitle: "சிறந்த {count} வாங்குபவர்கள்",

    // Auth & Save Account Modal
    farmerLoginTitle: "விவசாயி உள்நுழைவு",
    farmerLoginSub: "மொபைல் எண் + 1 OTP (30 நாள் உள்நுழைவு)",
    farmerRegisterTitle: "விவசாயி பதிவு",
    farmerRegisterSub: "மொபைல் எண் + 1 OTP மட்டும்",
    tabMobileOtp: "மொபைல் OTP",
    tabOldPin: "பழைய PIN உள்நுழைவு",
    mobileLabel: "மொபைல் எண்",
    nameOptionalLabel: "பெயர் (விருப்பம்)",
    namePlaceholder: "எ.கா. முருகன்",
    districtLabel: "மாவட்டம்",
    sendOtp: "OTP அனுப்பு",
    resendOtp: "மீண்டும் OTP",
    otp6DigitLabel: "6-இலக்க OTP",
    verifyAndLogin: "சரிபார்த்து உள்நுழைய",
    pin4DigitLabel: "4-இலக்க PIN",
    loginWithPin: "PIN மூலம் உள்நுழைய",
    demoAccountBtn: "டெமோ கணக்கு (9876543210 • PIN: 1234)",
    newFarmerPrompt: "புதிய விவசாயி?",
    dealerLoginLink: "மண்டி வியாபாரி உள்நுழைவு",
    adminLoginLink: "நிர்வாகி உள்நுழைவு",
    saveModalTitle: "கணக்கைச் சேமிக்கவும்",
    saveModalSub: "மொபைல் எண் + 1 OTP மூலம் 30 நாள் உள்நுழைவில் தொடரலாம்.",
    otpSentToast: "OTP அனுப்பப்பட்டது!",
    loginSuccessToast: "வணக்கம்! வெற்றிகரமாக உள்நுழைந்துள்ளீர்கள்.",
    accountReadyToast: "வணக்கம்! உங்கள் கணக்கு தயார்.",
    otpEnterForPhone: "{phone} எண்ணிற்கு அனுப்பப்பட்ட 6-இலக்க OTP-ஐ உள்ளிடவும்:",
    otpDemoHint: "டெமோ OTP: {otp}",
    otpResendIn: "மீண்டும் OTP ({sec}வி)",
    otpDeliveryFailed: "OTP SMS அனுப்ப முடியவில்லை. சற்று நேரத்தில் மீண்டும் முயற்சிக்கவும்.",

    // Public Navbar & Landing
    navAbout: "தளத்தை பற்றி",
    navFeatures: "வசதிகள்",
    navQrShare: "QR பகிர்வு",
    navMandiDealer: "மண்டி வியாபாரி",
    navAdmin: "நிர்வாகி",
    navFarmerLogin: "விவசாயி உள்நுழைவு",
    navRegisterFree: "இலவச பதிவு",
    heroBadge: "கோயம்புத்தூர் & தமிழ்நாடு மண்டி வழிகாட்டி",
    heroTitle: "மண்டிக்கு அனுப்பும் முன் உங்கள் அறுவடை லாபத்தைப் பாதுகாத்திடுங்கள்",
    heroDesc: "இன்றைய மண்டி விலை, போக்குவரத்து கழித்த நிகர லாபம், மற்றும் அங்கீகரிக்கப்பட்ட வியாபாரிகளை எளிதாக ஒப்பிடுங்கள்.",
    imAFarmer: "நான் விவசாயி",
    imAFarmerSub: "விலை பார் & விற்க",
    tryGuestBtn: "உள்நுழையாமல் உடனே பார்க்க",

    // Grades, Statuses & Downgrade Reasons
    gradeA: "சிறந்தது (A)",
    gradeB: "நல்லது (B)",
    gradeC: "சாதாரணம் (C)",
    reasonSize: "அளவு சிறியது",
    reasonSoft: "பழம் மென்மை / கனிந்தது",
    reasonSpots: "புள்ளிகள் / சேதம்",
    reasonMixed: "கலப்பு தரம்",
    statusPending: "பரிசீலனையில்",
    statusAccepted: "ஏற்கப்பட்டது",
    statusDeclined: "மறுக்கப்பட்டது",
    statusConfirmed: "தரம் உறுதி",
    statusDowngraded: "தரம் குறைக்கப்பட்டது",
    statusFarmerAccepted: "விவசாயி ஏற்றார்",
    statusFarmerRejected: "விவசாயி வேண்டாம் என்றார்",
    statusOpen: "திறந்துள்ளது",
    statusMatched: "பொருந்தியது",
    statusSold: "விற்கப்பட்டது",
    statusCancelled: "ரத்து",
    aboveAvg: "சராசரிக்கு மேல்",
    nearAvg: "சராசரிக்கு அருகில்",
    belowAvg: "சராசரிக்கு கீழ்",
    insufficientData: "போதுமான தரவு இல்லை",

    // Dealer & Shared Tools Keys (backwards compatibility)
    dealerBids: "என் விலைப் பட்டியல்",
    dealerStockSearch: "சரக்கு தேடல்",
    dealerInterests: "விவசாயி கோரிக்கைகள்",
    dealerProfile: "வியாபாரி சுயவிவரம்",
    fairPriceMeter: "நியாய விலை அளவீடு",
    bestNetMarket: "சிறந்த நிகர லாப சந்தை",
    selectedCrops: "தேர்ந்தெடுத்த பயிர்கள்",
    activeAlerts: "செயலில் உள்ள எச்சரிக்கைகள்",
    nearbyCount: "அருகிலுள்ள சந்தைகள்",
    sellNowBadge: "இன்று விற்கலாம்",
    holdBadge: "காத்திருக்கலாம்",
    advisorSubtitle: "சந்தை விலை, வானிலை மற்றும் சேமிப்பு செலவு அடிப்படையில் ஆலோசனை.",
    getRecommendation: "ஆலோசனை பெறு",
    weatherRisk: "வானிலை ஆபத்து",
    confidenceLabel: "நம்பகத்தன்மை",
    upliftLabel: "எதிர்பார்க்கும் உயர்வு",
    whyExpand: "ஏன் இந்த ஆலோசனை?",
    daysLabel: "காத்திருக்கும் நாட்கள்",
    storageCostLabel: "சேமிப்பு செலவு",
    calculateProfit: "லாபம் கணக்கிடு",
    grossValue: "மொத்த மதிப்பு",
    transportCost: "போக்குவரத்து செலவு",
    otherExpenses: "இதர செலவுகள்",
    netReturn: "நிகர வருமானம்",
    netPerQuintal: "நிகர வருமானம் / குவிண்டால்",
    addCrop: "பயிர் சேர்",
    save: "சேமி",

    // Secondary Farmer Pages & Voice Assistant
    voiceTitle: "குரல் உதவி (தமிழ் / English)",
    voicePlaceholder: "உதாரணம்: தக்காளி விலை என்ன?",
    voiceExamplesLabel: "உதாரணக் கேள்விகள்:",
    voiceSend: "கேள்",
    voiceStopAudio: "நிறுத்து",
    voiceNetworkError: "இப்போது சந்தை தகவல்களை பெற முடியவில்லை. இணையத்தை சரிபார்க்கவும்.",
    profileUpdatedToast: "சுயவிவரம் மற்றும் மொழி சேமிக்கப்பட்டது.",
    profileSubtitle: "உங்கள் தோட்ட இடம், மொபைல் எண் மற்றும் மொழியை மாற்றலாம்.",
    fullNameLabel: "முழுப் பெயர்",
    villageLabel: "கிராமம்",
    gpsUpdateBtn: "தற்போதைய இடம் (GPS)",
    farmerAccuracyGood: "வழக்கமாக சரியானது",
    farmerAccuracyFair: "பெரும்பாலும் சரியானது",
    farmerAccuracyReview: "தரம் சரிபார்க்கவும்",
    farmerAccuracyNew: "புதிய விவசாயி",

    // Friendly Error Messages
    errPhotoRequired: "முதலில் பயிர் படம் எடுக்கவும்.",
    errFileTooLarge: "படத்தின் அளவு 2 MB-க்குள் இருக்க வேண்டும்.",
    errInvalidFileType: "JPG அல்லது PNG படம் மட்டுமே ஏற்கப்படும்.",
    errInvalidOtp: "OTP தவறானது. மீண்டும் சரியான OTP உள்ளிடவும்.",
    errOtpExpired: "OTP நேரம் முடிந்துவிட்டது. புதிய OTP பெறவும்.",
    errBillingNotEnabled: "SMS OTP சேவை இப்போது பராமரிப்பில் உள்ளது. டெமோ எண் அல்லது பின்பு முயலவும்.",
    errInvalidPhone: "சரியான 10 இலக்க இந்திய மொபைல் எண்ணை உள்ளிடவும்.",
    errTooManyRequests: "பல முறை முயற்சி செய்யப்பட்டது. சில நிமிடங்கள் கழித்து முயலவும்.",
    errInvalidAppCredential: "பாதுகாப்பு சரிபார்ப்பு தோல்வி (reCAPTCHA). பக்கத்தை புதுப்பித்து மீண்டும் முயலவும்.",
    errCaptchaFailed: "பாதுகாப்பு சரிபார்ப்பை முடித்து மீண்டும் முயலவும்.",
    errNetwork: "இணைய இணைப்பு இல்லை அல்லது சர்வர் மெதுவாக உள்ளது. மீண்டும் முயலவும்.",
    errTimeout: "சர்வர் பதிலளிக்க அதிக நேரம் எடுத்தது. மீண்டும் முயற்சிக்கவும்.",
    errForbidden: "இந்த செயலைச் செய்ய உங்களுக்கு அனுமதி இல்லை.",
    errNotFound: "கேட்ட விவரம் கிடைக்கவில்லை.",
    errGeneric: "சிறிய சிக்கல் ஏற்பட்டுள்ளது. தயவுசெய்து மீண்டும் முயற்சிக்கவும்.",

    // Landing & Secondary Farmer Pages
    landingHowItWorks: "AgriPrice Guardian எப்படி வேலை செய்கிறது?",
    landingSub: "தமிழ் மற்றும் ஆங்கிலத்தில் விவசாயிகள் எளிதாகப் பயன்படுத்தலாம்.",
    landingStep1Title: "1. பயிர் & மாவட்டம் தேர்வு",
    landingStep1Desc: "தக்காளி, வெங்காயம், வாழை, நெல் விலைகளை உடனே பார்க்கலாம்.",
    landingStep2Title: "2. லாபம் & கணிப்பு ஒப்பீடு",
    landingStep2Desc: "போக்குவரத்து செலவுக்குப் பிறகு எங்கே அதிக வருமானம் என்று பாருங்கள்.",
    landingStep3Title: "3. நேரடி வாங்குபவர் & டோக்கன்",
    landingStep3Desc: "பயிர் படத்துடன் விற்று மண்டி டோக்கன் உடனே பெறுங்கள்.",
    landingHighlights: "முக்கிய வசதிகள்",
    landingExploreAll: "அனைத்து வசதிகளும்",
    landingFooterCopy: "© 2026 AgriPrice Guardian — கோயம்புத்தூர் & தமிழ்நாடு விவசாய சந்தை வழிகாட்டி.",
    guestLoginPromptTitle: "இந்த வசதிக்கு மொபைல் உள்நுழைவு தேவை",
    guestLoginPromptSub: "உங்கள் 10 இலக்க மொபைல் எண் + 1 OTP மூலம் உடனே தொடரலாம்.",
    myCropsSub: "உங்கள் பயிர்களைத் தேர்ந்தெடுத்தால் முகப்பு திரையில் முன்னுரிமை விலை கிடைக்கும்.",
    myStockSub: "உங்கள் சரக்கு பட்டியல் மற்றும் வாங்குபவர் பதில்கள்.",
    nearbyMandisTitle: "அருகிலுள்ள சந்தைகள்",
    nearbyMandisSub: "உங்கள் மாவட்டத்தின் அருகிலுள்ள மண்டிகள் மற்றும் தூரம்.",
    notificationsTitle: "அறிவிப்புகள்",
    notificationsSub: "விலை மாற்றங்கள் மற்றும் வியாபாரி பதில்கள்.",
    markAllRead: "அனைத்தும் படித்ததாக குறி",
    noNotifications: "புதிய அறிவிப்புகள் எதுவும் இல்லை.",
    priceAlertsTitle: "விலை எச்சரிக்கைகள்",
    priceAlertsSub: "விரும்பிய விலை வந்தவுடன் உடனே தகவல் பெறுங்கள்.",
    glutTitle: "அதிக வரத்து எச்சரிக்கை",
    glutSub: "சந்தையில் அதிக வரத்து உள்ள பயிர்கள்.",
    compareSub: "போக்குவரத்து செலவு கழித்து எந்த மண்டியில் அதிக வருமானம் என்று பாருங்கள்.",
    predictionSub: "அடுத்த சில நாட்களுக்கான விலை போக்கு கணிப்பு.",
    sharedTransportSub: "மற்ற விவசாயிகளுடன் வண்டி பகிர்ந்து போக்குவரத்து செலவைக் குறையுங்கள்.",
    createAlertBtn: "எச்சரிக்கை சேர்",
    addListingBtn: "சரக்கு சேர்",
    deleteBtn: "நீக்கு",
    chooseCropLabel: "பயிர் தேர்வு",
    chooseMandiLabel: "சந்தை தேர்வு",
    quantityKgLabel: "அளவு (கிலோ)",
    allCropsOption: "அனைத்து பயிர்கள்",
    reAnalyzeBtn: "மீண்டும் ஆய்வு செய்",
  },
  en: {
    // Core & Language Picker
    brand: "AgriPrice Guardian",
    langPickerHeading: "மொழியைத் தேர்வு செய்யுங்கள் / Choose your language",
    langTamilLabel: "தமிழ்",
    langEnglishLabel: "English",
    langSpeakTamil: "தமிழ்",
    langSpeakEnglish: "English",
    langSwitchToEn: "English",
    langSwitchToTa: "தமிழ்",
    languageLabel: "Language",

    // Common UI & Actions
    back: "Back",
    retry: "Retry",
    loadingText: "Loading market details...",
    unableToLoad: "Unable to load details",
    close: "Close",
    save: "Save",
    cancel: "Cancel",
    confirm: "Confirm",
    yesAccept: "Accept",
    noDecline: "Decline",
    showMore: "Show More",
    showLess: "Show Less",
    search: "Search",
    voiceHelpAria: "Voice help",
    speakAloud: "Read aloud",
    cachedPriceBadge: "Old price",
    cachedNotice: "Connection is slow. Showing saved prices from earlier.",
    serverWaking: "Server is waking up, please wait a few seconds...",
    offlineBanner: "Offline — showing cached price ({time}). Saving actions are paused until back online.",
    installBanner: "Install AgriPrice Guardian on your phone for quick access to saved mandi prices.",
    installBtn: "Install",
    earlier: "earlier",
    logout: "Logout",
    login: "Login",
    register: "Register",
    tryWithoutLogin: "Browse without login",
    perKgUnit: "/kg",
    kgUnit: "kg",
    kmAway: "{km} km",
    callDealer: "Call",
    whatsappDealer: "WhatsApp",
    shareOnWhatsapp: "Share on WhatsApp",
    listenPrompt: "Listen to question",
    demoBadge: "Demo Data (Coimbatore Pilot)",
    pendingApprovalBanner: "Your dealer account is awaiting administrator verification.",
    demoNotice: "Note: Sample market records shown for Coimbatore pilot testing.",
    noSocialFeedNotice: "Enter your crop details first to see matching buyers.",
    estimateNotice: "Figures shown are market estimates for guidance.",
    rsPerKgHelper: "Approx. per kg",
    saveProfile: "Save Profile",
    darkMode: "Dark Mode",
    lightMode: "Light Mode",
    reduceEffects: "Reduce Motion",

    // Bottom Navigation & More
    navHome: "Home",
    navSell: "Sell",
    navPrices: "Prices",
    navMore: "More",
    farmerPortalSubtitle: "Tamil Nadu Farmer Portal",
    guestModeTag: "Guest Mode (No signup needed)",
    quickGuestChip: "Guest",
    moreTitle: "More Tools",
    moreSubtitle: "All mandi tools and settings",
    myCrops: "My Crops",
    myStock: "My Harvest Stock",
    bestBuyers: "Best Buyers",
    nearbyMandis: "Nearby Mandis",
    latestPrices: "Today's Mandi Prices",
    compareMarkets: "Compare Markets",
    pricePrediction: "Price Forecast",
    sellOrHoldAdvisor: "Sell or Wait Advisor",
    profitCalculator: "Return Calculator",
    glutAlerts: "Oversupply Alerts",
    priceAlerts: "Price Alerts",
    notifications: "Notifications",
    sharedTransport: "Shared Transport",
    farmerOverviewTitle: "Full Overview",
    profileSettings: "Profile & Settings",
    savePhoneBtn: "Save Mobile Number (30-day login)",

    // Farmer Home (/farmer)
    homeGreetingGuest: "Vanakkam!",
    homeGreetingNamed: "Vanakkam, {name}!",
    homeHeaderSubtitle: "Check today's price and sell in a few taps",
    homeSellBigBtn: "I Want to Sell",
    homeSellBigSub: "Find the best buyer in 4 simple steps",
    homeTokenAccepted: "Accepted!",
    homeTokenFormat: "Accepted! {mandi}, {date}, {slot}, Token {token}",
    homeTokenNoSlot: "Today",
    homeTodayPricesTitle: "Today's Price (per kg)",
    homeViewAllPrices: "All Prices",
    homeNoPrices: "No price records available today.",
    homeWaitAdvice: "Wait {days} days: +₹{gain}/kg",
    homeSellTodayAdvice: "Good to sell today: price is steady",
    homeDowngradeTitle: "Quality Update from Buyer",
    homeDowngradeQuestion: "The buyer graded your {crop} as {newGrade} instead of {oldGrade}. New price: ₹{price}/kg. Do you accept?",
    homeDowngradeReason: "Reason: {reason}",
    homeDowngradeRefuseSafe: "Refusing has no penalty.",
    homeMarketRefLabel: "Today's market price comparison:",

    // Farmer Prices (/farmer/prices)
    pricesHeaderTitle: "Today's Market Prices",
    pricesHeaderSub: "Per-kg mandi prices near you",
    pricesSearchPlaceholder: "Search crop or market",
    pricesMicListening: "Listening... say a crop name",
    pricesMicUnsupported: "Voice search is not supported in this browser",
    pricesAllCrops: "All Crops",
    pricesSortHighest: "Highest Price",
    pricesSortNearby: "Nearby",
    pricesBestProfitBadge: "⭐ Best profit after transport",
    pricesHighestBadge: "⭐ Highest price",
    pricesMoreCount: "Show {count} more markets",
    pricesNoResults: "No matching crop or market found.",
    pricesVoiceResultSpoken: "Highest price for {crop} is {price} rupees per kg at {mandi}.",
    pricesVoiceNoMatch: "Could not find a price for that crop right now.",
    pricesDistanceUnknown: "Distance unavailable",
    pricesSellRequestBtn: "Sell Request",
    directionsLabel: "Directions",

    // Notification Bell
    notifBellAria: "Notifications",
    notifMarkAllRead: "Mark all read",
    notifViewAll: "View all",
    notifEmptyShort: "No new notifications",
    notifTokenTapHint: "Tap to view pickup token",

    // Sell Wizard (/farmer/sell)
    sellHeaderTitle: "Sell Your Crop",
    sellHeaderSub: "Get the best buyer in 4 simple steps",
    sellStepOf: "Step {step} of 4",
    sellStep1Title: "Which crop do you want to sell?",
    sellStep2Title: "How many kg?",
    sellStep3Title: "Crop quality & photo",
    sellStep4Title: "Best buyer match",
    sellMinus50: "-50 kg",
    sellPlus50: "+50 kg",
    sellGradeA: "🌟 Best (A)",
    sellGradeASample: "Large, fresh, zero spots",
    sellGradeB: "👍 Good (B)",
    sellGradeBSample: "Clean, standard market grade",
    sellGradeC: "🙂 Standard (C)",
    sellGradeCSample: "Smaller or mixed size",
    sellTakePhotoBtn: "📷 Take Crop Photo",
    sellPhotoMandatory: "Required",
    sellPhotoAdded: "✅ Photo added",
    sellRetakePhoto: "Retake",
    sellChooseGallery: "Pick photo from gallery",
    sellCameraDeniedHint: "Camera access was denied or unavailable. You can allow camera in settings or pick a crop photo from your gallery below.",
    sellQualityNote: "The dealer checks quality at the mandi. If graded lower, you can refuse with no penalty.",
    sellFindBuyer: "Find Buyer",
    sellTakePhotoFirstHint: "Please take a crop photo first",
    sellUploadingStock: "Saving stock & uploading photo...",
    sellUploadFailed: "Could not upload photo",
    sellUploadFailedHint: "Your photo is still kept ready. Tap retry or wait for network return.",
    sellRetryUpload: "Retry Photo Upload",
    sellAutoRetrying: "Retrying upload automatically when online...",
    sellBestBuyerBadge: "Best Buyer Match",
    sellTotalForKg: "Total for {kg} kg:",
    sellToThisBuyer: "Sell to this buyer",
    sellSentToDealer: "Sent to dealer!",
    sellSentSub: "Once the dealer accepts, your token will appear on Home.",
    sellBackToHome: "Go to Home",
    sellSeeOtherBuyers: "View other buyers",
    sellNoBuyerToday: "No buyer today, check again tomorrow",
    sellCheckPrices: "Check Today's Prices",
    sellNeedAccountContinue: "Verify your mobile number to send to the buyer. Your crop photo will be kept automatically.",
    sellVoicePromptCrop: "Which crop do you want to sell? Tap a crop or speak its name.",
    sellVoicePromptQty: "How many kilograms? Tap a quick weight or say the number.",
    sellSortProfit: "Highest profit",
    sellSortNearby: "Closest",
    sellBestBadgeNum1: "⭐ #1 Best",
    sellMinGradeLabel: "Min grade:",
    sellValidUntilLabel: "Valid until:",
    sellPhoneLockedNote: "🔒 Phone revealed after accept",
    sellSendRequestBtn: "Send Request",
    sellRequestSentBtn: "✅ Sent",
    sellTopCountTitle: "Top {count} matching dealers",

    // Auth & Save Account Modal
    farmerLoginTitle: "Farmer Login",
    farmerLoginSub: "Mobile number + 1 OTP (30-day login)",
    farmerRegisterTitle: "Farmer Signup",
    farmerRegisterSub: "Mobile number + 1 OTP only",
    tabMobileOtp: "Mobile OTP",
    tabOldPin: "Existing PIN Login",
    mobileLabel: "Mobile Number",
    nameOptionalLabel: "Name (Optional)",
    namePlaceholder: "e.g. Murugan",
    districtLabel: "District",
    sendOtp: "Send OTP",
    resendOtp: "Resend OTP",
    otp6DigitLabel: "6-Digit OTP",
    verifyAndLogin: "Verify & Login",
    pin4DigitLabel: "4-Digit PIN",
    loginWithPin: "Login with PIN",
    demoAccountBtn: "Demo Account (9876543210 • PIN: 1234)",
    newFarmerPrompt: "New farmer?",
    dealerLoginLink: "Mandi Dealer Login",
    adminLoginLink: "Admin Login",
    saveModalTitle: "Save Your Account",
    saveModalSub: "Verify with Mobile + 1 OTP to stay signed in for 30 days.",
    otpSentToast: "OTP sent!",
    loginSuccessToast: "Welcome! Signed in successfully.",
    accountReadyToast: "Welcome! Your account is ready.",
    otpEnterForPhone: "Enter the 6-digit OTP sent to {phone}:",
    otpDemoHint: "Demo OTP: {otp}",
    otpResendIn: "Resend ({sec}s)",
    otpDeliveryFailed: "Could not send OTP SMS right now. Please try again.",

    // Public Navbar & Landing
    navAbout: "About Platform",
    navFeatures: "Features",
    navQrShare: "QR Share",
    navMandiDealer: "Mandi Dealer",
    navAdmin: "Admin",
    navFarmerLogin: "Farmer Login",
    navRegisterFree: "Register Free",
    heroBadge: "Coimbatore & Tamil Nadu Market Intelligence Pilot",
    heroTitle: "Protect Your Harvest Profit Before You Dispatch to a Mandi",
    heroDesc: "Compare today's mandi prices, earnings after transport, and verified buyers easily.",
    imAFarmer: "I'm a Farmer",
    imAFarmerSub: "Check prices & sell",
    tryGuestBtn: "Try Without Login",

    // Grades, Statuses & Downgrade Reasons
    gradeA: "Best (A)",
    gradeB: "Good (B)",
    gradeC: "Standard (C)",
    reasonSize: "Smaller size",
    reasonSoft: "Soft / overripe",
    reasonSpots: "Spots / blemishes",
    reasonMixed: "Mixed quality",
    statusPending: "Pending",
    statusAccepted: "Accepted",
    statusDeclined: "Declined",
    statusConfirmed: "Quality Confirmed",
    statusDowngraded: "Graded Lower",
    statusFarmerAccepted: "Accepted by Farmer",
    statusFarmerRejected: "Declined by Farmer",
    statusOpen: "Open",
    statusMatched: "Matched",
    statusSold: "Sold",
    statusCancelled: "Cancelled",
    aboveAvg: "Above recent average",
    nearAvg: "Near recent average",
    belowAvg: "Below recent average",
    insufficientData: "Insufficient data",

    // Dealer & Shared Tools Keys
    dealerBids: "My Buy Prices",
    dealerStockSearch: "Find Farmer Stock",
    dealerInterests: "Farmer Requests",
    dealerProfile: "Dealer Profile",
    fairPriceMeter: "Fair Price Meter",
    bestNetMarket: "Best Return Market",
    selectedCrops: "Selected Crops",
    activeAlerts: "Active Alerts",
    nearbyCount: "Nearby Mandis",
    sellNowBadge: "Sell Today",
    holdBadge: "Can Wait",
    advisorSubtitle: "Guidance based on market trend, weather, and storage cost.",
    getRecommendation: "Get Advice",
    weatherRisk: "Weather Risk",
    confidenceLabel: "Confidence",
    upliftLabel: "Expected Gain",
    whyExpand: "Why this advice?",
    daysLabel: "Wait days",
    storageCostLabel: "Storage cost",
    calculateProfit: "Calculate Return",
    grossValue: "Gross Value",
    transportCost: "Transport Cost",
    otherExpenses: "Other Expenses",
    netReturn: "Take-Home Return",
    netPerQuintal: "Return per Quintal",
    addCrop: "Add Crop",

    // Secondary Farmer Pages & Voice Assistant
    voiceTitle: "Voice Assistant (தமிழ் / English)",
    voicePlaceholder: "Example: What is tomato price?",
    voiceExamplesLabel: "Example questions:",
    voiceSend: "Ask",
    voiceStopAudio: "Stop",
    voiceNetworkError: "Unable to get market info right now. Please check your internet.",
    profileUpdatedToast: "Profile and language settings updated.",
    profileSubtitle: "Update your farm location, mobile number, and language.",
    fullNameLabel: "Full Name",
    villageLabel: "Village",
    gpsUpdateBtn: "Use Current GPS",
    farmerAccuracyGood: "Usually accurate",
    farmerAccuracyFair: "Mostly accurate",
    farmerAccuracyReview: "Check grade carefully",
    farmerAccuracyNew: "New farmer",

    // Friendly Error Messages
    errPhotoRequired: "Please take a crop photo first.",
    errFileTooLarge: "Photo must be under 2 MB.",
    errInvalidFileType: "Only JPG or PNG photos are allowed.",
    errInvalidOtp: "Incorrect OTP. Please check and enter it again.",
    errOtpExpired: "OTP expired. Please request a new OTP.",
    errBillingNotEnabled: "SMS OTP service is currently unavailable. Please try demo login or later.",
    errInvalidPhone: "Please enter a valid 10-digit Indian mobile number.",
    errTooManyRequests: "Too many attempts. Please wait a few minutes and try again.",
    errInvalidAppCredential: "Verification check failed. Refresh the page and try again.",
    errCaptchaFailed: "Please complete the verification check and try again.",
    errNetwork: "No internet connection or server is waking up. Please try again.",
    errTimeout: "Server took too long to respond. Please retry.",
    errForbidden: "You do not have permission for this action.",
    errNotFound: "Requested item was not found.",
    errGeneric: "Something went wrong. Please try again.",

    // Landing & Secondary Farmer Pages
    landingHowItWorks: "How AgriPrice Guardian Works",
    landingSub: "Simple for farmers in both Tamil and English.",
    landingStep1Title: "1. Pick Crop & District",
    landingStep1Desc: "Check today's Tomato, Onion, Banana, and Paddy prices in seconds.",
    landingStep2Title: "2. Compare Profit & Forecast",
    landingStep2Desc: "See which mandi pays best after transport cost.",
    landingStep3Title: "3. Direct Buyer & Token",
    landingStep3Desc: "Sell with a crop photo and get a mandi drop token.",
    landingHighlights: "Platform Highlights",
    landingExploreAll: "Explore all features",
    landingFooterCopy: "© 2026 AgriPrice Guardian — Coimbatore & Tamil Nadu Farmer Guide.",
    guestLoginPromptTitle: "Sign in to use this tool",
    guestLoginPromptSub: "Use your 10-digit mobile number + 1 OTP to continue.",
    myCropsSub: "Pick your crops to prioritize their prices on your Home screen.",
    myStockSub: "Your harvest listings and buyer replies.",
    nearbyMandisTitle: "Nearby Mandis",
    nearbyMandisSub: "Mandis near your district and distance in km.",
    notificationsTitle: "Notifications",
    notificationsSub: "Price alerts and buyer updates.",
    markAllRead: "Mark All Read",
    noNotifications: "No new notifications yet.",
    priceAlertsTitle: "Price Alerts",
    priceAlertsSub: "Get notified when mandi prices cross your target.",
    glutTitle: "Market Oversupply Alerts",
    glutSub: "Crops showing high mandi arrivals and falling prices.",
    compareSub: "See which market gives the best take-home return after transport.",
    predictionSub: "Short-term price trend forecast for upcoming days.",
    sharedTransportSub: "Share transport with nearby farmers to cut mandi delivery cost.",
    createAlertBtn: "Add Alert",
    addListingBtn: "Add Stock",
    deleteBtn: "Delete",
    chooseCropLabel: "Choose Crop",
    chooseMandiLabel: "Choose Mandi",
    quantityKgLabel: "Quantity (kg)",
    allCropsOption: "All Crops",
    reAnalyzeBtn: "Refresh Check",
  },
};

const warnedKeys = new Set();

export function normalizeLang(lang) {
  return lang === "en" ? "en" : "ta";
}

export function translate(lang, key, vars = {}) {
  const safeLang = normalizeLang(lang);
  const dict = MESSAGES[safeLang] || MESSAGES.ta;
  let template = dict[key];

  if (template === undefined) {
    if (import.meta.env?.DEV && !warnedKeys.has(`${safeLang}:${key}`)) {
      warnedKeys.add(`${safeLang}:${key}`);
      console.warn(`[i18n] Missing translation key "${key}" for language "${safeLang}"`);
    }
    template = MESSAGES.ta[key] ?? MESSAGES.en[key] ?? key;
  }

  if (typeof template !== "string") return String(template);
  return template.replace(/\{(\w+)\}/g, (_, k) =>
    vars[k] !== undefined && vars[k] !== null ? String(vars[k]) : ""
  );
}

export function getT(lang = "ta") {
  const safeLang = normalizeLang(lang);
  const dict = MESSAGES[safeLang] || MESSAGES.ta;
  return new Proxy(dict, {
    get(target, prop) {
      if (typeof prop !== "string") return target[prop];
      if (prop in target) return target[prop];
      return translate(safeLang, prop);
    },
  });
}

export function localizeCropName(cropOrName, lang = "ta") {
  const safeLang = normalizeLang(lang);
  if (!cropOrName) return "";
  if (typeof cropOrName === "object") {
    if (safeLang === "ta") {
      if (cropOrName.name_ta) return cropOrName.name_ta;
      const key = String(cropOrName.name || "").trim().toLowerCase();
      return CROP_TA_FALLBACK[key] || cropOrName.name || "";
    }
    return cropOrName.name || cropOrName.name_ta || "";
  }
  const raw = String(cropOrName).trim();
  if (safeLang === "ta") {
    const key = raw.toLowerCase();
    if (CROP_TA_FALLBACK[key]) return CROP_TA_FALLBACK[key];
    for (const [enKey, taVal] of Object.entries(CROP_TA_FALLBACK)) {
      if (key.includes(enKey)) return taVal;
    }
  }
  return raw;
}

export function localizeMandiName(name, lang = "ta") {
  const safeLang = normalizeLang(lang);
  if (!name) return "";
  const raw = String(name).trim();
  if (safeLang !== "ta") return raw;
  const lower = raw.toLowerCase();
  if (MANDI_TA_MAP[lower]) return MANDI_TA_MAP[lower];
  for (const [k, v] of Object.entries(MANDI_TA_MAP)) {
    if (lower.includes(k)) return v;
  }
  return raw;
}

export function localizeDistrict(district, lang = "ta") {
  const safeLang = normalizeLang(lang);
  if (!district) return "";
  const raw = String(district).trim();
  if (safeLang !== "ta") return raw;
  return DISTRICT_TA_MAP[raw.toLowerCase()] || raw;
}

export function localizeGrade(grade, lang = "ta", { withEmoji = false } = {}) {
  const safeLang = normalizeLang(lang);
  const g = String(grade || "B").toUpperCase();
  if (withEmoji) {
    if (g === "A") return translate(safeLang, "sellGradeA");
    if (g === "C") return translate(safeLang, "sellGradeC");
    return translate(safeLang, "sellGradeB");
  }
  if (g === "A") return translate(safeLang, "gradeA");
  if (g === "C") return translate(safeLang, "gradeC");
  return translate(safeLang, "gradeB");
}

export function localizeDowngradeReason(reason, lang = "ta") {
  const safeLang = normalizeLang(lang);
  const map = {
    size: "reasonSize",
    soft: "reasonSoft",
    spots: "reasonSpots",
    mixed: "reasonMixed",
  };
  return translate(safeLang, map[String(reason || "").toLowerCase()] || "reasonMixed");
}

export function localizeStatus(status, lang = "ta") {
  const safeLang = normalizeLang(lang);
  const map = {
    pending: "statusPending",
    accepted: "statusAccepted",
    declined: "statusDeclined",
    confirmed: "statusConfirmed",
    downgraded: "statusDowngraded",
    farmer_accepted: "statusFarmerAccepted",
    farmer_rejected: "statusFarmerRejected",
    open: "statusOpen",
    matched: "statusMatched",
    sold: "statusSold",
    cancelled: "statusCancelled",
  };
  const key = map[String(status || "").toLowerCase()];
  return key ? translate(safeLang, key) : String(status || "");
}

export function formatPerKg(priceValue, lang = "ta", { isPerKg = false } = {}) {
  if (priceValue === null || priceValue === undefined || Number.isNaN(Number(priceValue))) {
    return "—";
  }
  const safeLang = normalizeLang(lang);
  const kgVal = isPerKg ? Number(priceValue) : Number(priceValue) / 100;
  const rounded = kgVal >= 100 ? Math.round(kgVal) : Math.round(kgVal * 10) / 10;
  const display = Number.isInteger(rounded) ? rounded : rounded.toFixed(1).replace(/\.0$/, "");
  return `₹${display} ${translate(safeLang, "perKgUnit")}`;
}

export function localizeUnitWord(unit, lang = "ta") {
  const safeLang = normalizeLang(lang);
  if (safeLang !== "ta") return unit;
  return UNIT_WORDS_TA[String(unit || "").toLowerCase()] || unit;
}

export function translateApiError(err, lang = "ta") {
  const safeLang = normalizeLang(lang);
  const code =
    err?.code ||
    err?.response?.data?.code ||
    err?.response?.data?.detail?.code ||
    "";

  const detailRaw =
    typeof err?.response?.data?.detail === "string"
      ? err.response.data.detail
      : err?.response?.data?.detail?.message || err?.message || "";
  const detailLower = String(detailRaw).toLowerCase();

  // Firebase Auth errors
  if (code === "auth/billing-not-enabled" || detailLower.includes("billing-not-enabled")) {
    return translate(safeLang, "errBillingNotEnabled");
  }
  if (
    code === "SMS_DELIVERY_FAILED" ||
    detailLower.includes("deliver otp") ||
    err?.response?.status === 502
  ) {
    return translate(safeLang, "otpDeliveryFailed");
  }
  if (code === "auth/invalid-phone-number" || detailLower.includes("invalid-phone-number") || detailLower.includes("10-digit mobile")) {
    return translate(safeLang, "errInvalidPhone");
  }
  if (code === "auth/too-many-requests" || detailLower.includes("too-many-requests") || detailLower.includes("too many otp")) {
    return translate(safeLang, "errTooManyRequests");
  }
  if (code === "auth/invalid-app-credential" || detailLower.includes("invalid-app-credential")) {
    return translate(safeLang, "errInvalidAppCredential");
  }
  if (code === "auth/captcha-check-failed" || detailLower.includes("captcha")) {
    return translate(safeLang, "errCaptchaFailed");
  }
  if (code === "auth/code-expired" || detailLower.includes("otp expired") || detailLower.includes("has expired")) {
    return translate(safeLang, "errOtpExpired");
  }
  if (
    code === "auth/invalid-verification-code" ||
    code === "INVALID_OTP" ||
    detailLower.includes("invalid otp")
  ) {
    return translate(safeLang, "errInvalidOtp");
  }

  // Backend custom codes
  if (code === "PHOTO_REQUIRED" || detailLower.includes("photo_required")) {
    return translate(safeLang, "errPhotoRequired");
  }
  if (code === "FILE_TOO_LARGE" || detailLower.includes("2 mb") || detailLower.includes("too large")) {
    return translate(safeLang, "errFileTooLarge");
  }
  if (code === "INVALID_FILE_TYPE" || detailLower.includes("jpeg") || detailLower.includes("png")) {
    return translate(safeLang, "errInvalidFileType");
  }

  // Network / HTTP status codes
  if (code === "ECONNABORTED" || detailLower.includes("timeout")) {
    return translate(safeLang, "errTimeout");
  }
  if (!err?.response && (code === "ERR_NETWORK" || detailLower.includes("network"))) {
    return translate(safeLang, "errNetwork");
  }
  const status = err?.response?.status;
  if (status === 403) return translate(safeLang, "errForbidden");
  if (status === 404) return translate(safeLang, "errNotFound");

  return translate(safeLang, "errGeneric");
}
