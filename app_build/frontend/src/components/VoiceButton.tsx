import { useRef, useState } from 'react';

interface Rec {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
  onend: () => void; onerror: () => void; start: () => void; stop: () => void;
}
type Ctor = new () => Rec;
const LANGS: [string, string][] = [['en-IN', 'English'], ['hi-IN', 'Hindi'], ['mr-IN', 'Marathi'], ['gu-IN', 'Gujarati'], ['ta-IN', 'Tamil'], ['te-IN', 'Telugu'], ['bn-IN', 'Bengali']];

/** Browser speech-to-text (Web Speech API; Chrome/Edge send audio to the browser vendor). Agent reviews the text before saving. */
export function VoiceButton({ onText }: { onText: (t: string) => void }) {
  const [lang, setLang] = useState('en-IN'), [on, setOn] = useState(false);
  const rec = useRef<Rec | null>(null);
  const w = window as unknown as { SpeechRecognition?: Ctor; webkitSpeechRecognition?: Ctor };
  const C = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  if (!C) return <span className="mut">Voice input needs Chrome or Edge.</span>;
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
    <span className="inline-flex items-center gap-1">
      <select className="inp" value={lang} onChange={(e) => setLang(e.target.value)} disabled={on}>{LANGS.map(([c, n]) => <option key={c} value={c}>{n}</option>)}</select>
      <button type="button" className="btn ghost" onClick={toggle}>{on ? '■ Stop' : '🎤 Dictate'}</button>
    </span>
  );
}
