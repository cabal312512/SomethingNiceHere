import { readFile, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { resolve } from 'node:path';
import { passwordHash } from '../apps/api/src/password.ts';

async function secretPrompt() {
  if (!process.stdin.isTTY)
    throw new Error('Use an interactive terminal to enter the password.');
  process.stdout.write('Password (hidden): ');
  const input = process.stdin;
  input.setRawMode(true);
  input.resume();
  input.setEncoding('utf8');
  return new Promise((resolve, reject) => {
    let value = '';
    const cleanup = () => {
      input.setRawMode(false);
      input.pause();
      input.removeListener('data', onData);
      process.stdout.write('\n');
    };
    const onData = (chunk) => {
      for (const c of chunk) {
        if (c === '\u0003') {
          cleanup();
          reject(new Error('Cancelled'));
          return;
        }
        if (c === '\r' || c === '\n') {
          cleanup();
          resolve(value);
          return;
        }
        if (c === '\u007f' || c === '\b') value = value.slice(0, -1);
        else if (c >= ' ' && value.length < 256) value += c;
      }
    };
    input.on('data', onData);
  });
}
let username, password;
const source = process.argv.indexOf('--from-file');
if (source !== -1) {
  // One-time import of the owner's request. Never log its content.
  const text = await readFile(resolve(process.argv[source + 1]), 'utf8');
  username = /用户名[:：]?\s*([A-Za-z0-9_]+)/u.exec(text)?.[1];
  password = /密码[:：]?\s*([^\s，。；,]+)/u.exec(text)?.[1];
} else {
  const prompt = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  username = (await prompt.question('Admin username: ')).trim();
  prompt.close();
  password = await secretPrompt();
  const again = await secretPrompt();
  if (password !== again) throw new Error('Passwords do not match.');
}
if (
  !username ||
  !password ||
  password.length < 8 ||
  password.length > 256 ||
  username.length > 100 ||
  /[\r\n"']/u.test(username)
)
  throw new Error('Invalid administrator credentials.');
const hash = await passwordHash(password);
const path = resolve('.env');
let env = await readFile(path, 'utf8').catch((error) => {
  if (error.code === 'ENOENT') return '';
  throw error;
});
env = env.replace(
  /^ADMIN_(?:USERNAME|PASSWORD_HASH|PASSWORD)=.*(?:\r?\n|$)/gm,
  '',
);
await writeFile(
  path,
  `${env.trimEnd()}\nADMIN_USERNAME='${username}'\nADMIN_PASSWORD_HASH='${hash}'\n`,
  { mode: 0o600 },
);
console.info(
  'Administrator configured. Restart the API to apply it; previous administrator sessions will expire.',
);
