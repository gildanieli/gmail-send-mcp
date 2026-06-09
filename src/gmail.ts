import { google, gmail_v1 } from "googleapis";
import { OAuth2Client } from "google-auth-library";

export class GmailClient {
  private gmail: gmail_v1.Gmail;

  constructor(auth: OAuth2Client) {
    this.gmail = google.gmail({ version: "v1", auth });
  }

  async sendEmail(options: {
    to: string;
    subject: string;
    body: string;
    cc?: string;
    bcc?: string;
    threadId?: string;
  }): Promise<gmail_v1.Schema$Message> {
    const messageParts = [
      `To: ${options.to}`,
      `Subject: ${options.subject}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8",
    ];

    if (options.cc) messageParts.push(`Cc: ${options.cc}`);
    if (options.bcc) messageParts.push(`Bcc: ${options.bcc}`);

    messageParts.push("");
    messageParts.push(options.body);

    const rawMessage = Buffer.from(messageParts.join("\r\n"))
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/, "");

    const response = await this.gmail.users.messages.send({
      userId: "me",
      requestBody: {
        raw: rawMessage,
        threadId: options.threadId,
      },
    });

    return response.data;
  }
}
