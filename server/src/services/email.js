const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT) || 587,
  secure: false,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
});

const base = (body) => `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head>
<body style="margin:0;padding:0;background:#F5ECD7;font-family:Arial,sans-serif">
  <table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:40px 20px">
    <table width="600" style="max-width:600px;width:100%">
      <tr><td style="background:#1a1208;border-radius:16px 16px 0 0;padding:28px 36px;text-align:center">
        <span style="font-size:2rem;font-weight:900;color:white">Nyumb<span style="color:#C4552A">a</span></span>
        <div style="color:rgba(245,236,215,0.6);font-size:0.8rem;margin-top:6px">Kenya's Trusted Rental Platform</div>
      </td></tr>
      <tr><td style="background:white;padding:36px;border-radius:0 0 16px 16px">
        ${body}
        <hr style="border:none;border-top:1px solid #E8D9BC;margin:28px 0">
        <p style="color:#7A6855;font-size:0.78rem;text-align:center;margin:0">
          © 2024 Nyumba Technologies Ltd. · Nairobi, Kenya<br>
          <a href="mailto:okukubrian743@gmail.com" style="color:#C4552A">okukubrian743@gmail.com</a>
        </p>
      </td></tr>
    </table>
  </td></tr></table>
</body></html>`;

const btn = (text, url) =>
  `<a href="${url}" style="display:inline-block;background:#C4552A;color:white;padding:13px 28px;border-radius:10px;text-decoration:none;font-weight:700;font-size:0.9rem">${text}</a>`;

