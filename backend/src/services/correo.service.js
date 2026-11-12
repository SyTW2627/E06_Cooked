import nodemailer from 'nodemailer';

const transporte = process.env.SMTP_HOST
    ? nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT ?? 587),
          auth: {
              user: process.env.SMTP_USER,
              pass: process.env.SMTP_PASS
          }
      })
    : null;

export async function enviarCorreoRecuperacion(destino, enlace) {
    // Sin SMTP configurado (desarrollo): mostramos el enlace en la terminal.
    if (!transporte) {
        console.log(`[DEV] Enlace de recuperación para ${destino}: ${enlace}`);
        return;
    }

    await transporte.sendMail({
        from: process.env.MAIL_FROM,
        to: destino,
        subject: 'Restablece tu contraseña de Cooked',
        text:
            `Has solicitado restablecer tu contraseña.\n\n` +
            `Abre este enlace (caduca en 30 minutos):\n${enlace}\n\n` +
            `Si no has sido tú, ignora este mensaje.`,
        html:
            `<p>Has solicitado restablecer tu contraseña.</p>` +
            `<p><a href="${enlace}">Crear una contraseña nueva</a></p>` +
            `<p>El enlace caduca en 30 minutos. Si no has sido tú, ignora este mensaje.</p>`
    });
}