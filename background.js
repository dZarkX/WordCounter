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
    enableTextFieldCounter: false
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
        characters: chrome.i18n.getMessage('statCharacters') || 'Characters',
        charactersNoSpaces: chrome.i18n.getMessage('statCharactersNoSpaces') || 'Chars (no spaces)',
        averageWordLength: chrome.i18n.getMessage('statAverageWordLength') || 'Avg word length',
        longestWord: chrome.i18n.getMessage('statLongestWord') || 'Longest word',
        hyperlinks: chrome.i18n.getMessage('statHyperlinks') || 'Hyperlinks',
        readingTime: chrome.i18n.getMessage('statReadingTime') || 'Reading time',
        speakingTime: chrome.i18n.getMessage('statSpeakingTime') || 'Speaking time',
        sentences: chrome.i18n.getMessage('statSentences') || 'Sentences',
        paragraphs: chrome.i18n.getMessage('statParagraphs') || 'Paragraphs',
        avgSentenceLength: chrome.i18n.getMessage('statAvgSentenceLength') || 'Avg sentence length',
        readability: chrome.i18n.getMessage('statReadability') || 'Readability',
        wordFrequency: chrome.i18n.getMessage('statWordFrequency') || 'Top words',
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

    if (!text || text.trim().length === 0) {
        return { words: 0, characters: 0, charactersNoSpaces: 0, averageWordLength: 0, longestWord: '-', hyperlinks: 0, readingTime: '0 min', speakingTime: '0 min', sentences: 0, paragraphs: 0, avgSentenceLength: 0, readability: '-', wordFrequency: [] };
    }

    const words = text.trim().split(/\s+/).filter(word => word.length > 0);

    if (config.countWords) stats.words = words.length;
    if (config.countCharacters) stats.characters = text.length;
    if (config.countCharactersNoSpaces) stats.charactersNoSpaces = text.replace(/\s/g, '').length;

    if (config.countAverageWordLength) {
        const totalLength = words.reduce((sum, word) => sum + word.replace(/[^\w\u00C0-\u024F\u0400-\u04FF]/g, '').length, 0);
        stats.averageWordLength = words.length > 0 ? (totalLength / words.length).toFixed(2) : 0;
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
        const readMin = words.length / 230;
        const speakMin = words.length / 130;
        stats.readingTime = readMin < 1 ? '< 1 min' : Math.ceil(readMin) + ' min';
        stats.speakingTime = speakMin < 1 ? '< 1 min' : Math.ceil(speakMin) + ' min';
    }

    if (config.countSentences) {
        const sentenceEnders = text.match(/[.!?…]+[\s$]/g) || [];
        stats.sentences = Math.max(sentenceEnders.length, words.length > 0 ? 1 : 0);
        const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
        stats.paragraphs = Math.max(paragraphs.length, words.length > 0 ? 1 : 0);
        stats.avgSentenceLength = stats.sentences > 0 ? (words.length / stats.sentences).toFixed(1) : 0;
    }

    if (config.countReadability) {
        const sentenceCount = (text.match(/[.!?…]+[\s$]/g) || []).length || 1;
        let totalSyllables = 0;
        words.forEach(word => {
            const clean = word.toLowerCase().replace(/[^\w\u00C0-\u024F]/g, '');
            const vowelGroups = clean.match(/[aeiouyàáâãäåèéêëìíîïòóôõöùúûüýÿąęó]/gi) || [];
            totalSyllables += Math.max(vowelGroups.length, 1);
        });
        const flesch = 206.835 - (1.015 * (words.length / sentenceCount)) - (84.6 * (totalSyllables / (words.length || 1)));
        const score = Math.round(Math.max(0, Math.min(100, flesch)));
        if (score >= 70) { stats.readability = '✅ ' + score; stats.readabilityLevel = 'easy'; }
        else if (score >= 40) { stats.readability = '⚠️ ' + score; stats.readabilityLevel = 'medium'; }
        else { stats.readability = '🔴 ' + score; stats.readabilityLevel = 'hard'; }
    }

    if (config.countWordFrequency) {
        const freq = {};
        const stopWords = new Set(['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'is', 'it', 'be', 'as', 'do', 'by', 'this', 'that', 'with', 'from', 'not', 'are', 'was', 'were', 'has', 'have', 'had', 'will', 'i', 'w', 'z', 'na', 'do', 'od', 'po', 'za', 'ze', 'się', 'to', 'jest', 'nie', 'jak', 'ale', 'czy', 'та', 'и', 'в', 'на', 'не', 'что', 'der', 'die', 'das', 'und', 'ein', 'en', 'de', 'la', 'le', 'les', 'un', 'une', 'et', 'el', 'los', 'las', 'del', 'il', 'lo', 'gli', 'o', 'os', 'as', 'um', 'uma', 'e']);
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
