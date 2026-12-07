// src/utils/sounds.js

export const playSound = (type) => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gainNode = ctx.createGain();
    
    osc.connect(gainNode);
    gainNode.connect(ctx.destination);

    if (type === 'coin') {
      // Звук монетки (дзынь)
      osc.type = 'sine';
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.1);
      gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.1);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } 
    else if (type === 'hit') {
      // Звук удара мечом по Боссу
      osc.type = 'square';
      osc.frequency.setValueAtTime(150, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.1);
      gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.15);
      osc.start();
      osc.stop(ctx.currentTime + 0.15);
    }
    else if (type === 'error') {
      // Звук ошибки (штраф)
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(200, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(100, ctx.currentTime + 0.2);
      gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.01, ctx.currentTime + 0.2);
      osc.start();
      osc.stop(ctx.currentTime + 0.2);
    }
    else if (type === 'levelup') {
      // Эпичный звук Level Up (арпеджио)
      osc.type = 'square';
      gainNode.gain.setValueAtTime(0.1, ctx.currentTime);
      
      osc.frequency.setValueAtTime(440, ctx.currentTime); // A
      osc.frequency.setValueAtTime(554, ctx.currentTime + 0.1); // C#
      osc.frequency.setValueAtTime(659, ctx.currentTime + 0.2); // E
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.3); // A (октава выше)
      
      gainNode.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.6);
      osc.start();
      osc.stop(ctx.currentTime + 0.6);
    }
  } catch (e) {
    console.log('Аудио не поддерживается', e);
  }
};