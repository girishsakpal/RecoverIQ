import { useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';

interface Rec {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void; onerror: () => void; start: () => void; stop: () => void;
}
type Ctor = new () => Rec;
const LANGS: [string, string][] = [['en-IN', 'English'], ['hi-IN', 'Hindi'], ['mr-IN', 'Marathi'], ['gu-IN', 'Gujarati'], ['ta-IN', 'Tamil'], ['te-IN', 'Telugu'], ['bn-IN', 'Bengali']];

/** Browser speech-to-text (Web Speech API). Agent reviews and confirms the transcribed text before saving. */
export function VoiceButton({ onText }: { onText: (t: string) => void }) {
  const [lang, setLang] = useState('en-IN'), [on, setOn] = useState(false);
  const rec = useRef<Rec | null>(null);
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!C) return <span className="mut">Voice dictation requires Chrome or Edge.</span>;
  const toggle = () => {
    if (on) { rec.current?.stop(); return; }
    const r = new C(); let buf = '';
    r.lang = lang; r.interimResults = false; r.continuous = true;
    r.onresult = (e) => { buf = Array.from(e.results).map((x) => x[0].transcript).join(' '); };
    r.onend = () => { setOn(false); if (buf.trim()) onText(buf.trim()); };
    r.onerror = () => setOn(false);
    rec.current = r; r.start(); setOn(true);
  };
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <select aria-label="Dictation language" className="inp" value={lang} onChange={(e) => setLang(e.target.value)} disabled={on}>
        {LANGS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
      </select>
      <button type="button" className="btn ghost inline-flex items-center gap-1.5" onClick={toggle}>
        {on ? <><Square size={14} aria-hidden="true" /> Stop dictation</> : <><Mic size={14} aria-hidden="true" /> Dictate</>}
      </button>
    </span>
  );
}
