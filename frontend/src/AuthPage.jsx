import { useState } from 'react'

export default function AuthPage({ onAuth }) {
  const [isLogin, setIsLogin] = useState(true)
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    setLoading(true)

    const endpoint = isLogin
      ? '/api/login/'
      : '/api/register/'

    const body = isLogin
      ? { username, password }
      : { username, email, password }

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(
          data.error || Object.values(data).flat().join(' ')
        )
      }

      onAuth(data)

    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="auth-container">
      <div className="auth-card">

        <h1>RoomSplit.</h1>

        <p>
          Split expenses. Stay connected.
          Share without confusion.
        </p>

        <h2>
          {isLogin ? 'Welcome back' : 'Create account'}
        </h2>

        {error && (
          <div className="error">{error}</div>
        )}

        <form onSubmit={handleSubmit}>

          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={e => setUsername(e.target.value)}
            required
          />

          {!isLogin && (
            <input
              type="email"
              placeholder="Email address"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
            />
          )}

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
          />

          <button disabled={loading}>
            {loading
              ? 'Please wait...'
              : isLogin
                ? 'Login'
                : 'Register'}
          </button>

        </form>

        <p>
          {isLogin
            ? "Don't have an account?"
            : 'Already have an account?'}
        </p>

        <button
          type="button"
          className="switch-button"
          disabled={loading}
          onClick={() => {
            setIsLogin(!isLogin)
            setError('')
            setPassword('')
          }}
        >
          {isLogin ? 'Create account' : 'Login'}
        </button>

      </div>
    </div>
  )
}