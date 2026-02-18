// Content Script for WordCounter
if (window.wordCounterInjected) {
    // Already injected, don't run again
} else {
    window.wordCounterInjected = true;
    initWordCounter();
}

function initWordCounter() {
    let overlay = null;
    let overlayTimeout = null;
    let liveTooltip = null;
    let activeTextField = null;
    let textFieldCounter = null;
    let settings = {};
    let selectionInterval = null;

    // Check if extension context is valid
    function isExtensionValid() {
        try {
            return !!chrome.runtime.id;
        } catch (e) {
            return false;
        }
    }

    // Safe sendMessage wrapper
    function safeSendMessage(message, callback) {
        if (isExtensionValid()) {
            try {
                chrome.runtime.sendMessage(message, callback);
            } catch (e) {
                // Ignore context invalidated errors
            }
        }
    }

    // Inject Overlay and Tooltip CSS
    function injectOverlayCSS() {
        if (!document.getElementById('wordcounter-css')) {
            const link = document.createElement('link');
            link.id = 'wordcounter-css';
            link.rel = 'stylesheet';
            link.type = 'text/css';
            link.href = chrome.runtime.getURL('content/overlay.css');
            (document.head || document.documentElement).appendChild(link);
        }
    }

    // Create or get Tracking Tooltip
    function getTrackingTooltip() {
        if (!liveTooltip) {
            liveTooltip = document.createElement('div');
            liveTooltip.id = 'wordcounter-tracking-tooltip';
            liveTooltip.className = 'wordcounter-tracking-tooltip';
            document.body.appendChild(liveTooltip);
        }
        return liveTooltip;
    }

    // Create or get Text Field Counter
    function getTextFieldCounter() {
        if (!textFieldCounter) {
            textFieldCounter = document.createElement('div');
            textFieldCounter.id = 'wordcounter-field-counter';
            textFieldCounter.className = 'wordcounter-field-counter';
            document.body.appendChild(textFieldCounter);
        }
        return textFieldCounter;
    }

    // --- Overlay Functions ---

    function showOverlay(stats, currentSettings, labels) {
        settings = currentSettings; // Update local settings

        // Remove existing overlay
        if (overlay) {
            overlay.remove();
        }

        // Create new overlay
        overlay = document.createElement('div');
        overlay.id = 'wordcounter-overlay';
        overlay.className = 'wordcounter-overlay';

        // Apply theme
        if (settings.themeMode === 'light') {
            overlay.setAttribute('data-theme', 'light');
        } else if (settings.themeMode === 'dark') {
            overlay.setAttribute('data-theme', 'dark');
        } else if (settings.themeMode === 'auto') {
            if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
                overlay.setAttribute('data-theme', 'dark');
            } else {
                overlay.setAttribute('data-theme', 'light');
            }
        }

        // Create backdrop
        const backdrop = document.createElement('div');
        backdrop.className = 'wordcounter-backdrop';
        backdrop.addEventListener('click', hideOverlay);
        overlay.appendChild(backdrop);

        // Create content container
        const container = document.createElement('div');
        container.className = 'wordcounter-content';

        // Header
        const header = document.createElement('div');
        header.className = 'wordcounter-header';

        const title = document.createElement('div');
        title.className = 'wordcounter-title';
        title.innerHTML = `<img src="${chrome.runtime.getURL('icon.png')}" alt="Logo" style="height: 20px; vertical-align: middle; margin-right: 8px;"> WordCounter`;

        const actions = document.createElement('div');
        actions.className = 'wordcounter-actions';

        // Copy Button
        const copyBtn = document.createElement('button');
        copyBtn.className = 'wordcounter-copy-btn';
        copyBtn.innerHTML = labels.copyStats || '📋 Copy';
        copyBtn.onclick = () => copyStatsToClipboard(stats, labels, copyBtn);

        // Close Button
        const closeBtn = document.createElement('button');
        closeBtn.className = 'wordcounter-close';
        closeBtn.innerHTML = '×';
        closeBtn.onclick = hideOverlay;

        actions.appendChild(copyBtn);
        actions.appendChild(closeBtn);
        header.appendChild(title);
        header.appendChild(actions);
        container.appendChild(header);

        // Stats Grid
        const grid = document.createElement('div');
        grid.className = 'wordcounter-grid';

        // Helper to add stats
        const addStat = (label, value, tooltipKey, fullWidth = false) => {
            const item = document.createElement('div');
            item.className = 'wordcounter-stat';
            if (fullWidth) item.classList.add('full-width');

            // Add tooltip if description exists (always on)
            if (labels[tooltipKey + 'Desc']) {
                item.setAttribute('data-tooltip', labels[tooltipKey + 'Desc']);
            }

            const labelEl = document.createElement('div');
            labelEl.className = 'wordcounter-label';
            labelEl.textContent = label;

            const valueEl = document.createElement('div');
            valueEl.className = 'wordcounter-value';
            valueEl.textContent = value;

            item.appendChild(labelEl);
            item.appendChild(valueEl);
            grid.appendChild(item);
        };

        // Add stats based on settings
        if (settings.countWords) addStat(labels.words, stats.words, 'statWords');
        if (settings.countCharacters) addStat(labels.characters, stats.characters, 'statCharacters');
        if (settings.countCharactersNoSpaces) addStat(labels.charactersNoSpaces, stats.charactersNoSpaces, 'statCharactersNoSpaces');
        if (settings.countAverageWordLength) addStat(labels.averageWordLength, stats.averageWordLength, 'statAverageWordLength');

        if (settings.countSentences) addStat(labels.sentences, stats.sentences, 'statSentences');
        if (settings.countReadingTime) addStat(labels.readingTime, stats.readingTime, 'statReadingTime');
        if (settings.countSpeakingTime) addStat(labels.speakingTime, stats.speakingTime, 'statSpeakingTime');

        if (settings.countLongestWord) addStat(labels.longestWord, stats.longestWord, 'statLongestWord', true);
        if (settings.countWordFrequency && stats.wordFrequency && stats.wordFrequency.length > 0) {
            addStat(labels.wordFrequency, stats.wordFrequency.join(', '), 'statWordFrequency', true);
        }
        if (settings.countHyperlinks && stats.hyperlinks > 0) addStat(labels.hyperlinks, stats.hyperlinks, 'statHyperlinks');

        if (settings.countReadability) {
            const readabilityLabel = labels.formulaName || labels.readability;
            const readabilityValue = stats.readability;

            const item = document.createElement('div');
            item.className = 'wordcounter-stat full-width'; // Made full-width

            // Use language-specific ELI5 description for tooltip
            if (labels.formulaDesc) {
                item.setAttribute('data-tooltip', labels.formulaDesc);
            }

            const labelEl = document.createElement('div');
            labelEl.className = 'wordcounter-label';
            labelEl.textContent = readabilityLabel;

            const valueEl = document.createElement('div');
            valueEl.className = 'wordcounter-value';
            valueEl.textContent = readabilityValue;

            item.appendChild(labelEl);
            item.appendChild(valueEl);
            grid.appendChild(item);
        }

        container.appendChild(grid);
        overlay.appendChild(container); // Add container to overlay
        document.body.appendChild(overlay);

        // Animation
        requestAnimationFrame(() => {
            overlay.classList.add('visible');
        });
    }

    function hideOverlay() {
        if (overlay) {
            overlay.classList.remove('visible');
            setTimeout(() => {
                if (overlay) overlay.remove();
                overlay = null;
            }, 300);
        }
    }

    function copyStatsToClipboard(stats, labels, btnElement) {
        const parts = [];
        if (settings.countWords) parts.push(`${labels.words}: ${stats.words}`);
        if (settings.countCharacters) parts.push(`${labels.characters}: ${stats.characters}`);
        if (settings.countCharactersNoSpaces) parts.push(`${labels.charactersNoSpaces}: ${stats.charactersNoSpaces}`);
        if (settings.countAverageWordLength) parts.push(`${labels.averageWordLength}: ${stats.averageWordLength}`);

        if (settings.countSentences) parts.push(`${labels.sentences}: ${stats.sentences}`);
        if (settings.countReadingTime) parts.push(`${labels.readingTime}: ${stats.readingTime}`);
        if (settings.countSpeakingTime) parts.push(`${labels.speakingTime}: ${stats.speakingTime}`);

        if (settings.countReadability) parts.push(`${labels.readability}: ${stats.readability}`);

        if (settings.countLongestWord) parts.push(`${labels.longestWord}: ${stats.longestWord}`);
        if (settings.countWordFrequency) parts.push(`${labels.wordFrequency}: ${stats.wordFrequency.join(', ')}`);

        const text = parts.join(' | ');

        navigator.clipboard.writeText(text).then(() => {
            const originalText = btnElement.innerHTML;
            btnElement.innerHTML = labels.statsCopied || '✓ Copied!';
            btnElement.classList.add('copied');
            setTimeout(() => {
                if (btnElement) {
                    btnElement.innerHTML = originalText;
                    btnElement.classList.remove('copied');
                }
            }, 2000);
        }).catch(err => {
            console.error('Failed to copy: ', err);
        });
    }

    // --- Live Tooltip & Text Field Functions ---

    function updateTrackingTooltip(text) {
        const tooltip = getTrackingTooltip();

        if (!settings.enableLiveTooltip || !text || text.trim().length === 0) {
            tooltip.style.display = 'none';
            return;
        }

        // Determine count based on badge settings
        let count = 0;
        let unitLabel = '';

        const words = text.trim().split(/\s+/).filter(w => w.length > 0);

        switch (settings.badgeDisplayMode) {
            case 'characters':
                count = text.length;
                unitLabel = chrome.i18n.getMessage('statCharacters') || 'chars';
                break;
            case 'charactersNoSpaces':
                count = text.replace(/\s/g, '').length;
                unitLabel = chrome.i18n.getMessage('statCharactersNoSpaces') || 'chars (no space)';
                break;
            case 'words':
            default:
                count = words.length;
                unitLabel = chrome.i18n.getMessage('statWords') || 'words';
                break;
        }

        if (count === 0) {
            tooltip.style.display = 'none';
            return;
        }

        // Get selection coordinates
        const selection = window.getSelection();
        if (selection.rangeCount === 0) return;

        const range = selection.getRangeAt(0);
        const rect = range.getBoundingClientRect();

        tooltip.textContent = `${count} ${unitLabel}`;
        tooltip.style.display = 'block';

        // Position above selection
        const top = rect.top + window.scrollY - 30;
        const left = rect.left + window.scrollX;

        tooltip.style.top = `${Math.max(0, top)}px`;
        tooltip.style.left = `${left}px`;
    }

    function handleTextFieldInput(event) {
        if (!settings.enableTextFieldCounter) return;

        const target = event.target;
        if (target.matches('input[type="text"], input[type="search"], textarea')) {
            updateFieldCounter(target);
        }
    }

    function handleTextFieldFocus(event) {
        if (!settings.enableTextFieldCounter) return;
        const target = event.target;
        if (target.matches('input[type="text"], input[type="search"], textarea')) {
            updateFieldCounter(target);
        }
    }

    function handleTextFieldBlur(event) {
        const counter = getTextFieldCounter();
        counter.style.display = 'none';
        activeTextField = null;
    }

    function updateFieldCounter(target) {
        const counter = getTextFieldCounter();
        const text = target.value || '';
        const charCount = text.length;
        const wordCount = text.trim().split(/\s+/).filter(w => w.length > 0).length;

        activeTextField = target;
        counter.textContent = `${charCount} chars | ${wordCount} words`;
        counter.style.display = 'block';

        const rect = target.getBoundingClientRect();
        const top = rect.bottom + window.scrollY + 5;
        const left = rect.left + window.scrollX;

        counter.style.top = `${top}px`;
        counter.style.left = `${left}px`;

        // Auto-hide when valid extension check fails to prevent "ghost" elements
        if (!isExtensionValid()) {
            counter.style.display = 'none';
        }
    }

    // --- Monitoring ---

    async function startSelectionMonitoring() {
        if (!isExtensionValid()) return;

        // Load initial settings
        safeSendMessage({ action: 'getSettings' }, (response) => {
            if (response) settings = response;
        });

        document.addEventListener('selectionchange', () => {
            if (!isExtensionValid()) return;

            const selection = window.getSelection();
            const text = selection.toString();

            if (settings.enableLiveTooltip) {
                updateTrackingTooltip(text);
            }

            if (settings.showBadgeCounter) {
                let stats = null;
                if (text && text.trim().length > 0) {
                    // Simple count for badge
                    const words = text.trim().split(/\s+/).filter(w => w.length > 0).length;
                    const chars = text.length;
                    const charsNoSpace = text.replace(/\s/g, '').length;
                    stats = { words, characters: chars, charactersNoSpaces: charsNoSpace };
                }

                // Debounce badge update
                if (selectionInterval) clearTimeout(selectionInterval);
                selectionInterval = setTimeout(() => {
                    safeSendMessage({
                        action: 'updateBadge',
                        stats: stats
                    });
                }, 200);
            }
        });

        // Text field monitoring
        document.addEventListener('input', handleTextFieldInput);
        document.addEventListener('focusin', handleTextFieldFocus);
        document.addEventListener('focusout', handleTextFieldBlur);
    }

    // Listen for messages
    try {
        chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
            try {
                if (request.action === 'getSelection') {
                    const selectedText = window.getSelection().toString();
                    sendResponse({ text: selectedText });
                } else if (request.action === 'showOverlay') {
                    showOverlay(request.stats, request.settings, request.labels);
                    sendResponse({ success: true });
                } else if (request.action === 'updateTheme') {
                    settings.themeMode = request.theme; // Update local setting
                    if (overlay) {
                        if (request.theme === 'light') overlay.setAttribute('data-theme', 'light');
                        else if (request.theme === 'dark') overlay.setAttribute('data-theme', 'dark');
                        else overlay.removeAttribute('data-theme');
                    }
                    sendResponse({ success: true });
                } else if (request.action === 'updateSettings') {
                    settings = request.settings;
                }
            } catch (e) {
                sendResponse({ error: e.message });
            }
            return true;
        });
    } catch (e) { /* extension invalidated */ }

    // Initialize
    try {
        injectOverlayCSS();
        startSelectionMonitoring().catch(() => { });
    } catch (e) { /* extension invalidated */ }

    // ESC key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            hideOverlay();
        }
    });
} // End of initWordCounter
