import { useEffect, useRef, useState } from 'react';
import { EDITABLE, MAX_PRODUCTS, slug } from '../content';
import { clearDraft, conform, knownShapes, onlyWords, ownWords, readDraft, writeDraft, type Bundle, type Words } from '../content-overrides';
import { lang, speak, type Lang } from '../lang';
import { CONFIG } from './config';
import { GitHubError, publish, readPublished, verifyWrite } from './github';
import { createVault, forgetVault, hasVault, openVault, session } from './vault';
import { Field, Lacking, type Desk } from './Fields';
import { HINTS, SECTIONS } from './labels';
import { before, kept, lacking, lacks, reworded, says, texts, type Origin } from './russian';
import './admin.css';

type Data = Record<string, unknown>;
type Note = { kind: 'info' | 'ok' | 'error'; text: string; link?: string };

const KEYS = Object.keys(EDITABLE) as (keyof typeof EDITABLE)[];
const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new';

/** Fits any content to what the site understands; a section it lacks keeps what the site shows now. */
function fit(src: Data | null | undefined): Data {
  const shapes = knownShapes();
  return Object.fromEntries(KEYS.map((k) => [k, conform(EDITABLE[k] as unknown, src?.[k] ?? EDITABLE[k], shapes, k)]));
}

const isBlank = (v: unknown): boolean =>
  v === '' || v === 0 || v === false || v == null || (Array.isArray(v) ? v.every(isBlank) : typeof v === 'object' && Object.values(v).every(isBlank));

/** Drops what a list picks up while it is being edited: empty lines, and items added but never filled in. */
function clean(v: unknown): unknown {
  if (Array.isArray(v)) return v.filter((x) => typeof x === 'number' || !isBlank(typeof x === 'string' ? x.trim() : x)).map(clean);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)]));
  return v;
}

function problems(data: Data): string[] {
  const out: string[] = [];
  const products = data.products as { id: string; name: string }[];
  if (!products.length) out.push('В меню должен остаться хотя бы один проект.');
  if (products.length > MAX_PRODUCTS) out.push(`В киоске помещается не больше ${MAX_PRODUCTS} проектов, сейчас их ${products.length}.`);
  const seen = new Set<string>();
  products.forEach((p, i) => {
    if (!p.name.trim()) { out.push(`Проект № ${i + 1}: нет названия.`); return; }
    const id = slug(p.id || p.name);
    if (!id) out.push(`Проект «${p.name}»: в ID нужны латинские буквы или цифры.`);
    else if (seen.has(id)) out.push(`Проект «${p.name}»: ID «${id}» уже занят другим проектом.`);
    seen.add(id);
  });
  return out;
}

function explain(e: unknown) {
  if (e instanceof GitHubError) {
    if (e.status === 401) return 'GitHub больше не принимает токен: он истёк или отозван. Нажмите «Забыть устройство» и введите новый.';
    if (e.status === 403 || e.status === 404) return `У токена нет права записи в ${CONFIG.repo}, или ветки «${CONFIG.branch}» там нет.`;
    if (e.status === 409 || e.status === 422) return 'Ветка изменилась, пока шла публикация. Попробуйте ещё раз.';
    return `GitHub ответил ошибкой ${e.status}: ${e.message}`;
  }
  return 'Не удалось связаться с GitHub. Проверьте интернет и попробуйте ещё раз.';
}

/** Asks before unsaved work is lost with the page. */
const warn = (e: BeforeUnloadEvent) => e.preventDefault();

/** Leaves the page showing the site, not the console, after a reload, in the language that was being edited. */
function reloadToSite(next: Lang = lang) {
  window.removeEventListener('beforeunload', warn); // what is to be kept has been kept
  if (window.location.hash === '#operator') window.history.replaceState(null, '', window.location.pathname + window.location.search);
  if (next === lang) window.location.reload(); else speak(next);
}

