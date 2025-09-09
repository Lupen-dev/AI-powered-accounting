import React, { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { 
  Container, Box, Typography, Paper, Button, CircularProgress, 
  Stepper, Step, StepLabel, Alert, Divider, Card, CardContent,
  TextField, Grid, FormControl, FormLabel, RadioGroup, Radio, FormControlLabel
} from '@mui/material';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import CloudUploadIcon from '@mui/icons-material/CloudUpload';
import ArticleIcon from '@mui/icons-material/Article';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';

function OCRUpload() {
  const { t } = useTranslation();
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [activeStep, setActiveStep] = useState(0);
  const [saveType, setSaveType] = useState('check');
  const [parsedData, setParsedData] = useState({});

  // Define steps for the upload process
  const steps = [
    t('ocr.dropZone'),
    t('ocr.processing'),
    t('ocr.parseResults')
  ];

  // Handle file drop
  const onDrop = useCallback(acceptedFiles => {
    setError(null);
    const selectedFile = acceptedFiles[0];
    
    if (!selectedFile) return;
    
    // Check if file type is valid (PDF or image)
    const validTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
    if (!validTypes.includes(selectedFile.type)) {
      setError('Only PDF and image files (JPG, JPEG, PNG) are accepted');
      return;
    }
    
    setFile(selectedFile);
    setActiveStep(1); // Move to processing step
    processFile(selectedFile);
  }, []);

  // Configure dropzone
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf'],
      'image/jpeg': ['.jpg', '.jpeg'],
      'image/png': ['.png']
    },
    multiple: false
  });

  // Process the uploaded file with OCR
  const processFile = async (file) => {
    try {
      setLoading(true);
      
      const formData = new FormData();
      formData.append('document', file);
      
      const response = await axios.post('/api/ocr/process-document', formData, {
        headers: {
          'Content-Type': 'multipart/form-data'
        }
      });
      
      setResult(response.data);
      
      // Try to convert the parsed data to an object if it's a string
      let dataObject = {};
      
      if (typeof response.data.parsedData === 'string') {
        try {
          dataObject = JSON.parse(response.data.parsedData);
        } catch (err) {
          dataObject = { text: response.data.parsedData };
        }
      } else {
        dataObject = response.data.parsedData;
      }
      
      // Set the parsed data fields
      setParsedData(dataObject);
      
      setActiveStep(2); // Move to results step
    } catch (err) {
      console.error('Error processing file:', err);
      setError(err.response?.data?.message || t('app.error'));
      setActiveStep(0); // Go back to upload step on error
    } finally {
      setLoading(false);
    }
  };

  // Handle editing parsed data
  const handleDataChange = (field) => (event) => {
    setParsedData({
      ...parsedData,
      [field]: event.target.value
    });
  };

  // Handle saving data
  const handleSaveData = async () => {
    try {
      setLoading(true);
      
      let