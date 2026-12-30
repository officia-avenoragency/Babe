// Vercel serverless endpoint for Aswathy's collaboration enquiries.
const ALLOWED_TYPES = new Set([
  "Brand collaboration",
  "Reels / video campaign",
  "Product feature",
  "Event invitation",
  "Other project"
]);

function clean(value, maxLength) {
  return String(value || "").trim().slice(0, maxLength);
}

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const origin = req.headers.origin;
  const host = req.headers.host;
  if (origin && host) {
    try {
      const originHost = new URL(origin).host;
      if (originHost !== host) return res.status(403).json({ error: "Request not allowed." });
    } catch {
      return res.status(403).json({ error: "Request not allowed." });
    }
  }

  const body = req.body && typeof req.body === "object" ? req.body : {};
  // Quietly accept bot submissions without sending email.
  if (clean(body.website, 200)) return res.status(200).json({ ok: true });

  const name = clean(body.name, 100);
  const email = clean(body.email, 180);
  const phone = clean(body.phone, 30);
  const type = clean(body.type, 80);
  const message = clean(body.message, 4000);
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phonePattern = /^[+()\d\s.-]{7,30}$/;

  if (!name || !emailPattern.test(email) || !phonePattern.test(phone) ||
      !ALLOWED_TYPES.has(type) || message.length < 10) {
    return res.status(400).json({ error: "Please check your details and try again. The message must be at least 10 characters." });
  }
  if (!process.env.RESEND_API_KEY || !process.env.RESEND_FROM_EMAIL) {
    return res.status(503).json({ error: "The contact form is not configured yet. Please email aswathylalji21@gmail.com directly." });
  }

  const text = [
    "New collaboration enquiry from Aswathy's portfolio",
    "",
    "Name / Brand: " + name,
    "Email: " + email,
    "Phone: " + phone,
    "Enquiry type: " + type,
    "",
    "Message:",
    message
  ].join("\n");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + process.env.RESEND_API_KEY,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL,
        to: ["aswathylalji21@gmail.com"],
        reply_to: email,
        subject: "New portfolio enquiry: " + name,
        text
      })
    });
    if (!response.ok) {
      const details = await response.text();
      console.error("Resend delivery failed:", response.status, details.slice(0, 500));
      return res.status(502).json({ error: "We couldn't deliver your enquiry right now. Please try again shortly or email directly." });
    }
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("Contact form error:", error);
    return res.status(500).json({ error: "Something went wrong while sending your enquiry. Please try again." });
  }
};
