# WordCounter - Real-time Text Analytics & Readability Chrome Extension

![WordCounter Banner](https://via.placeholder.com/1200x400/667eea/ffffff?text=WordCounter+v2.3)

**WordCounter** is a lightweight, privacy-focused Chrome extension that provides comprehensive, real-time text statistics. Whether you're a professional writer, a student, or an SEO specialist, WordCounter gives you instant insights into readability, word frequency, and text complexity.

## 🚀 Key Features

### 📊 Advanced Text Metrics
- **Word & Character Counts**: Instantly see length with or without spaces.
- **Reading & Speaking Time**: Estimated based on average human speeds.
- **Structural Analysis**: Sentence and paragraph counts at a glance.
- **Deep Insights**: Identifies the **longest word** and **top word frequency**.

### 🧠 Scientific Readability Analysis
WordCounter automatically adapts its mathematical models based on your text's language:
- **English**: Flesch-Kincaid Grade Level
- **Polish**: Polish adaptation of the Fog Index (Indeks FOG)
- **German**: Amstad Index (optimized for long German words)
- **Spanish**: Perspicuidad (Flesch-Szigriszt)
- **French/Portuguese**: LIX Index (word-length based)
- **Italian**: Indice Gulpease (grammar-specific)
- **Russian**: Oborneva FRE Adaptation

### 🎨 Modular UI & Productivity
- **Live Tooltip (Tracking)**: A minimalist counter that follows your cursor during selection.
- **Inline Counter**: Real-time stats appearing inside/below active text fields and textareas.
- **Theme Support**: Automatically syncs with your system's Dark or Light mode.
- **Expert Descriptions (ELI5)**: Hover over any metric to see a simplified explanation of the science behind it.

## 🛠 Usage

1. **Select text** on any website.
2. **Right-click** and select "Analyze Text Statistics" or use **Ctrl+Shift+Q**.
3. **Check the popup** by clicking the extension icon for a quick summary.
4. **Copy one-click**: Use the Copy button to export all stats to your clipboard.

## 🔒 Privacy First
- **Zero Data Collection**: All processing happens entirely within your browser. 
- **No External Servers**: Your text never leaves your local machine.

## 📜 Changelog

### v2.3.0 - The Readability Update
- **New Readability Engine**: Integrated 7 language-specific mathematical models.
- **ELI5 Integration**: Added easy-to-understand scientific tooltips for all metrics.
- **Auto-Injection**: The extension now works on existing tabs immediately after install/update without needing a page refresh.
- **UI Dimensional Optimization**: Compressed and densified the layout (-15% overall, -30% popup content, -50% settings) for maximum space efficiency.
- **Full Localization**: Optimized support for English, Polish, German, Spanish, French, Italian, Portuguese, and Russian.

### v2.2.0 - Tracking & Tooltips
- Added "Tracking" tooltip following selection.
- Refined badge counter logic.
- Implemented character counter for input fields.

## 📥 Installation

1. Clone this repository.
2. Go to `chrome://extensions/` in Chrome.
3. Enable "Developer mode".
4. Click "Load unpacked" and select the extension folder.

---
Made with ❤️ for writers everywhere.
