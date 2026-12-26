"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import Icon from "./Icon";
import { CATEGORIES, COUNTRIES } from "@/lib/constants";
import { ago } from "@/lib/format";

const call = async (url, opt) => {
  const r = await fetch(url, opt);
  let d = {};
  try {
    d = await r.json();
  } catch {}
  return { ok: r.ok, d };
};
const send = (method, url, body) =>
  call(url, { method, headers: { "Content-Type": "application/json" }, body: body ? JSON.stringify(body) : undefined });

export function Modal({ open, onClose, title, children, wide }) {
  const ref = useRef(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={titleId} className={"modal" + (wide ? " wide" : "")} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="modal-in">
        <header className="modal-h">
          <h2 id={titleId}>{title}</h2>
          <button className="btn" onClick={onClose}><Icon name="x" size={16} /> Kapat</button>
        </header>
        {open ? children : null}
      </div>
    </dialog>
  );
}

// ---------------- Kaynaklar ----------------
function Presets({ have, onDone, onAdded, topics }) {
  const [list, setList] = useState([]);
  const [sel, setSel] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    call("/api/presets").then((r) => setList(Array.isArray(r.d) ? r.d : []));
  }, []);
  const groups = CATEGORIES.map((c) => ({ ...c, items: list.filter((p) => p.category === c.id) }));
  const toggleGroup = (items, on) => {
    const next = { ...sel };
    items.filter((p) => !have.has(p.url)).forEach((p) => (next[p.url] = on));
    setSel(next);
  };
  const chosen = list.filter((p) => sel[p.url] && !have.has(p.url));
  const add = async () => {
    setBusy(true);
    for (const p of chosen) await send("POST", "/api/sources", p);
    setBusy(false);
    onAdded(chosen.length);
    onDone();
  };
  const tn = (id) => topics.find((t) => t.id === id)?.label;
  return (
    <div>
      <p className="muted">İstediklerini işaretle. Çalışmayan bir adres olursa kaynak listesinde hatayı görürsün, silersin.</p>
      {groups.map((g) => (
        <fieldset key={g.id} className="pre-group">
          <legend>
            {g.label}
            <button className="link" onClick={() => toggleGroup(g.items, !g.items.every((p) => have.has(p.url) || sel[p.url]))}>
              hepsini seç / bırak
            </button>
          </legend>
          {g.items.map((p) => (
            <label key={p.url} className="pre-row">
              <input type="checkbox" disabled={have.has(p.url)} checked={have.has(p.url) || Boolean(sel[p.url])}
                onChange={(e) => setSel({ ...sel, [p.url]: e.target.checked })} />
              <span>{p.name}</span>
              {p.topic ? <em>{tn(p.topic)}</em> : null}
              {have.has(p.url) ? <em className="ok">ekli</em> : null}
            </label>
          ))}
        </fieldset>
      ))}
      <div className="row-end">
        <button className="btn" onClick={onDone}>Geri</button>
        <button className="btn primary" disabled={!chosen.length || busy} onClick={add}>
          {busy ? "Ekleniyor…" : `Seçilen ${chosen.length} kaynağı ekle`}
        </button>
      </div>
    </div>
  );
}

