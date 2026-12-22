"use client";

import { useEffect, useState } from "react";
import type { FruitType } from "../../../supabase/functions/_shared/generateFruit";
import type { DashboardData, MatchRun } from "../../../supabase/functions/_shared/match-data";
import { minimumDirectionalFit, type Candidate, type Direction, type PreferenceCheck } from "../../../supabase/functions/_shared/matching";
import { useMatchmakingStore } from "../../lib/store";
import { fetchJsonWithTimeout, formatDate, runEffect } from "../../lib/utils";

const fruitIcons = { apple: "🍎", orange: "🍊" } as const;
const fruitNames = { apple: "Apple", orange: "Orange" } as const;
const traitNames = {
  size: "Size", weight: "Weight", hasStem: "Stem", hasLeaf: "Leaf",
  hasWorm: "Worm", shineFactor: "Shine", hasChemicals: "Chemicals",
};
const percent = (score: number | null | undefined) => score == null ? "—" : `${Math.round(score * 100)}%`;

function getDashboard() {
  return runEffect(fetchJsonWithTimeout<DashboardData>("/api/match", { cache: "no-store" }, 13_000));
}

function FruitIcon({ type }: { type: FruitType }) {
  return <span className={`fruit-icon fruit-icon-${type}`} aria-hidden="true">{fruitIcons[type]}</span>;
}

