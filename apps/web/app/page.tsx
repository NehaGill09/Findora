"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Bell, Camera, CheckCircle2, Compass, Search, ShieldCheck, Sparkles, MapPin, Plus, PackageSearch } from "lucide-react";

type ApiReport = { id: number; report_type: "lost" | "found"; title: string; description: string; category: string; event_date: string; location_label: string; status: string; image_url: string | null; created_at: string };
type Report = { id: number; title: string; category: string; kind: "Lost" | "Found"; place: string; date: string; color: string; imageUrl: string | null; match?: number };
type ApiMatch = { report_id: number; title: string; report_type: "lost" | "found"; category: string; location_label: string; image_url: string | null; score: number; image_similarity: number; category_match: boolean; keyword_similarity: number; location_match: boolean };
const API = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/$/, "");
function toReport(item: ApiReport): Report { return { id: item.id, title: item.title, category: item.category, kind: item.report_type === "lost" ? "Lost" : "Found", place: item.location_label, date: new Date(item.created_at).toLocaleDateString(), color: "Not specified", imageUrl: item.image_url }; }
export default function Home() {
  const [reports, setReports] = useState<Report[]>([]);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<"Lost" | "Found">("Lost");
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Personal items");
  const [place, setPlace] = useState("");
  const [description, setDescription] = useState("");
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [apiStatus, setApiStatus] = useState("Connecting");
  const [detailReport, setDetailReport] = useState<ApiReport | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [matches, setMatches] = useState<ApiMatch[]>([]);
  const [matchLoading, setMatchLoading] = useState(false);
  const [matchError, setMatchError] = useState("");

  async function loadReports(search = query) {
    const params = new URLSearchParams({ limit: "100" });
    if (search.trim()) params.set("q", search.trim());
    const response = await fetch(API + "/api/v1/reports?" + params.toString());
    if (!response.ok) throw new Error("Could not load reports");
    const data: ApiReport[] = await response.json();
    setReports(data.map(toReport));
  }

  useEffect(() => {
    if (!photo) { setPhotoPreview(""); return; }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  useEffect(() => {
    let active = true;
    fetch(API + "/health").then(r => r.ok ? r.json() : Promise.reject()).then(async () => {
      if (!active) return;
      setApiStatus("API online");
      await loadReports("");
    }).catch(() => {
      if (active) { setApiStatus("API unavailable"); setNotice("Could not connect to Findora API. Start the backend and refresh."); }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (apiStatus !== "API online") return;
    const timer = window.setTimeout(() => { loadReports(query).catch(() => setNotice("Search could not be refreshed. Please try again.")); }, 250);
    return () => window.clearTimeout(timer);
  }, [query, apiStatus]);

  const filtered = reports;

  async function openReport(id: number) {
    setDetailLoading(true);
    setDetailReport(null);
    setMatches([]);
    setMatchError("");
    setMatchLoading(false);
    try {
      const response = await fetch(API + "/api/v1/reports/" + id);
      if (!response.ok) throw new Error("Could not load report details");
      const report: ApiReport = await response.json();
      setDetailReport(report);
      setDetailLoading(false);
      if (report.image_url) {
        setMatchLoading(true);
        try {
          const matchResponse = await fetch(API + "/api/v1/reports/" + id + "/matches");
          if (!matchResponse.ok) {
            const detail = await matchResponse.json().catch(() => null);
            throw new Error(detail?.detail || "Visual matching is unavailable.");
          }
          setMatches(await matchResponse.json());
        } catch (error) {
          setMatchError(error instanceof Error ? error.message : "Visual matching is unavailable.");
        } finally {
          setMatchLoading(false);
        }
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not load report details.");
    } finally {
      setDetailLoading(false);
    }
  }

  async function submitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !place.trim() || description.trim().length < 10) return;
    setSaving(true);
    try {
      let imageUrl: string | null = null;
      if (photo) {
        const formData = new FormData();
        formData.append("file", photo);
        const uploadResponse = await fetch(API + "/api/v1/uploads", { method: "POST", body: formData });
        if (!uploadResponse.ok) {
          const detail = await uploadResponse.json().catch(() => null);
          throw new Error(detail?.detail || "Photo upload failed");
        }
        const uploaded: { url: string } = await uploadResponse.json();
        imageUrl = uploaded.url;
      }
      const response = await fetch(API + "/api/v1/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          report_type: kind.toLowerCase(), title: title.trim(), description: description.trim(),
          category, event_date: new Date().toISOString().slice(0, 10), location_label: place.trim(), image_url: imageUrl
        })
      });
      if (!response.ok) {
        const detail = await response.json().catch(() => null);
        throw new Error(detail?.detail?.[0]?.msg || detail?.detail || "Could not publish report");
      }
      const created: ApiReport = await response.json();
      setReports(current => [toReport(created), ...current]);
      setTitle(""); setPlace(""); setDescription(""); setPhoto(null); setShowForm(false);
      setNotice("Your report was saved successfully.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not publish report. Please try again.");
    } finally { setSaving(false); }
  }

  return (
    <main className="min-h-screen">
      <header className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <a href="#" className="flex items-center gap-2 text-xl font-black tracking-tight"><span className="grid h-9 w-9 place-items-center rounded-xl bg-moss text-white"><Compass size={20}/></span>findora<span className="text-moss">.</span></a>
        <nav className="hidden items-center gap-8 text-sm font-semibold text-slate-600 md:flex"><a href="#discover" className="hover:text-moss">Discover</a><a href="#how" className="hover:text-moss">How it works</a><a href="#safety" className="hover:text-moss">Safety</a></nav>
        <button onClick={() => setShowForm(true)} className="rounded-full bg-ink px-5 py-3 text-sm font-bold text-white transition hover:bg-moss"><span className="flex items-center gap-2"><Plus size={16}/> Report an item</span></button>
      </header>

      <section className="mx-auto grid max-w-7xl gap-12 px-6 pb-16 pt-10 lg:grid-cols-[1.05fr_.95fr] lg:items-center lg:pb-24 lg:pt-16">
        <div>
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-4 py-2 text-xs font-bold uppercase tracking-wider text-moss"><Sparkles size={14}/> A smarter way to reunite</div>
          <h1 className="max-w-2xl text-5xl font-black leading-[1.04] tracking-tight sm:text-6xl lg:text-7xl">Lost something? <span className="text-moss">Let’s find it.</span></h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-slate-600">A little help from your community can bring your important things back. Search nearby reports or share what you found.</p>
          <div className="mt-9 flex flex-wrap gap-3"><a href="#discover" className="inline-flex items-center gap-2 rounded-full bg-moss px-6 py-4 font-bold text-white shadow-soft transition hover:-translate-y-0.5">Explore reports <ArrowRight size={18}/></a><button onClick={() => setShowForm(true)} className="rounded-full border border-slate-300 bg-white px-6 py-4 font-bold hover:border-moss">Post a report</button></div>
          <div className="mt-10 flex items-center gap-6 text-sm text-slate-500"><span className="flex items-center gap-2"><ShieldCheck size={17} className="text-moss"/> Privacy-minded</span><span className="flex items-center gap-2"><Sparkles size={17} className="text-moss"/> Smart matching</span></div>
        </div>
        <div className="relative">
          <div className="absolute -left-5 top-10 h-28 w-28 rounded-full bg-emerald-100 blur-2xl"/>
          <div className="relative overflow-hidden rounded-[2rem] bg-[#dfe9df] p-5 shadow-soft sm:p-8">
            <div className="absolute right-0 top-0 h-64 w-64 rounded-full bg-white/40 blur-3xl"/>
            <div className="relative rounded-3xl bg-white p-5 shadow-lg sm:p-7">
              <div className="flex items-center justify-between"><div><p className="text-xs font-bold uppercase tracking-widest text-slate-400">Findora match insight</p><h2 className="mt-1 text-xl font-extrabold">A possible reunion</h2></div><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-moss">Demo</span></div>
              <div className="my-6 grid grid-cols-2 gap-3"><div className="rounded-2xl bg-[#f1f3ee] p-4"><div className="mb-3 grid h-24 place-items-center rounded-xl bg-[#e0e7dc] text-5xl">🎒</div><p className="text-sm font-bold">Your lost backpack</p><p className="mt-1 text-xs text-slate-500">Navy · Yesterday</p></div><div className="rounded-2xl bg-[#f1f3ee] p-4"><div className="mb-3 grid h-24 place-items-center rounded-xl bg-[#e0e7dc] text-5xl">🧳</div><p className="text-sm font-bold">Found near library</p><p className="mt-1 text-xs text-slate-500">Dark blue · Today</p></div></div>
              <div className="flex items-center justify-between rounded-2xl bg-mint p-4"><div><p className="text-xs font-bold text-moss">MATCH CONFIDENCE</p><p className="mt-1 text-2xl font-black text-ink">94%</p></div><div className="h-2 w-28 overflow-hidden rounded-full bg-white"><div className="h-full w-[94%] rounded-full bg-moss"/></div></div>
              <p className="mt-3 text-xs leading-5 text-slate-400">Illustrative preview only — similarity is not proof of ownership.</p>
            </div>
            <div className="relative mt-4 flex items-center justify-between rounded-2xl bg-ink px-5 py-4 text-white"><div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-full bg-white/10"><Bell size={18}/></div><div><p className="text-sm font-bold">Match alerts</p><p className="text-xs text-white/60">Know when a lead appears</p></div></div><CheckCircle2 className="text-emerald-300"/></div>
          </div>
        </div>
      </section>

      <section id="discover" className="bg-white py-16"><div className="mx-auto max-w-7xl px-6">
        <div className="flex flex-wrap items-end justify-between gap-5"><div><p className="text-xs font-black uppercase tracking-[.2em] text-moss">Community board</p><h2 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Recent discoveries</h2><p className="mt-2 text-slate-500">Browse community reports saved in the Findora database.</p></div><div className="rounded-full bg-slate-100 px-4 py-2 text-xs font-semibold text-slate-500">{apiStatus}</div></div>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row"><div className="relative flex-1"><Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18}/><input value={query} onChange={e => setQuery(e.target.value)} placeholder="Search items, categories, places..." className="w-full rounded-2xl border border-slate-200 bg-paper py-4 pl-12 pr-4 outline-none focus:border-moss"/></div><button onClick={() => setShowForm(true)} className="rounded-2xl bg-moss px-6 py-4 font-bold text-white">Add a report</button></div>
        <div className="mt-7 grid gap-4 md:grid-cols-3">{filtered.map(report => <button type="button" key={report.id} onClick={() => openReport(report.id)} className="rounded-3xl border border-slate-100 bg-paper p-5 text-left transition hover:-translate-y-1 hover:shadow-soft focus:outline-none focus:ring-2 focus:ring-moss"><div className="flex items-center justify-between"><span className={report.kind === "Lost" ? "rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800" : "rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-moss"}>{report.kind}</span><span className="text-xs text-slate-400">{report.date}</span></div><div className="my-5 grid h-32 place-items-center overflow-hidden rounded-2xl bg-[#e9eee7] text-5xl">{report.imageUrl ? <img src={API + report.imageUrl} alt={report.title} className="h-full w-full object-cover"/> : report.category === "Bags" ? "🎒" : report.category === "Electronics" ? "🎧" : "📦"}</div><h3 className="text-lg font-extrabold">{report.title}</h3><p className="mt-1 text-sm text-slate-500">{report.category} · {report.color}</p><div className="mt-4 flex items-center gap-2 text-sm text-slate-500"><MapPin size={15}/>{report.place}</div>{report.match && <div className="mt-4 flex items-center gap-2 border-t border-slate-200 pt-4 text-xs font-bold text-moss"><Sparkles size={14}/>{report.match}% potential similarity <span className="font-normal text-slate-400">(demo)</span></div>}</button>)}</div>
        {filtered.length === 0 && <div className="py-16 text-center text-slate-500">No reports match that search yet.</div>}
      </div></section>

      <section id="how" className="mx-auto max-w-7xl px-6 py-16"><div className="max-w-xl"><p className="text-xs font-black uppercase tracking-[.2em] text-moss">Simple by design</p><h2 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Three steps to a reunion.</h2></div><div className="mt-9 grid gap-5 md:grid-cols-3">{[{n:"01",icon:<Camera/>,title:"Share a report",desc:"Describe the item, add a photo, and choose an approximate place."},{n:"02",icon:<PackageSearch/>,title:"Explore possible matches",desc:"Findora surfaces similar reports to help you follow promising leads."},{n:"03",icon:<ShieldCheck/>,title:"Verify it safely",desc:"Confirm private details with the finder before arranging a return."}].map(s=><div key={s.n} className="rounded-3xl border border-slate-200 bg-white p-7"><div className="flex items-center justify-between"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-mint text-moss">{s.icon}</span><span className="text-sm font-black text-slate-300">{s.n}</span></div><h3 className="mt-7 text-xl font-extrabold">{s.title}</h3><p className="mt-2 leading-7 text-slate-500">{s.desc}</p></div>)}</div></section>

      <section id="safety" className="bg-ink py-14 text-white"><div className="mx-auto flex max-w-7xl flex-col gap-5 px-6 md:flex-row md:items-center md:justify-between"><div className="max-w-2xl"><p className="text-xs font-black uppercase tracking-[.2em] text-emerald-300">People first</p><h2 className="mt-2 text-3xl font-black">A match is a lead, not proof.</h2><p className="mt-3 leading-7 text-white/65">Keep unique identifying details private. Verify ownership through information only the true owner would know, and meet in a safe public place.</p></div><div className="flex items-center gap-3 rounded-2xl bg-white/10 p-5"><ShieldCheck size={28} className="text-emerald-300"/><span className="text-sm font-bold">Privacy is part of the product.</span></div></div></section>
      <footer className="mx-auto flex max-w-7xl flex-col gap-2 px-6 py-8 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between"><span className="font-black tracking-tight text-ink">findora.</span><span>Find what was lost. Reunite what matters.</span><span>Early development · {new Date().getFullYear()}</span></footer>

      {(detailLoading || detailReport) && <div className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4" onClick={() => { if (!detailLoading) setDetailReport(null); }}><section role="dialog" aria-modal="true" aria-labelledby="report-detail-title" onClick={e => e.stopPropagation()} className="w-full max-w-lg rounded-3xl bg-white p-7 shadow-2xl"><div className="flex items-center justify-between"><p className="text-xs font-black uppercase tracking-widest text-moss">Community report</p><button type="button" disabled={detailLoading} onClick={() => setDetailReport(null)} className="rounded-full bg-slate-100 px-3 py-2 text-sm disabled:opacity-50">Close</button></div>{detailLoading ? <p className="py-12 text-center text-slate-500">Loading report…</p> : detailReport && <><div className="mt-5 flex items-center justify-between"><span className={detailReport.report_type === "lost" ? "rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800" : "rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-moss"}>{detailReport.report_type === "lost" ? "Lost" : "Found"}</span><span className="text-xs text-slate-400">{new Date(detailReport.created_at).toLocaleDateString()}</span></div><h2 id="report-detail-title" className="mt-4 text-2xl font-black">{detailReport.title}</h2>{detailReport.image_url && <img src={API + detailReport.image_url} alt={detailReport.title} className="mt-4 max-h-64 w-full rounded-2xl object-cover"/>}<p className="mt-2 text-sm font-semibold text-moss">{detailReport.category}</p><p className="mt-5 whitespace-pre-wrap leading-7 text-slate-600">{detailReport.description}</p><div className="mt-5 flex items-center gap-2 rounded-2xl bg-paper p-4 text-sm text-slate-600"><MapPin size={16}/>{detailReport.location_label}</div><section className="mt-6 border-t border-slate-100 pt-5"><div className="flex items-center justify-between"><h3 className="font-extrabold">Possible visual matches</h3><span className="text-xs text-slate-400">CLIP + report details</span></div>{matchLoading ? <p className="mt-3 text-sm text-slate-500">Comparing photos… the AI model may need to download on its first use.</p> : matchError ? <p className="mt-3 text-sm text-amber-700">{matchError}</p> : matches.length === 0 ? <p className="mt-3 text-sm text-slate-500">{detailReport.image_url ? "No matching reports with photos were found yet." : "Add a photo to enable visual matching."}</p> : <div className="mt-3 space-y-3">{matches.map(match => <div key={match.report_id} className="flex items-center gap-3 rounded-2xl bg-paper p-3">{match.image_url && <img src={API + match.image_url} alt={match.title} className="h-16 w-16 rounded-xl object-cover"/>}<div className="min-w-0 flex-1"><p className="truncate text-sm font-bold">{match.title}</p><p className="mt-1 text-xs text-slate-500">{match.category} · {match.location_label}</p><p className="mt-1 text-xs text-slate-400">Image {match.image_similarity}% · {match.category_match ? "Category match" : "Different category"}</p></div><div className="text-right"><p className="text-lg font-black text-moss">{match.score}</p><p className="text-[10px] text-slate-400">rank score</p></div></div>)}</div>}<p className="mt-3 text-xs leading-5 text-slate-400">Scores rank possible leads; they are not probabilities or proof of ownership. Verify privately and safely.</p></section><p className="mt-4 text-xs leading-5 text-slate-400">For safety, arrange a return in a public place and keep unique ownership details private.</p></>}</section></div>}
      {showForm && <div className="fixed inset-0 z-50 grid place-items-center bg-ink/50 p-4"><form onSubmit={submitReport} className="w-full max-w-lg rounded-3xl bg-white p-7 shadow-2xl"><div className="flex items-center justify-between"><h2 className="text-2xl font-black">Report an item</h2><button type="button" onClick={() => setShowForm(false)} className="rounded-full bg-slate-100 px-3 py-2 text-sm">Close</button></div><p className="mt-2 text-sm text-slate-500">Your report will be saved to the community board.</p><div className="mt-6 grid grid-cols-2 gap-2"><button type="button" onClick={() => setKind("Lost")} className={kind === "Lost" ? "rounded-xl bg-moss p-3 font-bold text-white" : "rounded-xl bg-slate-100 p-3 font-bold"}>I lost it</button><button type="button" onClick={() => setKind("Found")} className={kind === "Found" ? "rounded-xl bg-moss p-3 font-bold text-white" : "rounded-xl bg-slate-100 p-3 font-bold"}>I found it</button></div><label className="mt-5 block text-sm font-bold">Item name<input required value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Black umbrella" className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal outline-none focus:border-moss"/></label><label className="mt-4 block text-sm font-bold">Description<textarea required minLength={10} value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe the item without revealing private ownership details." className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal outline-none focus:border-moss" rows={3}/></label><label className="mt-4 block text-sm font-bold">Category<select value={category} onChange={e => setCategory(e.target.value)} className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal"><option>Personal items</option><option>Bags</option><option>Electronics</option><option>Accessories</option><option>Documents</option><option>Keys</option></select></label><label className="mt-4 block text-sm font-bold">Approximate place<input required value={place} onChange={e => setPlace(e.target.value)} placeholder="e.g. City Library" className="mt-2 w-full rounded-xl border border-slate-200 p-3 font-normal outline-none focus:border-moss"/></label><label className="mt-4 block text-sm font-bold">Item photo <span className="font-normal text-slate-400">(optional · JPEG, PNG, WebP · max 5 MB)</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={e => { const selected = e.target.files?.[0] || null; if (selected && selected.size > 5 * 1024 * 1024) { setNotice("Choose an image smaller than 5 MB."); e.target.value = ""; setPhoto(null); return; } setPhoto(selected); }} className="mt-2 block w-full rounded-xl border border-slate-200 p-3 text-sm font-normal file:mr-3 file:rounded-lg file:border-0 file:bg-mint file:px-3 file:py-2 file:font-bold file:text-moss"/></label>{photoPreview && <img src={photoPreview} alt="Selected item preview" className="mt-3 max-h-40 w-full rounded-xl object-cover"/>}<p className="mt-3 text-xs leading-5 text-slate-400">Do not include your home address, phone number, serial number, or private proof-of-ownership details.</p><button type="submit" disabled={saving} className="mt-6 w-full rounded-xl bg-ink p-4 font-bold text-white hover:bg-moss">{saving ? "Saving…" : "Publish report"}</button></form></div>}
      {notice && <button onClick={() => setNotice("")} className="fixed bottom-5 right-5 z-40 max-w-sm rounded-2xl bg-ink px-5 py-4 text-left text-sm font-semibold text-white shadow-xl">{notice} ×</button>}
    </main>
  );
}
