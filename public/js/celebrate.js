// Rewarding but restrained feedback for XP, badges, level-ups and daily goals.
import { toast, xpPop, sparkle } from './ui.js';

export function reward(res, anchor) {
  if (!res) return;
  if (res.xp) xpPop(anchor, `+${res.xp} XP`);
  if (res.bonus) toast({ title: `+${res.bonus} XP session bonus`, text: 'Nice accuracy this session.', icon: 'zap', kind: 'ok' });
  if (res.goal) { toast({ title: 'Daily goal reached 🎯', text: 'You hit your question goal for today.', icon: 'target', kind: 'ok' }); sparkle(); }
  if (res.levelUp) { toast({ title: `Level up! You are now level ${res.level.level}`, text: res.level.name, icon: 'trending' }); sparkle(innerWidth / 2, innerHeight / 3, 34); }
  (res.badges || []).forEach((b) => { toast({ title: 'Badge unlocked: ' + b.name, text: b.desc, icon: b.icon, ms: 5200 }); sparkle(); });
}
