import {existsSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {pathToFileURL} from 'node:url';

export const AGY_HOOK_NAME = 'three-era-town';
export const shQuote = value => "'" + String(value).replaceAll("'", "'\\''") + "'";

export function editAgyHooks(hooksPath, edit) {
  const raw = existsSync(hooksPath) ? readFileSync(hooksPath, 'utf8') : '';
  const config = raw.trim() ? JSON.parse(raw) : {};
  if (!config || typeof config !== 'object' || Array.isArray(config)) throw Error('Antigravity hooks.json 格式无效');
  const before = JSON.stringify(config);
  edit(config);
  if (JSON.stringify(config) === before) return false;
  mkdirSync(dirname(hooksPath), {recursive: true});
  const temp = hooksPath + '.' + process.pid + '.tmp';
  try {
    writeFileSync(temp, JSON.stringify(config, null, 2) + '\n', {mode: 0o600});
    renameSync(temp, hooksPath);
  } finally { rmSync(temp, {force: true}); }
  return true;
}

export function removeAgyHooks(hooksPath, cliPath) {
  return editAgyHooks(hooksPath, config => {
    const entry = config[AGY_HOOK_NAME];
    if (!entry) return;
    // A newer installation in a different prefix may already own the hooks.
    if (cliPath && !entry.Stop?.some(hook => hook.command?.endsWith(shQuote(cliPath) + ' agy-hook'))) return;
    delete config[AGY_HOOK_NAME];
  });
}

// npm has no uninstall lifecycle. The small launcher survives package removal
// so an offline Antigravity session can retire its own registration safely.
if (process.argv[1] && existsSync(process.argv[1]) && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url) {
  const [, , hooksPath, cliPath] = process.argv;
  if (existsSync(cliPath)) {
    const {handleAgyHook} = await import(pathToFileURL(cliPath));
    await handleAgyHook({dataDir:dirname(realpathSync(process.argv[1]))});
  } else {
    try { removeAgyHooks(hooksPath, cliPath); } finally { process.stdout.write('{}\n'); }
  }
}