const emailService = {
  sendOTP: (to, name, otp) =>
    transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to, subject: `${otp} — Your Nyumba verification code`,
      html: base(`
        <h2 style="color:#1a1208;margin:0 0 14px">Your verification code</h2>
        <p style="color:#7A6855;line-height:1.6;margin:0 0 28px">Hi ${name}, use the code below to verify your Nyumba account.</p>
        <div style="background:#1a1208;border-radius:12px;padding:28px;text-align:center;margin:0 0 24px">
          <div style="font-size:3rem;font-weight:900;letter-spacing:0.25em;color:#D4A853">${otp}</div>
          <div style="color:rgba(245,236,215,0.6);font-size:0.8rem;margin-top:8px">Expires in 10 minutes</div>
        </div>
        <p style="color:#C4552A;background:#FEF0EB;padding:13px 16px;border-radius:8px;font-size:0.85rem;margin:0">
          Never share this code. Nyumba staff will never ask for it.
        </p>`) 
    }),

  sendWelcome: (to, name, role) =>
    transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to, subject: `Welcome to Nyumba, ${name}!`,
      html: base(`
        <h2 style="color:#1a1208;margin:0 0 14px">Welcome, ${name}!</h2>
        <p style="color:#7A6855;line-height:1.6;margin:0 0 24px">
          ${role === 'landlord'
            ? 'Your landlord account is ready. Complete KYC verification to start listing your properties.'
            : 'Start browsing verified homes across Nairobi.'}
        </p>
        ${btn(role === 'landlord' ? 'Complete KYC →' : 'Browse Homes →', process.env.FRONTEND_URL || 'http://localhost:3000')}`)
    }),

  sendKYCApproved: (to, name) =>
    transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to, subject: 'Your Nyumba KYC is Approved',
      html: base(`
        <div style="text-align:center;margin-bottom:24px">
          <h2 style="color:#1a1208;margin:10px 0 6px">You're Verified, ${name}!</h2>
          <p style="color:#5C7A5A;font-weight:600">Your listings will now show the Verified badge.</p>
        </div>
        <p style="color:#7A6855;line-height:1.6;margin:0 0 24px">Your identity and documents have been confirmed by our team.</p>
        ${btn('Post Your First Property →', `${process.env.FRONTEND_URL}/dashboard`)}`)
    }),

  sendKYCRejected: (to, name, reason) =>
    transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to, subject: 'Action Required — Nyumba KYC',
      html: base(`
        <h2 style="color:#1a1208;margin:0 0 14px">KYC Update Needed</h2>
        <p style="color:#7A6855;line-height:1.6;margin:0 0 16px">Hi ${name}, we could not verify your documents.</p>
        <div style="background:#FEF0EB;border-left:4px solid #C4552A;padding:14px 18px;border-radius:0 8px 8px 0;margin:0 0 24px">
          <strong style="color:#C4552A">Reason:</strong>
          <p style="color:#7A6855;margin:6px 0 0">${reason}</p>
        </div>
        ${btn('Re-Submit Documents →', `${process.env.FRONTEND_URL}/dashboard/kyc`)}`)
    }),

  sendAgreementInvite: (to, tenantName, landlordName, propertyTitle, agreementId) =>
    transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to, subject: `Tenancy Agreement — ${propertyTitle}`,
      html: base(`
        <h2 style="color:#1a1208;margin:0 0 14px">Tenancy Agreement Ready</h2>
        <p style="color:#7A6855;line-height:1.6;margin:0 0 16px">
          Hi ${tenantName}, <strong>${landlordName}</strong> has sent you a tenancy agreement for <strong>${propertyTitle}</strong>.
        </p>
        <p style="color:#7A6855;line-height:1.6;margin:0 0 24px">
          Review the terms carefully before signing. Once both parties sign, the agreement is legally binding.
        </p>
        ${btn('Review & Sign Agreement →', `${process.env.FRONTEND_URL}/agreements/${agreementId}`)}`)
    }),

  sendAgreementSigned: (to, signerName, otherPartyName, propertyTitle) =>
    transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to, subject: `Agreement signed — ${propertyTitle}`,
      html: base(`
        <h2 style="color:#1a1208;margin:0 0 14px">Agreement Signed</h2>
        <p style="color:#7A6855;line-height:1.6;margin:0 0 24px">
          <strong>${signerName}</strong> has signed the tenancy agreement for <strong>${propertyTitle}</strong>.
          ${otherPartyName ? `Waiting for <strong>${otherPartyName}</strong> to co-sign.` : 'The agreement is now fully executed!'}
        </p>
        ${btn('View Agreement →', `${process.env.FRONTEND_URL}/dashboard/agreements`)}`)
    }),

  sendNewMessage: (to, senderName, propertyTitle) =>
    transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to, subject: `New message from ${senderName}`,
      html: base(`
        <h2 style="color:#1a1208;margin:0 0 14px">New message</h2>
        <p style="color:#7A6855;line-height:1.6;margin:0 0 24px">
          <strong>${senderName}</strong> sent you a message about <strong>${propertyTitle}</strong>.
        </p>
        ${btn('Reply Now →', `${process.env.FRONTEND_URL}/messages`)}`)
    }),

  sendViewingRequest: (to, tenantName, propertyTitle, date, time) =>
    transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to, subject: `Viewing request — ${propertyTitle}`,
      html: base(`
        <h2 style="color:#1a1208;margin:0 0 14px">Viewing Request</h2>
        <p style="color:#7A6855;margin:0 0 18px"><strong>${tenantName}</strong> wants to view <strong>${propertyTitle}</strong>.</p>
        <div style="background:#F5ECD7;border-radius:10px;padding:18px;margin:0 0 24px">
          <p style="margin:4px 0;color:#1a1208;font-weight:600">${date}</p>
          <p style="margin:4px 0;color:#1a1208;font-weight:600">${time || 'Flexible'}</p>
        </div>
        ${btn('Confirm or Decline →', `${process.env.FRONTEND_URL}/dashboard/viewings`)}`)
    }),

  notifyAdmin: (subject, body) =>
    transporter.sendMail({
      from: process.env.EMAIL_FROM,
      to: process.env.ADMIN_EMAIL,
      subject: `[Nyumba Admin] ${subject}`,
      html: base(`<h2 style="color:#1a1208;margin:0 0 14px">${subject}</h2><p style="color:#7A6855;line-height:1.6">${body}</p>`)
    }),
};

module.exports = emailService;
