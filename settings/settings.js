// Settings Page Script - Auto-save on change

const defaultSettings = {
    shortcutEnabled: true,
    showBadgeCounter: true,
    badgeDisplayMode: 'words',
    themeMode: 'auto',

    enableLiveTooltip: false,
    enableTextFieldCounter: false,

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

    preferredReadabilityIndex: 'flesch'
};

let saveTimeout = null;

document.addEventListener('DOMContentLoaded', async () => {
    await loadTranslations();
    await loadSettings();

    // Auto-save on any input change
    const inputs = document.querySelectorAll('input[type="checkbox"], select');
    inputs.forEach(input => {
        input.addEventListener('change', () => {
            // Debounce saves slightly to batch rapid changes
            if (saveTimeout) clearTimeout(saveTimeout);
            saveTimeout = setTimeout(() => saveSettings(), 150);
        });
    });
});

// Load i18n translations
async function loadTranslations() {
    const elements = document.querySelectorAll('[data-i18n]');
    elements.forEach(element => {
        const key = element.getAttribute('data-i18n');
        const message = chrome.i18n.getMessage(key);
        if (message) {
            if (element.tagName === 'INPUT') {
                element.placeholder = message;
            } else {
                element.textContent = message;
            }
        }
    });
}

// Load settings from storage
async function loadSettings() {
    chrome.storage.sync.get(defaultSettings, (settings) => {
        document.getElementById('shortcutEnabled').checked = settings.shortcutEnabled;
        document.getElementById('showBadgeCounter').checked = settings.showBadgeCounter;
        document.getElementById('badgeDisplayMode').value = settings.badgeDisplayMode || 'words';
        document.getElementById('themeMode').value = settings.themeMode || 'auto';

        document.getElementById('enableLiveTooltip').checked = settings.enableLiveTooltip;
        document.getElementById('enableTextFieldCounter').checked = settings.enableTextFieldCounter;

        document.getElementById('countWords').checked = settings.countWords;
        document.getElementById('countCharacters').checked = settings.countCharacters;
        document.getElementById('countCharactersNoSpaces').checked = settings.countCharactersNoSpaces;
        document.getElementById('countAverageWordLength').checked = settings.countAverageWordLength;
        document.getElementById('countLongestWord').checked = settings.countLongestWord;
        document.getElementById('countHyperlinks').checked = settings.countHyperlinks;

        document.getElementById('countReadingTime').checked = settings.countReadingTime;
        document.getElementById('countSentences').checked = settings.countSentences;
        document.getElementById('countReadability').checked = settings.countReadability;
        document.getElementById('countWordFrequency').checked = settings.countWordFrequency;

        document.getElementById('preferredReadabilityIndex').value = settings.preferredReadabilityIndex || 'flesch';

        applyTheme(settings.themeMode || 'auto');
    });
}

// Save settings to storage (called automatically on change)
function saveSettings() {
    const settings = {
        shortcutEnabled: document.getElementById('shortcutEnabled').checked,
        showBadgeCounter: document.getElementById('showBadgeCounter').checked,
        badgeDisplayMode: document.getElementById('badgeDisplayMode').value,
        themeMode: document.getElementById('themeMode').value,

        enableLiveTooltip: document.getElementById('enableLiveTooltip').checked,
        enableTextFieldCounter: document.getElementById('enableTextFieldCounter').checked,

        countWords: document.getElementById('countWords').checked,
        countCharacters: document.getElementById('countCharacters').checked,
        countCharactersNoSpaces: document.getElementById('countCharactersNoSpaces').checked,
        countAverageWordLength: document.getElementById('countAverageWordLength').checked,
        countLongestWord: document.getElementById('countLongestWord').checked,
        countHyperlinks: document.getElementById('countHyperlinks').checked,

        countReadingTime: document.getElementById('countReadingTime').checked,
        countSentences: document.getElementById('countSentences').checked,
        countReadability: document.getElementById('countReadability').checked,
        countWordFrequency: document.getElementById('countWordFrequency').checked,

        preferredReadabilityIndex: document.getElementById('preferredReadabilityIndex').value
    };

    applyTheme(settings.themeMode);

    // ... rest of save logic (kept same as before, see next context)
    chrome.storage.sync.set(settings, () => {
        if (chrome.runtime.lastError) {
            showStatus('error');
            return;
        }
        chrome.runtime.sendMessage({
            action: 'updateSettings',
            settings: settings
        }, () => {
            if (chrome.runtime.lastError) {
                showStatus('error');
                return;
            }

            // Broadcast theme change to all tabs
            chrome.tabs.query({}, (tabs) => {
                tabs.forEach(tab => {
                    chrome.tabs.sendMessage(tab.id, {
                        action: 'updateSettings',
                        settings: settings
                    }).catch(() => { });

                    chrome.tabs.sendMessage(tab.id, {
                        action: 'updateTheme',
                        theme: settings.themeMode
                    }).catch(() => { });
                });
            });

            showStatus('saved');
        });
    });
}

// Show brief save status indicator
function showStatus(type) {
    const indicator = document.getElementById('saveIndicator');
    if (!indicator) return;

    if (type === 'saved') {
        indicator.textContent = '✓ Saved';
        indicator.className = 'save-indicator saved';
    } else {
        indicator.textContent = '✗ Error';
        indicator.className = 'save-indicator error';
    }

    setTimeout(() => {
        indicator.textContent = '';
        indicator.className = 'save-indicator';
    }, 2000);
}

// Apply theme
function applyTheme(mode) {
    const html = document.documentElement;
    if (mode === 'light') {
        html.setAttribute('data-theme', 'light');
    } else if (mode === 'dark') {
        html.setAttribute('data-theme', 'dark');
    } else {
        html.removeAttribute('data-theme');
    }
}
