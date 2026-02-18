// Text Statistics Calculation Module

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
    countWordFrequency: true,
    preferredReadabilityIndex: 'flesch' // 'flesch', 'kincaid', 'fog', 'smog', 'coleman'
  };

  const config = { ...defaultSettings, ...settings };
  const stats = {};

  if (!text || text.trim().length === 0) {
    return {
      words: 0, characters: 0, charactersNoSpaces: 0,
      averageWordLength: 0, longestWord: '-', hyperlinks: 0,
      readingTime: 0, speakingTime: 0,
      sentences: 0, paragraphs: 0, avgSentenceLength: 0,
      readabilityIndex: 'flesch', readabilityScore: 0, readabilityRating: '-',
      wordFrequency: []
    };
  }

  // Word count (always needed internally)
  const words = text.trim().split(/\s+/).filter(word => word.length > 0);
  const wordCount = words.length;

  if (config.countWords) {
    stats.words = wordCount;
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
    stats.averageWordLength = wordCount > 0
      ? (totalLength / wordCount).toFixed(2)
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
    const readMin = wordCount / 230;
    const speakMin = wordCount / 130;
    stats.readingTime = readMin < 1 ? '< 1 min' : Math.ceil(readMin) + ' min';
    stats.speakingTime = speakMin < 1 ? '< 1 min' : Math.ceil(speakMin) + ' min';
  }

  // Sentences & Paragraphs
  const sentenceEnders = text.match(/[.!?…]+[\s$]/g) || [];
  const sentenceCount = Math.max(sentenceEnders.length, wordCount > 0 ? 1 : 0);

  if (config.countSentences) {
    stats.sentences = sentenceCount;

    const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
    stats.paragraphs = Math.max(paragraphs.length, wordCount > 0 ? 1 : 0);

    stats.avgSentenceLength = sentenceCount > 0
      ? (wordCount / sentenceCount).toFixed(1)
      : 0;
  }

  // Advanced Readability Logic
  if (config.countReadability) {
    let totalSyllables = 0;
    let complexWords = 0; // 3+ syllables

    words.forEach(word => {
      const clean = word.toLowerCase().replace(/[^\w\u00C0-\u024F]/g, '');
      if (clean.length <= 3) {
        totalSyllables += 1;
        return;
      }

      // Improved syllable counting
      const vowelGroups = clean.match(/[aeiouyàáâãäåèéêëìíîïòóôõöùúûüýÿąęó]+/gi) || [];
      let count = vowelGroups.length;
      if (clean.endsWith('e') && !clean.endsWith('le')) count--;
      if (count < 1) count = 1;

      totalSyllables += count;
      if (count >= 3) complexWords++;
    });

    const avgWordsPerSentence = wordCount / sentenceCount;
    const avgSyllablesPerWord = totalSyllables / (wordCount || 1);

    let score = 0;
    let rating = 'medium';
    const indexType = config.preferredReadabilityIndex || 'flesch';
    let outputLabel = '';

    if (indexType === 'kincaid') {
      // Flesch-Kincaid Grade Level
      const fk = (0.39 * avgWordsPerSentence) + (11.8 * avgSyllablesPerWord) - 15.59;
      score = Math.max(0, fk).toFixed(1);
      if (score <= 6) rating = 'easy';
      else if (score <= 12) rating = 'medium';
      else rating = 'hard';
      outputLabel = `Grade ${score}`;

    } else if (indexType === 'fog') {
      // Gunning Fog Index
      const fog = 0.4 * (avgWordsPerSentence + 100 * (complexWords / (wordCount || 1)));
      score = Math.max(0, fog).toFixed(1);
      if (score <= 8) rating = 'easy';
      else if (score <= 12) rating = 'medium';
      else rating = 'hard';
      outputLabel = `Fog ${score}`;

    } else if (indexType === 'smog') {
      // SMOG Index
      const smog = 1.043 * Math.sqrt(complexWords * (30 / (sentenceCount || 1))) + 3.1291;
      score = Math.max(0, smog).toFixed(1);
      if (score <= 8) rating = 'easy';
      else if (score <= 12) rating = 'medium';
      else rating = 'hard';
      outputLabel = `SMOG ${score}`;

    } else if (indexType === 'coleman') {
      // Coleman-Liau Index
      const letters = text.replace(/[^a-zA-Z]/g, '').length;
      const L = (letters / (wordCount || 1)) * 100;
      const S = (sentenceCount / (wordCount || 1)) * 100;
      const coleman = 0.0588 * L - 0.296 * S - 15.8;
      score = Math.max(0, coleman).toFixed(1);
      if (score <= 6) rating = 'easy';
      else if (score <= 12) rating = 'medium';
      else rating = 'hard';
      outputLabel = `CLI ${score}`;

    } else {
      // Default: Flesch Reading Ease
      const flesch = 206.835 - (1.015 * avgWordsPerSentence) - (84.6 * avgSyllablesPerWord);
      score = Math.round(Math.max(0, Math.min(100, flesch)));
      if (score >= 70) rating = 'easy';
      else if (score >= 40) rating = 'medium';
      else rating = 'hard';
      outputLabel = `FRE ${score}`;
    }

    const icon = rating === 'easy' ? '✅' : (rating === 'medium' ? '⚠️' : '🔴');
    stats.readability = `${icon} ${outputLabel}`;
    stats.readabilityScore = score;
    stats.readabilityRating = rating;
    stats.readabilityIndex = indexType;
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

    const sortedFreq = Object.entries(freq)
      .filter(([, count]) => count > 1)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([word, count]) => `${word} (${count})`);

    stats.wordFrequency = sortedFreq;
  }

  return stats;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { analyzeText };
}
