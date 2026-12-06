const express = require('express');
const router = express.Router();

// Service that calls OpenAI's image generation API
const { generateImage } = require('../services/imageGenerator');

/**
 * POST /customer/generate-floor-plan
 * Expects JSON body with basic building details and returns a generated floor‑plan image URL.
 */
router.post('/customer/generate-floor-plan', async (req, res) => {
  try {
    const {
      plotArea,
      plotWidth,
      plotLength,
      buildingType,
      floors,
      additionalRequirements,
    } = req.body;

    // Basic validation (ensure required fields are present)
    if (!plotArea || !plotWidth || !plotLength || !buildingType || !floors) {
      return res.status(400).json({ success: false, message: 'Missing required building details', error: 'Missing required building details' });
    }

    // Construct a concise prompt for the image model
    const prompt = `Generate a conceptual 2D floor plan for a ${buildingType} building with ${floors} floor(s). ` +
      `The plot area is ${plotArea} square meters (${plotWidth}m x ${plotLength}m). ` +
      (additionalRequirements ? `${additionalRequirements}` : '');

    // Call the image generation service
    const imageUrl = await generateImage(prompt);
    if (!imageUrl) {
      return res.status(503).json({
        success: false,
        message: 'Floor plan image service is not configured or unavailable (check OPENAI_API_KEY).',
        error: 'Floor plan image service is not configured or unavailable (check OPENAI_API_KEY).'
      });
    }

    return res.json({ success: true, imageUrl });
  } catch (err) {
    console.error('Error generating floor plan:', err);
    return res.status(500).json({ success: false, message: 'Failed to generate floor plan', error: 'Failed to generate floor plan' });
  }
});

module.exports = router;
