/**
 * Used when OPENAI_API_KEY is missing or the model request fails (Twilio still needs TwiML + 200).
 */
export function fallbackWhatsAppReply() {
  return "Thanks for messaging CartHire — we're connecting you briefly. Please try again in a moment, or reply with your event date, location, and guest count.";
}
