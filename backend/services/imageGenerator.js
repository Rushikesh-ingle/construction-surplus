const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

async function generateImage(prompt) {

    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
        console.error('OPENAI_API_KEY is missing in .env file');
        return null;
    }

    try {

        console.log('Sending request to OpenAI Image API...');

        const response = await fetch(
            'https://api.openai.com/v1/images/generations',
            {
                method: 'POST',

                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${apiKey}`
                },

                body: JSON.stringify({
                    model: 'gpt-image-1',
                    prompt: prompt,
                    size: '1024x1024'
                })
            }
        );

        const data = await response.json();

        // OpenAI returned an error
        if (!response.ok) {

            console.error(
                'OpenAI API Error:',
                JSON.stringify(data, null, 2)
            );

            return null;
        }

        console.log('OpenAI image generation successful');

        // Base64 image response
        if (data?.data?.[0]?.b64_json) {

            console.log('Base64 image received');

            return `data:image/png;base64,${data.data[0].b64_json}`;
        }

        // URL image response
        if (data?.data?.[0]?.url) {

            console.log('Image URL received');

            return data.data[0].url;
        }

        console.error(
            'OpenAI response did not contain an image:',
            JSON.stringify(data, null, 2)
        );

        return null;

    } catch (error) {

        console.error(
            'Error calling OpenAI Image API:',
            error
        );

        return null;
    }
}

module.exports = {
    generateImage
};