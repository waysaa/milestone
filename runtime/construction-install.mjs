import {mkdirSync} from 'node:fs';
import {homedir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {pathToFileURL} from 'node:url';

export const constructionDataDir = () => process.env.CONSTRUCTION_DATA_DIR || join(homedir(),'Library','Application Support','Three Era Town');

export const disabledMarker = () => join(constructionDataDir(),'integration.disabled');

export function recordInstallation(at=Date.now()) {
  const dir=constructionDataDir();
  mkdirSync(dir,{recursive:true,mode:0o700});
  const db=new DatabaseSync(join(dir,'construction.sqlite'));
  try {
    db.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS settings(key TEXT PRIMARY KEY,value TEXT NOT NULL)');
    db.prepare("INSERT OR IGNORE INTO settings VALUES ('installedAt',?)").run(JSON.stringify(at));
  } finally {db.close();}
}
if(process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) recordInstallation();