function Gate({ onUnlock }: { onUnlock: (token: string) => void }) {
  const [mode, setMode] = useState<'login' | 'setup'>(hasVault() ? 'login' : 'setup');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [token, setToken] = useState('');

  const login = async () => {
    setBusy(true); setError('');
    const t = await openVault(password);
    setBusy(false);
    if (!t) { setError('Неверный пароль.'); setPassword(''); return; }
    session.set(t);
    onUnlock(t);
  };

  const setup = async () => {
    const t = token.trim();
    if (!t) return setError('Вставьте токен GitHub.');
    if (password.length < 8) return setError('Пароль: не короче 8 символов.');
    if (password !== repeat) return setError('Пароли не совпадают.');
    setBusy(true); setError('');
    const verdict = await verifyWrite(t);
    if (verdict !== 'ok') {
      setBusy(false);
      return setError({
        'bad-token': 'GitHub не принял токен. Проверьте, что он скопирован целиком и не истёк.',
        'no-access': `У токена нет права записи в ${CONFIG.repo}. Нужен доступ к этому репозиторию и разрешение Contents: Read and write.`,
        offline: 'Не удалось связаться с GitHub. Проверьте интернет и попробуйте ещё раз.',
      }[verdict]);
    }
    await createVault(password, t);
    session.set(t);
    onUnlock(t);
  };

  return (
    <form className="ad-gate" onSubmit={(e) => { e.preventDefault(); if (!busy) void (mode === 'login' ? login() : setup()); }}>
      <p className="ad-term">operator@datalab:~$ sudo console</p>
      {mode === 'login' ? (
        <>
          <label className="ad-field wide"><span className="ad-label">Пароль</span>
            <input type="password" autoFocus autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && <p className="ad-note error" role="alert">{error}</p>}
          <div className="ad-row">
            <button className="ad-btn primary" disabled={busy || !password}>{busy ? 'Проверяю…' : 'Войти'}</button>
            <button type="button" className="ad-btn ghost" onClick={() => { if (window.confirm('Стереть сохранённый токен с этого устройства? Понадобится ввести токен заново.')) { forgetVault(); setMode('setup'); setError(''); setPassword(''); } }}>Забыл пароль</button>
          </div>
        </>
      ) : (
        <>
          <p className="ad-help">Первый вход на этом устройстве. Консоль публикует правки от вашего имени, поэтому ей нужен токен GitHub с правом записи в <b>{CONFIG.repo}</b>. Токен шифруется вашим паролем и хранится только в этом браузере.</p>
          <ol className="ad-help">
            <li>Откройте <a href={TOKEN_URL} target="_blank" rel="noreferrer">создание fine-grained токена ↗</a>.</li>
            <li>Repository access: Only select repositories → <b>{CONFIG.repo}</b>.</li>
            <li>Permissions → Repository → Contents: <b>Read and write</b>.</li>
          </ol>
          <label className="ad-field wide"><span className="ad-label">Токен GitHub</span>
            <input type="password" autoComplete="off" spellCheck={false} value={token} onChange={(e) => setToken(e.target.value)} placeholder="github_pat_…" />
          </label>
          <label className="ad-field wide"><span className="ad-label">Придумайте пароль (от 8 символов)</span>
            <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          <label className="ad-field wide"><span className="ad-label">Пароль ещё раз</span>
            <input type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
          </label>
          {error && <p className="ad-note error" role="alert">{error}</p>}
          <div className="ad-row"><button className="ad-btn primary" disabled={busy}>{busy ? 'Проверяю токен…' : 'Проверить и сохранить'}</button></div>
        </>
      )}
    </form>
  );
}

