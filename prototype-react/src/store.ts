import { create } from 'zustand'
import { seed } from './data'
import type { Segment, Page, Output, Conn, Namespace, SkuSet, User, Group } from './data'

export interface Draft { page: string; keyType: string; groups: Group[]; conns: ('AND' | 'OR')[]; cloned: string; editId?: number }

interface State {
  role: 'admin' | 'user'
  segs: Segment[]; pages: Page[]; outs: Output[]; conns: Conn[]; ns: Namespace[]; skus: SkuSet[]; users: User[]
  draft: Draft | null
  busy: Record<number, boolean>
  setBusy: (id: number, v: boolean) => void
  applyCrons: (m: Map<number, string>) => void
  setRole: (r: 'admin' | 'user') => void
  setDraft: (d: Draft | null) => void
  addSeg: (s: Segment) => void
  patchSeg: (id: number, p: Partial<Segment>) => void
  patchPage: (name: string, p: Partial<Page>) => void
  addPage: (p: Page) => void
  addNs: (code: string) => void
  addConn: (c: Conn) => void
  upsertOut: (o: Output, oldName?: string) => void
  addSku: (s: SkuSet) => void
}

export const useApp = create<State>((set) => ({
  role: 'admin',
  ...seed,
  draft: null,
  busy: {},
  setBusy: (id, v) => set((st) => ({ busy: { ...st.busy, [id]: v } })),
  applyCrons: (m) => set((st) => ({ segs: st.segs.map((x) => (m.has(x.id) ? { ...x, cron: m.get(x.id)! } : x)) })),
  setRole: (role) => set({ role }),
  setDraft: (draft) => set({ draft }),
  addSeg: (s) => set((st) => ({ segs: [s, ...st.segs] })),
  patchSeg: (id, p) => set((st) => ({ segs: st.segs.map((s) => (s.id === id ? { ...s, ...p } : s)) })),
  patchPage: (name, p) => set((st) => ({ pages: st.pages.map((x) => (x.name === name ? { ...x, ...p } : x)) })),
  addPage: (p) => set((st) => ({ pages: [...st.pages, p] })),
  addNs: (code) => set((st) => ({ ns: [...st.ns, { code, keys: [] }] })),
  addConn: (c) => set((st) => ({ conns: [...st.conns, c] })),
  upsertOut: (o, oldName) => set((st) => ({ outs: oldName ? st.outs.map((x) => (x.name === oldName ? o : x)) : [...st.outs, o] })),
  addSku: (s) => set((st) => ({ skus: [s, ...st.skus.filter((x) => x.n !== s.n)] })),
}))
