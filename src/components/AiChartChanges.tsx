import { useState } from 'react';
import type { AiScoreBatch, BarEdit } from '../lib/aiProposals';
import { AiScoreReview } from './AiScoreReview';

const fields: Record<string, [string, string]> = {
  section_order: ['段落順序', 'Section order'], song_map: ['演奏流程', 'Song map'],
  capo: ['我的 Capo', 'My capo'], reference: ['樂團參考音源', 'Band reference'],
  chords: ['和弦', 'Chords'], annotation: ['演奏註記', 'Annotation'], tempo: ['速度', 'Tempo'],
  resetTempo: ['回原速', 'Reset tempo'], riff: ['簡譜', 'Melody'], rhythm: ['節奏', 'Rhythm'],
  riffVoices: ['簡譜聲部', 'Melody voices'], rhythmVoices: ['節奏聲部', 'Rhythm voices'],
  keyChangeTo: ['轉調', 'Change key'], timeSignature: ['拍號', 'Meter'], partialMeasure: ['不完整小節', 'Partial bar'],
  leftMarker: ['左記號', 'Left marker'], rightMarker: ['右記號', 'Right marker'],
  riffLabel: ['簡譜標籤', 'Melody label'], rhythmLabel: ['節奏標籤', 'Rhythm label'],
  chordTimingUnspecified: ['拍位未定', 'Beat positions unspecified'], chordKeyUnspecified: ['調性未定', 'Key unspecified'],
  unmeteredChordLines: ['無小節線和弦', 'Unmetered chords'], repeatStart: ['反覆起點', 'Start repeat'],
  repeatEnd: ['反覆終點', 'End repeat'], ending: ['反覆房', 'Ending'], doubleBar: ['雙小節線', 'Double bar'],
  finalBar: ['終止線', 'Final bar'],
};

function display(value: unknown, zh: boolean): string {
  if (value == null) return zh ? '未設定' : 'Unset';
  if (typeof value === 'boolean') return value ? (zh ? '開' : 'On') : (zh ? '關' : 'Off');
  if (Array.isArray(value)) return value.map(v => display(v, zh)).join(' · ') || (zh ? '空白' : 'Empty');
  if (typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    if ('position' in obj) return String(obj.position) + '. ' + String(obj.title);
    if ('repeats' in obj) return String(obj.label) + ' × ' + String(obj.repeats);
    if ('riff' in obj || 'rhythm' in obj) return [obj.label, obj.riff ?? obj.rhythm].join('　');
    return JSON.stringify(value);
  }
  return String(value) || '—';
}

export function FieldChanges({ before, after, zh }: Pick<BarEdit, 'before' | 'after'> & { zh: boolean }) {
  const keys = Object.keys(after).filter(k => JSON.stringify(after[k]) !== JSON.stringify(before[k]));
  if (!keys.length) return null;
  return <dl className="ai-review-diff">{keys.map(key => <div key={key}>
    <dt>{fields[key]?.[zh ? 0 : 1] ?? key}</dt>
    <dd><span className="sr-only">{zh ? '原本 ' : 'Before '}</span><s>{display(before[key], zh)}</s>
      <span aria-hidden> → </span><span className="sr-only">{zh ? '改為 ' : 'After '}</span>
      <strong className="ai-review-change">{display(after[key], zh)}</strong></dd>
  </div>)}</dl>;
}

export function BarChanges({ details, zh }: { details: BarEdit[]; zh: boolean }) {
  return <>{details.map(edit => <section className="ai-review-edit" key={[edit.section_index, edit.bar_index].join('-')}>
    <h3>{edit.section}　{zh ? '第 ' + (edit.section_index+1) + ' 段 · 第 ' + (edit.bar_index+1) + ' 小節' :
      'Section ' + (edit.section_index+1) + ' · Bar ' + (edit.bar_index+1)}</h3>
    <FieldChanges {...edit} zh={zh} />
  </section>)}</>;
}

function BatchRow({ proposal, index, zh, selected, toggle }: {
  proposal: AiScoreBatch; index: number; zh: boolean; selected: boolean; toggle: () => void;
}) {
  const [opened, setOpened] = useState(false);
  const item = proposal.preview.items[index];
  return <li>
    <label><input autoComplete="off" type="checkbox" name="import-song" value={index} checked={selected} onChange={toggle} />
      <span>{index+1}. {item.title}</span>
    </label>
    {item.duplicates.length > 0 && <p>{zh ? '曲庫已有同名歌曲' : 'Title already in library'}</p>}
    {item.batch_duplicate && <p>{zh ? '此批次有同名歌曲' : 'Repeated title in batch'}</p>}
    <details onToggle={e => { if (e.currentTarget.open) setOpened(true); }}>
      <summary>{zh ? '核對譜面與原稿' : 'Review chart and source'} · {item.title}</summary>
      {opened && <AiScoreReview proposal={{ ...proposal, kind: 'import_score', title: item.title,
        preview: { ...item, library_id: proposal.preview.library_id, library_name: proposal.preview.library_name } }}
        language={zh ? 'zh' : 'en'} editing={false} editable={false} busy={false}
        setEditing={() => {}} onSave={() => {}} />}
    </details>
  </li>;
}

export function BatchCharts({ proposal, selected, onSelect, zh, busy }: {
  proposal: AiScoreBatch; selected: number[]; onSelect: (next: number[]) => void; zh: boolean; busy: boolean;
}) {
  return <fieldset disabled={busy} className="ai-review-batch">
    <legend>{zh ? '選擇要新增的歌曲' : 'Select songs to import'}</legend>
    <p>{zh ? '同名歌曲預設不勾選。勾選後會另存新曲，原譜保持不變。' :
      'Matching titles start unchecked. Selected charts are saved as new songs.'}</p>
    <ul>{proposal.preview.items.map((_, i) => <BatchRow key={i} index={i} proposal={proposal} zh={zh}
      selected={selected.includes(i)} toggle={() => onSelect(selected.includes(i)
        ? selected.filter(n => n !== i) : [...selected, i].sort((a, b) => a - b))} />)}</ul>
    <p role="status">{zh ? '已選 ' + selected.length + ' 首' : selected.length + ' selected'}</p>
  </fieldset>;
}