function Editor({ token, onLock, onForget, dirty, setDirty }: { token: string; onLock: () => void; onForget: () => void; dirty: boolean; setDirty: (d: boolean) => void }) {
  const [draft] = useState(readDraft);
  const [data, setData] = useState<Data | null>(() => (draft ? fit(draft.data) : null));
  // the Russian that has been written here, by its English; and for an English text changed here, the one it was made from
  const [own, setOwn] = useState<Words>(() => draft?.ru ?? ownWords());
  const [origin, setOrigin] = useState<Origin>({});
  const [tongue, setTongue] = useState<Lang>(lang);
  const [base, setBase] = useState(draft ? (draft.published ? 'Открыта опубликованная версия: хостинг её ещё собирает.' : 'Открыт черновик из этого браузера.') : '');
  const [section, setSection] = useState<string>(KEYS[0]);
  const [note, setNote] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (draft) return;
    let live = true;
    readPublished(token).then(
      (b) => { if (!live) return; setData(fit(b?.data)); setOwn(b?.ru ?? {}); setBase(b && Object.keys(b.data).length ? 'Открыта версия из репозитория.' : 'Правок ещё не было: открыты исходные данные сайта.'); },
      (e) => { if (!live) return; setData(fit(null)); setBase('Репозиторий прочитать не удалось: открыто то, что сайт показывает сейчас.'); if (e instanceof GitHubError && e.status === 401) setNote({ kind: 'error', text: explain(e) }); },
    );
    return () => { live = false; };
  }, [draft, token]);

  if (!data) return <p className="ad-loading">Читаю репозиторий…</p>;

  const without = lacking(own, data, origin);
  const desk: Desk = {
    shapes: knownShapes(),
    onReword: (from, to) => setOrigin((o) => ({ ...o, [to]: o[from] ?? from })),
    russian: tongue === 'en' ? undefined : {
      typed: (en) => own[en] ?? says(own, en) ?? '',
      fallback: (en) => says({}, en) ?? '',
      before: (en) => before(own, en, origin),
      lacks: (en) => lacks(own, en, origin),
      lacking: (content) => lacking(own, content, origin),
      onChange: (en, ru) => { setOwn((o) => reworded(o, en, ru)); setDirty(true); },
    },
  };

  const check = () => {
    const errs = problems(data);
    if (errs.length) setNote({ kind: 'error', text: errs.join(' ') });
    return !errs.length;
  };

  const preview = () => {
    if (!check()) return;
    try { writeDraft({ rev: Date.now(), data: clean(data) as Data, ru: kept(own) }); }
    catch { return setNote({ kind: 'error', text: 'Черновик не поместился в память браузера: слишком много новых картинок. Опубликуйте правки или уберите часть картинок.' }); }
    reloadToSite(tongue);
  };

  /** The content as visitors get it. */
  const pack = (): Bundle => { const said = clean(data) as Data; return { rev: Date.now(), data: said, ru: kept(own, texts(said)) }; };

  const doPublish = async () => {
    if (!check()) return;
    if (!window.confirm(`Опубликовать правки в ${CONFIG.repo}, ветка «${CONFIG.branch}»?${without ? ` Фраз без русского перевода: ${without}, в русской версии сайта они останутся на английском.` : ''}`)) return;
    setBusy(true);
    const bundle = pack();
    try {
      const done = await publish(token, bundle, (text) => setNote({ kind: 'info', text }));
      // until the hosting has rebuilt, this browser keeps showing what was just published
      try { writeDraft({ ...bundle, published: true }); } catch { /* storage full: the site catches up after the rebuild */ }
      setDirty(false);
      setBase('Открыта опубликованная версия: хостинг её ещё собирает.');
      setNote({ kind: 'ok', text: 'Опубликовано. Посетители увидят правки, когда хостинг пересоберёт сайт.', link: done.url });
    } catch (e) {
      setNote({ kind: 'error', text: explain(e) });
    } finally {
      setBusy(false);
    }
  };

  const exportJson = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(pack(), null, 2)], { type: 'application/json' }));
    a.download = 'content.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importJson = async (file: File) => {
    try {
      const j = JSON.parse(await file.text()) as { data?: Data; ru?: unknown };
      if (!j || typeof j !== 'object' || !j.data || typeof j.data !== 'object') throw new Error('shape');
      setData(fit(j.data)); if (j.ru) setOwn(onlyWords(j.ru)); setDirty(true);
      setNote({ kind: 'info', text: 'Файл загружен в редактор. Проверьте и сохраните.' });
    } catch {
      setNote({ kind: 'error', text: 'Это не файл content.json из этой консоли.' });
    }
  };

  return (
    <>
      <nav className="ad-nav" aria-label="Разделы">
        {KEYS.map((k) => <button key={k} type="button" className={k === section ? 'on' : ''} aria-current={k === section} onClick={() => setSection(k)}>{SECTIONS[k] ?? k}<Lacking n={desk.russian?.lacking(data[k])} /></button>)}
      </nav>
      <main className="ad-main">
        <div className="ad-top">
          <h2>{SECTIONS[section] ?? section}</h2>
          <div className="ad-tongue" role="group" aria-label="Язык текстов">
            {([['en', 'English'], ['ru', 'Русский']] as const).map(([l, name]) => <button key={l} type="button" className={l === tongue ? 'on' : ''} aria-pressed={l === tongue} onClick={() => setTongue(l)}>{name}</button>)}
          </div>
        </div>
        {desk.russian
          ? <p className="ad-help">Русский текст стоит под своим английским. Числа, картинки, ссылки и порядок у обоих языков общие, их меняют в английской версии.</p>
          : HINTS[section] && <p className="ad-help">{HINTS[section]}</p>}
        <Field key={section} k={section} path={section} value={data[section]} desk={desk} bare onChange={(v) => { setData({ ...data, [section]: v }); setDirty(true); }} />
      </main>
      <footer className="ad-foot">
        <p className={`ad-note ${note?.kind ?? 'info'}`} role="status">
          {note ? <>{note.text} {note.link && <a href={note.link} target="_blank" rel="noreferrer">Коммит ↗</a>}</> : <>{base}{dirty && ' Есть несохранённые правки.'}{without > 0 && ` Фраз без русского перевода: ${without}.`}</>}
        </p>
        <div className="ad-row">
          <button type="button" className="ad-btn" disabled={busy} onClick={preview} title="Сохраняет черновик в этом браузере и показывает сайт с правками. Посетители его не видят.">Сохранить и посмотреть</button>
          <button type="button" className="ad-btn primary" disabled={busy} onClick={() => void doPublish()}>{busy ? 'Публикую…' : 'Опубликовать'}</button>
          <span className="ad-gap" />
          {draft && <button type="button" className="ad-btn ghost" disabled={busy} onClick={() => { if (window.confirm('Убрать черновик из этого браузера и вернуться к тому, что видят посетители?')) { clearDraft(); reloadToSite(); } }}>Сбросить черновик</button>}
          <button type="button" className="ad-btn ghost" onClick={exportJson}>Экспорт</button>
          <label className="ad-btn ghost">Импорт<input type="file" accept="application/json,.json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importJson(f); }} /></label>
          <button type="button" className="ad-btn ghost" onClick={onLock}>Заблокировать</button>
          <button type="button" className="ad-btn ghost danger" onClick={onForget}>Забыть устройство</button>
        </div>
      </footer>
    </>
  );
}

