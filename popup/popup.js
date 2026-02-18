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

async function displayStats(text, settings) {
    const statsContainer = document.getElementById('stats');
    statsContainer.innerHTML = ''; // Clear previous
    document.getElementById('noSelection').style.display = 'none';
    document.getElementById('copyBtn').style.display = 'block';

    // Request stats from background to use centralized logic
    const stats = await new Promise(resolve => {
        chrome.runtime.sendMessage({ action: 'getStats', text: text }, resolve);
    });

    // Helper to create stat element
    const createStat = (label, value, fullWidth = false) => {
        const div = document.createElement('div');
        div.className = 'stat-item';
        if (fullWidth) div.classList.add('full-width');

        const labelEl = document.createElement('div');
        labelEl.className = 'stat-label';
        labelEl.textContent = label;

        const val = document.createElement('div');
        val.className = 'stat-value';
        val.textContent = value;

        div.appendChild(labelEl);
        div.appendChild(val);
        statsContainer.appendChild(div);
    };

    if (settings.countWords) createStat(chrome.i18n.getMessage('statWords'), stats.words);
    if (settings.countCharacters) createStat(chrome.i18n.getMessage('statCharacters'), stats.characters);
    if (settings.countCharactersNoSpaces) createStat(chrome.i18n.getMessage('statCharactersNoSpaces'), stats.charactersNoSpaces);
    if (settings.countAverageWordLength) createStat(chrome.i18n.getMessage('statAverageWordLength'), stats.averageWordLength);

    if (settings.countSentences) createStat(chrome.i18n.getMessage('statSentences'), stats.sentences);
    if (settings.countReadingTime) createStat(chrome.i18n.getMessage('statReadingTime'), stats.readingTime);
    if (settings.countSpeakingTime) createStat(chrome.i18n.getMessage('statSpeakingTime'), stats.speakingTime);

    if (settings.countLongestWord) createStat(chrome.i18n.getMessage('statLongestWord'), stats.longestWord, true);
    if (settings.countWordFrequency && stats.wordFrequency && stats.wordFrequency.length > 0) {
        createStat(chrome.i18n.getMessage('statWordFrequency'), stats.wordFrequency.join(', '), true);
    }
    if (settings.countHyperlinks && stats.hyperlinks > 0) createStat(chrome.i18n.getMessage('statHyperlinks'), stats.hyperlinks);

    if (settings.countReadability) {
        // Use formula name as label in popup
        const formulaName = chrome.i18n.getMessage('formula_' + (settings.readabilityLanguage || 'en')) || chrome.i18n.getMessage('statReadability');
        createStat(formulaName, stats.readability, true); // Made full-width
    }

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

