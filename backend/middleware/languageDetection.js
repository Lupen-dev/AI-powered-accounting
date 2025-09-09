const languageDetector = require('language-detector');

// Middleware to detect language from request
const languageDetection = (req, res, next) => {
  // Check if language preference is already set in header
  if (req.headers['accept-language']) {
    req.detectedLanguage = req.headers['accept-language'].split(',')[0].substring(0, 2);
  } else if (req.body && req.body.text) {
    // Try to detect language from body text if available
    try {
      const detectedLanguage = languageDetector(req.body.text);
      req.detectedLanguage = detectedLanguage || 'en';
    } catch (error) {
      req.detectedLanguage = 'en'; // Default to English
    }
  } else {
    req.detectedLanguage = 'en'; // Default to English
  }
  
  next();
};

module.exports = languageDetection;