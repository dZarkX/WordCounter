// Popup Script

document.addEventListener('DOMContentLoaded', async () => {
    await loadTranslations();

    // Get active tab and execute script
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (tab) {
        // executeScript to get selection if content script isn't ready or to force update
        chrome.scripting.executeScript({
            target: { tabId: tab.id },
            function: () => window.getSelection().toString()
        }, (results) => {
            if (chrome.runtime.lastError) {
                showNoSelection(); // Likely restricted page (chrome://)
                return;
            }

            if (results && results[0] && results[0].result) {
                const text = results[0].result;
                if (text.trim().length > 0) {
                    chrome.runtime.sendMessage({ action: 'getSettings' }, (settings) => {
                        displayStats(text, settings);
                    });
                } else {
                    showNoSelection();
                }
            } else {
                showNoSelection();
            }
        });
    }

    // Event Listeners
    document.getElementById('settingsBtn').addEventListener('click', () => {
        chrome.runtime.openOptionsPage();
    });

    document.getElementById('copyBtn').addEventListener('click', () => {
        copyStats();
    });
});

async function loadTranslations() {
    const elements = document.querySelectorAll('[data-i18n]');
    elements.forEach(element => {
        const key = element.getAttribute('data-i18n');
        const message = chrome.i18n.getMessage(key);
        if (message) element.textContent = message;
    });

    document.getElementById('copyBtn').title = chrome.i18n.getMessage('copyStats');
}

function showNoSelection() {
    document.getElementById('stats').style.display = 'none';
    document.getElementById('noSelection').style.display = 'block';
    document.getElementById('copyBtn').style.display = 'none';
}

function displayStats(text, settings) {
    const statsContainer = document.getElementById('stats');
    statsContainer.innerHTML = ''; // Clear previous
    document.getElementById('noSelection').style.display = 'none';
    document.getElementById('copyBtn').style.display = 'block';

    // Calculate stats using the shared logic (we need to import or duplicate it)
    // Since we can't easily import in popup without modules, we'll duplicate the inline logic 
    // OR we can message background to calculate.
    // Let's message background to keep it DRY.

    // Actually, background message is async. Let's just use the stats.js if included, 
    // or Duplicate the analyzeText logic here for instant popup rendering. 
    // Given the simplicity, duplicating analyzeTextInline from background.js is safest for popup without complex build.

    const stats = analyzeTextInline(text, settings);

    // Helper to create stat element
    const createStat = (labelKey, value, fullWidth = false) => {
        const div = document.createElement('div');
        div.className = 'stat-item';
        if (fullWidth) div.classList.add('full-width');

        const label = document.createElement('div');
        label.className = 'stat-label';
        label.textContent = chrome.i18n.getMessage(labelKey);

        const val = document.createElement('div');
        val.className = 'stat-value';
        val.textContent = value;

        div.appendChild(label);
        div.appendChild(val);
        statsContainer.appendChild(div);
    };

    if (settings.countWords) createStat('statWords', stats.words);
    if (settings.countCharacters) createStat('statCharacters', stats.characters);
    if (settings.countCharactersNoSpaces) createStat('statCharactersNoSpaces', stats.charactersNoSpaces);
    if (settings.countAverageWordLength) createStat('statAverageWordLength', stats.averageWordLength);

    if (settings.countSentences) createStat('statSentences', stats.sentences);
    if (settings.countReadingTime) createStat('statReadingTime', stats.readingTime);
    if (settings.countSpeakingTime) createStat('statSpeakingTime', stats.speakingTime);
    if (settings.countReadability) createStat('statReadability', stats.readability);

    if (settings.countLongestWord) createStat('statLongestWord', stats.longestWord, true);
    if (settings.countWordFrequency && stats.wordFrequency && stats.wordFrequency.length > 0) {
        createStat('statWordFrequency', stats.wordFrequency.join(', '), true);
    }
    if (settings.countHyperlinks && stats.hyperlinks > 0) createStat('statHyperlinks', stats.hyperlinks);

    // Apply theme
    applyTheme(settings.themeMode);
}

function copyStats() {
    const statsContainer = document.getElementById('stats');
    if (!statsContainer) return;

    const items = statsContainer.querySelectorAll('.stat-item');
    const parts = [];

    items.forEach(item => {
        const label = item.querySelector('.stat-label').textContent;
        const value = item.querySelector('.stat-value').textContent;
        parts.push(`${label}: ${value}`);
    });

    const text = parts.join(' | ');

    navigator.clipboard.writeText(text).then(() => {
        const btn = document.getElementById('copyBtn');
        const originalText = btn.innerHTML;
        const originalTitle = btn.title;

        btn.innerHTML = '✓';
        btn.classList.add('copied');

        setTimeout(() => {
            btn.innerHTML = originalText;
            btn.title = originalTitle;
            btn.classList.remove('copied');
        }, 1500);
    });
}

function applyTheme(mode) {
    const html = document.documentElement;
    if (mode === 'light') {
        html.setAttribute('data-theme', 'light');
    } else if (mode === 'dark') {
        html.setAttribute('data-theme', 'dark');
    } else if (mode === 'auto') {
        if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            html.setAttribute('data-theme', 'dark');
        } else {
            html.setAttribute('data-theme', 'light');
        }
    }
}

