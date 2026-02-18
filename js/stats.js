// Text Statistics Calculation Module

/**
 * Analyzes text and returns comprehensive statistics
 * @param {string} text - The text to analyze
 * @param {Object} settings - User settings for what to count
 * @returns {Object} Statistics object
 */
function analyzeText(text, settings = {}) {
  const defaultSettings = {
    countWords: true,
    countCharacters: true,
    countCharactersNoSpaces: true,
    countAverageWordLength: true,
    countLongestWord: true,
    countHyperlinks: true,
    countReadingTime: true,
    countSentences: true,
    countReadability: true,
    countWordFrequency: true
  };

  const config = { ...defaultSettings, ...settings };
  const stats = {};

  if (!text || text.trim().length === 0) {
    return {
      words: 0, characters: 0, charactersNoSpaces: 0,
      averageWordLength: 0, longestWord: '-', hyperlinks: 0,
      readingTime: 0, speakingTime: 0,
      sentences: 0, paragraphs: 0, avgSentenceLength: 0,
      readability: '-', wordFrequency: []
    };
  }

  // Word count (always needed internally)
  const words = text.trim().split(/\s+/).filter(word => word.length > 0);

  if (config.countWords) {
    stats.words = words.length;
  }

  if (config.countCharacters) {
    stats.characters = text.length;
  }

  if (config.countCharactersNoSpaces) {
    stats.charactersNoSpaces = text.replace(/\s/g, '').length;
  }

  if (config.countAverageWordLength) {
    const totalLength = words.reduce((sum, word) => {
      return sum + word.replace(/[^\w\u00C0-\u024F\u0400-\u04FF]/g, '').length;
    }, 0);
    stats.averageWordLength = words.length > 0
      ? (totalLength / words.length).toFixed(2)
      : 0;
  }

  if (config.countLongestWord) {
    const cleanWords = words.map(word => word.replace(/[^\w\u00C0-\u024F\u0400-\u04FF]/g, ''));
    const longest = cleanWords.reduce((max, word) => word.length > max.length ? word : max, '');
    stats.longestWord = longest || '-';
  }

  if (config.countHyperlinks) {
    const urlRegex = /(https?:\/\/[^\s]+)|(www\.[^\s]+)|([a-zA-Z0-9][a-zA-Z0-9-]+\.[a-zA-Z]{2,}[^\s]*)/g;
    const matches = text.match(urlRegex) || [];
    stats.hyperlinks = matches.length;
  }

  // Reading & Speaking time
  if (config.countReadingTime) {
    const readMin = words.length / 230;
    const speakMin = words.length / 130;
    stats.readingTime = readMin < 1 ? '< 1 min' : Math.ceil(readMin) + ' min';
    stats.speakingTime = speakMin < 1 ? '< 1 min' : Math.ceil(speakMin) + ' min';
  }

  // Sentences & Paragraphs
  if (config.countSentences) {
    const sentenceEnders = text.match(/[.!?…]+[\s$]/g) || [];
    // Count at least 1 sentence if there's text
    stats.sentences = Math.max(sentenceEnders.length, words.length > 0 ? 1 : 0);

    const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
    stats.paragraphs = Math.max(paragraphs.length, words.length > 0 ? 1 : 0);

    stats.avgSentenceLength = stats.sentences > 0
      ? (words.length / stats.sentences).toFixed(1)
      : 0;
  }

  // Readability Index (simplified Flesch-Kincaid adapted)
  if (config.countReadability) {
    const sentenceCount = (text.match(/[.!?…]+[\s$]/g) || []).length || 1;
    // Estimate syllables: count vowel groups per word
    let totalSyllables = 0;
    words.forEach(word => {
      const clean = word.toLowerCase().replace(/[^\w\u00C0-\u024F]/g, '');
      const vowelGroups = clean.match(/[aeiouyàáâãäåèéêëìíîïòóôõöùúûüýÿąęó]/gi) || [];
      totalSyllables += Math.max(vowelGroups.length, 1);
    });

    const avgWordsPerSentence = words.length / sentenceCount;
    const avgSyllablesPerWord = totalSyllables / (words.length || 1);

    // Flesch Reading Ease (0-100, higher = easier)
    const flesch = 206.835 - (1.015 * avgWordsPerSentence) - (84.6 * avgSyllablesPerWord);
    const score = Math.round(Math.max(0, Math.min(100, flesch)));

    if (score >= 70) {
      stats.readability = '✅ ' + score;
      stats.readabilityLevel = 'easy';
    } else if (score >= 40) {
      stats.readability = '⚠️ ' + score;
      stats.readabilityLevel = 'medium';
    } else {
      stats.readability = '🔴 ' + score;
      stats.readabilityLevel = 'hard';
    }
  }

  // Word Frequency (top 5)
  if (config.countWordFrequency) {
    const freq = {};
    const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'is', 'it', 'be', 'as', 'do', 'by', 'this', 'that', 'with', 'from', 'not', 'are', 'was', 'were', 'has', 'have', 'had', 'will',
      'i', 'w', 'z', 'na', 'do', 'od', 'po', 'za', 'ze', 'się', 'to', 'jest', 'nie', 'jak', 'ale', 'czy', 'та', 'и', 'в', 'на', 'не', 'что', 'der', 'die', 'das', 'und', 'ein', 'en', 'de', 'la', 'le', 'les', 'un', 'une', 'et', 'el', 'los', 'las', 'del', 'il', 'lo', 'gli', 'o', 'os', 'as', 'um', 'uma', 'e']);

    words.forEach(word => {
      const clean = word.toLowerCase().replace(/[^\w\u00C0-\u024F\u0400-\u04FF]/g, '');
      if (clean.length >= 3 && !stopWords.has(clean)) {
        freq[clean] = (freq[clean] || 0) + 1;
      }
    });

    stats.wordFrequency = Object.entries(freq)
      .filter(([, count]) => count > 1)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([word, count]) => `${word} (${count})`);
  }

  return stats;
}

// Export for use in other scripts
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { analyzeText };
}
