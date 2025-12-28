require('dotenv').config();
const { GoogleGenerativeAI } = require("@google/generative-ai");

async function testGemini() {
    console.log("Testing Gemini API...");
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
        console.error("ERROR: No GEMINI_API_KEY found in .env");
        return;
    }
    console.log("API Key found (starts with):", key.substring(0, 5) + "...");

    try {
        const genAI = new GoogleGenerativeAI(key);
        const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });
        
        console.log("Sending prompt to gemini-1.5-flash...");
        const result = await model.generateContent("Say hello");
        const response = await result.response;
        const text = response.text();
        console.log("SUCCESS! Response:", text);
    } catch (error) {
        console.error("FAILURE:");
        console.error(error);
    }
}

testGemini();