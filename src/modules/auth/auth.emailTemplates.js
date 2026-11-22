// src/modules/auth/auth.emailTemplates.js
export const resetPasswordTemplate = (resetUrl, userName) => `
<!DOCTYPE html>
<html>
<body style="font-family: system-ui, -apple-system, sans-serif; background-color: #f8fafc; padding: 40px 20px; margin: 0;">
  <div style="max-width: 480px; margin: 0 auto; background: white; border-radius: 12px; padding: 40px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
    <h2 style="color: #334155; margin-top: 0;">Reset Password</h2>
    <p style="color: #475569; line-height: 1.6;">
      Halo ${userName},
    </p>
    <p style="color: #475569; line-height: 1.6;">
      Kami menerima permintaan untuk reset password akun Anda di Klinik Management System. Klik tombol di bawah untuk membuat password baru.
    </p>
    <div style="text-align: center; margin: 32px 0;">
      <a href="${resetUrl}" style="background-color: #334155; color: white; padding: 12px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">
        Reset Password
      </a>
    </div>
    <p style="color: #94a3b8; font-size: 14px; line-height: 1.6;">
      Link ini akan kedaluwarsa dalam 1 jam. Kalau Anda tidak meminta reset password, abaikan email ini.
    </p>
  </div>
</body>
</html>
`;