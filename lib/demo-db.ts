import "server-only";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import type { PrismaClient } from "@prisma/client";
import { DEMO_GUEST_USERNAME, DEMO_PASSWORD } from "./demo";
import { localDayKey, parseLocalDateTime } from "./dates";

/**
 * An in-memory stand-in for the Prisma client, used only in demo mode (see lib/demo.ts).
 * It supports exactly the queries this app makes: where filters (equals, not, in, lt/lte/gt/gte,
 * contains with mode "insensitive", OR/AND/NOT, compound unique keys), orderBy (including enum
 * order and one level of relation, e.g. { event: { startsAt: "desc" } }), take/skip, include
 * (with nested where/orderBy/include), count, create, update (with { increment }), updateMany,
 * upsert, delete and deleteMany. Data lives in memory and resets when the server restarts.
 */

type Row = Record<string, unknown> & { id: string };
type Where = Record<string, unknown>;
type Dir = "asc" | "desc";

const MODELS = ["user", "loginCode", "event", "attendance", "rating", "component", "neededItem", "complaint", "complaintEvent", "task", "taskEvent", "gearRequest", "gearRequestEvent", "roleChange", "sarShoot", "sarUpdate", "sarGuest", "notification"] as const;
type Model = (typeof MODELS)[number];

// Relations: name → [target model, "one" | "many", field on this row, field on the target row].
const RELATIONS: Partial<Record<Model, Record<string, [Model, "one" | "many", string, string]>>> = {
  user: { attendance: ["attendance", "many", "id", "userId"], ratings: ["rating", "many", "id", "userId"], tasks: ["task", "many", "id", "assigneeId"] },
  event: { attendance: ["attendance", "many", "id", "eventId"], ratings: ["rating", "many", "id", "eventId"] },
  attendance: { event: ["event", "one", "eventId", "id"], user: ["user", "one", "userId", "id"] },
  rating: { event: ["event", "one", "eventId", "id"], user: ["user", "one", "userId", "id"] },
  task: { assignee: ["user", "one", "assigneeId", "id"], events: ["taskEvent", "many", "id", "taskId"] },
  taskEvent: { task: ["task", "one", "taskId", "id"] },
  complaint: { events: ["complaintEvent", "many", "id", "complaintId"] },
  complaintEvent: { complaint: ["complaint", "one", "complaintId", "id"] },
  gearRequest: { events: ["gearRequestEvent", "many", "id", "requestId"] },
  gearRequestEvent: { request: ["gearRequest", "one", "requestId", "id"] },
  roleChange: { user: ["user", "one", "userId", "id"] },
  sarShoot: { updates: ["sarUpdate", "many", "id", "shootId"] },
  sarUpdate: { shoot: ["sarShoot", "one", "shootId", "id"] },
};

// Enum columns sort in declaration order, as in Postgres.
const ENUM_ORDER: Record<string, string[]> = {
  "user.tag": ["TEAM_LEAD", "MEMBER", "ASSOCIATE_MEMBER", "INTERN"],
  "user.status": ["PENDING", "APPROVED", "DISABLED", "REJECTED"],
  "task.status": ["TODO", "IN_PROGRESS", "DONE", "SUBMITTED_FOR_REVIEW", "CHANGES_REQUESTED", "COMPLETED"],
  "gearRequest.status": ["PENDING", "APPROVED", "REJECTED", "PURCHASED"],
};

const DEFAULTS: Record<Model, () => Record<string, unknown>> = {
  user: () => ({
    name: null, passwordHash: null, tag: "INTERN", status: "PENDING", createdAt: new Date(), emailVerifiedAt: null,
    avatarUrl: null, bio: null, skills: [], phone: null, facebookUrl: null, instagramUrl: null, portfolioUrl: null,
  }),
  loginCode: () => ({ attempts: 0, createdAt: new Date() }),
  event: () => ({ endsAt: null, location: null, instructions: null, googleEventId: null, createdAt: new Date() }),
  attendance: () => ({ updatedAt: new Date() }),
  rating: () => ({ note: null, updatedAt: new Date() }),
  component: () => ({ imageUrl: null, location: null, note: null, createdAt: new Date() }),
  neededItem: () => ({ quantity: 1, priceRm: null, link: null, bought: false, boughtAt: null, createdAt: new Date() }),
  complaint: () => ({ resolved: false }),
  complaintEvent: () => ({ note: null, createdAt: new Date() }),
  task: () => ({ assigneeId: null, details: null, dueDate: null, status: "TODO", submission: null, submissionLink: null, reviewNote: null, createdAt: new Date() }),
  taskEvent: () => ({ note: null, link: null, createdAt: new Date() }),
  gearRequest: () => ({ quantity: 1, link: null, estPrice: null, status: "PENDING", reviewNote: null, requestedById: null, inventoryId: null, createdAt: new Date() }),
  gearRequestEvent: () => ({ fromStatus: null, note: null, createdAt: new Date() }),
  roleChange: () => ({ fromTag: null, createdAt: new Date() }),
  sarShoot: () => ({ place: null, crew: null, status: "PLANNED", footage: null, notes: null, updatedByName: null, createdAt: new Date(), updatedAt: new Date() }),
  sarUpdate: () => ({ fromStatus: null, note: null, createdAt: new Date() }),
  notification: () => ({ body: null, readAt: null, createdAt: new Date() }),
  sarGuest: () => ({ active: true, sessionVersion: 0, createdAt: new Date() }),
};
const HAS_UPDATED_AT: Model[] = ["attendance", "rating", "sarShoot"];

