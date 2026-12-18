export type UiLocale = "en" | "am" | "om";

export interface UiStrings {
  eyebrow: string;
  noteSuffix: string;
  riskPrefix: string;
  saveHistory: string;
  downloadCsv: string;
  printPdf: string;
  aiMetric: string;
  pasteMetric: string;
  burstinessMetric: string;
  diversityMetric: string;
  tabStudio: string;
  tabReport: string;
  tabCompare: string;
  namePlaceholder: string;
  idPlaceholder: string;
  draftLabel: string;
  draftPlaceholder: string;
  resetSession: string;
  telemetryTitle: string;
  wordCount: string;
  sentenceCount: string;
  typedChars: string;
  pastedChars: string;
  pasteEvents: string;
  backspaces: string;
  speed: string;
  signalsTitle: string;
  noSignals: string;
  reportTitle: string;
  flaggedPrefix: string;
  emptyReport: string;
  similarityTitle: string;
  sharedSuffix: string;
  comparePlaceholder: string;
  oralTitle: string;
  oralHint: string;
  historyTitle: string;
  emptyHistory: string;
  loadBtn: string;
  deleteBtn: string;
}

export const UI_TEXT: Record<UiLocale, UiStrings> = {
  en: {
    eyebrow: "Academic & Enterprise Writing Integrity",
    noteSuffix: "Scores are estimates, not proof.",
    riskPrefix: "Session Risk",
    saveHistory: "Save to History",
    downloadCsv: "Download CSV",
    printPdf: "Print / Save PDF",
    aiMetric: "Estimated AI Pattern",
    pasteMetric: "Pasted Content Ratio",
    burstinessMetric: "Sentence Burstiness",
    diversityMetric: "Vocabulary Diversity",
    tabStudio: "1. Student Drafting Studio",
    tabReport: "2. Sentence Integrity Report",
    tabCompare: "3. Similarity & Oral Defense",
    namePlaceholder: "Student Name (e.g., Abebe Kebede)",
    idPlaceholder: "Student ID (e.g., BDU/140219)",
    draftLabel: "Assignment Draft (All Languages",
    draftPlaceholder: "Type or paste an assignment draft in any language...",
    resetSession: "Reset Session",
    telemetryTitle: "Live Drafting Telemetry",
    wordCount: "Words",
    sentenceCount: "Sentences",
    typedChars: "Typed characters",
    pastedChars: "Pasted characters",
    pasteEvents: "Paste events",
    backspaces: "Edits / Backspaces",
    speed: "Estimated speed",
    signalsTitle: "Session Signals",
    noSignals: "No unusual drafting signals recorded yet.",
    reportTitle: "Sentence-by-Sentence Breakdown",
    flaggedPrefix: "Common template phrases found:",
    emptyReport: "Add text in the Student Drafting Studio tab to inspect each sentence.",
    similarityTitle: "Submission Similarity Check",
    sharedSuffix: "shared phrases",
    comparePlaceholder: "Paste a second student submission or reference passage in any language...",
    oralTitle: "Oral Defense Questions",
    oralHint: "Use quick spoken follow-ups instead of relying on automated scores alone.",
    historyTitle: "Saved History",
    emptyHistory: "Enter a Student Name and ID, add a draft, and click Save to History.",
    loadBtn: "Load",
    deleteBtn: "Delete",
  },
  am: {
    eyebrow: "የትምህርት እና የድርጅት ጽሑፍ ታማኝነት መመርመሪያ",
    noteSuffix: "ውጤቶቹ ግምቶች እንጂ የመጨረሻ ማረጋገጫ አይደሉም።",
    riskPrefix: "የክፍለ-ጊዜ ስጋት",
    saveHistory: "ታሪክ ውስጥ አስቀምጥ",
    downloadCsv: "CSV አውርድ",
    printPdf: "አትም / PDF አስቀምጥ",
    aiMetric: "የAI ቅርጽ ግምት",
    pasteMetric: "የPaste መጠን",
    burstinessMetric: "የዓረፍተ ነገር ልዩነት",
    diversityMetric: "የቃላት ብዝሃነት",
    tabStudio: "1. የተማሪ መጻፊያ ክፍል",
    tabReport: "2. የዓረፍተ ነገር ሪፖርት",
    tabCompare: "3. ንጽጽር እና የቃል ፈተና",
    namePlaceholder: "የተማሪ ስም (ለምሳሌ አበበ ከበደ)",
    idPlaceholder: "መለያ ቁጥር (ለምሳሌ BDU/140219)",
    draftLabel: "የአሳይመንት ረቂቅ (ሁሉም ቋንቋዎች",
    draftPlaceholder: "በማንኛውም ቋንቋ የተጻፈ አሳይመንት እዚህ ይጻፉ ወይም Paste ያድርጉ...",
    resetSession: "አዲስ ጀምር",
    telemetryTitle: "የመጻፍ ሂደት መረጃ",
    wordCount: "የቃላት ብዛት",
    sentenceCount: "የዓረፍተ ነገር ብዛት",
    typedChars: "የተጻፉ ፊደላት",
    pastedChars: "Paste የተደረጉ ፊደላት",
    pasteEvents: "የPaste ብዛት",
    backspaces: "እርማቶች / Backspace",
    speed: "የመጻፍ ፍጥነት",
    signalsTitle: "የታዩ ምልክቶች",
    noSignals: "እስካሁን ያልተለመደ የመጻፍ ምልክት አልታየም።",
    reportTitle: "የእያንዳንዱ ዓረፍተ ነገር ትንተና",
    flaggedPrefix: "የተገኙ የተለመዱ ሐረጎች፡",
    emptyReport: "እያንዳንዱን ዓረፍተ ነገር ለማየት መጀመሪያ ረቂቅ ያስገቡ።",
    similarityTitle: "የጽሑፍ ተመሳሳይነት ፍተሻ",
    sharedSuffix: "የሚመሳሰሉ ሐረጎች",
    comparePlaceholder: "ለማነጻጸር ሁለተኛ ጽሑፍ እዚህ Paste ያድርጉ...",
    oralTitle: "የቃል ፈተና ጥያቄዎች",
    oralHint: "በራስ-ሰር ውጤት ብቻ ከመወሰን ይልቅ አጭር የቃል ጥያቄ ይጠይቁ።",
    historyTitle: "የተቀመጠ ታሪክ",
    emptyHistory: "ስም፣ መለያ ቁጥር እና ረቂቅ አስገብተው 'ታሪክ ውስጥ አስቀምጥ' ይጫኑ።",
    loadBtn: "ክፈት",
    deleteBtn: "አጥፋ",
  },
  om: {
    eyebrow: "Qulqullina Barreeffama Barnootaa fi Dhaabbilee",
    noteSuffix: "Bu'aan tilmaama malee ragaa xumuraa miti.",
    riskPrefix: "Sodaa Yeroo",
    saveHistory: "Seenaatti Olkaa'i",
    downloadCsv: "CSV Buufadhu",
    printPdf: "Maxxansi / PDF",
    aiMetric: "Tilmaama Haala AI",
    pasteMetric: "Hanga Paste Ta'e",
    burstinessMetric: "Garaagarummaa Himaa",
    diversityMetric: "Hedduummina Jechootaa",
    tabStudio: "1. Kutaa Barreeffamaa",
    tabReport: "2. Gabaasa Himaa",
    tabCompare: "3. Wal-bira Qabuu fi Gaaffii",
    namePlaceholder: "Maqaa Barataa (fkn. Abebe Kebede)",
    idPlaceholder: "Lakk. Eenyummaa (fkn. BDU/140219)",
    draftLabel: "Wixinee Hojii (Afaanota Hunda",
    draftPlaceholder: "Afaan kamiyyuu keessatti barreeffama asitti barreessi ykn Paste godhi...",
    resetSession: "Haaraa Jalqabi",
    telemetryTitle: "Odeeffannoo Adeemsa Barreessuu",
    wordCount: "Baay'ina jechootaa",
    sentenceCount: "Baay'ina himootaa",
    typedChars: "Qubeewwan barreeffaman",
    pastedChars: "Qubeewwan Paste ta'an",
    pasteEvents: "Baay'ina Paste",
    backspaces: "Sirreeffama / Backspace",
    speed: "Saffisa barreessuu",
    signalsTitle: "Mallattoolee Mul'atan",
    noSignals: "Hanga ammaatti mallattoon addaa hin mul'anne.",
    reportTitle: "Xiinxala Hima Tokko Tokkoo",
    flaggedPrefix: "Gaaleewwan baratamoo argaman:",
    emptyReport: "Hima tokko tokko ilaaluuf jalqaba wixinee galchi.",
    similarityTitle: "Mirkaneessa Walfakkeenyaa",
    sharedSuffix: "gaaleewwan walfakkaatan",
    comparePlaceholder: "Wal-bira qabuuf barreeffama lammaffaa asitti Paste godhi...",
    oralTitle: "Gaaffilee Afaanii",
    oralHint: "Tilmaama qofa irratti hundaa'uu mannaa gaaffii gabaabaa gaafadhu.",
    historyTitle: "Seenaa Olkaa'ame",
    emptyHistory: "Maqaa, ID fi wixinee galchitee 'Seenaatti Olkaa'i' cuqaasi.",
    loadBtn: "Bani",
    deleteBtn: "Haqi",
  },
};
