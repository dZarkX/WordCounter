// Background Service Worker

let settings = {
    shortcutEnabled: true,
    showBadgeCounter: true,
    badgeDisplayMode: 'words',
    themeMode: 'auto',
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
    enableLiveTooltip: false,
    enableTextFieldCounter: false,
    preferredReadabilityIndex: 'flesch'
};

// Load settings on startup
chrome.runtime.onInstalled.addListener(() => {
    loadSettings();
    createContextMenu();
});

chrome.runtime.onStartup.addListener(() => {
    loadSettings();
    createContextMenu();
});

function loadSettings() {
    chrome.storage.sync.get(settings, (result) => {
        settings = result;
    });
}

function createContextMenu() {
    chrome.contextMenus.create({
        id: 'analyzeText',
        title: chrome.i18n.getMessage('contextMenuTitle') || 'Analyze Text Statistics',
        contexts: ['selection']
    });
}

// Handle context menu clicks
chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId === 'analyzeText') {
        analyzeAndShowOverlay(tab.id, info.selectionText);
    }
});

// Handle keyboard shortcut
chrome.commands.onCommand.addListener((command) => {
    if (command === 'analyze-text' && settings.shortcutEnabled) {
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
            if (tabs[0]) {
                chrome.tabs.sendMessage(tabs[0].id, { action: 'getSelection' }, (response) => {
                    if (chrome.runtime.lastError) return;
                    if (response && response.text) {
                        analyzeAndShowOverlay(tabs[0].id, response.text);
                    }
                });
            }
        });
    }
});

// Analyze text and show overlay
async function analyzeAndShowOverlay(tabId, text) {
    if (!text || text.trim().length === 0) return;

    const stats = analyzeTextInline(text, settings);

    // Get i18n labels for overlay
    const labels = {
        words: chrome.i18n.getMessage('statWords') || 'Words',
        statWordsDesc: chrome.i18n.getMessage('statWordsDesc'),

        characters: chrome.i18n.getMessage('statCharacters') || 'Characters',
        statCharactersDesc: chrome.i18n.getMessage('statCharactersDesc'),

        charactersNoSpaces: chrome.i18n.getMessage('statCharactersNoSpaces') || 'Chars (no spaces)',
        statCharactersNoSpacesDesc: chrome.i18n.getMessage('statCharactersNoSpacesDesc'),

        averageWordLength: chrome.i18n.getMessage('statAverageWordLength') || 'Avg. length',
        statAverageWordLengthDesc: chrome.i18n.getMessage('statAverageWordLengthDesc'),

        longestWord: chrome.i18n.getMessage('statLongestWord') || 'Longest word',
        statLongestWordDesc: chrome.i18n.getMessage('statLongestWordDesc'),

        hyperlinks: chrome.i18n.getMessage('statHyperlinks') || 'Hyperlinks',
        statHyperlinksDesc: chrome.i18n.getMessage('statHyperlinksDesc'),

        sentences: chrome.i18n.getMessage('statSentences') || 'Sentences',
        statSentencesDesc: chrome.i18n.getMessage('statSentencesDesc'),

        readingTime: chrome.i18n.getMessage('statReadingTime') || 'Reading Time',
        statReadingTimeDesc: chrome.i18n.getMessage('statReadingTimeDesc'),

        speakingTime: chrome.i18n.getMessage('statSpeakingTime') || 'Speaking Time',
        statSpeakingTimeDesc: chrome.i18n.getMessage('statSpeakingTimeDesc'),

        readability: chrome.i18n.getMessage('statReadability') || 'Readability',
        statReadabilityDesc: chrome.i18n.getMessage('statReadabilityDesc'),

        wordFrequency: chrome.i18n.getMessage('statWordFrequency') || 'Top words',
        statWordFrequencyDesc: chrome.i18n.getMessage('statWordFrequencyDesc'),

        copyStats: chrome.i18n.getMessage('copyStats') || 'Copy stats',
        statsCopied: chrome.i18n.getMessage('statsCopied') || 'Copied!'
    };

    chrome.tabs.sendMessage(tabId, {
        action: 'showOverlay',
        stats: stats,
        settings: settings,
        labels: labels
    });
}

// Inline stats calculation (mirrored from stats.js for service worker)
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

// Listen for messages
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'getSettings') {
        sendResponse(settings);
    } else if (request.action === 'updateSettings') {
        settings = request.settings;
        chrome.storage.sync.set(settings);
        sendResponse({ success: true });
    } else if (request.action === 'updateBadge') {
        if (settings.showBadgeCounter && request.stats) {
            let badgeText = '';
            switch (settings.badgeDisplayMode) {
                case 'words':
                    badgeText = request.stats.words > 0 ? request.stats.words.toString() : '';
                    break;
                case 'characters':
                    badgeText = request.stats.characters > 0 ? request.stats.characters.toString() : '';
                    break;
                case 'charactersNoSpaces':
                    badgeText = request.stats.charactersNoSpaces > 0 ? request.stats.charactersNoSpaces.toString() : '';
                    break;
                default:
                    badgeText = request.stats.words > 0 ? request.stats.words.toString() : '';
            }
            if (badgeText) {
                chrome.action.setBadgeText({ text: badgeText, tabId: sender.tab.id });
                chrome.action.setBadgeBackgroundColor({ color: '#667eea', tabId: sender.tab.id });
            } else {
                chrome.action.setBadgeText({ text: '', tabId: sender.tab.id });
            }
        } else {
            if (sender.tab) {
                chrome.action.setBadgeText({ text: '', tabId: sender.tab.id });
            }
        }
        sendResponse({ success: true });
    }
    return true;
});