const newId = () => "demo_" + randomBytes(9).toString("base64url");
const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !(v instanceof Date) && !Array.isArray(v);
const cmpValue = (v: unknown) => (v instanceof Date ? v.getTime() : typeof v === "object" && v !== null ? String(v) : v);
const same = (a: unknown, b: unknown) => cmpValue(a) === cmpValue(b);

type Store = Record<Model, Row[]>;

function matchField(value: unknown, cond: unknown): boolean {
  if (!isPlainObject(cond)) return same(value, cond);
  const insensitive = cond.mode === "insensitive";
  const norm = (v: unknown) => (insensitive && typeof v === "string" ? v.toLowerCase() : v);
  for (const [op, arg] of Object.entries(cond)) {
    const v = cmpValue(value) as number | string | null;
    const a = cmpValue(arg) as number | string | null;
    switch (op) {
      case "mode": break;
      case "equals": if (!same(value, arg)) return false; break;
      case "not": if (isPlainObject(arg) ? matchField(value, arg) : same(value, arg)) return false; break;
      case "in": if (!(arg as unknown[]).some((x) => same(value, x))) return false; break;
      case "notIn": if ((arg as unknown[]).some((x) => same(value, x))) return false; break;
      case "lt": if (v === null || a === null || !(v < a)) return false; break;
      case "lte": if (v === null || a === null || !(v <= a)) return false; break;
      case "gt": if (v === null || a === null || !(v > a)) return false; break;
      case "gte": if (v === null || a === null || !(v >= a)) return false; break;
      case "contains": if (typeof value !== "string" || !String(norm(value)).includes(String(norm(arg)))) return false; break;
      case "startsWith": if (typeof value !== "string" || !String(norm(value)).startsWith(String(norm(arg)))) return false; break;
      default: throw new Error(`Demo database: filter "${op}" is not supported`);
    }
  }
  return true;
}

function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  for (const [key, cond] of Object.entries(where)) {
    if (cond === undefined) continue;
    if (key === "OR") { if (!(cond as Where[]).some((w) => matches(row, w))) return false; continue; }
    if (key === "AND") { const all = Array.isArray(cond) ? cond : [cond]; if (!all.every((w) => matches(row, w as Where))) return false; continue; }
    if (key === "NOT") { const all = Array.isArray(cond) ? cond : [cond]; if (all.some((w) => matches(row, w as Where))) return false; continue; }
    // Compound unique key such as eventId_userId: { eventId, userId }
    if (!(key in row) && isPlainObject(cond) && key.includes("_")) { if (!matches(row, cond)) return false; continue; }
    if (!matchField(row[key], cond)) return false;
  }
  return true;
}

