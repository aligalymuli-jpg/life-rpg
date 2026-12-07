// src/utils/sounds.js
// Один общий AudioContext на всё приложение: браузеры ограничивают их число
// (Chrome — около 6), и новый контекст на каждый звук со временем ломал звук.

let sharedCtx = null;

function getContext() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx || sharedCtx.state === "closed") sharedCtx = new Ctx();
  // На iOS/Android контекст стартует «на паузе» до жеста пользователя.
  if (sharedCtx.state === "suspended") sharedCtx.resume().catch(() => {});
  return sharedCtx;
}

export const playSound = (type) => {
  try {
    const ctx = getContext();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    const t = ctx.currentTime;

    osc.connect(gainNode);
    gainNode.connect(ctx.destination);
    // Отключаем узлы после окончания звука, чтобы они не копились в памяти.
    osc.onended = () => {
      osc.disconnect();
      gainNode.disconnect();
    };

    if (type === "coin") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(800, t);
      osc.frequency.exponentialRampToValueAtTime(1200, t + 0.1);
      gainNode.gain.setValueAtTime(0.1, t);
      gainNode.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
      osc.start(t);
      osc.stop(t + 0.1);
    } else if (type === "hit") {
      osc.type = "square";
      osc.frequency.setValueAtTime(150, t);
      osc.frequency.exponentialRampToValueAtTime(40, t + 0.1);
      gainNode.gain.setValueAtTime(0.1, t);
      gainNode.gain.exponentialRampToValueAtTime(0.01, t + 0.15);
      osc.start(t);
      osc.stop(t + 0.15);
    } else if (type === "error") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(200, t);
      osc.frequency.exponentialRampToValueAtTime(100, t + 0.2);
      gainNode.gain.setValueAtTime(0.1, t);
      gainNode.gain.linearRampToValueAtTime(0.01, t + 0.2);
      osc.start(t);
      osc.stop(t + 0.2);
    } else if (type === "levelup") {
      osc.type = "square";
      gainNode.gain.setValueAtTime(0.1, t);
      osc.frequency.setValueAtTime(440, t);
      osc.frequency.setValueAtTime(554, t + 0.1);
      osc.frequency.setValueAtTime(659, t + 0.2);
      osc.frequency.setValueAtTime(880, t + 0.3);
      gainNode.gain.linearRampToValueAtTime(0, t + 0.6);
      osc.start(t);
      osc.stop(t + 0.6);
    } else {
      osc.disconnect();
      gainNode.disconnect();
    }
  } catch {
    // Звук — необязательная часть: молча пропускаем, если браузер не умеет.
  }
};
