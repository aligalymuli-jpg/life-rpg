import { useState, useContext } from 'react';
import { GameContext } from '../context/GameContext';

export default function AddQuestForm() {
  const [title, setTitle] = useState('');
  const [stat, setStat] = useState('str');
  const { addHabit } = useContext(GameContext);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (title.trim() === '') return;
    
    addHabit(title, stat);
    setTitle('');
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Новая задача..."
        style={{ flex: 1, padding: '12px', minWidth: '200px', borderRadius: '10px', border: '1px solid #2a2e38', background: '#1a1d24', color: '#fff', fontSize: '16px', outline: 'none' }}
      />
      
      <select 
        value={stat} 
        onChange={(e) => setStat(e.target.value)}
        style={{ padding: '12px', borderRadius: '10px', background: '#1a1d24', color: '#fff', border: '1px solid #2a2e38', cursor: 'pointer', fontSize: '16px', outline: 'none' }}
      >
        <option value="str">💪 Сила (STR)</option>
        <option value="int">🧠 Интеллект (INT)</option>
        <option value="end">🛡️ Выносливость (END)</option>
        <option value="cha">🗣️ Харизма (CHA)</option>
      </select>

      <button 
        type="submit" 
        style={{ padding: '12px 20px', background: '#4c8bf5', color: '#fff', border: 'none', borderRadius: '10px', cursor: 'pointer', fontWeight: 'bold', fontSize: '16px', transition: '0.2s' }}
      >
        Добавить
      </button>
    </form>
  );
}