export function MatchmakingDashboard() {
  const { fruitType, selectedKey, chooseFruit, selectConversation } = useMatchmakingStore();
  const [data, setData] = useState<DashboardData>();
  const [latest, setLatest] = useState<MatchRun>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [dashboardError, setDashboardError] = useState(false);

  const selected = latest?.key === selectedKey
    ? latest
    : data?.recent.find((run) => run.key === selectedKey) ?? data?.recent[0];
  const pending = selected?.notificationStatus === "pending" || data?.recent.some((run) => run.notificationStatus === "pending");

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const result = await getDashboard();
        if (cancelled) return;
        setData(result);
        setDashboardError(false);
        setLatest((run) => run && (result.recent.find(({ key }) => key === run.key) ?? run));
      } catch {
        if (!cancelled) setDashboardError(true);
      }
      if (!cancelled && pending) timer = setTimeout(load, 1800);
    }
    void load();
    return () => { cancelled = true; clearTimeout(timer); };
  }, [pending]);

  async function startConversation() {
    setBusy(true);
    setError(undefined);
    try {
      const response = await fetch(`/api/match?type=${fruitType}`, { method: "POST" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "Could not start the conversation.");
      const run: MatchRun = result;
      setLatest(run);
      selectConversation(run.key);
      try {
        setData(await getDashboard());
        setDashboardError(false);
      } catch {
        setDashboardError(true);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Could not start the conversation.");
    } finally {
      setBusy(false);
    }
  }

  const apples = data?.fruitCounts.find(({ type }) => type === "apple")?.count ?? 0;
  const oranges = data?.fruitCounts.find(({ type }) => type === "orange")?.count ?? 0;
  const matchRate = data?.totalRuns ? data.matchedRuns / data.totalRuns : null;

  return (
    <div className="workspace">
      <header className="topbar">
        <div className="topbar-inner">
          <a className="brand" href="/dashboard"><span className="brand-icon" aria-hidden="true">🍐</span> Pearings</a>
          <span className="workspace-label">Matchmaking dashboard</span>
        </div>
      </header>

      <main className="dashboard">
        <section className="overview" aria-labelledby="overview">
          <div className="overview-heading">
            <div>
              <h1 id="overview">Matchmaking overview</h1>
              <p>Pair apples and oranges by what each fruit is looking for.</p>
            </div>
            <div className="pool"><span>🍎 <b>{data ? apples : "—"}</b> apples</span><span>🍊 <b>{data ? oranges : "—"}</b> oranges</span></div>
          </div>
          <div className="metrics">
            <Metric title="Conversations" value={data?.totalRuns ?? "—"} detail="Matchmaking runs started" />
            <Metric title="Match rate" value={percent(matchRate)} detail={data?.totalRuns ? `${data.matchedRuns} of ${data.totalRuns} runs found a match` : `Both sides must reach ${percent(minimumDirectionalFit)}`} />
            <Metric title="Average mutual fit" value={percent(data?.averageScore)} detail="Across recommended pairs" />
            <Metric title="Results delivered" value={data?.messagesSent ?? "—"} detail="Runs with generated messages" />
          </div>
          {dashboardError && (
            <p role="alert" className="notice">Could not load dashboard data. Check that Supabase and SurrealDB are running.{" "}
              <button type="button" onClick={() => void getDashboard().then((result) => { setData(result); setDashboardError(false); }).catch(() => setDashboardError(true))}>Retry</button>
            </p>
          )}
        </section>

        <div className="work-grid">
          <section className="panel conversation" aria-labelledby="conversation">
            <div className="panel-header">
              <div>
                <h2 id="conversation">Conversation</h2>
                <p>Introduce a fruit to the matchmaking pool.</p>
              </div>
              <div className="run-controls">
                <div className="fruit-toggle" role="group" aria-label="Incoming fruit">
                  <button type="button" aria-pressed={fruitType === "apple"} disabled={busy} onClick={() => chooseFruit("apple")}>🍎 Apple</button>
                  <button type="button" aria-pressed={fruitType === "orange"} disabled={busy} onClick={() => chooseFruit("orange")}>🍊 Orange</button>
                </div>
                <button className="start-button" type="button" disabled={busy} onClick={startConversation}>
                  {busy ? "Starting…" : "New conversation"} <span aria-hidden="true">↗</span>
                </button>
              </div>
            </div>
            <div className="conversation-body" aria-busy={busy}>
              {error && <p className="notice" role="alert">{error}</p>}
              {busy ? (
                <div className="empty" role="status"><FruitIcon type={fruitType} /><h3>Finding compatible fruit…</h3><p>Checking preferences in both directions.</p></div>
              ) : selected ? (
                <Transcript key={selected.key} run={selected} />
              ) : (
                <div className="empty">
                  <div className="empty-fruits"><FruitIcon type="apple" /><FruitIcon type="orange" /></div>
                  <h3>Start a conversation</h3>
                  <p>Choose a fruit to see its introduction, preferences, and matching results.</p>
                </div>
              )}
            </div>
          </section>

          <aside className="panel ranking" aria-labelledby="ranking">
            <div className="panel-header">
              <div>
                <h2 id="ranking">Candidate ranking</h2>
                <p>{selected && !busy ? `${selected.candidateCount} checked · ${selected.ranked.length} shown` : "Scored on preferences from both sides"}</p>
              </div>
            </div>
            {selected && !busy && selected.ranked.length > 0 ? (
              <ol className="candidate-list" key={selected.key}>
                {selected.ranked.map((candidate, index) => (
                  <CandidateRow key={candidate.fruit.id} candidate={candidate} incomingType={selected.incoming.type} recommended={index === 0 && selected.matched} />
                ))}
              </ol>
            ) : <p className="panel-empty">{selected && !busy ? "The opposite fruit pool is empty." : "Ranked candidates will appear here."}</p>}
          </aside>
        </div>

        <section className="panel history" aria-labelledby="history">
          <div className="panel-header"><div><h2 id="history">Recent conversations</h2><p>Select a run to review the transcript and scores.</p></div></div>
          {data?.recent.length ? (
            <div className="table-scroll">
              <table>
                <thead><tr><th scope="col">Incoming fruit</th><th scope="col">Outcome</th><th scope="col">Best mutual fit</th><th scope="col">Messages</th><th scope="col">Started</th></tr></thead>
                <tbody>
                  {data.recent.map((run) => (
                    <tr key={run.key} className={selected?.key === run.key ? "selected-row" : undefined}>
                      <td><button type="button" onClick={() => selectConversation(run.key)} aria-pressed={selected?.key === run.key}><FruitIcon type={run.incoming.type} /> {fruitNames[run.incoming.type]}</button></td>
                      <td>{run.matched ? <span className="badge">Match found</span> : "No match"}</td>
                      <td>{percent(run.score)}</td>
                      <td>{run.notificationStatus === "sent" ? "Delivered" : run.notificationStatus === "pending" ? "Pending" : "Unavailable"}</td>
                      <td><time dateTime={run.createdAt}>{formatDate(run.createdAt)}</time></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <p className="panel-empty">{data ? "Conversations will appear here after your first run." : "Waiting for matchmaking data."}</p>}
        </section>
      </main>
    </div>
  );
}

function Metric({ title, value, detail }: { title: string; value: number | string; detail: string }) {
  return <div className="metric"><h2>{title}</h2><strong>{value}</strong><p>{detail}</p></div>;
}

function Transcript({ run }: { run: MatchRun }) {
  const best = run.ranked[0];
  return (
    <div className="transcript">
      <div className="message incoming">
        <FruitIcon type={run.incoming.type} />
        <div><h3>Incoming {run.incoming.type}</h3><p>{run.introduction}</p><p>{run.preferences}</p></div>
      </div>

      <div className="outcome">
        <div>
          <h3>{run.matched ? "Match found" : "No match this round"}</h3>
          <p>{run.matched ? `${run.candidateCount} candidates checked` : `A match needs at least ${percent(minimumDirectionalFit)} fit on both sides.`}</p>
        </div>
        {run.matched && <strong>{percent(best?.mutualScore)} <small>mutual fit</small></strong>}
      </div>

      {run.messages && (
        <>
          <ResultMessage to={run.incoming.type} message={run.messages.incoming} />
          {run.messages.partner && best && <ResultMessage to={best.fruit.type} message={run.messages.partner} />}
        </>
      )}
      {run.notificationStatus === "pending" && <p className="notice" role="status">Preparing match messages…</p>}
      {run.notificationStatus === "failed" && <p className="notice" role="status">{run.notificationError ?? "Match messages are unavailable."}</p>}
    </div>
  );
}

function ResultMessage({ to, message }: { to: FruitType; message: string }) {
  return (
    <div className="message result">
      <span className="fruit-icon matchmaker-icon" aria-hidden="true">🍐</span>
      <div><h3>Matchmaker <span>→ {fruitNames[to]}</span></h3><p>{message}</p></div>
    </div>
  );
}

function CandidateRow({ candidate, incomingType, recommended }: { candidate: Candidate; incomingType: FruitType; recommended: boolean }) {
  const type = candidate.fruit.type;
  const id = candidate.fruit.id.replace(/^fruit:/, "");
  const label = id.startsWith("seed_") ? id.slice(5) : id.slice(0, 6);
  return (
    <li className={recommended ? "recommended" : undefined}>
      <details>
        <summary>
          <FruitIcon type={type} />
          <span className="candidate-name">{fruitNames[type]} {label}{recommended && <small>Recommended</small>}</span>
          <strong>{percent(candidate.mutualScore)}</strong>
        </summary>
        <div className="candidate-details">
          <Fit label={`${fruitNames[incomingType]} preferences`} fit={candidate.incomingFit} />
          <Fit label={`${fruitNames[type]} preferences`} fit={candidate.partnerFit} />
        </div>
      </details>
    </li>
  );
}

function Fit({ label, fit }: { label: string; fit: Direction }) {
  return (
    <div className="fit">
      <div className="fit-heading"><b>{label}</b><span>{percent(fit.score)}</span></div>
      <progress value={fit.score} max={1} aria-label={label} />
      {fit.checks.length ? <ul>{fit.checks.map((check) => (
        <li key={check.trait}><span>{traitNames[check.trait]} · {describePreference(check.wanted)}</span><span className={`check-${check.status}`}>{check.status}</span></li>
      ))}</ul> : <p>No preferences specified.</p>}
    </div>
  );
}

function describePreference(wanted: PreferenceCheck["wanted"]): string {
  if (Array.isArray(wanted)) return wanted.join(" or ");
  if (typeof wanted === "boolean") return wanted ? "yes" : "no";
  if (typeof wanted === "string") return wanted;
  if (wanted.min !== undefined && wanted.max !== undefined) return `${wanted.min}–${wanted.max}`;
  if (wanted.min !== undefined) return `≥ ${wanted.min}`;
  return wanted.max === undefined ? "any value" : `≤ ${wanted.max}`;
}
