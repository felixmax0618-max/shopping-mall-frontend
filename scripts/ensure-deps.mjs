import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import process from 'node:process';

const required = [
  'node_modules/vite/package.json',
  'node_modules/react/package.json',
  'node_modules/react-dom/package.json',
  'node_modules/@vitejs/plugin-react/package.json',
];

if (required.every((file) => existsSync(new URL(`../${file}`, import.meta.url)))) {
  process.exit(0);
}

console.log('\n[Shoppex Nova] First run: installing frontend packages automatically...\n');
const isWindows = process.platform === 'win32';
const command = isWindows ? 'npm.cmd' : 'npm';
const result = spawnSync(command, ['install', '--workspaces=false', '--no-audit', '--no-fund'], {
  cwd: new URL('..', import.meta.url),
  stdio: 'inherit',
  shell: isWindows,
});

if (result.error) {
  console.error('\n[Shoppex Nova] Could not start npm install:', result.error.message);
  process.exit(1);
}
if (result.status !== 0) {
  console.error('\n[Shoppex Nova] Dependency installation failed. Check your internet connection and run npm run dev again.');
  process.exit(result.status ?? 1);
}
