// Persistent Achievements (only persistence across runs, stored in localStorage)

const STORAGE_KEY = 'sunbleached_achievements_v1';

export const ACHIEVEMENTS = [
  { id: 'first_blood',    title: 'First Blood',         desc: 'Eliminate your first zombie in Sunbleached Valley.' },
  { id: 'sharpshooter',   title: 'Dead Eye',            desc: 'Land 15 headshot eliminations in a single run.' },
  { id: 'chest_hunter',   title: 'Yard Sale',           desc: 'Open 5 supply chests during a single run.' },
  { id: 'house_defender', title: 'Porch Defense',       desc: 'Eliminate 15 zombies while defending from inside houses.' },
  { id: 'rare_find',      title: 'Blue Ribbon',         desc: 'Equip a Rare or higher weapon from a supply chest.' },
  { id: 'legendary_find', title: 'Golden Hour Legend',  desc: 'Discover a Legendary weapon inside a supply chest.' },
  { id: 'horde_breaker',  title: 'Horde Breaker',       desc: 'Eliminate 75 zombies in a single run.' },
  { id: 'level_five',     title: 'Field Hardened',      desc: 'Reach XP Level 5 during a run.' },
  { id: 'close_call',     title: 'Skin of Your Teeth',  desc: 'Survive and recover after dropping below 20 HP.' },
  { id: 'bruiser_down',   title: 'Timber',              desc: 'Take down a heavy Bruiser zombie.' },
  { id: 'halfway',        title: 'Pastel Mile',         desc: 'Push halfway up the valley toward the ridge helipad.' },
  { id: 'extracted',      title: 'Sunbleached Survivor', desc: 'Reach the ridge helicopter and escape the valley.' },
];

export class AchievementStore {
  constructor(onUnlock) {
    this.onUnlock = onUnlock;
    this.unlocked = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  }

  _save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.unlocked));
    } catch {
      // Ignore storage quota errors
    }
  }

  isUnlocked(id) {
    return Boolean(this.unlocked[id]);
  }

  unlock(id) {
    if (this.unlocked[id]) return false;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return false;
    this.unlocked[id] = { unlockedAt: Date.now() };
    this._save();
    if (this.onUnlock) this.onUnlock(def);
    return true;
  }

  getAllWithStatus() {
    return ACHIEVEMENTS.map((a) => ({
      ...a,
      unlocked: Boolean(this.unlocked[a.id]),
      unlockedAt: this.unlocked[a.id]?.unlockedAt || null,
    }));
  }

  getUnlockedCount() {
    return Object.keys(this.unlocked).length;
  }
}
