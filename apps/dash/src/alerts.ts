export interface OwnerAlertMessage {
  subject: string;
  text: string;
}

export interface OwnerAlertSender {
  send(message: OwnerAlertMessage & { to: string }): Promise<void>;
}

export interface OwnerAlertEnv {
  OWNER_EMAIL?: string;
  ALERT_SENDER?: OwnerAlertSender;
}

export async function sendOwnerAlert(
  env: OwnerAlertEnv,
  message: OwnerAlertMessage,
  recipient = env.OWNER_EMAIL,
): Promise<boolean> {
  if (!env.OWNER_EMAIL || !env.ALERT_SENDER || recipient !== env.OWNER_EMAIL) return false;
  if (
    !message.subject ||
    message.subject.length > 160 ||
    !message.text ||
    message.text.length > 10_000
  ) {
    return false;
  }
  await env.ALERT_SENDER.send({ ...message, to: env.OWNER_EMAIL });
  return true;
}

