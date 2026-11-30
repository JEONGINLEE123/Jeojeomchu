const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');

const files = ['italyguksi-order-workspace.json', 'italyguksi-orders.json', 'italyguksi-sales.json',
  'italyguksi-monthly-sales.json', 'italyguksi-staff-meals.json'];
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short' });

// Only copy into a new directory. The live data directory is never a restore target.
async function restoreCopy(snapshot, target) {
  const manifest = JSON.parse(await fs.readFile(path.join(snapshot, 'manifest.json'), 'utf8'));
  await fs.mkdir(target, { mode: 0o700 });
  for (const file of files) {
    if (!Object.hasOwn(manifest, file)) continue;
    const restored = path.join(target, file);
    await fs.copyFile(path.join(snapshot, file), restored);
    const bytes = await fs.readFile(restored);
    if (hash(bytes) !== manifest[file]) throw new Error('Backup checksum mismatch');
    const value = JSON.parse(bytes);
    if (!value || typeof value !== 'object' || Array.isArray(value) !== (file === 'italyguksi-orders.json')) {
      throw new Error('Invalid backup data');
    }
  }
}

async function removeCopy(dir) {
  for (const file of [...files, 'manifest.json']) await fs.rm(path.join(dir, file), { force: true });
  await fs.rmdir(dir);
}

async function backupDay(dataDirectory) {
  const root = path.join(dataDirectory, 'daily-backups');
  await fs.mkdir(root, { recursive: true, mode: 0o700 });
  const day = dateFormat.format();
  const target = path.join(root, day);
  try { await fs.access(path.join(target, 'manifest.json')); return; }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  const temp = await fs.mkdtemp(path.join(root, '.pending-'));
  const restored = path.join(temp, 'restore-check');
  let verified = false;
  try {
    const manifest = {};
    for (const file of files) {
      let bytes;
      try { bytes = await fs.readFile(path.join(dataDirectory, file)); }
      catch (error) { if (error.code === 'ENOENT') continue; throw error; }
      manifest[file] = hash(bytes);
      await fs.writeFile(path.join(temp, file), bytes, { mode: 0o600, flush: true });
    }
    if (!Object.keys(manifest).length) return;
    await fs.writeFile(path.join(temp, 'manifest.json'), JSON.stringify(manifest), { mode: 0o600, flush: true });
    await restoreCopy(temp, restored);
    await removeCopy(restored);
    await fs.rename(temp, target);
    verified = true;
    console.log('[ITALYGUKSI] Verified daily restore', day, Object.keys(manifest).length, 'files');
    const days = (await fs.readdir(root, { withFileTypes: true }))
      .filter(entry => entry.isDirectory() && /^20\d\d-\d\d-\d\d$/.test(entry.name)).map(entry => entry.name).sort();
    for (const old of days.slice(0, -30)) await removeCopy(path.join(root, old));
  } finally {
    if (!verified) {
      try { await removeCopy(restored); } catch (error) { if (error.code !== 'ENOENT') throw error; }
      await removeCopy(temp);
    }
  }
}
function startBackups() {
  const dir = process.env.RAILWAY_VOLUME_MOUNT_PATH || process.env.ITALYGUKSI_DATA_DIR;
  if (!dir) return;
  let inFlight;
  function run() {
    inFlight ??= backupDay(dir)
      .catch(error => console.error('[ITALYGUKSI] Daily backup failed:', error.message))
      .finally(() => { inFlight = undefined; });
  }
  run();
  const timer = setInterval(run, 3600000).unref();
  return () => {
    clearInterval(timer);
    return inFlight;
  };
}
module.exports = { startBackups, restoreCopy, backupDay };
