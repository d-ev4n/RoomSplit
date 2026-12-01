import { useState, useEffect, useCallback } from 'react'
import AuthPage from './AuthPage'
import './App.css'

const API = '/api'

const categories = [
  'Food',
  'Restaurant',
  'Travel',
  'Fuel',
  'Shopping',
  'Entertainment',
  'Accommodation',
  'Rent',
  'Electricity',
  'Internet',
  'Water',
  'Other',
]

function money(value) {
  return Number(value || 0).toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
  })
}

const deleteStyle = {
  background: 'transparent',
  color: '#ff8585',
  border: '1px solid #743b3b',
}

const editStyle = {
  background: 'transparent',
  color: '#c4f65e',
  border: '1px solid #35432d',
}

function App() {
  const [token, setToken] = useState(
    sessionStorage.getItem('token') || ''
  )

  const [username, setUsername] = useState(
    sessionStorage.getItem('username') || ''
  )

  function handleAuth(data) {
    sessionStorage.setItem('token', data.token)
    sessionStorage.setItem('username', data.username)

    setToken(data.token)
    setUsername(data.username)
  }

  const clearAuth = useCallback(() => {
    sessionStorage.removeItem('token')
    sessionStorage.removeItem('username')

    setToken('')
    setUsername('')
  }, [])

  async function logout() {
    try {
      const response = await fetch('/api/logout/', {
        method: 'POST',
        headers: {
          Authorization: `Token ${token}`,
        },
      })

      if (!response.ok && response.status !== 401) {
        throw new Error('Logout failed')
      }

      clearAuth()
    } catch {
      alert('Logout failed. Check your backend connection.')
    }
  }

  if (!token) {
    return <AuthPage onAuth={handleAuth} />
  }

  return (
    <Dashboard
      token={token}
      username={username}
      logout={logout}
      clearAuth={clearAuth}
    />
  )
}

