const express = require("express");
const { GoogleGenerativeAI } = require("@google/generative-ai");
const MenuItem = require("../models/MenuItem");

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    // Check if key exists
    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({ error: "Gemini API key is not configured" });
    }

    const { message, history } = req.body;
    if (!message) {
      return res.status(400).json({ error: "Message is required" });
    }

    // Initialize Gemini
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

    // 1. Fetch some basic context (e.g. available menu items)
    const menuItems = await MenuItem.find({ isAvailable: true })
      .select("name price category description")
      .lean();

    const menuData = menuItems.map(item => `- ${item.name} (${item.category}): PKR ${item.price}`).join("\n");
    const formattedHistory = history && Array.isArray(history) 
      ? history.map(h => `${h.sender === 'user' ? 'User' : 'Assistant'}: ${h.text}`).join('\n') 
      : "";

    // 2. Setup model
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    // 3. Create context prompt
    const prompt = `
You are a friendly, helpful, and concise food delivery assistant for our restaurant. 
You can suggest foods, help customers decide what to eat, and answer basic questions about our menu.
You do NOT have the ability to checkout or place an order directly yet, but you can guide the user to add items to their cart.

Here is our current Menu:
${menuData}

Instructions:
- Keep your replies short and friendly (max 2-3 sentences).
- Only suggest items that are on the menu.
- Do not make up prices or items.
- If asked about an item not on the menu, politely say we don't have it but suggest something similar.
- MAINTAIN CONTEXT OF THE CONVERSATION BELOW:

--- Conversation History ---
${formattedHistory}
User: ${message}
`;

    // 4. Send to Gemini
    const result = await model.generateContent(prompt);
    const reply = result.response.text();

    return res.json({ reply });

  } catch (error) {
    console.error("Gemini Chat Error:", error);
    return res.status(500).json({ error: "Failed to process chat response" });
  }
});

module.exports = router;
