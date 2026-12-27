export default function ReviewQuestion({ item, value, error, onChange }) {
  const id = `feedback-${item.id}`, help = `${id}-help`, problem = `${id}-error`
  const common = { id, 'aria-required': item.required, 'aria-invalid': Boolean(error), 'aria-describedby': [item.description ? help : '', error ? problem : ''].filter(Boolean).join(' ') || undefined }
  if (item.type === 'heading') return <div className="review-section-heading"><h3>{item.title}</h3>{item.description && <p>{item.description}</p>}</div>
  return <fieldset className={`review-question ${error ? 'has-error' : ''}`}>
    <legend>{item.title}{item.required && <span className="review-required"> Required</span>}</legend>
    {item.description && <p id={help} className="review-question-help">{item.description}</p>}
    {item.type === 'text' && <input {...common} type="text" value={value ?? ''} maxLength={10000} onChange={event => onChange(event.target.value)} aria-label={item.title} />}
    {item.type === 'paragraph' && <textarea {...common} rows={4} value={value ?? ''} maxLength={10000} onChange={event => onChange(event.target.value)} aria-label={item.title} />}
    {item.type === 'dropdown' && <select {...common} value={value ?? ''} onChange={event => onChange(event.target.value)} aria-label={item.title}><option value="">Choose an option</option>{item.options.map(option => <option key={option} value={option}>{option}</option>)}</select>}
    {['choice','checkbox'].includes(item.type) && <div {...common} className="review-options">{item.options.map((option, index) => <label key={option} htmlFor={`${id}-${index}`}><input id={`${id}-${index}`} type={item.type === 'checkbox' ? 'checkbox' : 'radio'} name={id} value={option} checked={item.type === 'checkbox' ? Array.isArray(value) && value.includes(option) : value === option} onChange={event => onChange(item.type === 'checkbox' ? event.target.checked ? [...(value || []), option] : (value || []).filter(selected => selected !== option) : option)} /><span>{option}</span></label>)}</div>}
    {item.type === 'scale' && <div {...common} className="review-scale"><div className="review-scale-options">{Array.from({ length: item.upper - item.lower + 1 }, (_, index) => index + item.lower).map(number => <label key={number}><input type="radio" name={id} checked={value === number} onChange={() => onChange(number)} value={number} /><span>{number}</span></label>)}</div><div className="review-scale-labels"><span>{item.lowerLabel}</span><span>{item.upperLabel}</span></div></div>}
    {error && <p className="review-field-error" id={problem} role="alert">{error}</p>}
  </fieldset>
}