function Dashboard({ token, username, logout, clearAuth }) {
  const [rooms, setRooms] = useState([])
  const [roomId, setRoomId] = useState('')
  const [members, setMembers] = useState([])
  const [expenses, setExpenses] = useState([])
  const [summary, setSummary] = useState(null)
  const [settlements, setSettlements] = useState([])
  const [repayments, setRepayments] = useState([])

  const [roomName, setRoomName] = useState('')
  const [memberName, setMemberName] = useState('')
  const [description, setDescription] = useState('')
  const [amount, setAmount] = useState('')
  const [paidBy, setPaidBy] = useState('')
  const [category, setCategory] = useState('Food')
  const [editingId, setEditingId] = useState(null)

  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [refresh, setRefresh] = useState(0)

  const request = useCallback(
    async (endpoint, data = null, method = 'GET') => {
      const response = await fetch(`${API}${endpoint}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Token ${token}`,
        },
        ...(data !== null
          ? { body: JSON.stringify(data) }
          : {}),
      })

      if (response.status === 401) {
        clearAuth()
        throw new Error('Please login again.')
      }

      if (response.status === 204) {
        return null
      }

      const result = await response.json().catch(() => null)

      if (!response.ok || result === null) {
        throw new Error(
          result
            ? JSON.stringify(result)
            : 'Backend connection failed.'
        )
      }

      return result
    },
    [token, clearAuth]
  )

  useEffect(() => {
    let active = true

    async function loadData() {
      setLoading(true)
      setError('')

      try {
        const roomList = await request('/rooms/')

        if (!active) return

        setRooms(roomList)

        const selected = roomList.some(
          room => String(room.id) === roomId
        )
          ? roomId
          : String(roomList[0]?.id || '')

        if (selected !== roomId) {
          setRoomId(selected)
          return
        }

        if (!selected) {
          setMembers([])
          setExpenses([])
          setSummary(null)
          setSettlements([])
          setRepayments([])
          return
        }

        const [allMembers, allExpenses, repaymentList] =
          await Promise.all([
            request('/members/'),
            request('/expenses/'),
            request(`/rooms/${selected}/repayments/`),
          ])

        const roomMembers = allMembers.filter(
          m => String(m.room) === selected
        )

        const roomExpenses = allExpenses.filter(
          e => String(e.room) === selected
        )

        let summaryData = null
        let settlementData = []

        if (roomMembers.length) {
          const [s, t] = await Promise.all([
            request(`/rooms/${selected}/summary/`),
            request(`/rooms/${selected}/settlements/`),
          ])

          summaryData = s
          settlementData = t.settlements
        }

        if (!active) return

        setMembers(roomMembers)
        setExpenses(roomExpenses)
        setSummary(summaryData)
        setSettlements(settlementData)
        setRepayments(repaymentList)

        setPaidBy(previous =>
          roomMembers.some(m => String(m.id) === previous)
            ? previous
            : String(roomMembers[0]?.id || '')
        )
      } catch (err) {
        if (active) {
          setError(err.message)
          setMembers([])
          setExpenses([])
          setSummary(null)
          setSettlements([])
          setRepayments([])
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    loadData()

    return () => {
      active = false
    }
  }, [roomId, refresh, request])

  function refreshData() {
    setLoading(true)
    setRefresh(v => v + 1)
  }

  function resetExpense() {
    setEditingId(null)
    setDescription('')
    setAmount('')
    setCategory('Food')
    setPaidBy(String(members[0]?.id || ''))
  }

  async function addRoom(e) {
    e.preventDefault()
    setSaving(true)
    setError('')

    try {
      const room = await request(
        '/rooms/',
        { name: roomName.trim() },
        'POST'
      )

      setRoomName('')
      resetExpense()
      setRoomId(String(room.id))
      refreshData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  // Delete selected expense group

  async function deleteRoom() {
    if (!roomId) return

    const selectedRoom = rooms.find(
      room => String(room.id) === roomId
    )

    const confirmed = window.confirm(
      `Delete "${selectedRoom?.name || 'this group'}"? All members, expenses and repayments in this group will be permanently deleted.`
    )

    if (!confirmed) return

    setSaving(true)
    setError('')

    try {
      await request(
        `/rooms/${roomId}/`,
        null,
        'DELETE'
      )

      setRooms(previous =>
        previous.filter(
          room => String(room.id) !== roomId
        )
      )

      setRoomId('')
      setMembers([])
      setExpenses([])
      setSummary(null)
      setSettlements([])
      setRepayments([])
      setMemberName('')

      resetExpense()
      setPaidBy('')
      refreshData()

    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function addMember(e) {
    e.preventDefault()
    setSaving(true)
    setError('')

    try {
      await request(
        '/members/',
        {
          room: Number(roomId),
          name: memberName.trim(),
        },
        'POST'
      )

      setMemberName('')
      refreshData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function saveExpense(e) {
    e.preventDefault()

    if (editingId !== null && repayments.length) {
      if (!window.confirm(
        'Editing this expense will recalculate balances. Existing repayments will remain recorded. Continue?'
      )) {
        return
      }
    }

    setSaving(true)
    setError('')

    const data = {
      room: Number(roomId),
      paid_by: Number(paidBy),
      description: description.trim(),
      amount,
      category,
    }

    try {
      if (editingId !== null) {
        await request(
          `/expenses/${editingId}/`,
          data,
          'PUT'
        )
      } else {
        await request('/expenses/', data, 'POST')
      }

      resetExpense()
      refreshData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  function editExpense(expense) {
    setEditingId(expense.id)
    setDescription(expense.description)
    setAmount(expense.amount)
    setPaidBy(String(expense.paid_by))
    setCategory(expense.category)

    document
      .getElementById('expense-form')
      ?.scrollIntoView({ behavior: 'smooth' })
  }

  async function deleteExpense(id) {
    const message = repayments.length
      ? 'Delete this expense? Balances will be recalculated, but existing repayments will remain recorded.'
      : 'Are you sure you want to delete this expense?'

    if (!window.confirm(message)) return

    setSaving(true)
    setError('')

    try {
      await request(
        `/expenses/${id}/`,
        null,
        'DELETE'
      )

      if (editingId === id) {
        resetExpense()
      }

      refreshData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function markAsPaid(item) {
    if (!window.confirm(
      `Confirm that ${item.from} has paid ${money(item.amount)} to ${item.to}?`
    )) {
      return
    }

    setSaving(true)
    setError('')

    try {
      await request(
        `/rooms/${roomId}/repayments/`,
        {
          from_member: item.from_id,
          to_member: item.to_id,
          amount: item.amount,
        },
        'POST'
      )

      refreshData()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  function memberNameById(id) {
    return members.find(
      m => String(m.id) === String(id)
    )?.name || 'Unknown member'
  }

  return (
    <div className="app">

      <header className="navbar">
        <h1>RoomSplit.</h1>

        <div className="user-actions">
          <span>Welcome, {username}</span>

          <button disabled={saving} onClick={logout}>
            Logout
          </button>
        </div>
      </header>

      <main className="dashboard">

        {error && (
          <div className="error">{error}</div>
        )}

        <section className="panel">
          <h2>Expense Groups</h2>

          <p>
            Create groups for trips, roommates,
            dining, shopping and shared expenses.
          </p>

          <select
            value={roomId}
            disabled={saving || loading}
            onChange={e => {
              resetExpense()
              setLoading(true)
              setRoomId(e.target.value)
            }}
          >
            <option value="" disabled>
              Select group
            </option>

            {rooms.map(room => (
              <option key={room.id} value={room.id}>
                {room.name}
              </option>
            ))}
          </select>

          <form onSubmit={addRoom}>
            <input
              placeholder="Group name (e.g. Goa Trip)"
              value={roomName}
              onChange={e => setRoomName(e.target.value)}
              required
            />

            <button disabled={saving || loading}>
              Create group
            </button>

            {roomId && (
              <button
                type="button"
                disabled={saving || loading}
                onClick={deleteRoom}
                style={deleteStyle}
              >
                Delete group
              </button>
            )}
          </form>
        </section>

        {loading ? (
          <p>Loading dashboard...</p>
        ) : roomId ? (
          <>
            <section className="stats">

              <div className="stat-card">
                <p>Total Expenses</p>
                <h2>{money(summary?.total_expenses)}</h2>
              </div>

              <div className="stat-card">
                <p>Total Members</p>
                <h2>{members.length}</h2>
              </div>

              <div className="stat-card">
                <p>Expense Records</p>
                <h2>{expenses.length}</h2>
              </div>

            </section>

            <div className="content-grid">

              <section className="panel">
                <h2>Group Members</h2>

                <form onSubmit={addMember}>
                  <input
                    placeholder="Member name"
                    value={memberName}
                    onChange={e =>
                      setMemberName(e.target.value)
                    }
                    required
                  />

                  <button disabled={saving}>
                    Add member
                  </button>
                </form>

                {summary?.members.map(member => (
                  <div
                    className="list-row"
                    key={member.member_id}
                  >
                    <div>
                      <strong>{member.name}</strong>
                      <p>Paid: {money(member.paid)}</p>
                      <p>Share: {money(member.share)}</p>
                      <p>Repaid: {money(member.repaid)}</p>
                      <p>Received: {money(member.received)}</p>
                    </div>

                    <div>
                      <strong className={
                        Number(member.balance) < 0
                          ? 'negative'
                          : 'positive'
                      }>
                        {money(Math.abs(Number(member.balance)))}
                      </strong>

                      <p>
                        {Number(member.balance) > 0
                          ? 'To receive'
                          : Number(member.balance) < 0
                            ? 'To pay'
                            : 'Settled'}
                      </p>
                    </div>
                  </div>
                ))}

                {!members.length && (
                  <p>No group members yet.</p>
                )}
              </section>

              <section
                className="panel"
                id="expense-form"
              >
                <h2>
                  {editingId !== null
                    ? 'Edit Expense'
                    : 'Add Expense'}
                </h2>

                <form onSubmit={saveExpense}>

                  <input
                    placeholder="Expense description"
                    value={description}
                    onChange={e =>
                      setDescription(e.target.value)
                    }
                    required
                  />

                  <input
                    type="number"
                    placeholder="Amount in ₹"
                    min="0.01"
                    step="0.01"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    required
                  />

                  <select
                    value={paidBy}
                    onChange={e => setPaidBy(e.target.value)}
                    required
                  >
                    <option value="">Paid by</option>

                    {members.map(member => (
                      <option
                        key={member.id}
                        value={member.id}
                      >
                        {member.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={category}
                    onChange={e => setCategory(e.target.value)}
                  >
                    {categories.map(item => (
                      <option key={item}>{item}</option>
                    ))}
                  </select>

                  <button disabled={saving || !members.length}>
                    {editingId !== null
                      ? 'Save changes'
                      : 'Add expense'}
                  </button>

                  {editingId !== null && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={resetExpense}
                      style={{
                        background: '#30362e',
                        color: '#ffffff',
                      }}
                    >
                      Cancel
                    </button>
                  )}

                </form>
              </section>

              <section className="panel">
                <h2>Expense History</h2>

                {expenses.map(expense => (
                  <div
                    className="list-row"
                    key={expense.id}
                  >
                    <div>
                      <strong>{expense.description}</strong>

                      <p>
                        {expense.category} · {
                          memberNameById(expense.paid_by)
                        }
                      </p>

                      <p>{expense.date}</p>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <strong>{money(expense.amount)}</strong>

                      <div style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '8px',
                        marginTop: '12px',
                        justifyContent: 'flex-end',
                      }}>

                        <button
                          disabled={saving}
                          onClick={() => editExpense(expense)}
                          style={editStyle}
                        >
                          Edit
                        </button>

                        <button
                          disabled={saving}
                          onClick={() => deleteExpense(expense.id)}
                          style={deleteStyle}
                        >
                          Delete
                        </button>

                      </div>
                    </div>
                  </div>
                ))}

                {!expenses.length && (
                  <p>No expenses recorded.</p>
                )}
              </section>

              <section className="panel">
                <h2>Suggested Settlements</h2>

                {settlements.map(item => (
                  <div
                    className="settlement"
                    key={`${item.from_id}-${item.to_id}`}
                  >
                    <div>
                      <strong>{item.from}</strong>
                      {' → '}
                      <strong>{item.to}</strong>

                      <p className="positive">
                        {money(item.amount)}
                      </p>
                    </div>

                    <button
                      disabled={saving}
                      onClick={() => markAsPaid(item)}
                    >
                      Mark as paid
                    </button>
                  </div>
                ))}

                {!settlements.length && (
                  <p>No outstanding settlements.</p>
                )}
              </section>

              <section className="panel">
                <h2>Repayment History</h2>

                {repayments.map(payment => (
                  <div
                    className="list-row"
                    key={payment.id}
                  >
                    <div>
                      <strong>
                        {memberNameById(payment.from_member)}
                        {' → '}
                        {memberNameById(payment.to_member)}
                      </strong>

                      <p>
                        {new Date(
                          payment.paid_at
                        ).toLocaleString()}
                      </p>

                      <p>Payment recorded</p>
                    </div>

                    <strong className="positive">
                      {money(payment.amount)}
                    </strong>
                  </div>
                ))}

                {!repayments.length && (
                  <p>No repayments recorded yet.</p>
                )}
              </section>

            </div>
          </>
        ) : (
          <p>Create your first expense group to get started.</p>
        )}

      </main>

      <footer>
        RoomSplit · Split anything, with anyone.
      </footer>

    </div>
  )
}

export default App