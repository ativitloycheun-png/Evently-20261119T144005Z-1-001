export default function Loading() {
  return <div aria-busy="true" aria-label="กำลังโหลด"><div className="skeleton" style={{ height: 36, width: 260, marginBottom: 22 }} /><div className="stats">{[0, 1, 2, 3].map((i) => <div key={i} className="skeleton" style={{ height: 112 }} />)}</div><div className="skeleton" style={{ height: 260 }} /></div>;
}
