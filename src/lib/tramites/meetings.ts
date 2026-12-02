import type { Meeting } from "./types";

type Row = {
  tramite_id: string;
  code: string;
  client_name: string;
  meeting_at: string;
  platform: string;
  link: string;
  full_name: string;
};

/** Agrupa firmantes citados a la misma hora del mismo trámite en una sola cita. */
export function groupMeetings(rows: Row[]): Meeting[] {
  const map = new Map<string, Meeting>();
  for (const r of rows) {
    const key = `${r.tramite_id}|${new Date(r.meeting_at).getTime()}`;
    const m = map.get(key);
    if (m) {
      m.signers.push(r.full_name);
      if (!m.platform && r.platform) m.platform = r.platform;
      if (!m.link && r.link) m.link = r.link;
    } else {
      map.set(key, {
        tramite_id: r.tramite_id, code: r.code, client_name: r.client_name, meeting_at: r.meeting_at,
        platform: r.platform, link: r.link, signers: [r.full_name],
      });
    }
  }
  return [...map.values()].sort((a, b) => a.meeting_at.localeCompare(b.meeting_at));
}
