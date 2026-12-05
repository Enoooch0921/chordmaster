import { useEffect, useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { Plus } from 'lucide-react';
import type { AppLanguage, ScopedManagerCandidate } from '../types';

type Scope = 'project' | 'setlist';

export interface ScopedManagerAppointmentActions {
  loadManagerCandidates?: (kind: Scope, resourceId: string) => Promise<ScopedManagerCandidate[]>;
  onAppointManager?: (kind: Scope, resourceId: string, userId: string) => Promise<void>;
}

type Props = Required<ScopedManagerAppointmentActions> & { language: AppLanguage; kind: Scope; resourceId: string };
type Phase = 'closed' | 'loading' | 'unavailable' | 'ready' | 'saving';

export default function ScopedManagerAppointment({ language, kind, resourceId, loadManagerCandidates, onAppointManager }: Props) {
  const zh = language === 'zh';
  const scope = kind === 'project' ? (zh ? '專案' : 'project') : (zh ? '歌單' : 'setlist');
  const roleName = zh ? scope + '管理員' : scope + ' manager';
  const [phase, setPhase] = useState<Phase>('closed');
  const [candidates, setCandidates] = useState<ScopedManagerCandidate[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [saveError, setSaveError] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const trigger = useRef<HTMLButtonElement>(null);
  const request = useRef(0);
  const restoreFocus = useRef(false);
  const panelId = useId();
  useEffect(() => () => { request.current++; }, []);
  useLayoutEffect(() => {
    if (phase === 'closed' && restoreFocus.current) {
      restoreFocus.current = false;
      trigger.current?.focus({ preventScroll: true });
    }
  }, [phase]);

  const load = async () => {
    const generation = ++request.current;
    setPhase('loading');
    setSelectedId('');
    setSaveError(false);
    setAnnouncement('');
    try {
      const eligible = await loadManagerCandidates(kind, resourceId);
      if (generation !== request.current) return;
      setCandidates(eligible);
      setPhase('ready');
    } catch {
      if (generation === request.current) setPhase('unavailable');
    }
  };
  const close = () => {
    request.current++;
    restoreFocus.current = true;
    setPhase('closed');
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const selected = candidates.find(person => person.userId === selectedId);
    if (phase !== 'ready' || !selected) return;
    const generation = ++request.current;
    setPhase('saving');
    setSaveError(false);
    try {
      await onAppointManager(kind, resourceId, selected.userId);
      if (generation !== request.current) return;
      setAnnouncement(zh ? '已任命' + selected.name + '為' + roleName + '。' : selected.name + ' is now a ' + roleName + '.');
      close();
    } catch {
      if (generation !== request.current) return;
      setSaveError(true);
      setPhase('ready');
    }
  };
  const open = phase !== 'closed';
  const selected = candidates.some(person => person.userId === selectedId);
  return <div className="pm-appointment">
    <button ref={trigger} type="button" className="pm-appointment-trigger ui-press" aria-expanded={open} aria-controls={panelId}
      disabled={phase === 'saving'} onClick={open ? close : load}>
      <Plus size={15} aria-hidden="true"/>{zh ? '任命' + roleName : 'Appoint a ' + roleName}
    </button>
    <div id={panelId} hidden={!open}>
      {phase === 'loading' && <p role="status">{zh ? '正在載入可任命的成員…' : 'Loading eligible members…'}</p>}
      {phase === 'unavailable' && <><p role="alert">{zh ? '無法載入可任命的成員。' : 'Eligible members could not be loaded.'}</p>
        <button type="button" className="pm-text-button ui-press" onClick={load}>{zh ? '重新載入' : 'Retry'}</button></>}
      {(phase === 'ready' || phase === 'saving') && (candidates.length ? <form onSubmit={submit}>
        <label>{zh ? '選擇成員' : 'Choose a member'}
          <select name="manager" value={selectedId} disabled={phase === 'saving'} onChange={event => {setSelectedId(event.target.value); setSaveError(false);}}>
            <option value="">{zh ? '請選擇成員' : 'Select a member'}</option>
            {candidates.map(person => <option key={person.userId} value={person.userId}>{person.name}</option>)}
          </select>
        </label>
        <p>{kind === 'project'
          ? (zh ? '這位成員將能管理專案內的所有歌單，並任命歌單管理員。' : 'This member will be able to manage all setlists in the project and appoint setlist managers.')
          : (zh ? '這位成員將能管理這份歌單。' : 'This member will be able to manage this setlist.')}</p>
        {saveError && <p role="alert">{zh ? '任命失敗。請重新載入成員後再試。' : 'Appointment failed. Reload the members and try again.'}</p>}
        <div className="pm-appointment-actions">
          {saveError && <button type="button" className="pm-text-button ui-press" onClick={load}>{zh ? '重新載入' : 'Reload'}</button>}
          <button type="button" className="pm-text-button ui-press" onClick={close}>{zh ? '取消' : 'Cancel'}</button>
          <button type="submit" className="pm-appointment-submit ui-press" disabled={!selected || phase === 'saving'}>
            {phase === 'saving' ? (zh ? '任命中…' : 'Appointing…') : (zh ? '確認任命' : 'Confirm appointment')}
          </button>
        </div>
      </form> : <p>{zh ? '目前沒有可任命的成員。' : 'No members are eligible for appointment.'}</p>)}
    </div>
    <div role="status" aria-live="polite">{announcement}</div>
  </div>;
}