function createDemoDb() {
  const store = seed();

  function compare(model: Model, a: Row, b: Row, orderBy: unknown): number {
    const list = Array.isArray(orderBy) ? orderBy : orderBy ? [orderBy] : [];
    for (const entry of list as Record<string, unknown>[]) {
      for (const [field, spec] of Object.entries(entry)) {
        let av: unknown, bv: unknown, dir: Dir, key = `${model}.${field}`;
        if (isPlainObject(spec)) {
          // One level of relation, e.g. { event: { startsAt: "desc" } }
          const rel = RELATIONS[model]?.[field];
          if (!rel) continue;
          const [target, , local, foreign] = rel;
          const [[f2, d2]] = Object.entries(spec) as [string, Dir][];
          const find = (r: Row) => store[target].find((t) => same(t[foreign], r[local]));
          av = find(a)?.[f2]; bv = find(b)?.[f2]; dir = d2; key = `${target}.${f2}`;
        } else {
          av = a[field]; bv = b[field]; dir = spec as Dir;
        }
        if (same(av, bv)) continue;
        // Postgres puts NULLs last when ascending and first when descending.
        if (av === null || av === undefined) return dir === "asc" ? 1 : -1;
        if (bv === null || bv === undefined) return dir === "asc" ? -1 : 1;
        const order = ENUM_ORDER[key];
        let c: number;
        if (order) c = order.indexOf(String(av)) - order.indexOf(String(bv));
        else if (typeof av === "string" && typeof bv === "string") c = av.localeCompare(bv);
        else c = (cmpValue(av) as number) < (cmpValue(bv) as number) ? -1 : 1;
        return dir === "desc" ? -c : c;
      }
    }
    return 0;
  }

  function relation(model: Model, row: Row, name: string, opts: unknown) {
    const rel = RELATIONS[model]?.[name];
    if (!rel) throw new Error(`Demo database: ${model}.${name} is not a relation`);
    const [target, kind, local, foreign] = rel;
    const o = isPlainObject(opts) ? opts : {};
    if (kind === "one") {
      const t = store[target].find((r) => same(r[foreign], row[local]));
      return t ? shape(target, t, o.include as Record<string, unknown> | undefined, o.select as Record<string, unknown> | undefined) : null;
    }
    return query(target, { ...o, where: { ...(o.where as Where | undefined), [foreign]: row[local] } });
  }

  /** Builds what a query returns for one row: `select` keeps only the named fields (as Prisma does), `include` adds relations. */
  function shape(model: Model, row: Row, include?: Record<string, unknown>, select?: Record<string, unknown>): Row {
    if (select) {
      const out = {} as Row;
      for (const [name, opts] of Object.entries(select)) {
        if (!opts) continue;
        out[name] = RELATIONS[model]?.[name] ? relation(model, row, name, opts) : row[name];
      }
      return out;
    }
    const out: Row = { ...row };
    if (!include) return out;
    for (const [name, opts] of Object.entries(include)) {
      if (opts) out[name] = relation(model, row, name, opts);
    }
    return out;
  }

  function query(model: Model, args: Record<string, unknown> = {}): Row[] {
    let rows = store[model].filter((r) => matches(r, args.where as Where | undefined));
    if (args.orderBy) rows = [...rows].sort((a, b) => compare(model, a, b, args.orderBy));
    if (typeof args.skip === "number") rows = rows.slice(args.skip);
    if (typeof args.take === "number") rows = rows.slice(0, args.take);
    return rows.map((r) => shape(model, r, args.include as Record<string, unknown> | undefined, args.select as Record<string, unknown> | undefined));
  }

  function applyData(model: Model, row: Row, data: Record<string, unknown>) {
    for (const [k, v] of Object.entries(data)) {
      if (v === undefined) continue;
      if (isPlainObject(v) && "increment" in v) row[k] = (Number(row[k]) || 0) + Number(v.increment);
      else if (isPlainObject(v) && "decrement" in v) row[k] = (Number(row[k]) || 0) - Number(v.decrement);
      else if (isPlainObject(v) && "set" in v) row[k] = v.set;
      else row[k] = v;
    }
    if (HAS_UPDATED_AT.includes(model)) row.updatedAt = new Date();
  }

  function insert(model: Model, data: Record<string, unknown>): Row {
    const row = { id: newId(), ...DEFAULTS[model]() } as Row;
    applyData(model, row, data);
    if (model === "user" && store.user.some((u) => same(u.email, row.email))) throw new Error("Demo database: that email is already used");
    store[model].push(row);
    return row;
  }

  function removeWhere(model: Model, where: Where | undefined) {
    const gone = store[model].filter((r) => matches(r, where));
    store[model] = store[model].filter((r) => !gone.includes(r));
    // onDelete: Cascade
    for (const r of gone) {
      if (model === "event") {
        store.attendance = store.attendance.filter((a) => a.eventId !== r.id);
        store.rating = store.rating.filter((a) => a.eventId !== r.id);
      }
      if (model === "user") {
        store.attendance = store.attendance.filter((a) => a.userId !== r.id);
        store.rating = store.rating.filter((a) => a.userId !== r.id);
        removeWhere("task", { assigneeId: r.id });
        store.roleChange = store.roleChange.filter((a) => a.userId !== r.id);
      }
      if (model === "task") store.taskEvent = store.taskEvent.filter((a) => a.taskId !== r.id);
      if (model === "complaint") store.complaintEvent = store.complaintEvent.filter((a) => a.complaintId !== r.id);
      if (model === "gearRequest") store.gearRequestEvent = store.gearRequestEvent.filter((a) => a.requestId !== r.id);
      if (model === "sarShoot") store.sarUpdate = store.sarUpdate.filter((a) => a.shootId !== r.id);
    }
    return gone;
  }

  const delegate = (model: Model) => ({
    findMany: async (args?: Record<string, unknown>) => query(model, args),
    findFirst: async (args?: Record<string, unknown>) => query(model, { ...args, take: 1 })[0] ?? null,
    findUnique: async (args: Record<string, unknown>) => query(model, { ...args, take: 1 })[0] ?? null,
    count: async (args?: Record<string, unknown>) => store[model].filter((r) => matches(r, args?.where as Where | undefined)).length,
    create: async (args: { data: Record<string, unknown>; include?: Record<string, unknown> }) =>
      shape(model, insert(model, args.data), args.include),
    createMany: async (args: { data: Record<string, unknown>[] }) => {
      args.data.forEach((d) => insert(model, d));
      return { count: args.data.length };
    },
    update: async (args: { where: Where; data: Record<string, unknown>; include?: Record<string, unknown> }) => {
      const row = store[model].find((r) => matches(r, args.where));
      if (!row) throw new Error(`Demo database: no ${model} to update`);
      applyData(model, row, args.data);
      return shape(model, row, args.include);
    },
    updateMany: async (args: { where?: Where; data: Record<string, unknown> }) => {
      const rows = store[model].filter((r) => matches(r, args.where));
      rows.forEach((r) => applyData(model, r, args.data));
      return { count: rows.length };
    },
    upsert: async (args: { where: Where; update: Record<string, unknown>; create: Record<string, unknown> }) => {
      const row = store[model].find((r) => matches(r, args.where));
      if (row) { applyData(model, row, args.update); return { ...row }; }
      return { ...insert(model, args.create) };
    },
    delete: async (args: { where: Where }) => {
      const [row] = removeWhere(model, args.where);
      if (!row) throw new Error(`Demo database: no ${model} to delete`);
      return row;
    },
    deleteMany: async (args?: { where?: Where }) => ({ count: removeWhere(model, args?.where).length }),
  });

  const client: Record<string, unknown> = Object.fromEntries(MODELS.map((m) => [m, delegate(m)]));
  client.$connect = async () => {};
  client.$disconnect = async () => {};
  return client as unknown as PrismaClient;
}