/** The operator console: a password gate, then a form over everything in `content.ts`. */
export default function Admin({ onClose }: { onClose: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [token, setToken] = useState(session.get);
  const [dirty, setDirty] = useState(false);

  // the scene and the easter eggs listen for keys on the window: typing here is not for them
  useEffect(() => {
    const el = root.current!;
    const stop = (e: Event) => e.stopPropagation();
    const types = ['keydown', 'keyup', 'keypress', 'wheel', 'pointerdown', 'pointermove'] as const;
    types.forEach((t) => el.addEventListener(t, stop));
    return () => types.forEach((t) => el.removeEventListener(t, stop));
  }, []);

  useEffect(() => {
    if (!dirty) return;
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const leave = (then: () => void) => { if (!dirty || window.confirm('Есть несохранённые правки. Закрыть без сохранения?')) { setDirty(false); then(); } };

  return (
    <div className="ad" ref={root} role="dialog" aria-modal="true" aria-label="Operator console">
      <header className="ad-head">
        <span className="ad-dot" />
        <span className="ad-title">OPERATOR CONSOLE</span>
        <span className="ad-target">{CONFIG.repo} @ {CONFIG.branch}</span>
        <button type="button" className="ad-btn ghost" onClick={() => leave(onClose)}>Закрыть ✕</button>
      </header>
      {token
        ? <Editor token={token} dirty={dirty} setDirty={setDirty}
            onLock={() => leave(() => { session.clear(); setToken(null); })}
            onForget={() => { if (window.confirm('Стереть токен с этого устройства? Опубликованное останется на месте, но для входа понадобится новый токен.')) { forgetVault(); setDirty(false); setToken(null); } }} />
        : <Gate onUnlock={setToken} />}
      <div className="ad-scan" aria-hidden />
    </div>
  );
}