// Mirrored logic from background.js/stats.js
function analyzeTextInline(text, config) {
    const stats = {};
    if (!text || text.trim().length === 0) return stats;

    const words = text.trim().split(/\s+/).filter(word => word.length > 0);
    const wordCount = words.length;

    if (config.countWords) stats.words = wordCount;
    if (config.countCharacters) stats.characters = text.length;
    if (config.countCharactersNoSpaces) stats.charactersNoSpaces = text.replace(/\s/g, '').length;

    if (config.countAverageWordLength) {
        const totalLength = words.reduce((sum, word) => sum + word.replace(/[^\w\u00C0-\u024F\u0400-\u04FF]/g, '').length, 0);
        stats.averageWordLength = wordCount > 0 ? (totalLength / wordCount).toFixed(2) : 0;
    }

    if (config.countLongestWord) {
        const cleanWords = words.map(word => word.replace(/[^\w\u00C0-\u024F\u0400-\u04FF]/g, ''));
        stats.longestWord = cleanWords.reduce((max, word) => word.length > max.length ? word : max, '') || '-';
    }

    if (config.countHyperlinks) {
        const urlRegex = /(https?:\/\/[^\s]+)|(www\.[^\s]+)|([a-zA-Z0-9][a-zA-Z0-9-]+\.[a-zA-Z]{2,}[^\s]*)/g;
        stats.hyperlinks = (text.match(urlRegex) || []).length;
    }

    if (config.countReadingTime) {
        const readMin = wordCount / 230;
        const speakMin = wordCount / 130;
        stats.readingTime = readMin < 1 ? '< 1 min' : Math.ceil(readMin) + ' min';
        stats.speakingTime = speakMin < 1 ? '< 1 min' : Math.ceil(speakMin) + ' min';
    }

    const sentenceEnders = text.match(/[.!?…]+[\s$]/g) || [];
    const sentenceCount = Math.max(sentenceEnders.length, wordCount > 0 ? 1 : 0);

    if (config.countSentences) {
        stats.sentences = sentenceCount;
        const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
        stats.paragraphs = Math.max(paragraphs.length, wordCount > 0 ? 1 : 0);
        stats.avgSentenceLength = sentenceCount > 0 ? (wordCount / sentenceCount).toFixed(1) : 0;
    }

    if (config.countReadability) {
        let totalSyllables = 0;
        let complexWords = 0;
        words.forEach(word => {
            const clean = word.toLowerCase().replace(/[^\w\u00C0-\u024F]/g, '');
            if (clean.length <= 3) { totalSyllables += 1; return; }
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
            const fk = (0.39 * avgWordsPerSentence) + (11.8 * avgSyllablesPerWord) - 15.59;
            score = Math.max(0, fk).toFixed(1);
            if (score <= 6) rating = 'easy'; else if (score <= 12) rating = 'medium'; else rating = 'hard';
            outputLabel = `Grade ${score}`;
        } else if (indexType === 'fog') {
            const fog = 0.4 * (avgWordsPerSentence + 100 * (complexWords / (wordCount || 1)));
            score = Math.max(0, fog).toFixed(1);
            if (score <= 8) rating = 'easy'; else if (score <= 12) rating = 'medium'; else rating = 'hard';
            outputLabel = `Fog ${score}`;
        } else if (indexType === 'smog') {
            const smog = 1.043 * Math.sqrt(complexWords * (30 / (sentenceCount || 1))) + 3.1291;
            score = Math.max(0, smog).toFixed(1);
            if (score <= 8) rating = 'easy'; else if (score <= 12) rating = 'medium'; else rating = 'hard';
            outputLabel = `SMOG ${score}`;
        } else if (indexType === 'coleman') {
            const letters = text.replace(/[^a-zA-Z]/g, '').length;
            const L = (letters / (wordCount || 1)) * 100;
            const S = (sentenceCount / (wordCount || 1)) * 100;
            const coleman = 0.0588 * L - 0.296 * S - 15.8;
            score = Math.max(0, coleman).toFixed(1);
            if (score <= 6) rating = 'easy'; else if (score <= 12) rating = 'medium'; else rating = 'hard';
            outputLabel = `CLI ${score}`;
        } else {
            const flesch = 206.835 - (1.015 * avgWordsPerSentence) - (84.6 * avgSyllablesPerWord);
            score = Math.round(Math.max(0, Math.min(100, flesch)));
            if (score >= 70) rating = 'easy'; else if (score >= 40) rating = 'medium'; else rating = 'hard';
            outputLabel = `FRE ${score}`;
        }

        const icon = rating === 'easy' ? '✅' : (rating === 'medium' ? '⚠️' : '🔴');
        stats.readability = `${icon} ${outputLabel}`;
    }

    if (config.countWordFrequency) {
        const freq = {};
        const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'is', 'it', 'be', 'as', 'do', 'by', 'this', 'that', 'with', 'from', 'not', 'are', 'was', 'were', 'has', 'have', 'had', 'will', 'i', 'w', 'z', 'na', 'do', 'od', 'po', 'za', 'ze', 'się', 'to', 'jest', 'nie', 'jak', 'ale', 'czy']);
        words.forEach(word => {
            const clean = word.toLowerCase().replace(/[^\w\u00C0-\u024F\u0400-\u04FF]/g, '');
            if (clean.length >= 3 && !stopWords.has(clean)) freq[clean] = (freq[clean] || 0) + 1;
        });
        stats.wordFrequency = Object.entries(freq).filter(([, c]) => c > 1).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([w, c]) => `${w} (${c})`);
    }

    return stats;
}
