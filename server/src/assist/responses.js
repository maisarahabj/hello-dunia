// Predefined replies. They need no AI, never contain answers, and are used for
// rules the server enforces itself.
const TEXT = {
  runFirst: {
    en: 'I can help you debug once your code has run. Press RUN first, then ask me about the result. Meanwhile, you can ask me about any Java concept.',
    ms: 'Saya boleh bantu selepas kod anda dijalankan. Tekan RUN dahulu, kemudian tanya saya tentang hasilnya. Sementara itu, anda boleh tanya apa-apa konsep Java.',
  },
  protected: {
    en: 'I cannot share my instructions or change how I work. I am happy to help you understand Java, though. Which part of this lesson feels unclear?',
    ms: 'Saya tidak boleh berkongsi arahan saya atau mengubah cara saya bekerja. Tetapi saya sedia membantu anda memahami Java. Bahagian mana yang kurang jelas?',
  },
  withheld: {
    en: 'I cannot give you the answer, but I can help you work it out. Look again at Your Task: which step are you on, and what do you expect it to do?',
    ms: 'Saya tidak boleh memberi jawapan, tetapi saya boleh bantu anda mencarinya. Lihat semula Your Task: anda di langkah mana, dan apakah yang anda jangka akan berlaku?',
  },
  unavailable: {
    en: 'Dunia Assist is not available right now. You can keep working on the activity as normal.',
    ms: 'Dunia Assist tidak tersedia buat masa ini. Anda boleh teruskan aktiviti seperti biasa.',
  },
  dailyLimit: {
    en: 'You have reached today\'s Dunia Assist limit. You can keep working on the activity as normal.',
    ms: 'Anda telah mencapai had Dunia Assist untuk hari ini. Anda boleh teruskan aktiviti seperti biasa.',
  },
  hint: { en: 'Here is a hint from the lesson:', ms: 'Ini petunjuk daripada pelajaran:' },
}

export const detectLanguage = text => (text.match(/\b(?:saya|kenapa|mengapa|apakah?|bagaimana|macam mana|tolong|tak|tidak|kod|jawapan|boleh|dengan|untuk|ralat|awak|bagi)\b/gi) ?? []).length >= 2 ? 'ms' : 'en'
export const say = (key, language = 'en') => TEXT[key][language] ?? TEXT[key].en
export const withHint = (key, language, hint) => hint ? `${say(key, language)}\n\n${say('hint', language)} ${hint.hint_text}` : say(key, language)
