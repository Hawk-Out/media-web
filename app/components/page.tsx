import { db } from "@/lib/db";
import { requireViewer } from "@/lib/auth";
import { COMPONENT_CATEGORIES, GEAR_STATUS, gearStatusLabel, gearStatusTone } from "@/lib/labels";
import { fmtDate } from "@/lib/dates";
import { deleteComponent, deleteNeeded, saveComponent, toggleBought } from "@/app/actions/library";
import { addRequestToInventory, deleteGearRequest, requestGear, reviewGear, setPurchased } from "@/app/actions/gear";
import Flash from "@/components/Flash";
import type { Component } from "@prisma/client";
import SubmitButton from "@/components/SubmitButton";

/**
 * Components, on one page:
 * - Inventory (what we have): team leads, the admin and members add, edit and delete; associate members and interns look.
 * - Gear requests: anyone approved asks for gear. Team leads and the admin approve or reject, mark it
 *   purchased, then add it to the inventory as a separate step. Everyone sees how their request is going.
 * - Purchase history (team leads and the admin): who changed which request, and when.
 * - The old to-buy list shows only while it still has rows.
 */

// Prices are in Bangladeshi taka (the column is still called priceRm in the database).
const tk = (n: number) => `৳${n.toLocaleString("en-BD", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function ComponentFields({ c }: { c?: Component }) {
  return (
    <>
      {c ? <input type="hidden" name="id" value={c.id} /> : null}
      <div>
        <label className="label">Name</label>
        <input name="name" required maxLength={150} defaultValue={c?.name} className="input" placeholder="e.g. Godox SL60W light" />
      </div>
      <div>
        <label className="label">Category</label>
        <select name="category" defaultValue={c?.category ?? "Camera"} className="input">
          {COMPONENT_CATEGORIES.map((x) => <option key={x}>{x}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Where it&apos;s kept</label>
        <input name="location" maxLength={200} defaultValue={c?.location ?? ""} className="input" placeholder="e.g. Cabinet B, top shelf" />
      </div>
      <div>
        <label className="label">{c ? "New photo (optional)" : "Photo"}</label>
        <input name="photo" type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="input" />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Note</label>
        <input name="note" maxLength={2000} defaultValue={c?.note ?? ""} className="input" placeholder="e.g. Use with the 70mm softbox" />
      </div>
    </>
  );
}

export default async function ComponentsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const viewer = await requireViewer();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const cat = sp.category && COMPONENT_CATEGORIES.includes(sp.category) ? sp.category : undefined;
  const manage = viewer.perms.manage;
  const [items, requests, needed, shelfCount, history] = await Promise.all([
    db.component.findMany({
      where: {
        ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { note: { contains: q, mode: "insensitive" } }] } : {}),
        ...(cat ? { category: cat } : {}),
      },
      orderBy: [{ category: "asc" }, { name: "asc" }],
    }),
    db.gearRequest.findMany({ orderBy: { createdAt: "desc" }, take: 200 }),
    db.neededItem.findMany({ orderBy: [{ bought: "asc" }, { createdAt: "desc" }] }),
    db.component.count(),
    manage ? db.gearRequestEvent.findMany({ orderBy: { createdAt: "desc" }, take: 60, include: { request: true } }) : Promise.resolve([]),
  ]);
  const order: Record<string, number> = { PENDING: 0, APPROVED: 1, PURCHASED: 2, REJECTED: 3 };
  const sorted = [...requests].sort((a, b) => order[a.status] - order[b.status] || b.createdAt.getTime() - a.createdAt.getTime());
  const waiting = requests.filter((r) => r.status === "PENDING").length;
  const toBuy = requests.filter((r) => r.status === "APPROVED").reduce((s, r) => s + (r.estPrice ? Number(r.estPrice) * r.quantity : 0), 0);
  const lineTotal = (i: (typeof needed)[number]) => (i.priceRm ? Number(i.priceRm) * i.quantity : 0);
  const me = viewer.kind === "user" ? viewer.user.id : null;

  const error = sp.error === "name" ? "Please give the component a name." : sp.error ? sp.error : null;
  const GEAR_ERR: Record<string, string> = {
    name: "Please name the item.", reason: "Please say why it's needed.", link: "That link doesn't look right.",
    price: "Please type a valid price.", state: "That request has moved on already.", ininventory: "It's already in the inventory.",
  };
  const GEAR_OK: Record<string, string> = {
    requested: "Request sent. A team lead will look at it.", reviewed: "Saved.", purchase: "Purchase status saved.",
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="h1">Components</h1>
          <p className="muted">The gear we have, and the gear people have asked for.</p>
        </div>
        <nav className="flex gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1 text-sm" aria-label="Components sections">
          <a href="#have" className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white">
            We have <span className="rounded-full bg-white/10 px-1.5 text-[11px] font-semibold">{shelfCount}</span>
          </a>
          <a href="#requests" className="flex items-center gap-2 rounded-lg px-3 py-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white">
            Gear requests <span className="rounded-full bg-mars-500/25 px-1.5 text-[11px] font-semibold text-mars-200">{waiting}</span>
          </a>
        </nav>
      </div>

      {/* ---------- We have ---------- */}
      <section id="have" className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-white">We have</h2>
            <p className="muted">Photos and names of our gear, so nobody has to remember what everything is called.</p>
          </div>
          <a href="/export/components" className="btn-secondary" download>
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 3v12m0 0-4-4m4 4 4-4M5 21h14" /></svg>
            Download Excel
          </a>
        </div>
        <form className="flex flex-wrap gap-2">
          <input name="q" defaultValue={q} placeholder="Search by name or note" className="input max-w-xs" />
          <select name="category" defaultValue={cat ?? ""} className="input max-w-[12rem]">
            <option value="">All categories</option>
            {COMPONENT_CATEGORIES.map((x) => <option key={x}>{x}</option>)}
          </select>
          <button className="btn-secondary">Search</button>
        </form>
        <Flash error={error} ok={sp.ok ? "Saved." : null} />

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {items.map((c) => (
            <div key={c.id} className="card group flex flex-col overflow-hidden p-0 transition duration-300 hover:-translate-y-0.5 hover:border-white/20">
              {c.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.imageUrl} alt={c.name} loading="lazy" className="aspect-square w-full object-cover transition duration-500 group-hover:scale-[1.03]" />
              ) : (
                <div className="flex aspect-square w-full items-center justify-center bg-white/5 text-sm text-slate-500">No photo</div>
              )}
              <div className="space-y-1 p-3">
                <p className="font-medium">{c.name}</p>
                <p className="muted">{c.category}{c.location ? ` · ${c.location}` : ""}</p>
                {c.note ? <p className="text-sm text-slate-400">{c.note}</p> : null}
                {viewer.perms.editInventory ? (
                  <div className="flex items-start gap-3 pt-1">
                    <details className="min-w-0 flex-1">
                      <summary className="cursor-pointer text-sm underline">Edit</summary>
                      <form action={saveComponent} className="mt-2 grid gap-2">
                        <ComponentFields c={c} />
                        <button className="btn">Save</button>
                      </form>
                    </details>
                    <form action={deleteComponent} className="shrink-0">
                      <input type="hidden" name="id" value={c.id} />
                      <SubmitButton className="text-sm text-rose-300 underline hover:text-rose-200" doneLabel="Deleted" confirmText={`Delete "${c.name}" and its photo from the inventory? This can't be undone.`}>Delete</SubmitButton>
                    </form>
                  </div>
                ) : null}
              </div>
            </div>
          ))}
        </div>
        {items.length === 0 ? <p className="muted">No components {q || cat ? "match that search" : "yet"}.</p> : null}

        {viewer.perms.editInventory ? (
          <details className="card group/add">
            <summary className="h2 cursor-pointer list-none">
              <span className="inline-flex items-center gap-2">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-white/10 text-sm transition group-open/add:rotate-45">+</span>
                Add a component we have
              </span>
            </summary>
            <form action={saveComponent} className="mt-4 grid gap-3 sm:grid-cols-2">
              <ComponentFields />
              <div><button className="btn">Add component</button></div>
            </form>
          </details>
        ) : null}
      </section>

      {/* ---------- Gear requests ---------- */}
      <section id="requests" className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-semibold text-white">Gear requests</h2>
            <p className="muted">Ask for something we need. A team lead approves it, then marks it bought. Approved and not bought yet: <strong className="text-mars-200">{tk(toBuy)}</strong></p>
          </div>
          <div className="flex flex-wrap gap-2">
            {viewer.perms.exportGear ? (
              <a href="/export/workbook" className="btn-secondary">
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M4 4h16v16H4zM4 9h16M4 14h16M10 4v16" /></svg>
                Excel workbook
              </a>
            ) : null}
            <a href="/needed/export" className="btn-secondary">
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" /></svg>
              Download requests (CSV)
            </a>
          </div>
        </div>
        <Flash error={sp.gearError ? GEAR_ERR[sp.gearError] ?? "That didn't work." : null} ok={sp.gearOk ? GEAR_OK[sp.gearOk] ?? null : null} />

        <ul className="space-y-2">
          {sorted.map((r) => (
            <li key={r.id} className="card space-y-2">
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {r.link ? <a href={r.link} target="_blank" rel="noopener noreferrer nofollow" className="font-medium underline">{r.itemName}</a> : <span className="font-medium">{r.itemName}</span>}
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${gearStatusTone(r.status)}`}>{gearStatusLabel(r.status)}</span>
                    {r.inventoryId ? <span className="badge text-emerald-200">In inventory</span> : null}
                  </div>
                  <p className="text-sm text-slate-300">{r.reason}</p>
                  <p className="muted">
                    Qty {r.quantity}{r.estPrice ? ` · about ${tk(Number(r.estPrice))} each` : ""} · asked by {r.requestedByName}{r.requestedById === me ? " (you)" : ""} · {fmtDate(r.createdAt)}
                  </p>
                  {r.reviewNote ? <p className="text-xs text-slate-400">Note: {r.reviewNote}</p> : null}
                </div>
                {viewer.perms.admin ? (
                  <form action={deleteGearRequest}><input type="hidden" name="id" value={r.id} /><SubmitButton className="text-sm text-rose-300 underline hover:text-rose-200" doneLabel="Deleted" confirmText={`Delete the request for "${r.itemName}"? This can't be undone.`}>Delete</SubmitButton></form>
                ) : null}
              </div>
              {manage && (r.status === "PENDING" || r.status === "REJECTED" || r.status === "APPROVED") ? (
                <form action={reviewGear} className="flex flex-wrap gap-2">
                  <input type="hidden" name="id" value={r.id} />
                  <input name="note" maxLength={1000} placeholder="Note (optional)" className="input max-w-xs" aria-label="Note" />
                  {r.status !== "APPROVED" ? <SubmitButton name="decision" value="approve" className="btn">Approve</SubmitButton> : null}
                  {r.status !== "REJECTED" ? <SubmitButton name="decision" value="reject" className="btn-secondary">Reject</SubmitButton> : null}
                </form>
              ) : null}
              {manage && r.status === "APPROVED" ? (
                <form action={setPurchased}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="on" value="1" /><SubmitButton className="btn-secondary">Mark as bought</SubmitButton></form>
              ) : null}
              {manage && r.status === "PURCHASED" && !r.inventoryId ? (
                <div className="flex flex-wrap gap-2">
                  <form action={addRequestToInventory} className="flex flex-wrap gap-2">
                    <input type="hidden" name="id" value={r.id} />
                    <select name="category" defaultValue="Other" className="input max-w-[11rem]" aria-label="Category">
                      {COMPONENT_CATEGORIES.map((x) => <option key={x}>{x}</option>)}
                    </select>
                    <input name="location" maxLength={200} placeholder="Where it's kept" className="input max-w-[12rem]" aria-label="Where it's kept" />
                    <SubmitButton className="btn">Add to inventory</SubmitButton>
                  </form>
                  <form action={setPurchased}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="on" value="0" /><SubmitButton className="btn-secondary">Not bought after all</SubmitButton></form>
                </div>
              ) : null}
            </li>
          ))}
          {sorted.length === 0 ? <li className="muted">No requests yet.</li> : null}
        </ul>

        <section className="card">
          <h3 className="h2 mb-3">Ask for gear</h3>
          <form action={requestGear} className="grid gap-3 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="gear-name">Item</label>
              <input id="gear-name" name="itemName" required maxLength={150} className="input" placeholder="e.g. Lavalier mic" />
            </div>
            <div>
              <label className="label" htmlFor="gear-qty">Quantity</label>
              <input id="gear-qty" name="quantity" type="number" min={1} defaultValue={1} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="gear-price">Price each, about (৳, optional)</label>
              <input id="gear-price" name="estPrice" type="number" min={0} step="0.01" className="input" />
            </div>
            <div className="sm:col-span-4">
              <label className="label" htmlFor="gear-reason">Why we need it</label>
              <input id="gear-reason" name="reason" required maxLength={2000} className="input" placeholder="e.g. Clean audio for interview shoots" />
            </div>
            <div className="sm:col-span-3">
              <label className="label" htmlFor="gear-link">Link (optional)</label>
              <input id="gear-link" name="link" type="url" maxLength={500} className="input" placeholder="https://" />
            </div>
            <div className="flex items-end"><button className="btn w-full">Send request</button></div>
          </form>
          <p className="muted mt-2">A request doesn&apos;t add anything to the inventory. That happens after it&apos;s bought.</p>
        </section>
      </section>

      {manage ? (
        <section className="space-y-2">
          <h2 className="font-display text-xl font-semibold text-white">Purchase history</h2>
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>When</th><th>Item</th><th>Change</th><th>By</th><th>Note</th></tr></thead>
              <tbody>
                {history.map((h) => (
                  <tr key={h.id}>
                    <td className="whitespace-nowrap">{fmtDate(h.createdAt)}</td>
                    <td>{h.request.itemName}</td>
                    <td>{h.fromStatus ? (h.fromStatus === h.toStatus ? gearStatusLabel(h.toStatus) : `${gearStatusLabel(h.fromStatus)} → ${gearStatusLabel(h.toStatus)}`) : "Requested"}</td>
                    <td>{h.byName}</td>
                    <td className="text-slate-400">{h.note ?? ""}</td>
                  </tr>
                ))}
                {history.length === 0 ? <tr><td colSpan={5} className="muted">No changes yet.</td></tr> : null}
              </tbody>
            </table>
          </div>
          <p className="muted">Statuses: {GEAR_STATUS.map((g) => g.label).join(", ")}.</p>
        </section>
      ) : null}

      {/* ---------- The old to-buy list (only while it has rows) ---------- */}
      {needed.length > 0 ? (
        <section id="buy" className="scroll-mt-24 space-y-2">
          <h2 className="font-display text-xl font-semibold text-white">Older to-buy list</h2>
          <p className="muted">From before gear requests. New needs go through Ask for gear above.</p>
          <div className="card overflow-x-auto">
            <table className="table">
              <thead><tr><th>Bought</th><th>Item</th><th>Qty</th><th>Price each</th><th>Total</th><th>Asked by</th><th></th></tr></thead>
              <tbody>
                {needed.map((i) => (
                  <tr key={i.id} className={i.bought ? "text-slate-500" : ""}>
                    <td>
                      {manage ? (
                        <form action={toggleBought}>
                          <input type="hidden" name="id" value={i.id} />
                          <button className={`grid h-7 w-7 place-items-center rounded-lg border transition ${i.bought ? "border-emerald-400/40 bg-emerald-500/20 text-emerald-200" : "border-white/15 bg-white/5 text-transparent hover:border-white/30 hover:text-slate-500"}`} aria-label={i.bought ? "Mark as not bought" : "Mark as bought"}>✓</button>
                        </form>
                      ) : i.bought ? <span className="text-emerald-300">✓</span> : "○"}
                    </td>
                    <td>
                      {i.link ? <a href={i.link} target="_blank" rel="noopener noreferrer" className={`underline ${i.bought ? "line-through" : ""}`}>{i.name}</a> : <span className={i.bought ? "line-through" : ""}>{i.name}</span>}
                      {i.bought && i.boughtAt ? <span className="block text-xs">Bought {fmtDate(i.boughtAt)}</span> : null}
                    </td>
                    <td>{i.quantity}</td>
                    <td>{i.priceRm ? tk(Number(i.priceRm)) : "—"}</td>
                    <td>{i.priceRm ? tk(lineTotal(i)) : "—"}</td>
                    <td>{i.requestedBy}</td>
                    <td>{viewer.perms.admin ? <form action={deleteNeeded}><input type="hidden" name="id" value={i.id} /><SubmitButton className="text-sm text-rose-300 underline hover:text-rose-200" doneLabel="Deleted" confirmText={`Delete "${i.name}" from the list? This can't be undone.`}>Delete</SubmitButton></form> : null}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
