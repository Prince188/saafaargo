const { Resend } = require("resend");
const { createCircuitBreaker } = require("./circuitBreaker");
const logger = require("./logger");

const resend = new Resend(process.env.RESEND_API_KEY);

const sendEmailWithBreaker = createCircuitBreaker(
    "resend_email",
    async (email, title, body) => {
        return await resend.emails.send({
            from: "SafarGO <noreply@safargo.co.in>",
            to: email,
            subject: title,
            html: body,
        });
    },
    { failureThreshold: 5, cooldownMs: 30000, timeoutMs: 10000 }
);

const mailSender = async (email, title, body) => {
    try {
        const response = await sendEmailWithBreaker(email, title, body);
        logger.info("mail_sent", { to: email, subject: title });
        return response;
    } catch (error) {
        logger.error("mail_error", { to: email, subject: title, error: error.message });
        throw error;
    }
};

module.exports = mailSender;