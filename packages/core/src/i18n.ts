import type { Language } from "./contracts";
export const languages: { id: Language; label: string; locale: string }[] = [
  { id: "hi", label: "हिन्दी", locale: "hi-IN" },
  { id: "hinglish", label: "Hinglish", locale: "hi-IN" },
  { id: "en", label: "English", locale: "en-IN" },
  { id: "bho", label: "भोजपुरी", locale: "hi-IN" },
  { id: "ta", label: "தமிழ்", locale: "ta-IN" }
];
const copy = {
  en: {
    hello: "I’m here to help. Tell me what you would like to do.",
    explain: "This page asks for your electricity account and contact details. You can complete a service request here; nothing is paid automatically.",
    blocked: "Please stop. This page shows scam warning signs. Do not enter an OTP or PIN.",
    filled: "Very good, I have filled the details you gave me.",
    missing: "Please tell me your",
    repair: "Please check this detail or say it again slowly:",
    review: "Please check every detail. Confirm the review, or send it to your family.",
    ready: "Your details are approved. You can now press the submit button yourself.",
    family: "Let’s send these details to your paired family member.",
    unknown: "I could not clearly identify a detail. Please say the field name and its value.",
    paused: "I have stopped. Nothing will be submitted."
  },
  hi: {
    hello: "मैं आपकी मदद के लिए यहाँ हूँ। बताइए, क्या करना है?",
    explain: "यह पेज आपके बिजली खाते और संपर्क की जानकारी माँगता है। यहाँ सेवा का अनुरोध भर सकते हैं; पैसे अपने आप नहीं कटेंगे।",
    blocked: "रुकिए, यह नकली वेबसाइट लग रही है। OTP या PIN बिल्कुल न डालें।",
    filled: "बहुत बढ़िया, आपने जो जानकारी दी थी वह भर दी है।",
    missing: "कृपया यह जानकारी बताइए:",
    repair: "यह जानकारी जाँचिए या धीरे से दोबारा बोलिए:",
    review: "कृपया सारी जानकारी जाँच लें। पुष्टि करें या परिवार को भेजें।",
    ready: "जानकारी की पुष्टि हो गई है। अब आप खुद सबमिट बटन दबा सकते हैं।",
    family: "यह जानकारी आपके जुड़े हुए परिवार के सदस्य को भेजते हैं।",
    unknown: "जानकारी साफ़ समझ नहीं आई। कृपया खाने का नाम और जानकारी साथ बोलिए।",
    paused: "मैं रुक गया हूँ। कुछ भी जमा नहीं होगा।"
  },
  hinglish: {
    hello: "Main aapki madad ke liye hoon. Batayiye, kya karna hai?",
    explain: "Yeh page aapke bijli account aur contact ki jaankari maangta hai. Yahan service request bhar sakte hain; paise apne aap nahi katenge.",
    blocked: "Rukiye, yeh nakli website lag rahi hai. OTP ya PIN bilkul na daalein.",
    filled: "Bahut badhiya, aapki batayi jaankari bhar di hai.",
    missing: "Kripya yeh jaankari batayiye:",
    repair: "Yeh jaankari jaanchiye ya dheere se dobara boliye:",
    review: "Saari jaankari jaanch lein. Confirm karein ya family ko bhejein.",
    ready: "Jaankari approve ho gayi hai. Ab aap khud submit button daba sakte hain.",
    family: "Yeh jaankari aapke paired family member ko bhejte hain.",
    unknown: "Saaf samajh nahi aaya. Field ka naam aur value saath boliye.",
    paused: "Main ruk gaya hoon. Kuch submit nahi hoga."
  },
  bho: {
    hello: "हम रउआ के मदद खातिर बानी। बताईं, का करे के बा?",
    explain: "ई पन्ना रउआ के बिजली खाता आ संपर्क के जानकारी माँगत बा। इहाँ सेवा के अनुरोध भर सकीं; पइसा अपने आप ना कटी।",
    blocked: "रुकीं, ई वेबसाइट नकली लागत बा। OTP भा PIN बिल्कुल मत डालीं।",
    filled: "बहुत बढ़िया, रउआ के बतावल जानकारी भर दिहल गइल बा।",
    missing: "कृपया ई जानकारी बताईं:",
    repair: "ई जानकारी जाँचीं भा धीरे से फेर बताईं:",
    review: "सब जानकारी जाँच लीं। पुष्टि करीं भा परिवार के भेजीं।",
    ready: "जानकारी के पुष्टि हो गइल बा। अब रउआ खुद सबमिट दबा सकीं।",
    family: "ई जानकारी रउआ के जुड़ल परिवार के भेजल जाई।",
    unknown: "बात साफ ना बुझाइल। खाना के नाम आ जानकारी साथ में बताईं।",
    paused: "हम रुक गइल बानी। कुछ जमा ना होई।"
  },
  ta: {
    hello: "உங்களுக்கு உதவ நான் இருக்கிறேன். என்ன செய்ய வேண்டும் என்று சொல்லுங்கள்.",
    explain: "இந்தப் பக்கம் உங்கள் மின் கணக்கு மற்றும் தொடர்பு விவரங்களைக் கேட்கிறது. இங்கே சேவை கோரிக்கையை நிரப்பலாம்; பணம் தானாகச் செலுத்தப்படாது.",
    blocked: "நிறுத்துங்கள், இந்தத் தளத்தில் மோசடி அறிகுறிகள் உள்ளன. OTP அல்லது PIN உள்ளிட வேண்டாம்.",
    filled: "நீங்கள் சொன்ன விவரங்களை நிரப்பிவிட்டேன்.",
    missing: "இந்த விவரத்தைச் சொல்லுங்கள்:",
    repair: "இந்த விவரத்தைச் சரிபார்க்கவும் அல்லது மெதுவாக மீண்டும் சொல்லவும்:",
    review: "அனைத்து விவரங்களையும் சரிபார்த்து உறுதிசெய்யவும் அல்லது குடும்பத்திற்கு அனுப்பவும்.",
    ready: "விவரங்கள் அங்கீகரிக்கப்பட்டன. இப்போது நீங்களே சமர்ப்பி பொத்தானை அழுத்தலாம்.",
    family: "இணைக்கப்பட்ட குடும்ப உறுப்பினருக்கு விவரங்களை அனுப்பலாம்.",
    unknown: "தெளிவாகப் புரியவில்லை. புலத்தின் பெயரையும் விவரத்தையும் சொல்லுங்கள்.",
    paused: "நிறுத்திவிட்டேன். எதுவும் சமர்ப்பிக்கப்படாது."
  }
};
export function messages(language: Language) { return copy[language]; }
export function localeFor(language: Language): string { return languages.find(l => l.id === language)!.locale; }
