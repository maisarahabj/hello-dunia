import { percentage } from './format.js'
const colors = ['#65a95c', '#eca602', '#9d73aa', '#c8694d']

export function ExecutionOutcomeChart({ stats }) {
  return <div className="journey-outcome">
    <svg viewBox="0 0 160 160" role="img" aria-label={stats.total ? `Execution outcomes for ${stats.total} code runs. Counts and percentages appear in the legend.` : 'No code executions yet'}>
      <circle cx="80" cy="80" r="58" fill="none" stroke="#eee5d1" strokeWidth="22" />
      {stats.distribution.map((item, i) => {
        const length = stats.total ? item.count / stats.total * 100 : 0
        const start = stats.total ? stats.distribution.slice(0, i).reduce((sum, row) => sum + row.count, 0) / stats.total * 100 : 0
        return <circle key={item.id} cx="80" cy="80" r="58" fill="none" stroke={colors[i]} strokeWidth="22" pathLength="100" strokeDasharray={`${length} ${100 - length}`} strokeDashoffset={-start} transform="rotate(-90 80 80)"><title>{item.label}: {item.count}, {percentage(item.percentage)}</title></circle>
      })}
      <text x="80" y="78" textAnchor="middle" className="journey-chart-total">{stats.total}</text><text x="80" y="99" textAnchor="middle">code runs</text>
    </svg>
    <ul className="journey-legend">{stats.distribution.map((item, i) => <li key={item.id}><span className="journey-swatch" style={{ backgroundColor: colors[i] }} /><span>{item.label}</span><strong>{item.count} <small>({percentage(item.percentage)})</small></strong></li>)}</ul>
  </div>
}

export function ExecutionTrendChart({ trend }) {
  if (!trend.length) return <p className="journey-empty">No saved code runs in this period. Your first run will give this chart its starting point.</p>
  const left = 40, right = 550, top = 18, bottom = 174
  const dates = trend.map(row => Date.parse(row.date)), first = Math.min(...dates), span = Math.max(...dates) - first
  const x = row => span ? left + (Date.parse(row.date) - first) / span * (right - left) : (left + right) / 2
  const y = value => bottom - value / 100 * (bottom - top)
  return <>
    <div className="journey-trend-legend"><span>— Execution success</span><span>┄ Validation passes</span></div>
    <svg viewBox="0 0 580 218" role="img" aria-label={`Execution success and validation pass rates for ${trend.length} days with code runs. Expand the data table for exact values.`}>
      {[0, 50, 100].map(value => <g key={value}><line x1={left} y1={y(value)} x2={right} y2={y(value)} stroke="#e3d3b1" /><text x="4" y={y(value) + 4}>{value}%</text></g>)}
      {[['successRate', '#55923e'], ['validationRate', '#9d73aa']].map(([field, color]) => <g key={field}>
        <polyline points={trend.map(row => `${x(row)},${y(row[field])}`).join(' ')} fill="none" stroke={color} strokeWidth="3" strokeDasharray={field === 'validationRate' ? '6 4' : undefined} />
        {trend.map(row => <circle key={row.date} cx={x(row)} cy={y(row[field])} r="4" fill={color}><title>{row.date}: {percentage(row[field])}; {row.total} code runs</title></circle>)}
      </g>)}
      <text x={left} y="202">{trend[0].date}</text><text x={right} y="202" textAnchor="end">{trend.at(-1).date}</text>
    </svg>
    <details><summary>See dates, counts and percentages</summary><div className="journey-table-scroll" tabIndex={0} role="region" aria-label="Execution trend data"><table><thead><tr><th>Date (UTC)</th><th>Runs</th><th>Execution success</th><th>Validation passes</th></tr></thead><tbody>{trend.map(row => <tr key={row.date}><td>{row.date}</td><td>{row.total}</td><td>{row.successful} / {row.total} ({percentage(row.successRate)})</td><td>{row.validationPasses} / {row.total} ({percentage(row.validationRate)})</td></tr>)}</tbody></table></div></details>
    <p className="journey-note">Only dates with saved runs are plotted. Lines connect those observations.</p>
  </>
}
