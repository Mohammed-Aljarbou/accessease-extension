// Get all UI elements
const dyslexiaToggle = document.getElementById('dyslexiaToggle');
const speakBtn = document.getElementById('speakBtn');
const fontTypeSelect = document.getElementById('fontTypeSelect');
const fontSizeSlider = document.getElementById('fontSizeSlider');
const fontSizeValue = document.getElementById('fontSizeValue');
const colorBlindSelect = document.getElementById('colorBlindSelect');
const messageBox = document.getElementById('messageBox');
const darkModeToggle = document.getElementById('darkModeToggle');

// SPEAK + STOP SVGs
const SPEAK_ICON = `
  <svg width="18" height="18" viewBox="0 0 24 24">
    <path fill="currentColor" d="M3 10v4h4l5 5V5L7 10H3z"/>
  </svg>
  Speak
`;

const STOP_ICON = `
  <svg width="18" height="18" viewBox="0 0 24 24">
    <rect x="6" y="6" width="12" height="12" fill="currentColor"/>
  </svg>
  Stop
`;

// Helper to reset the button cleanly
function setSpeakButtonToDefault() {
  speakBtn.innerHTML = SPEAK_ICON;
}

// Helper to set stop state
function setSpeakButtonToStop() {
  speakBtn.innerHTML = STOP_ICON;
}

// Initialize settings on popup load
document.addEventListener('DOMContentLoaded', async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const domain = new URL(tab.url).hostname;

  chrome.storage.local.get([domain], (result) => {
    const settings = result[domain] || {
      dyslexia: false,
      fontType: 'default',
      fontSize: 100,
      colorBlind: 'none'
    };

    dyslexiaToggle.checked = settings.dyslexia;
    fontTypeSelect.value = settings.fontType || 'default';
    fontSizeSlider.value = settings.fontSize;
    fontSizeValue.textContent = settings.fontSize + '%';
    colorBlindSelect.value = settings.colorBlind;
    darkModeToggle.checked = settings.darkMode || false;

    setSpeakButtonToDefault();
  });
});

// Show message to user
function showMessage(text, isError = false) {
  messageBox.textContent = text;
  messageBox.classList.remove('hidden', 'error');
  if (isError) messageBox.classList.add('error');
  setTimeout(() => messageBox.classList.add('hidden'), 3000);
}

// Send message to content script
async function sendToContentScript(action, data = {}) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    chrome.tabs.sendMessage(tab.id, { action, ...data }, (response) => {
      if (chrome.runtime.lastError) {
        console.error('Error:', chrome.runtime.lastError);
        showMessage('Failed to apply changes. Please refresh the page.', true);
      }
    });
  } catch (error) {
    console.error('Error sending message:', error);
    showMessage('An error occurred. Please try again.', true);
  }
}

// Save settings
async function saveSettings(settings) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const domain = new URL(tab.url).hostname;

  chrome.storage.local.get([domain], (result) => {
    const currentSettings = result[domain] || {};
    const newSettings = { ...currentSettings, ...settings };
    chrome.storage.local.set({ [domain]: newSettings });
  });
}

// Dyslexia Toggle
dyslexiaToggle.addEventListener('change', () => {
  const enabled = dyslexiaToggle.checked;
  sendToContentScript('toggleDyslexia', { enabled });
  saveSettings({ dyslexia: enabled });
  showMessage(enabled ? 'Dyslexia mode enabled' : 'Dyslexia mode disabled');
});

// Font Type Handler
fontTypeSelect.addEventListener('change', () => {
  const fontType = fontTypeSelect.value;
  sendToContentScript('changeFontType', { fontType });
  saveSettings({ fontType });

  const fontNames = {
    'default': 'Default',
    'arial': 'Arial',
    'verdana': 'Verdana',
    'georgia': 'Georgia',
    'times': 'Times New Roman',
    'courier': 'Courier New',
    'comic': 'Comic Sans MS',
    'opendyslexic': 'OpenDyslexic'
  };
  showMessage(`Font changed to: ${fontNames[fontType]}`);
});

// Text-to-Speech Handler — fully fixed
speakBtn.addEventListener('click', async () => {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    chrome.tabs.sendMessage(tab.id, { action: 'getSelectedText' }, (response) => {
      if (chrome.runtime.lastError) {
        showMessage('Please refresh the page and try again.', true);
        return;
      }

      if (!response || !response.text || response.text.trim() === '') {
        showMessage('Please select text to speak.', true);
        return;
      }

      // STOP if already speaking
      if (window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
        setSpeakButtonToDefault();
        return;
      }

      // Speak
      const utterance = new SpeechSynthesisUtterance(response.text);
      utterance.rate = 1;
      utterance.pitch = 1;
      utterance.volume = 1;

      utterance.onstart = () => {
        setSpeakButtonToStop();
        showMessage('Speaking...');
      };

      utterance.onend = () => {
        setSpeakButtonToDefault();
      };

      utterance.onerror = () => {
        setSpeakButtonToDefault();
        showMessage('Speech synthesis error.', true);
      };

      window.speechSynthesis.speak(utterance);
    });
  } catch (error) {
    console.error('TTS error:', error);
    showMessage('An error occurred.', true);
  }
});

// Font Size Slider Handler
fontSizeSlider.addEventListener('input', () => {
  const size = fontSizeSlider.value;
  fontSizeValue.textContent = size + '%';
  sendToContentScript('changeFontSize', { size: parseInt(size) });
  saveSettings({ fontSize: parseInt(size) });
});

// Color Blind Type Dropdown Handler
colorBlindSelect.addEventListener('change', () => {
  const type = colorBlindSelect.value;
  sendToContentScript('changeColorBlind', { type });
  saveSettings({ colorBlind: type });

  const typeNames = {
    'none': 'None',
    'protanopia': 'Protanopia',
    'deuteranopia': 'Deuteranopia',
    'tritanopia': 'Tritanopia',
    'monochromacy': 'Monochromacy'
  };
  showMessage(`Color blind filter: ${typeNames[type]}`);
});

// Handle popup close
window.addEventListener('beforeunload', () => {
  if (window.speechSynthesis.speaking) {
    window.speechSynthesis.cancel();
  }
});

// Dark Mode Toggle
darkModeToggle.addEventListener('change', () => {
  const enabled = darkModeToggle.checked;
  sendToContentScript('toggleDarkMode', { enabled });
  saveSettings({ darkMode: enabled });
  showMessage(enabled ? 'Dark mode enabled' : 'Dark mode disabled');
});
