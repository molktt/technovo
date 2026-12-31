// Membebaskan port yang dipakai server (menyekati EADDRINUSE)
// Usage: node scripts/kill-port.js [port]   (default: dari .env PORT)
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const execFileAsync = promisify(execFile);
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// Ambil port dari argumen, fallback ke .env, fallback ke 4001
function resolvePort() {
  const arg = process.argv[2];
  if (arg) return Number(arg);

  const envPath = path.join(root, '.env');
  if (fs.existsSync(envPath)) {
    const match = fs.readFileSync(envPath, 'utf8').match(/^\s*PORT\s*=\s*(\d+)/m);
    if (match) return Number(match[1]);
  }
  return 4001;
}

const port = resolvePort();
const isWindows = process.platform === 'win32';

async function listPids() {
  let out = '';
  if (isWindows) {
    ({ stdout: out } = await execFileAsync('netstat', ['-ano']));
  } else {
    ({ stdout: out } = await execFileAsync('ss', ['-lptnH']));
  }

  const pids = new Set();
  for (const line of out.split('\n')) {
    if (isWindows) {
      if (!line.includes(`:${port} `)) continue;
      if (!/LISTENING/i.test(line)) continue;
      const parts = line.trim().split(/\s+/);
      const pid = Number(parts[parts.length - 1]);
      if (pid) pids.add(pid);
    } else {
      const m = line.match(/:(\d+)\s+.*pid=(\d+)/);
      if (!m) continue;
      if (Number(m[1]) !== port) continue;
      pids.add(Number(m[2]));
    }
  }
  return [...pids];
}

async function killPid(pid) {
  if (isWindows) {
    await execFileAsync('taskkill', ['/PID', String(pid), '/F']);
  } else {
    process.kill(pid, 'SIGKILL');
  }
}

const pids = await listPids();
if (pids.length === 0) {
  console.log(`Port ${port} sudah bebas, tidak ada proses yang perlu dihentikan.`);
  process.exit(0);
}

console.log(`Ditemukan ${pids.length} proses yang memakai port ${port}:`);
for (const pid of pids) {
  console.log(`  - PID ${pid}`);
  try {
    await killPid(pid);
    console.log(`    ✓ berhasil dihentikan`);
  } catch (err) {
    console.error(`    ✗ gagal: ${err.message}`);
    console.error('    Jalankan manual dengan hak akses yang sesuai.');
    process.exitCode = 1;
  }
}

console.log(`Selesai. Port ${port} sekarang bebas, jalankan ulang: npm run dev`);