/* ------------------------------------------------------------------ *
 * Sample data, placed around today so the calendar is never empty.
 * ------------------------------------------------------------------ */
function seed(): Store {
  const s = Object.fromEntries(MODELS.map((m) => [m, [] as Row[]])) as Store;
  const hash = bcrypt.hashSync(DEMO_PASSWORD, 8);
  const today = localDayKey(new Date());
  const at = (dayOffset: number, time: string) => {
    const d = new Date(`${today}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + dayOffset);
    return parseLocalDateTime(`${d.toISOString().slice(0, 10)}T${time}`)!;
  };
  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000);
  const add = (model: Model, row: Record<string, unknown>) => {
    const full = { id: newId(), ...DEFAULTS[model](), ...row } as Row;
    s[model].push(full);
    return full;
  };

  // ---- People ----
  // One account per role (see DEMO_ACCOUNTS in lib/demo.ts). The Admin is a separate account, not a person here.
  const verified = (n: number) => ({ emailVerifiedAt: daysAgo(n) });
  const lead = add("user", {
    email: "lead@umrt.test", name: "Rafi Ahmed", tag: "TEAM_LEAD", status: "APPROVED", passwordHash: hash, createdAt: daysAgo(120), ...verified(120),
    bio: "Runs the media crew and plans shoots around rover tests.", skills: ["Directing", "Camera", "Drone"], phone: "+880 1700 000001",
    facebookUrl: "https://facebook.com/", portfolioUrl: "https://www.youtube.com/@uiumarsrover",
  });
  const fahim = add("user", {
    email: "fahim@umrt.test", name: "Fahim Chowdhury", tag: "MEMBER", status: "APPROVED", passwordHash: hash, createdAt: daysAgo(110), ...verified(110),
    bio: "Keeps the gear shelf in order. Edits the Botcast.", skills: ["Editing", "Sound", "Design"], phone: "+880 1700 000002",
  });
  const tanvir = add("user", {
    email: "tanvir@umrt.test", name: "Tanvir Hasan", tag: "TEAM_LEAD", status: "APPROVED", passwordHash: hash, createdAt: daysAgo(80), ...verified(80),
    bio: "Leads documentation days.", skills: ["Photography", "Lighting"],
  });
  const member = add("user", {
    email: "member@umrt.test", name: "Nadia Islam", tag: "MEMBER", status: "APPROVED", passwordHash: hash, createdAt: daysAgo(95), ...verified(95),
    bio: "Reels editor and Bangla captions.", skills: ["Editing", "Writing", "Social media"], instagramUrl: "https://instagram.com/",
  });
  const intern = add("user", {
    email: "intern@umrt.test", name: "Ayesha Rahman", tag: "INTERN", status: "APPROVED", passwordHash: hash, createdAt: daysAgo(20), ...verified(20),
    skills: ["Camera"],
  });
  add("user", { email: "newbie@umrt.test", name: "Sadia Karim", phone: "+880 1700 000006", status: "PENDING", passwordHash: hash, createdAt: daysAgo(1), ...verified(1) });
  add("user", { email: "notyet@umrt.test", name: "Imran Hossain", phone: "+880 1700 000007", status: "PENDING", passwordHash: hash, createdAt: daysAgo(0) });
  // The leader of another sub-team: SAR section only, so not one of the people above.
  add("sarGuest", { username: DEMO_GUEST_USERNAME, name: "Karim Uddin", subTeam: "Arm", passwordHash: hash, createdAt: daysAgo(8) });
  const crew = [lead, member, intern, tanvir, fahim];
  const adminActor = { byName: "Admin", byRole: "ADMIN" };
  const leadActor = { byName: "Rafi Ahmed", byRole: "TEAM_LEAD" };
  add("roleChange", { userId: lead.id, fromTag: null, toTag: "TEAM_LEAD", ...adminActor, createdAt: daysAgo(119) });
  add("roleChange", { userId: fahim.id, fromTag: null, toTag: "INTERN", ...adminActor, createdAt: daysAgo(109) });
  add("roleChange", { userId: fahim.id, fromTag: "INTERN", toTag: "MEMBER", ...leadActor, createdAt: daysAgo(60) });
  add("roleChange", { userId: member.id, fromTag: null, toTag: "MEMBER", ...adminActor, createdAt: daysAgo(94) });
  add("roleChange", { userId: tanvir.id, fromTag: "MEMBER", toTag: "TEAM_LEAD", ...adminActor, createdAt: daysAgo(40) });
  add("roleChange", { userId: intern.id, fromTag: null, toTag: "INTERN", ...adminActor, createdAt: daysAgo(19) });

  // ---- Tests and shoots ----
  const ev = (o: number, time: string, type: "TEST" | "SHOOT", title: string, extra: Record<string, unknown> = {}) =>
    add("event", { title, type, startsAt: at(o, time), createdBy: "Rafi Ahmed", ...extra });
  const past = [
    ev(-13, "10:00", "TEST", "Line-follow autonomous run", { endsAt: at(-13, "12:30"), location: "UIU field, north lawn", instructions: "Bring the spare battery pack and the laptop with the latest build.\nMedia: wide shots of the full run for the documentation log." }),
    ev(-10, "15:00", "SHOOT", "Reels shoot: thermal camera explainer", { endsAt: at(-10, "17:00"), location: "Robotics lab, level 2", instructions: "Script is in the team drive. Two takes per line. Ring light + lav mic." }),
    ev(-6, "10:00", "TEST", "Long-range communication test", { endsAt: at(-6, "13:00"), location: "Campus rooftop", instructions: "Comms team leads. Media films the base station and the rover handover." }),
    ev(-3, "16:30", "SHOOT", "Botcast S01E02 recording", { endsAt: at(-3, "18:30"), location: "Media room", instructions: "Three mics, two cameras. Guests arrive 16:15." }),
    ev(-1, "11:00", "TEST", "Robotic arm pick-and-place test", { location: "Robotics lab, level 2" }),
  ];
  ev(0, "15:00", "SHOOT", "Documentation day: rover build log", { endsAt: at(0, "18:00"), location: "Workshop", instructions: "Close-ups of the new suspension. Photo + B-roll for the build log." });
  ev(2, "10:00", "TEST", "Autonomous navigation dry run", { endsAt: at(2, "12:00"), location: "UIU field, north lawn", instructions: "Full dry run of the competition course. Media: drone shots if wind allows." });
  ev(2, "16:00", "SHOOT", "2-minute robotics film: meet Aurion", { endsAt: at(2, "18:00"), location: "UIU field, north lawn", instructions: "Golden hour. Hero shots of the rover, then the team walk-in." });
  ev(6, "09:30", "TEST", "Terrain traverse test", { location: "Sand pit behind the workshop" });
  ev(9, "14:00", "SHOOT", "Reels shoot: how GPS works", { location: "Media room", instructions: "Green screen. Keep it under 60 seconds." });
  ev(15, "10:00", "TEST", "Competition rehearsal", { endsAt: at(15, "16:00"), location: "UIU field", instructions: "Whole team. Media covers every stage for the competition video." });
  ev(-20, "10:00", "TEST", "Wheel and motor bench test", { location: "Workshop" });

  // ---- Attendance and ratings for past events ----
  const pattern: Record<string, ("PRESENT" | "LATE" | "ABSENT" | "EXCUSED")[]> = {
    [lead.id]: ["PRESENT", "PRESENT", "PRESENT", "PRESENT", "PRESENT"],
    [member.id]: ["PRESENT", "LATE", "PRESENT", "PRESENT", "ABSENT"],
    [intern.id]: ["EXCUSED", "PRESENT", "PRESENT", "LATE", "PRESENT"],
    [tanvir.id]: ["PRESENT", "PRESENT", "ABSENT", "PRESENT", "PRESENT"],
    [fahim.id]: ["LATE", "PRESENT", "PRESENT", "EXCUSED", "PRESENT"],
  };
  const notes = ["Great framing on the wide shots.", "Audio levels were spot on.", "Came prepared with the shot list.", "Needs to check focus before rolling.", "Kept the crew on schedule."];
  past.forEach((e, i) => {
    crew.forEach((u, j) => {
      const status = pattern[u.id][i];
      add("attendance", { eventId: e.id, userId: u.id, status });
      if ((status === "PRESENT" || status === "LATE") && u.tag !== "TEAM_LEAD") {
        const score = Math.max(2, Math.min(5, 5 - ((i + j * 2) % 3) - (status === "LATE" ? 1 : 0)));
        add("rating", { eventId: e.id, userId: u.id, score, note: notes[(i + j) % notes.length], ratedBy: "Rafi Ahmed" });
      }
    });
  });

  // ---- Gear we have ----
  const gear: [string, string, string, string?][] = [
    ["Sony ZV-E10 camera", "Camera", "Cabinet A, top shelf", "Main reels camera. Battery lasts about 80 minutes."],
    ["Sigma 16mm f/1.4 lens", "Lens", "Cabinet A, top shelf"],
    ["Godox SL60W light", "Light", "Cabinet B", "Use with the 70 cm softbox."],
    ["Rode Wireless GO II", "Audio", "Cabinet A, drawer 1", "Charge both transmitters the night before a shoot."],
    ["DJI RS 3 Mini gimbal", "Stand / rig", "Cabinet B"],
    ["Spare rover wheel", "Robot part", "Workshop wall rack", "For close-up shots of the suspension."],
    ["20,000 mAh power bank", "Cable / power", "Cabinet A, drawer 2"],
  ];
  gear.forEach(([name, category, location, note]) => add("component", { name, category, location, note: note ?? null, imageUrl: name.includes("rover") ? "/brand/aurion.jpg" : null }));

  // ---- The older to-buy list (from before gear requests) ----
  add("neededItem", { name: "Gimbal battery", quantity: 2, priceRm: "900.00", requestedBy: "Rafi Ahmed", bought: true, boughtAt: daysAgo(25), createdAt: daysAgo(30) });

  // ---- Gear requests and their purchase history ----
  const gearReq = (row: Record<string, unknown>, steps: [string | null, string, string, string, number, string?][]) => {
    const r = add("gearRequest", row);
    steps.forEach(([from, to, byName, byRole, ago, note]) => add("gearRequestEvent", { requestId: r.id, fromStatus: from, toStatus: to, byName, byRole, note: note ?? null, createdAt: daysAgo(ago) }));
    return r;
  };
  gearReq({ itemName: "Lavalier mic (wired backup)", quantity: 2, estPrice: "1450.00", reason: "The wireless kit died mid-interview twice.", requestedById: member.id, requestedByName: "Nadia Islam", createdAt: daysAgo(4) },
    [[null, "PENDING", "Nadia Islam", "MEMBER", 4]]);
  gearReq({ itemName: "128 GB V30 SD card", quantity: 3, estPrice: "1800.00", reason: "Not enough cards for a full competition day.", requestedById: intern.id, requestedByName: "Ayesha Rahman", createdAt: daysAgo(2) },
    [[null, "PENDING", "Ayesha Rahman", "INTERN", 2]]);
  gearReq({ itemName: "Variable ND filter, 67 mm", quantity: 1, estPrice: "3200.00", reason: "Golden-hour shots on the field are blown out.", link: "https://www.daraz.com.bd/", status: "APPROVED", reviewNote: "Buy before the Aurion film.", requestedById: lead.id, requestedByName: "Rafi Ahmed", createdAt: daysAgo(6) },
    [[null, "PENDING", "Rafi Ahmed", "TEAM_LEAD", 6], ["PENDING", "APPROVED", "Admin", "ADMIN", 5, "Buy before the Aurion film."]]);
  gearReq({ itemName: "Collapsible softbox, 90 cm", quantity: 1, estPrice: "4200.00", reason: "Softer light for Botcast faces.", status: "PURCHASED", requestedById: fahim.id, requestedByName: "Fahim Chowdhury", createdAt: daysAgo(12) },
    [[null, "PENDING", "Fahim Chowdhury", "MEMBER", 12], ["PENDING", "APPROVED", "Rafi Ahmed", "TEAM_LEAD", 11], ["APPROVED", "PURCHASED", "Rafi Ahmed", "TEAM_LEAD", 3]]);
  gearReq({ itemName: "Second drone", quantity: 1, estPrice: "95000.00", reason: "Two angles of the rover at once.", status: "REJECTED", reviewNote: "Not this semester.", requestedById: member.id, requestedByName: "Nadia Islam", createdAt: daysAgo(20) },
    [[null, "PENDING", "Nadia Islam", "MEMBER", 20], ["PENDING", "REJECTED", "Admin", "ADMIN", 18, "Not this semester."]]);

  // ---- Tasks, with their history ----
  const task = (row: Record<string, unknown>, steps: [string, string, string, number, string?, string?][]) => {
    const t = add("task", row);
    steps.forEach(([kind, byName, byRole, ago, note, link]) => add("taskEvent", { taskId: t.id, kind, byName, byRole, note: note ?? null, link: link ?? null, createdAt: daysAgo(ago) }));
    return t;
  };
  task({ title: "Edit the thermal camera reel", details: "First cut by Friday. Add Bangla captions.", dueDate: at(2, "23:59"), status: "IN_PROGRESS", assigneeId: member.id, assignedBy: "Rafi Ahmed" },
    [["assigned", "Rafi Ahmed", "TEAM_LEAD", 5], ["started", "Nadia Islam", "MEMBER", 3]]);
  task({ title: "Upload Botcast S01E02 to YouTube", details: "Thumbnail is in the team drive.", dueDate: at(4, "23:59"), status: "TODO", assigneeId: member.id, assignedBy: "Rafi Ahmed" },
    [["assigned", "Rafi Ahmed", "TEAM_LEAD", 2]]);
  task({ title: "Write the shot list for 'meet Aurion'", dueDate: at(1, "23:59"), status: "SUBMITTED_FOR_REVIEW", assigneeId: intern.id, assignedBy: "Rafi Ahmed",
    submission: "12 shots: rover hero, wheel close-ups, team walk-in, drone reveal.", submissionLink: "https://docs.google.com/" },
    [["assigned", "Rafi Ahmed", "TEAM_LEAD", 4], ["started", "Ayesha Rahman", "INTERN", 3], ["submitted", "Ayesha Rahman", "INTERN", 0, "12 shots: rover hero, wheel close-ups, team walk-in, drone reveal.", "https://docs.google.com/"]]);
  task({ title: "Bangla captions for the comms test video", status: "CHANGES_REQUESTED", assigneeId: fahim.id, assignedBy: "Tanvir Hasan",
    submission: "Captions done.", reviewNote: "Two lines are out of sync after 0:40. Please fix and resubmit." },
    [["assigned", "Tanvir Hasan", "TEAM_LEAD", 6], ["submitted", "Fahim Chowdhury", "MEMBER", 2, "Captions done."], ["changes requested", "Tanvir Hasan", "TEAM_LEAD", 1, "Two lines are out of sync after 0:40. Please fix and resubmit."]]);
  task({ title: "Back up the comms test footage", status: "COMPLETED", assigneeId: member.id, assignedBy: "Rafi Ahmed", submission: "Copied to the team drive and the external disk.", reviewNote: "Thanks!" },
    [["assigned", "Rafi Ahmed", "TEAM_LEAD", 6], ["submitted", "Nadia Islam", "MEMBER", 5, "Copied to the team drive and the external disk."], ["approved", "Rafi Ahmed", "TEAM_LEAD", 5, "Thanks!"]]);
  task({ title: "Archive last semester's photos", status: "DONE", assigneeId: tanvir.id, assignedBy: "Rafi Ahmed" }, []);
  task({ title: "Cut a 15-second teaser from the build log", details: "Open task: any member free this week can pick it up.", dueDate: at(5, "23:59"), status: "TODO", assignedBy: "Rafi Ahmed" },
    [["posted as open task", "Rafi Ahmed", "TEAM_LEAD", 1]]);
  task({ title: "Clean and label the SD cards", status: "TODO", assignedBy: "Admin" }, [["posted as open task", "Admin", "ADMIN", 2]]);

  // ---- Complaints (anonymous: no link to who sent them) ----
  add("complaint", { category: "Equipment", body: "The ring light was left without charging twice this week.", createdOn: new Date(`${today}T00:00:00Z`) });
  const c2 = add("complaint", { category: "Schedule", body: "Shoot times sometimes change the same morning. More notice would help.", createdOn: daysAgo(6), resolved: true });
  add("complaintEvent", { complaintId: c2.id, action: "resolved", note: "Shoot times are now fixed by 8 PM the night before.", ...leadActor, createdAt: daysAgo(4) });
  add("complaint", { category: "Other", body: "The media room door doesn't lock properly.", createdOn: daysAgo(30), resolved: false });

  // ---- SAR shoots (System Analysis and Review videos, from January) ----
  const jan = (day: number, time: string) => parseLocalDateTime(`${new Date().getUTCFullYear() + (new Date().getUTCMonth() === 11 ? 1 : 0)}-01-${String(day).padStart(2, "0")}T${time}`)!;
  const log = (shootId: string, steps: [kind: string, from: string | null, to: string, by: string, days: number, note?: string][]) => {
    for (const [kind, fromStatus, status, byName, days, note] of steps) add("sarUpdate", { shootId, kind, fromStatus, status, byName, note: note ?? null, createdAt: daysAgo(days) });
  };
  const radio = add("sarShoot", { date: at(-3, "15:00"), subTeam: "Communication", topic: "Long-range radio test, B-roll", place: "UIU field", crew: "Nadia Islam, Fahim Chowdhury", status: "SAVED", footage: "D:\\UMRT\\SAR\\Communication\\2026-12 radio test", createdByName: "Rafi Ahmed", createdAt: daysAgo(10) });
  log(radio.id, [["added", null, "PLANNED", "Rafi Ahmed", 10], ["status", "PLANNED", "SHOT", "Nadia Islam", 3, "Got the 2 km run from both ends."], ["status", "SHOT", "SAVED", "Fahim Chowdhury", 2, "Copied to the media PC."]]);
  const drive = add("sarShoot", { date: at(-14, "11:00"), subTeam: "Electrical", topic: "Battery swap and power board walkthrough", place: "Rover lab", crew: "Tanvir Hasan, Ayesha Rahman", status: "DONE", footage: "https://drive.google.com/", notes: "Final cut is 2:10.", createdByName: "Tanvir Hasan", createdAt: daysAgo(20), updatedByName: "Rafi Ahmed" });
  log(drive.id, [["added", null, "PLANNED", "Tanvir Hasan", 20], ["status", "PLANNED", "SHOT", "Tanvir Hasan", 14], ["status", "SHOT", "SAVED", "Ayesha Rahman", 13], ["status", "SAVED", "EDITING", "Nadia Islam", 11, "First cut started."], ["status", "EDITING", "REVIEW", "Nadia Islam", 7, "Draft on Drive for review."], ["status", "REVIEW", "DONE", "Rafi Ahmed", 5, "Approved. Uploaded to the SAR folder."]]);
  add("sarShoot", { date: jan(6, "10:00"), subTeam: "Autonomous", topic: "Waypoint navigation run, drone + ground camera", place: "UIU field", crew: "Rafi Ahmed, Nadia Islam", status: "PLANNED", notes: "Bring both SD cards and the ND filter.", createdByName: "Rafi Ahmed", createdAt: daysAgo(2) });
  add("sarShoot", { date: jan(9, "14:30"), subTeam: "Arm", topic: "Pick-and-place close-ups", place: "Rover lab", crew: "Tanvir Hasan", status: "PLANNED", footage: "https://drive.google.com/", createdByName: "Tanvir Hasan", createdAt: daysAgo(1) });
  add("sarShoot", { date: jan(13, "09:00"), subTeam: "Science", topic: "Soil sample interview with the science lead", place: "Rover lab", crew: "Fahim Chowdhury, Ayesha Rahman", status: "PLANNED", createdByName: "Rafi Ahmed", createdAt: daysAgo(1) });

  // ---- Notifications (the bell) ----
  const note = (recipient: string, kind: string, title: string, href: string, days: number, body: string | null = null, read = false) =>
    add("notification", { recipient, kind, title, href, body, createdAt: daysAgo(days), readAt: read ? daysAgo(days) : null });
  note("admin", "people", "Sadia Karim is waiting for approval", "/members?tab=people", 1, "newbie@umrt.test");
  for (const r of ["admin", lead.id]) {
    note(r, "task", "Ayesha Rahman submitted: Write the shot list for 'meet Aurion'", "/tasks", 0.1, "12 shots: rover hero, wheel close-ups, team walk-in, drone reveal.");
    note(r, "gear", "Ayesha Rahman asked for 128 GB V30 SD card × 3", "/components#requests", 2, "Not enough cards for a full competition day.");
  }
  note(member.id, "task", "New task: Upload Botcast S01E02 to YouTube", "/tasks", 2, "From Rafi Ahmed");
  note(member.id, "task", "Approved: Back up the comms test footage", "/tasks", 5, "Thanks!", true);
  note(intern.id, "people", "You're in! Your role is Intern", "/profile", 19, "Set up your profile so the team knows what you do.", true);

  return s;
}

const g = globalThis as unknown as { __umrtDemoDb?: PrismaClient };
/** One shared in-memory database per server process (survives hot reloads in development). */
export function demoDb(): PrismaClient {
  return (g.__umrtDemoDb ??= createDemoDb());
}
