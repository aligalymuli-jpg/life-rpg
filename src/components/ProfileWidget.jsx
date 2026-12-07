import { useContext } from 'react';
import { GameContext } from '../context/GameContext';

export default function ProfileWidget() {
  const { user } = useContext(GameContext);

  return (
    <div style={{ border: '2px solid #333', padding: '20px', borderRadius: '10px', marginBottom: '20px', minWidth: '320px', background: '#151515' }}>
      <h2 style={{ margin: '0 0 10px 0' }}>Уровень: {user.level}</h2>
      <p style={{ fontWeight: 'bold', color: '#d4af37', margin: '0 0 15px 0', fontSize: '18px' }}>Золото: {user.gold} 🪙</p>
      
      <div style={{ marginBottom: '10px' }}>
        <label style={{ fontSize: '14px', fontWeight: 'bold' }}>HP: {user.hp} / {user.maxHp}</label>
        <div style={{ background: '#333', height: '15px', borderRadius: '5px', overflow: 'hidden', marginTop: '5px' }}>
          <div style={{ background: '#ff4c4c', height: '100%', width: `${(user.hp / user.maxHp) * 100}%`, transition: 'width 0.3s' }}></div>
        </div>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <label style={{ fontSize: '14px', fontWeight: 'bold' }}>XP: {user.xp} / {user.maxXp}</label>
        <div style={{ background: '#333', height: '15px', borderRadius: '5px', overflow: 'hidden', marginTop: '5px' }}>
          <div style={{ background: '#4c8bf5', height: '100%', width: `${(user.xp / user.maxXp) * 100}%`, transition: 'width 0.3s' }}></div>
        </div>
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #333', paddingTop: '15px' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '24px' }}>💪</div>
          <div style={{ color: '#ff4c4c', fontWeight: 'bold', marginTop: '5px' }}>STR: {user.stats.str}</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '24px' }}>🧠</div>
          <div style={{ color: '#4c8bf5', fontWeight: 'bold', marginTop: '5px' }}>INT: {user.stats.int}</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '24px' }}>🛡️</div>
          <div style={{ color: '#4caf50', fontWeight: 'bold', marginTop: '5px' }}>END: {user.stats.end}</div>
        </div>
      </div>
    </div>
  );
}