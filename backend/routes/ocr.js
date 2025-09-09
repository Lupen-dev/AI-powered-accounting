const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { createWorker } = require('tesseract.js');
const { GoogleGenerativeAI } = require('@google/generative-ai');
const pdfParse = require('pdf-parse');

// Multer configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = './uploads';
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `${Date.now()}-${file.originalname}`);
  }
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext === '.pdf' || ext === '.png' || ext === '.jpg' || ext === '.jpeg') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, PNG, JPG and JPEG files are allowed'), false);
    }
  }
});

// Gemini API initialization
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || 'YOUR_GEMINI_API_KEY');

// Process PDF and extract data using OCR and Gemini AI
router.post('/process-document', upload.single('document'), async (req, res) => {
  try {
    const filePath = req.file.path;
    const fileExt = path.extname(req.file.originalname).toLowerCase();
    let textContent = '';

    // Extract text content based on file type
    if (fileExt === '.pdf') {
      const dataBuffer = fs.readFileSync(filePath);
      const data = await pdfParse(dataBuffer);
      textContent = data.text;
    } else {
      // For image files, use Tesseract OCR
      const worker = await createWorker('tur+eng');
      const { data } = await worker.recognize(filePath);
      textContent = data.text;
      await worker.terminate();
    }

    // Use Gemini API to extract structured data from OCR text
    const model = genAI.getGenerativeModel({ model: "gemini-pro" });
    
    const prompt = `
    Please extract the following information from this check or payment document. 
    If it's a check, extract: check number, amount, due date, bank name, drawing party and payee. 
    If it's a payment receipt, extract: transaction ID/reference, amount, date, sender, receiver.
    Format the response as JSON.
    
    Document content:
    ${textContent}
    `;

    const result = await model.generateContent(prompt);
    const response = await result.response;
    const parsedData = response.text();
    
    // Try to parse the AI response as JSON
    try {
      const jsonData = JSON.parse(parsedData.replace(/```json|```/g, '').trim());
      return res.json({
        success: true,
        extractedText: textContent,
        parsedData: jsonData,
        documentUrl: filePath
      });
    } catch (parseError) {
      // If JSON parsing fails, return the raw text
      return res.json({
        success: true,
        extractedText: textContent,
        parsedData: parsedData,
        documentUrl: filePath
      });
    }
  } catch (error) {
    console.error('Error processing document:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing document',
      error: error.message
    });
  }
});

module.exports = router;