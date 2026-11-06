export const TASKS = {
  feature: { label: '完成新功能', action: '新建一座草屋', hint: '给新的想法一个家', color: '#9b7046' },
  fix: { label: '修复一个问题', action: '铺好一段石径', hint: '让日常走得更顺畅', color: '#759782' },
  refactor: { label: '完成一次重构', action: '扩建溪上的木桥', hint: '让连接更加稳固', color: '#b28e58' },
  docs: { label: '写好一份文档', action: '立起一块记事碑', hint: '让知识留下痕迹', color: '#8d889e' },
  test: { label: '补充一组测试', action: '加固村落的围栏', hint: '守护已经完成的一切', color: '#83976b' },
} as const;

export type TaskType = keyof typeof TASKS;
export type TaskEvent = { id: string; type: TaskType; at: number; message: string; number: number };
export type World = { id: string; seed: number; name: string; events: TaskEvent[]; createdAt: number };
export type Save = { version: 1; activeId: string; worlds: World[] };
export type Placement = { x: number; z: number; rotation: number; variant: number };

export const WORLD_PRESETS = [
  { seed: 8016, name: '松风原野', description: '溪水经过的地方，日子慢慢有了形状。' },
  { seed: 3247, name: '向阳山谷', description: '在山谷的转弯处，为每次完成留一盏灯。' },
  { seed: 6179, name: '青苔小洲', description: '一座安静的小洲，装得下你所有的新想法。' },
];
export const STORAGE_KEY = 'little-worlds.poc.v1';

export function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let n = state;
    n = Math.imul(n ^ (n >>> 15), n | 1);
    n ^= n + Math.imul(n ^ (n >>> 7), n | 61);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

export function riverX(z: number, seed: number) {
  const shift = ((seed % 11) - 5) * 0.08;
  return Math.sin(z * 0.35 + seed * 0.002) * 0.75 + z * 0.18 + shift;
}

export function islandRadius(angle: number, seed: number) {
  return 6.8 + Math.sin(angle * 3 + seed) * 0.4 + Math.cos(angle * 5 + seed * 0.1) * 0.22;
}

export function placements(seed: number): Placement[] {
  const rand = random(seed);
  const result: Placement[] = [];
  // A stable, shuffled set of lots keeps old buildings in place as the village grows.
  const candidates: Placement[] = [];
  for (let z = -4.6; z <= 4.6; z += 1.8) {
    for (let x = -4.6; x <= 4.6; x += 1.9) {
      const px = x + (rand() - 0.5) * 0.5;
      const pz = z + (rand() - 0.5) * 0.5;
      if (Math.hypot(px, pz) > 5.45 || Math.abs(px - riverX(pz, seed)) < 1.08) continue;
      if (Math.hypot(px + 1.25, pz - 0.65) < 1.15) continue;
      if (px < -3.1 && pz > 0.7) continue; // Shared crop plots.
      if (px < -2.7 && pz < -3) continue; // Memory grove.
      candidates.push({ x: px, z: pz, rotation: (rand() - 0.5) * 0.3, variant: Math.floor(rand() * 4) });
    }
  }
  while (candidates.length) result.push(candidates.splice(Math.floor(rand() * candidates.length), 1)[0]);
  const first: Placement[] = [];
  for (const [side, half] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
    const index = result.findIndex(p => Math.sign(p.x - riverX(p.z, seed)) === side && Math.sign(p.z) === half);
    if (index >= 0) first.push(result.splice(index, 1)[0]);
  }
  return [...first, ...result];
}

export function counts(world: World): Record<TaskType, number> {
  const total = { feature: 0, fix: 0, refactor: 0, docs: 0, test: 0 };
  for (const event of world.events) total[event.type]++;
  return total;
}

export function stageFor(total: number) {
  if (total < 8) return { name: '初生营地', next: 8, index: 0, start: 0 };
  if (total < 20) return { name: '溪畔村落', next: 20, index: 1, start: 8 };
  if (total < 40) return { name: '丰饶聚落', next: 40, index: 2, start: 20 };
  return { name: '繁荣家园', next: null, index: 3, start: 40 };
}

export function completeTask(world: World, type: TaskType, id: string, at = Date.now()): World {
  if (world.events.some(event => event.id === id)) return world;
  const c = counts(world);
  const messages: Record<TaskType, string[]> = {
    feature: ['一座新草屋落成了', '村落迎来了一处新院落', '又一个想法有了自己的家'],
    fix: ['溪边的小路铺上了石头', '一段石径变得更好走了', '村民脚下的路更平整了'],
    refactor: ['木桥多了一道牢靠的护栏', '溪上的木桥变得更宽了', '桥边添上了新的木桩'],
    docs: ['一块记事碑立在了树下', '新的故事被刻进了石头里', '记事林又留下了一段知识'],
    test: ['村落添上了一段新围栏', '木桩守护着这片小小家园', '田野边的围栏更完整了'],
  };
  const homeCapacity = placements(world.seed).length - 5;
  const homeDetails = ['草屋添上了一处新门廊', '一处院落变得更温暖了', '家门口又多了一点新生活'];
  const message = type === 'feature' && c.feature >= homeCapacity ? homeDetails[(c.feature - homeCapacity) % homeDetails.length]
    : type === 'test' && c.test >= 15 ? '围栏添上了更牢靠的支撑'
    : type === 'docs' && c.docs >= 15 ? '一段新的知识刻进了记事碑'
    : messages[type][c[type] % 3];
  const event: TaskEvent = { id, type, at, number: world.events.length + 1, message };
  return { ...world, events: [...world.events, event] };
}

export function createSave(): Save {
  const worlds = WORLD_PRESETS.map(p => ({ id: `world-${p.seed}`, seed: p.seed, name: p.name, events: [], createdAt: Date.now() }));
  return { version: 1, activeId: worlds[0].id, worlds };
}

export function parseSave(raw: string | null): Save | null {
  try {
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (data.version !== 1 || !Array.isArray(data.worlds) || data.worlds.length !== WORLD_PRESETS.length) return null;
    for (const preset of WORLD_PRESETS) {
      const world = data.worlds.find((w: World) => w.id === `world-${preset.seed}`);
      if (!world || world.seed !== preset.seed || typeof world.name !== 'string' || !Array.isArray(world.events)) return null;
      const ids = new Set<string>();
      if (!world.events.every((e: TaskEvent) => {
        if (!e || typeof e.id !== 'string' || ids.has(e.id) || !Object.hasOwn(TASKS, e.type) || typeof e.message !== 'string' || !Number.isFinite(e.at)) return false;
        ids.add(e.id);
        return true;
      })) return null;
    }
    if (!data.worlds.some((w: World) => w.id === data.activeId)) return null;
    return data as Save;
  } catch { return null; }
}
