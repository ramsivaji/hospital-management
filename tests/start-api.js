import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createInterface } from 'node:readline';

export default async function setup(project) {
  const venv = process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python';
  const child = spawn(existsSync(venv) ? venv : 'python', ['tests/api_server.py'], { stdio: ['ignore', 'pipe', 'inherit'] });
  const exited = new Promise((resolve, reject) => {
    child.once('error', reject);
    child.once('exit', (code) => resolve(code));
  });
  const ready = new Promise((resolve) => {
    createInterface({ input: child.stdout }).on('line', (line) => {
      if (line.startsWith('READY ')) resolve('http://127.0.0.1:' + Number(line.slice(6)));
    });
  });
  const url = await Promise.race([ready, exited.then((code) => { throw Error('Test API exited with code ' + code); })]);
  project.provide('apiUrl', url);
  return async () => {
    await fetch(url + '/_stop');
    await exited;
  };
}
