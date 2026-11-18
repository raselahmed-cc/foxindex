import { EMAIL_VERIFICATION_CODE_TTL_MINUTES } from '@foxindex/config';

export interface EmailContent {
  subject: string;
  html: string;
}

export function verificationCodeEmail(code: string): EmailContent {
  return {
    subject: 'Verify your FoxIndex email',
    html: `<p>Your verification code is:</p>
<p style="font-size:28px;font-weight:700;letter-spacing:4px;">${code}</p>
<p>This code expires in ${EMAIL_VERIFICATION_CODE_TTL_MINUTES} minutes.</p>`,
  };
}

export function managerAssignedEmail(clientName: string, clientEmail: string): EmailContent {
  return {
    subject: 'New client awaiting approval',
    html: `<p>${clientName} (${clientEmail}) has verified their email and been assigned to you.</p>
<p>Review and approve their account from the manager dashboard.</p>`,
  };
}

export function accountApprovedEmail(name: string): EmailContent {
  return {
    subject: 'Your FoxIndex account is active',
    html: `<p>Hi ${name},</p>
<p>Your account has been approved. You can sign in now.</p>`,
  };
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c);

export function passwordResetEmail(name: string, link: string, ttlMinutes: number): EmailContent {
  return {
    subject: 'Reset your FoxIndex password',
    html: `<p>Hi ${escapeHtml(name)},</p>
<p>We got a request to reset the password for your FoxIndex account. Click the button below to choose a new one:</p>
<p><a href="${escapeHtml(link)}" style="display:inline-block;padding:12px 20px;background:#6b8afd;color:#ffffff;border-radius:8px;text-decoration:none;font-weight:600;">Set a new password</a></p>
<p style="color:#666;font-size:13px;">Or paste this link into your browser:<br>${escapeHtml(link)}</p>
<p style="color:#666;font-size:13px;">The link works once and expires in ${ttlMinutes} minutes. If you didn't ask for this, you can ignore this email — your password stays the same.</p>`,
  };
}

export function passwordChangedEmail(name: string): EmailContent {
  return {
    subject: 'Your FoxIndex password was changed',
    html: `<p>Hi ${escapeHtml(name)},</p>
<p>The password for your FoxIndex account was just changed, and every device was signed out.</p>
<p>If this wasn't you, contact support right away.</p>`,
  };
}
