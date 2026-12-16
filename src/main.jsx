import React, { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { stages, validate } from '../shared.js'
import './style.css'

async function request(path = '', method = 'GET', data) {
  const response = await fetch('/api/applications' + path, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
  })
  if (response.status === 204) return
  const result = await response.json()
  if (!response.ok) throw new Error(result.error || 'Request failed')
  return result
}

function Editor({ item, onClose, onSave }) {
  const dialog = useRef(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { dialog.current.showModal() }, [])
  async function submit(event) {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    const problem = validate(data)
    if (problem) return setError(problem)
    setBusy(true)
    try {
      const saved = item._id ? await request('/' + item._id, 'PUT', data) : await request('', 'POST', data)
      onSave(saved)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return <dialog ref={dialog} onCancel={event => busy ? event.preventDefault() : onClose()}>
    <form onSubmit={submit}>
      <h2>{item._id ? 'Edit application' : 'New application'}</h2>
      {['company', 'role', 'action'].map(field => <label key={field}>
        {field === 'action' ? 'Next action' : field}
        <input name={field} defaultValue={item[field]} maxLength={90} required />
      </label>)}
      <label>Due date<input type="date" name="date" defaultValue={item.date} required /></label>
      <label>Stage<select name="stage" defaultValue={item.stage}>
        {stages.map(stage => <option key={stage}>{stage}</option>)}
      </select></label>
      {error && <p role="alert">{error}</p>}
      <footer><button type="button" disabled={busy} onClick={onClose}>Cancel</button>
      <button className="primary" disabled={busy}>Save application</button></footer>
    </form>
  </dialog>
}

function App() {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('All')
  const [query, setQuery] = useState('')
  const [editor, setEditor] = useState(null)
  const [deleting, setDeleting] = useState(false)
  async function load() {
    setLoading(true)
    setError('')
    try { setItems(await request()) }
    catch (err) { setError(err.message) }
    finally { setLoading(false) }
  }
  useEffect(() => { load() }, [])
  async function remove(item) {
    if (!confirm('Delete ' + item.role + ' at ' + item.company + '?')) return
    setDeleting(true)
    try {
      await request('/' + item._id, 'DELETE')
      setItems(current => current.filter(row => row._id !== item._id))
    } catch (err) { setError(err.message) }
    finally { setDeleting(false) }
  }
  function save(saved) {
    setItems(current => [...current.filter(row => row._id !== saved._id), saved])
    setEditor(null)
    setFilter('All')
    setQuery('')
  }
  const visible = items.filter(item => (filter === 'All' || item.stage === filter) &&
    (item.company + ' ' + item.role).toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b) => a.date.localeCompare(b.date) || a._id.localeCompare(b._id))
  const next = visible.find(item => item.stage !== 'Closed')
  const format = date => new Date(date + 'T00:00').toLocaleDateString('en-GB', { day:'numeric', month:'short', year:'numeric' })
  return <>
    <header><strong><i>↗</i> Roundlog</strong><span>Placement tracker</span></header>
    <main>
      <div className="heading"><h1>Applications</h1>
        <button className="primary" disabled={loading || deleting || !!error} onClick={() => setEditor({})}>＋ Add application</button>
      </div>
      {next && <aside><small>UP NEXT · {format(next.date)}</small>
        <h2>{next.action}</h2><span>{next.company} / {next.role}</span></aside>}
      <nav>{['All', ...stages].map(stage => <button key={stage} aria-pressed={filter === stage}
        onClick={() => setFilter(stage)}>{stage} <b>{items.filter(row => stage === 'All' || row.stage === stage).length}</b></button>)}
        <input type="search" aria-label="Search company or role" placeholder="Search company or role" value={query} onChange={e => setQuery(e.target.value)} />
      </nav>
      {error ? <p role="alert">{error} <button onClick={load}>Retry</button></p> :
        loading ? <p>Loading applications…</p> :
        !visible.length ? <section>{items.length ? 'No matching applications. Try another stage or search.' : 'Add your first application to track a deadline.'}</section> :
        <section>{visible.map(item => <article key={item._id}>
          <div><strong>{item.company}</strong><p>{item.role}</p></div>
          <span className={'tag ' + item.stage}>{item.stage}</span>
          <div>{item.action}<p>{format(item.date)}</p></div>
          <div><button disabled={deleting} onClick={() => setEditor(item)}>Edit</button>
          <button disabled={deleting} className="delete" onClick={() => remove(item)}>Delete</button></div>
        </article>)}</section>}
    </main>
    {editor && <Editor item={editor} onClose={() => setEditor(null)} onSave={save} />}
  </>
}
createRoot(document.getElementById('root')).render(<App />)

