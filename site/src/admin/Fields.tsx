import { useState } from 'react';
import { blank, conform } from '../content-overrides';
import { FIELDS, IMAGES, LONG } from './labels';

type Shapes = Record<string, unknown>;
const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Scales and centre-crops a picture to the size the scene expects, as an embedded WebP. */
async function fitImage(file: File, [w, h]: [number, number]) {
  const img = await createImageBitmap(file);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const k = Math.max(w / img.width, h / img.height);
  const sw = w / k, sh = h / k;
  c.getContext('2d')!.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, w, h);
  return c.toDataURL('image/webp', 0.82);
}

function ImageField({ k, value, onChange }: { k: string; value: string; onChange: (v: string) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="ad-image">
      {value ? <img src={value} alt="" /> : <span className="ad-noimg">нет картинки: будет стандартная</span>}
      <div className="ad-image-ctl">
        <label className="ad-btn">
          {busy ? 'Обрабатываю…' : 'Загрузить…'}
          <input type="file" accept="image/*" hidden onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = '';
            if (!f) return;
            setBusy(true);
            try { onChange(await fitImage(f, IMAGES[k])); } finally { setBusy(false); }
          }} />
        </label>
        {value && <button type="button" className="ad-btn ghost" onClick={() => onChange('')}>Убрать</button>}
        <input className="ad-path" value={value.startsWith('data:') ? '(новая картинка, загрузится при публикации)' : value} readOnly={value.startsWith('data:')} placeholder="/art/…" onChange={(e) => onChange(e.target.value)} />
      </div>
    </div>
  );
}

/** A list of numbers typed as text: parsed when the box loses focus, so half-typed input is left alone. */
function NumberList({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const [text, setText] = useState(value.join(', '));
  return <input value={text} onChange={(e) => setText(e.target.value)} onBlur={() => { const v = text.split(/[\s,;]+/).map(Number).filter((n) => Number.isFinite(n)); onChange(v); setText(v.join(', ')); }} />;
}

const titleOf = (item: Record<string, unknown>, i: number) => String(item.name || item.title || item.company || item.school || item.label || `№ ${i + 1}`);

function ItemList({ path, value, shape, shapes, onChange }: { path: string; value: Record<string, unknown>[]; shape: Record<string, unknown>; shapes: Shapes; onChange: (v: unknown) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const move = (i: number, d: number) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
    setOpen(open === i ? i + d : open);
  };
  return (
    <div className="ad-list">
      {value.map((item, i) => (
        <div key={i} className={`ad-item ${open === i ? 'open' : ''}`}>
          <div className="ad-item-head">
            <button type="button" className="ad-item-title" onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}>{open === i ? '▾' : '▸'} {titleOf(item, i)}</button>
            <button type="button" className="ad-icon" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Выше">↑</button>
            <button type="button" className="ad-icon" disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label="Ниже">↓</button>
            <button type="button" className="ad-icon danger" onClick={() => { if (window.confirm(`Удалить «${titleOf(item, i)}»?`)) { onChange(value.filter((_, j) => j !== i)); setOpen(null); } }} aria-label="Удалить">✕</button>
          </div>
          {open === i && <ObjectFields path={`${path}[]`} value={conform(blank(shape), item, shapes, `${path}[]`)} shapes={shapes} onChange={(v) => onChange(value.map((x, j) => (j === i ? v : x)))} />}
        </div>
      ))}
      <button type="button" className="ad-btn" onClick={() => { const fresh = blank(shape); if ('status' in fresh) fresh.status = 'live'; onChange([...value, fresh]); setOpen(value.length); }}>+ Добавить</button>
    </div>
  );
}

function ObjectFields({ path, value, shapes, onChange }: { path: string; value: Record<string, unknown>; shapes: Shapes; onChange: (v: unknown) => void }) {
  return (
    <div className="ad-fields">
      {Object.entries(value).map(([k, v]) => (
        <Field key={k} k={k} path={path ? `${path}.${k}` : k} value={v} shapes={shapes} onChange={(nv) => onChange({ ...value, [k]: nv })} />
      ))}
    </div>
  );
}

/** One editable value, drawn according to what it is: text, number, switch, picture, list or group. */
export function Field({ k, path, value, shapes, onChange, bare }: { k: string; path: string; value: unknown; shapes: Shapes; onChange: (v: unknown) => void; bare?: boolean }) {
  const label = FIELDS[k] ?? k;
  let control: React.ReactNode;
  let wide = false;
  if (Array.isArray(value)) {
    const shape = shapes[path];
    wide = true;
    if (isObject(shape)) control = <ItemList path={path} value={value as Record<string, unknown>[]} shape={shape} shapes={shapes} onChange={onChange} />;
    else if (typeof shape === 'number') control = <NumberList value={value as number[]} onChange={onChange} />;
    else control = <><textarea rows={Math.max(3, value.length + 1)} value={(value as string[]).join('\n')} onChange={(e) => onChange(e.target.value.split('\n'))} /><small>по одному на строку</small></>;
  } else if (isObject(value)) {
    wide = true;
    control = <ObjectFields path={path} value={value} shapes={shapes} onChange={onChange} />;
  } else if (typeof value === 'boolean') {
    return <label className="ad-field ad-check"><input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /> {label}</label>;
  } else if (typeof value === 'number') {
    control = <input type="number" value={Number.isFinite(value) ? value : 0} onChange={(e) => onChange(Number(e.target.value) || 0)} />;
  } else {
    const s = String(value ?? '');
    if (k in IMAGES) { wide = true; control = <ImageField k={k} value={s} onChange={onChange} />; }
    else if (k === 'status') control = <select value={s} onChange={(e) => onChange(e.target.value)}><option value="live">live: работает</option><option value="demo">demo: по приглашениям</option><option value="idea">idea: в разработке</option></select>;
    else if (LONG.has(k) || s.length > 64 || s.includes('\n')) { wide = true; control = <textarea rows={Math.min(8, Math.max(2, Math.ceil(s.length / 70) + s.split('\n').length - 1))} value={s} onChange={(e) => onChange(e.target.value)} />; }
    else control = <input value={s} onChange={(e) => onChange(e.target.value)} />;
  }
  if (bare) return <>{control}</>;
  return <div className={`ad-field ${wide ? 'wide' : ''}`}><span className="ad-label">{label}</span>{control}</div>;
}
