// Content script - runs on every page
(function() {
  'use strict';

  // State management
  let currentSettings = {
    dyslexia: false,
    fontType: 'default',
    fontSize: 100,
    colorBlind: 'none',
    originalFontSizes: new Map()
  };

  // Initialize on page load
  function init() {
    const domain = window.location.hostname;
    
    // Load saved settings from storage
    chrome.storage.local.get([domain], (result) => {
      const settings = result[domain] || {};
      
      if (settings.dyslexia) {
        applyDyslexiaMode(true);
      }
      
      if (settings.fontType && settings.fontType !== 'default') {
        applyFontType(settings.fontType);
      }
      
      if (settings.fontSize && settings.fontSize !== 100) {
        applyFontSize(settings.fontSize);
      }
      
      if (settings.colorBlind && settings.colorBlind !== 'none') {
        applyColorBlindFilter(settings.colorBlind);
      }
      
      if (settings.darkMode) {
        applyDarkMode(true);
      }

      currentSettings = { ...currentSettings, ...settings };
    });

    

    // Add SVG filters for color blindness simulation
    addColorBlindFilters();
  }

  // Apply or remove dyslexia-friendly styles
  function applyDyslexiaMode(enabled) {
    if (enabled) {
      document.body.classList.add('accessease-dyslexia-mode');
      currentSettings.dyslexia = true;
    } else {
      document.body.classList.remove('accessease-dyslexia-mode');
      currentSettings.dyslexia = false;
    }
  }

  // Apply font type to all text elements
  function applyFontType(fontType) {
    // Remove all existing font type classes
    document.body.classList.remove(
      'accessease-font-arial',
      'accessease-font-verdana',
      'accessease-font-georgia',
      'accessease-font-times',
      'accessease-font-courier',
      'accessease-font-comic',
      'accessease-font-opendyslexic'
    );

    // Apply selected font type
    if (fontType !== 'default') {
      document.body.classList.add(`accessease-font-${fontType}`);
    }

    currentSettings.fontType = fontType;
  }

  // Change font size for all text elements 
  function applyFontSize(size) {
    const percentage = size; // size is already a percentage (100-200)
    
    // Store original font sizes if not already stored
    if (currentSettings.originalFontSizes.size === 0 && size !== 100) {
      storeOriginalFontSizes();
    }

    // Apply or remove font size adjustments
    if (size === 100) {
      // Reset to original sizes
      document.body.classList.remove('accessease-font-adjust');
      restoreOriginalFontSizes();
    } else {
      // Apply new font sizes
      document.body.classList.add('accessease-font-adjust');
      applyFontSizeToAll(percentage);
    }

    currentSettings.fontSize = size;
  }

  // Store original font sizes before modification (text elements only)
  function storeOriginalFontSizes() {
    const textSelectors = [
      'p', 'span', 'div', 'a', 'li', 'td', 'th', 'h1', 'h2', 'h3', 
      'h4', 'h5', 'h6', 'label', 'button', 'input', 'textarea', 
      'select', 'option', 'legend', 'caption', 'figcaption',
      'blockquote', 'pre', 'code', 'strong', 'em', 'b', 'i', 
      'small', 'mark', 'del', 'ins', 'sub', 'sup', 'cite', 'q',
      'abbr', 'time', 'address', 'article', 'aside', 'footer',
      'header', 'nav', 'section', 'summary', 'details', 'dd', 'dt'
    ];
    
    const selector = textSelectors.join(', ');
    const textElements = document.querySelectorAll(selector);
    
    textElements.forEach(element => {
      const computedStyle = window.getComputedStyle(element);
      const fontSize = computedStyle.fontSize;
      
      if (fontSize && !element.hasAttribute('data-accessease-original-size')) {
        element.setAttribute('data-accessease-original-size', fontSize);
        currentSettings.originalFontSizes.set(element, fontSize);
      }
    });
  }

  // Apply font size increase to text elements only
  function applyFontSizeToAll(percentage) {
    // Text elements that should be scaled
    const textSelectors = [
      'p', 'span', 'div', 'a', 'li', 'td', 'th', 'h1', 'h2', 'h3', 
      'h4', 'h5', 'h6', 'label', 'button', 'input', 'textarea', 
      'select', 'option', 'legend', 'caption', 'figcaption',
      'blockquote', 'pre', 'code', 'strong', 'em', 'b', 'i', 
      'small', 'mark', 'del', 'ins', 'sub', 'sup', 'cite', 'q',
      'abbr', 'time', 'address', 'article', 'aside', 'footer',
      'header', 'nav', 'section', 'summary', 'details', 'dd', 'dt'
    ];
    
    const selector = textSelectors.join(', ');
    const textElements = document.querySelectorAll(selector);
    const scale = percentage / 100; // Convert percentage to multiplier
    
    textElements.forEach(element => {
      // Skip elements that are purely containers (no direct text)
      const hasDirectText = Array.from(element.childNodes).some(
        node => node.nodeType === 3 && node.textContent.trim().length > 0
      );
      
      // Only process if element has text content or is inline text element
      const inlineTextElements = ['span', 'a', 'strong', 'em', 'b', 'i', 'code', 'label'];
      if (!hasDirectText && !inlineTextElements.includes(element.tagName.toLowerCase())) {
        return; // Skip this element
      }
      
      // Get or store original size
      let originalSize = element.getAttribute('data-accessease-original-size');
      
      if (!originalSize) {
        const computedStyle = window.getComputedStyle(element);
        originalSize = computedStyle.fontSize;
        element.setAttribute('data-accessease-original-size', originalSize);
      }

      // Calculate new size
      const originalSizeValue = parseFloat(originalSize);
      if (!isNaN(originalSizeValue) && originalSizeValue > 0) {
        const newSize = originalSizeValue * scale;
        // Apply directly as important to override any existing styles
        element.style.setProperty('font-size', `${newSize}px`, 'important');
      }
    });
  }

  // Restore original font sizes
  function restoreOriginalFontSizes() {
    const allElements = document.querySelectorAll('[data-accessease-original-size]');
    
    allElements.forEach(element => {
      // Remove the inline style
      element.style.removeProperty('font-size');
      element.removeAttribute('data-accessease-original-size');
    });
    
    currentSettings.originalFontSizes.clear();
  }

  // Apply color blind filter
  function applyColorBlindFilter(type) {
    // Remove all color blind classes
    document.body.classList.remove(
      'accessease-protanopia',
      'accessease-deuteranopia',
      'accessease-tritanopia',
      'accessease-monochromacy'
    );

    // Apply selected filter
    if (type !== 'none') {
      document.body.classList.add(`accessease-${type}`);
    }

    currentSettings.colorBlind = type;
  }

  // Add SVG filters for color blindness simulation
  function addColorBlindFilters() {
    // Check if filters already exist
    if (document.getElementById('accessease-colorblind-filters')) {
      return;
    }

    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.id = 'accessease-colorblind-filters';
    svg.style.position = 'absolute';
    svg.style.width = '0';
    svg.style.height = '0';
    svg.innerHTML = `
      <defs>
        <!-- Protanopia (Red-blind) -->
        <filter id="protanopia-filter">
          <feColorMatrix type="matrix" values="
            0.567, 0.433, 0.000, 0, 0
            0.558, 0.442, 0.000, 0, 0
            0.000, 0.242, 0.758, 0, 0
            0.000, 0.000, 0.000, 1, 0"/>
        </filter>

        <!-- Deuteranopia (Green-blind) -->
        <filter id="deuteranopia-filter">
          <feColorMatrix type="matrix" values="
            0.625, 0.375, 0.000, 0, 0
            0.700, 0.300, 0.000, 0, 0
            0.000, 0.300, 0.700, 0, 0
            0.000, 0.000, 0.000, 1, 0"/>
        </filter>

        <!-- Tritanopia (Blue-blind) -->
        <filter id="tritanopia-filter">
          <feColorMatrix type="matrix" values="
            0.950, 0.050, 0.000, 0, 0
            0.000, 0.433, 0.567, 0, 0
            0.000, 0.475, 0.525, 0, 0
            0.000, 0.000, 0.000, 1, 0"/>
        </filter>
      </defs>
    `;

    document.body.appendChild(svg);
  }

  // Get selected text from the page
  function getSelectedText() {
    const selection = window.getSelection();
    return selection.toString().trim();
  }

  // Message listener from popup
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    try {
      switch (request.action) {
        case 'toggleDyslexia':
          applyDyslexiaMode(request.enabled);
          sendResponse({ success: true });
          break;

        case 'changeFontType':
          applyFontType(request.fontType);
          sendResponse({ success: true });
          break;

        case 'changeFontSize':
          applyFontSize(request.size);
          sendResponse({ success: true });
          break;

        case 'changeColorBlind':
          applyColorBlindFilter(request.type);
          sendResponse({ success: true });
          break;

        case 'getSelectedText':
          const selectedText = getSelectedText();
          sendResponse({ text: selectedText });
          break;
        case 'toggleDarkMode':
          applyDarkMode(request.enabled);
          sendResponse({ success: true });
          break;
  

        default:
          sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      console.error('AccessEase error:', error);
      sendResponse({ success: false, error: error.message });
    }

    return true; // Keep message channel open for async response
  });

  // Handle dynamic content changes
  const observer = new MutationObserver((mutations) => {
    // Reapply settings if new content is added
    if (currentSettings.fontSize !== 100) {
      // Reapply font size to new text elements only
      const percentage = currentSettings.fontSize;
      const scale = percentage / 100;
      
      // Text element selectors
      const textSelectors = [
        'p', 'span', 'div', 'a', 'li', 'td', 'th', 'h1', 'h2', 'h3', 
        'h4', 'h5', 'h6', 'label', 'button', 'input', 'textarea', 
        'select', 'option', 'legend', 'caption', 'figcaption',
        'blockquote', 'pre', 'code', 'strong', 'em', 'b', 'i'
      ];
      
      mutations.forEach(mutation => {
        mutation.addedNodes.forEach(node => {
          if (node.nodeType === 1) { // Element node
            // Check if the node itself matches text selectors
            const nodesToProcess = [];
            const nodeTag = node.tagName ? node.tagName.toLowerCase() : '';
            
            if (textSelectors.includes(nodeTag)) {
              nodesToProcess.push(node);
            }
            
            // Get text elements within the node
            if (node.querySelectorAll) {
              const selector = textSelectors.join(', ');
              const textElements = node.querySelectorAll(selector);
              nodesToProcess.push(...textElements);
            }
            
            // Apply font size to text elements
            nodesToProcess.forEach(element => {
              const computedStyle = window.getComputedStyle(element);
              const fontSize = computedStyle.fontSize;
              if (fontSize) {
                const sizeValue = parseFloat(fontSize);
                if (!isNaN(sizeValue) && sizeValue > 0) {
                  element.setAttribute('data-accessease-original-size', fontSize);
                  const newSize = sizeValue * scale;
                  element.style.setProperty('font-size', `${newSize}px`, 'important');
                }
              }
            });
          }
        });
      });
    }
    
    // Reapply font type to new elements
    if (currentSettings.fontType && currentSettings.fontType !== 'default') {
      // Font type is applied via body class, so new elements inherit it automatically
    }
  });

  // Start observing
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  // Initialize when DOM is ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  // Cleanup on page unload
  window.addEventListener('beforeunload', () => {
    observer.disconnect();
  });

  function applyDarkMode(enabled) {
  if (enabled) {
    document.body.classList.add('accessease-dark');
    currentSettings.darkMode = true;
  } else {
    document.body.classList.remove('accessease-dark');
    currentSettings.darkMode = false;
  }
}


})();
