// Sends one plain email through the company's own mail account (SMTP). No packages.
// The connection is always encrypted and the server's certificate is always checked.
import net from "node:net";
import tls from "node:tls";

const TIMEOUT = 20_000;
const ADDRESS = /^[^\s@<>",;:\\]+@[^\s@<>",;:\\]+\.[^\s@<>",;:\\]+$/;

/** Reads the settings. Returns null when mail is not set up, and throws when it is half set up. */
export function mailSettings(env) {
  const { SMTP_HOST: host, SMTP_USER: user, SMTP_PASSWORD: password, NOTIFY_EMAIL } = env;
  if (!host && !user && !password && !NOTIFY_EMAIL) return null;
  if (!host || !user || !password || !NOTIFY_EMAIL) {
    throw new Error("Email alerts need all of SMTP_HOST, SMTP_USER, SMTP_PASSWORD and NOTIFY_EMAIL.");
  }
  const from = env.MAIL_FROM ?? user;
  const to = NOTIFY_EMAIL.split(",").map((a) => a.trim());
  for (const address of [from, ...to]) if (!ADDRESS.test(address)) throw new Error(`Not an email address: ${address}`);
  return { host, port: Number(env.SMTP_PORT ?? 465), user, password, from, to };
}

/** Waits for complete answers ("250-..." lines, then "250 ..."). */
function reader(socket) {
  let text = "";
  let waiting = null;
  let failure = null;
  const check = () => {
    if (!waiting) return;
    const answer = text.match(/^(?:\d{3}-[^\n]*\n)*(\d{3})(?: [^\n]*)?\n/);
    if (answer) {
      text = text.slice(answer[0].length);
      const { done } = waiting;
      waiting = null;
      done({ code: Number(answer[1]), text: answer[0] });
    } else if (failure) {
      waiting.fail(failure);
      waiting = null;
    }
  };
  const stop = (error) => { failure ??= error; check(); };
  const read = (data) => { text += data; if (text.length > 64_000) socket.destroy(new Error("The mail server sent too much.")); check(); };
  socket.on("data", read);
  socket.on("error", stop);
  socket.on("close", () => stop(new Error("The mail server closed the connection.")));
  socket.setTimeout(TIMEOUT, () => socket.destroy(new Error("The mail server did not answer in time.")));
  return {
    next: () => new Promise((done, fail) => { waiting = { done, fail }; check(); }),
    /** Anything left here was sent before encryption started and must not be trusted. */
    leftover: () => text,
    release: () => socket.removeListener("data", read),
  };
}

const base64 = (text) => Buffer.from(text, "utf8").toString("base64");
const lines = (text) => text.match(/.{1,76}/g).join("\r\n");

export async function sendMail({ host, port, user, password, from, to, ca }, { subject, text }) {
  const secure = (socket) => tls.connect({ ...(socket ? { socket } : { host, port }), servername: net.isIP(host) ? undefined : host, host, ca, minVersion: "TLSv1.2" });
  const direct = port === 465;
  let socket = direct ? secure() : net.connect({ host, port });
  let answers = reader(socket);
  const expect = async (code, step) => {
    const answer = await answers.next();
    // The step, never the answer: some servers repeat the user name in it
    if (answer.code !== code) throw new Error(`The mail server refused at "${step}" (${answer.code}).`);
    return answer;
  };
  const say = (line, code, step) => { socket.write(`${line}\r\n`); return expect(code, step); };
  try {
    await expect(220, "hello");
    let greeting = await say("EHLO localhost", 250, "hello");
    if (!direct) {
      if (!/^250[- ]STARTTLS\s*$/im.test(greeting.text)) throw new Error("The mail server offers no encryption. Nothing was sent.");
      await say("STARTTLS", 220, "encryption");
      if (answers.leftover()) throw new Error("The mail server broke the encryption handshake. Nothing was sent.");
      answers.release();
      socket = secure(socket);
      answers = reader(socket);
      greeting = await say("EHLO localhost", 250, "hello");
    }
    await say(`AUTH PLAIN ${base64(`\0${user}\0${password}`)}`, 235, "sign-in");
    await say(`MAIL FROM:<${from}>`, 250, "sender");
    for (const address of to) await say(`RCPT TO:<${address}>`, 250, "recipient");
    await say("DATA", 354, "message");
    const message = [
      `From: <${from}>`,
      `To: ${to.map((a) => `<${a}>`).join(", ")}`,
      `Subject: =?UTF-8?B?${base64(subject)}?=`,
      `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`,
      "MIME-Version: 1.0",
      "Content-Type: text/plain; charset=utf-8",
      "Content-Transfer-Encoding: base64",
      "",
      lines(base64(text)),
      ".",
    ].join("\r\n");
    await say(message, 250, "message");
    socket.write("QUIT\r\n");
  } finally {
    socket.end();
    socket.destroySoon();
  }
}