function SourcesBody({ onAdded, topics, onManageTopics }) {
  const [view, setView] = useState("list");
  const [rows, setRows] = useState([]);
  const [err, setErr] = useState("");
  const [form, setForm] = useState({ name: "", url: "", category: "ulusal", country: "TR", topic: "" });
  const load = useCallback(async () => {
    const r = await call("/api/sources");
    if (Array.isArray(r.d)) setRows(r.d);
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    const r = await send("POST", "/api/sources", form);
    setErr(r.d.error || "");
    if (r.ok) {
      setForm({ ...form, name: "", url: "" });
      await load();
      onAdded(1);
    }
  };
  const patch = async (row, body) => {
    const r = await send("PATCH", "/api/sources/" + row.id, { ...body, version: row.version });
    if (r.d?.conflict || r.status === 409) setErr(r.d.error || "Kayıt başka bir oturumda değiştirildi. Güncel liste yüklendi.");
    else if (!r.ok) setErr(r.d.error || "Kaynak güncellenemedi.");
    else setErr("");
    await load();
  };
  const del = async (r) => {
    if (!confirm(`“${r.name}” silinsin mi? Haberleri de silinir.`)) return;
    await call("/api/sources/" + r.id, { method: "DELETE" });
    load();
  };

  if (view === "presets")
    return <Presets topics={topics} have={new Set(rows.map((r) => r.url))} onDone={() => { setView("list"); load(); }} onAdded={onAdded} />;

  return (
    <div>
      <form className="src-form" onSubmit={submit}>
        <label className="f-wide">
          <span>RSS adresi veya X hesabı</span>
          <input required value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })}
            placeholder="https://site.com/rss   veya   @saglikbakanligi" />
        </label>
        <label>
          <span>Ad (isteğe bağlı)</span>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Kaynak adı" />
        </label>
        <label>
          <span>Kategori</span>
          <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
            {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
        <label>
          <span>Ülke</span>
          <select value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })}>
            {COUNTRIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select>
        </label>
        <label>
          <span>Konu</span>
          <select value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })}>
            <option value="">Otomatik algıla</option>
            {topics.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </select>
        </label>
        <div className="f-btns">
          <button className="btn primary" type="submit"><Icon name="plus" size={16} /> Ekle</button>
          <button className="btn" type="button" onClick={() => setView("presets")}><Icon name="rss" size={16} /> Hazır kaynaklar</button>
          <button className="btn" type="button" onClick={onManageTopics}><Icon name="plus" size={16} /> Konu ekle / düzenle</button>
        </div>
      </form>
      {err ? <p className="err" role="alert">{err}</p> : null}
      <p className="muted small">
        Konuyu sabitlersen o kaynağın tüm haberleri o konuya girer (ör. bir spor feedi → Spor). Kendi konunu «Konu ekle» ile oluşturup buradan seçebilirsin. Ülke, Ulusal sekmesindeki ülke sekmelerini belirler. «Otomatik» seçersen başlığa ve feedin kendi etiketlerine bakılır.
      </p>

      <ul className="src-list">
        {rows.length === 0 && <li className="muted">Henüz kaynak yok. «Hazır kaynaklar» ile başlayabilirsin.</li>}
        {rows.map((r) => (
          <li key={r.id}>
            <div className="src-main">
              <strong>{r.name}</strong> <span className="tag">{r.kind === "x" ? "X" : "RSS"}</span>
              <div className="src-url">{r.kind === "x" ? "@" + r.url.slice(2) : r.url}</div>
              {r.last_error ? (
                <div className="err small"><Icon name="warn" size={13} /> {r.last_error}</div>
              ) : (
                <div className="muted small">{r.last_ok ? `Son çekme ${ago(r.last_ok)} · ${r.n} haber` : "Henüz çekilmedi"}</div>
              )}
            </div>
            <div className="src-ctl">
              <select aria-label="Kategori" value={r.category} onChange={(e) => patch(r, { category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
              <select aria-label="Ülke" value={r.country || "TR"} onChange={(e) => patch(r, { country: e.target.value })}>
                {COUNTRIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
              <select aria-label="Konu" value={r.topic || ""} onChange={(e) => patch(r, { topic: e.target.value })}>
                <option value="">Otomatik</option>
                {topics.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
              <button className="btn icon" onClick={() => del(r)} aria-label={r.name + " kaynağını sil"}><Icon name="trash" size={16} /></button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SourcesDialog({ open, onClose, onAdded, topics, onManageTopics }) {
  return (
    <Modal open={open} onClose={onClose} title="Kaynaklar" wide>
      <SourcesBody onAdded={onAdded} topics={topics} onManageTopics={onManageTopics} />
    </Modal>
  );
}

// ---------------- Uyarılar ----------------
function AlertsBody({ onChanged }) {
  const [rows, setRows] = useState([]);
  const [kw, setKw] = useState("");
  const [err, setErr] = useState("");
  const [perm, setPerm] = useState("default");
  const load = useCallback(async () => {
    const r = await call("/api/alerts");
    if (Array.isArray(r.d)) setRows(r.d);
  }, []);
  useEffect(() => {
    load();
    setPerm(typeof Notification === "undefined" ? "unsupported" : Notification.permission);
  }, [load]);
  const add = async (e) => {
    e.preventDefault();
    const r = await send("POST", "/api/alerts", { keyword: kw });
    setErr(r.d.error || "");
    if (r.ok) {
      setKw("");
      load();
      onChanged();
    }
  };
  return (
    <div>
      <p className="muted">
        Bu kelimeleri içeren yeni bir haber gelince kart kırmızı işaretlenir. Büyük/küçük harf ve Türkçe karakter farkı önemli değil (Şişli = sisli).
      </p>
      <form className="inline-form" onSubmit={add}>
        <input value={kw} onChange={(e) => setKw(e.target.value)} placeholder="ör. deprem, zam, seçim" aria-label="Uyarı kelimesi" />
        <button className="btn primary" type="submit"><Icon name="plus" size={16} /> Ekle</button>
      </form>
      {err ? <p className="err" role="alert">{err}</p> : null}
      <ul className="src-list">
        {rows.length === 0 && <li className="muted">Henüz uyarı kelimesi yok.</li>}
        {rows.map((r) => (
          <li key={r.id}>
            <strong>{r.keyword}</strong>
            <button className="btn icon" aria-label={r.keyword + " uyarısını sil"}
              onClick={async () => { await call("/api/alerts/" + r.id, { method: "DELETE" }); load(); onChanged(); }}>
              <Icon name="trash" size={16} />
            </button>
          </li>
        ))}
      </ul>
      <div className="notif">
        <strong>Tarayıcı bildirimi:</strong>{" "}
        {perm === "granted" && "açık"}
        {perm === "denied" && "engelli (tarayıcının site ayarlarından izin ver)"}
        {perm === "unsupported" && "bu tarayıcıda desteklenmiyor"}
        {perm === "default" && (
          <button className="btn" onClick={async () => setPerm(await Notification.requestPermission())}>
            <Icon name="bell" size={16} /> Bildirimleri aç
          </button>
        )}
        <p className="muted small">Bildirim, panel sekmesi açıkken (arka planda olabilir) gelir. Sayfa kapalıyken de istersen README’deki Telegram adımına bak.</p>
      </div>
    </div>
  );
}

export function AlertsDialog({ open, onClose, onChanged }) {
  return (
    <Modal open={open} onClose={onClose} title="Anahtar kelime uyarıları">
      <AlertsBody onChanged={onChanged} />
    </Modal>
  );
}

// ---------------- Kaynak seçici + favoriler ----------------
function PickerBody({ prefs, savePrefs }) {
  const [rows, setRows] = useState(null);
  const [filter, setFilter] = useState("");
  useEffect(() => {
    call("/api/sources").then((r) => setRows(Array.isArray(r.d) ? r.d : []));
  }, []);
  const sel = new Set(prefs.sources);
  const fav = new Set(prefs.favSources);
  const cn = (id) => COUNTRIES.find((c) => c.id === id)?.label || id;
  const list = (rows || [])
    .filter((r) => !filter || (r.name + " " + cn(r.country)).toLowerCase().includes(filter.toLowerCase()))
    .sort((a, b) => (fav.has(b.id) - fav.has(a.id)) || a.category.localeCompare(b.category) || a.name.localeCompare(b.name, "tr"));
  const setSel = (ids) => savePrefs({ sources: [...ids] });
  const toggle = (id) => {
    const n = new Set(sel);
    n.has(id) ? n.delete(id) : n.add(id);
    setSel(n);
  };
  const toggleFav = (id) => {
    const n = new Set(fav);
    n.has(id) ? n.delete(id) : n.add(id);
    savePrefs({ favSources: [...n] });
  };
  if (!rows) return <p className="muted">Yükleniyor…</p>;
  return (
    <div>
      <p className="muted">
        İşaretlediğin kaynakların haberleri görünür. Hiçbiri işaretli değilse <b>tüm kaynakların</b> haberleri görünür.
        ★ ile favorilediğin kaynakların haberleri ana listede yıldızla öne çıkar.
      </p>
      <div className="picker-bar">
        <input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Kaynak veya ülke ara" aria-label="Kaynak ara" />
        <button className="btn" onClick={() => setSel(rows.map((r) => r.id))}>Hepsini seç</button>
        <button className="btn" onClick={() => setSel(rows.filter((r) => fav.has(r.id)).map((r) => r.id))} disabled={!fav.size}>Favorileri seç</button>
        <button className="btn" onClick={() => setSel([])} disabled={!sel.size}>Seçimi temizle</button>
      </div>
      <ul className="picker-list">
        {list.length === 0 && <li className="muted">Kaynak bulunamadı.</li>}
        {list.map((r) => (
          <li key={r.id}>
            <label className="pick-row">
              <input type="checkbox" checked={sel.has(r.id)} onChange={() => toggle(r.id)} />
              <span className="pick-name">{r.name}</span>
              {r.kind === "x" ? <span className="tag">X</span> : null}
              <span className="tag">{cn(r.country)}</span>
              <span className="tag">{CATEGORIES.find((c) => c.id === r.category)?.label}</span>
              <span className="muted small">{r.n} haber</span>
            </label>
            <button className="link" onClick={() => setSel([r.id])}>sadece bu</button>
            <button className={"fav-btn" + (fav.has(r.id) ? " on" : "")} aria-pressed={fav.has(r.id)}
              aria-label={r.name + (fav.has(r.id) ? " favoriden çıkar" : " favorile")} onClick={() => toggleFav(r.id)}>
              <Icon name="star" size={18} fill={fav.has(r.id) ? "currentColor" : "none"} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SourcePicker({ open, onClose, prefs, savePrefs }) {
  return (
    <Modal open={open} onClose={onClose} title="Hangi kaynakların haberleri görünsün?" wide>
      <PickerBody prefs={prefs} savePrefs={savePrefs} />
    </Modal>
  );
}

// ---------------- Kendi konuların ----------------
function TopicsBody({ topics, onChanged }) {
  const [label, setLabel] = useState("");
  const [kw, setKw] = useState("");
  const [err, setErr] = useState("");
  const add = async (e) => {
    e.preventDefault();
    const r = await send("POST", "/api/topics", { label, keywords: kw });
    setErr(r.d.error || "");
    if (r.ok) {
      setLabel("");
      setKw("");
      onChanged();
    }
  };
  const custom = topics.filter((t) => t.custom);
  return (
    <div>
      <p className="muted">
        Kendi konunu oluştur. Oluşturduğun konu üstteki konu düğmelerinde görünür ve Kaynaklar'da bir kaynağa sabitlenebilir.
        İstersen anahtar kelime de yaz: başlığında ya da özetinde bu kelimeler geçen yeni haberler otomatik bu konuya girer.
      </p>
      <form className="src-form topic-form" onSubmit={add}>
        <label><span>Konu adı</span><input required value={label} onChange={(e) => setLabel(e.target.value)} maxLength={30} placeholder="ör. Deprem, Seçim 2028" /></label>
        <label className="f-wide2"><span>Anahtar kelimeler (isteğe bağlı, virgülle)</span><input value={kw} onChange={(e) => setKw(e.target.value)} placeholder="ör. deprem, artçı, AFAD" /></label>
        <div className="f-btns"><button className="btn primary" type="submit"><Icon name="plus" size={16} /> Konu ekle</button></div>
      </form>
      {err ? <p className="err" role="alert">{err}</p> : null}
      <ul className="src-list">
        {custom.length === 0 && <li className="muted">Henüz kendi eklediğin konu yok.</li>}
        {custom.map((t) => (
          <li key={t.id}>
            <div className="src-main">
              <strong>{t.label}</strong>
              <div className="muted small">{t.keywords ? "Anahtar kelimeler: " + t.keywords : "Anahtar kelime yok (kaynağa sabitleyerek kullan)"}</div>
            </div>
            <button className="btn icon" aria-label={t.label + " konusunu sil"}
              onClick={async () => {
                if (!confirm(`“${t.label}” konusu silinsin mi? Haberleri “Gündem”e döner.`)) return;
                await call("/api/topics/" + t.id, { method: "DELETE" });
                onChanged();
              }}><Icon name="trash" size={16} /></button>
          </li>
        ))}
      </ul>
      <p className="muted small">Hazır konular: {topics.filter((t) => !t.custom).map((t) => t.label).join(", ")}.</p>
    </div>
  );
}

export function TopicsDialog({ open, onClose, topics, onChanged }) {
  return (
    <Modal open={open} onClose={onClose} title="Konular">
      <TopicsBody topics={topics} onChanged={onChanged} />
    </Modal>
  );
}

// ---------------- Canlı yayın listesi ----------------
function StreamsBody({ onChanged }) {
  const [rows, setRows] = useState([]);
  const [url, setUrl] = useState("");
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await call("/api/streams");
    if (Array.isArray(r.d)) setRows(r.d);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  const add = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await send("POST", "/api/streams", { url, name });
    setBusy(false);
    setErr(r.d.error || "");
    if (r.ok) {
      setUrl("");
      setName("");
      await load();
      onChanged(r.d.id);
    }
  };
  const kindName = { video: "Video", channel: "Kanal (hep güncel yayın)", embed: "Gömme adresi" };
  return (
    <div>
      <p className="muted">
        Bir YouTube canlı yayın linki (watch?v=…, youtu.be/…, /live/…), kanal adresi (youtube.com/@kanaladi ya da youtube.com/channel/UC…) veya başka bir sitenin https gömme (embed) adresini yapıştır.
        <b> Kanal adresi eklersen</b> yayın yeniden başlasa bile o kanalın güncel canlı yayını açılır; video linki ise yayın bitince çalışmaz.
      </p>
      <form className="src-form" onSubmit={add}>
        <label className="f-wide"><span>Yayın adresi</span><input required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/@kanaladi" /></label>
        <label className="f-wide2"><span>Ad (isteğe bağlı)</span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Kanalın adı" /></label>
        <div className="f-btns"><button className="btn primary" type="submit" disabled={busy}><Icon name="plus" size={16} /> {busy ? "Ekleniyor…" : "Yayın ekle"}</button></div>
      </form>
      {err ? <p className="err" role="alert">{err}</p> : null}
      <ul className="src-list">
        {rows.length === 0 && <li className="muted">Henüz yayın yok.</li>}
        {rows.map((r) => (
          <li key={r.id}>
            <div className="src-main"><strong>{r.name}</strong> <span className="tag">{kindName[r.kind]}</span><div className="src-url">{r.ref}</div></div>
            <button className="btn icon" aria-label={r.name + " yayınını sil"} onClick={async () => { await call("/api/streams/" + r.id, { method: "DELETE" }); await load(); onChanged(); }}>
              <Icon name="trash" size={16} />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function StreamsDialog({ open, onClose, onChanged }) {
  return (
    <Modal open={open} onClose={onClose} title="Canlı yayınlar" wide>
      <StreamsBody onChanged={onChanged} />
    </Modal>
  );
}
