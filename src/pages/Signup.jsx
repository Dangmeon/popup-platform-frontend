import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useApp } from '../context/AppContext.jsx'
import { signupRequest } from '../api/authApi'

const PASSWORD_PATTERN =
    /^(?=.*[A-Za-z])(?=.*\d)(?=.*[@$!%*#?&])[A-Za-z\d@$!%*#?&]{8,16}$/

const EMAIL_PATTERN = /^[A-Za-z0-9._%+-]+@gmail\.com$/

const pageStyle = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  minHeight: 700,
  padding: '72px 16px',
  boxSizing: 'border-box',
}

const cardStyle = {
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  width: '100%',
  maxWidth: 400,
  minWidth: 0,
  margin: 0,
  padding: '44px clamp(22px, 5vw, 36px)',
  boxSizing: 'border-box',
  border: '1px solid #e5e9df',
  borderRadius: 20,
  background: '#fff',
  boxShadow: '0 10px 36px rgb(35 48 24 / 5%)',
}

const titleStyle = {
  margin: '0 0 10px',
  color: '#293323',
  fontSize: 27,
  letterSpacing: '-0.8px',
}

const descriptionStyle = {
  margin: '0 0 32px',
  color: '#777c73',
  fontSize: 13,
  lineHeight: 1.7,
}

const inputStyle = {
  minHeight: 48,
  borderColor: '#e0e5d9',
  borderRadius: 9,
}

const buttonStyle = {
  minHeight: 48,
  borderRadius: 9,
  background: '#465235',
  borderColor: '#465235',
  color: '#fff',
  boxShadow: 'none',
}

const hintStyle = {
  display: 'block',
  marginTop: 6,
  color: '#777c73',
  fontSize: 12,
  lineHeight: 1.6,
}

// 회원가입 오류 안내
function getSignupError(error) {
  if (!error.response) {
    return '서버에 연결하지 못했습니다. 서버 실행 상태를 확인해 주세요.'
  }

  const { status, data } = error.response

  if (status >= 500) {
    return '서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
  }

  if (typeof data === 'string' && data.trim()) {
    return data
  }

  if (data && typeof data.message === 'string' && data.message.trim()) {
    return data.message
  }

  if (data && typeof data === 'object') {
    const messages = Object.values(data).filter(
        value => typeof value === 'string' && value.trim()
    )

    if (messages.length > 0) {
      return messages.join('\n')
    }
  }

  if (status === 409) {
    return '이미 가입된 이메일입니다.'
  }

  return '회원가입에 실패했습니다. 입력 내용을 확인해 주세요.'
}

// 연락처 자동 하이픈: 숫자만 남기고 010-1234-5678 모양으로 맞춘다
function formatPhone(value) {
  const digits = value.replace(/\D/g, '').slice(0, 11)

  if (digits.length <= 3) return digits
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`

  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`
}

export default function Signup() {
  const app = useApp()
  const nav = useNavigate()

  const [form, setForm] = useState({
    email: '',
    password: '',
    name: '',
    phone: '',
  })

  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  function update(key, value) {
    setForm(previous => ({
      ...previous,
      [key]: value,
    }))

    setError('')
  }

  async function handleSubmit(event) {
    event.preventDefault()

    if (loading) return

    setError('')

    // 필수 입력값 확인
    if (
        !form.email.trim() ||
        !form.password.trim() ||
        !form.name.trim() ||
        !form.phone.trim()
    ) {
      setError('모든 항목을 입력해 주세요.')
      return
    }

    // 이메일 검증
    if (!EMAIL_PATTERN.test(form.email.trim())) {
      setError('구글 이메일(@gmail.com)만 가입할 수 있습니다.')
      return
    }

    // 비밀번호 검증
    if (!PASSWORD_PATTERN.test(form.password)) {
      setError('비밀번호는 8~16자의 영문, 숫자, 특수문자를 모두 포함해야 합니다.')
      return
    }

    setLoading(true)

    try {
      await signupRequest(form)
    } catch (requestError) {
      setError(getSignupError(requestError))
      setLoading(false)
      return
    }

    // 가입 성공 후 같은 이메일·비밀번호로 바로 로그인
    try {
      await app.loginWithApi({
        username: form.email.trim(),
        password: form.password,
      })

      nav('/')
    } catch {
      // 가입은 됐지만 자동 로그인에 실패한 경우에는 로그인 화면으로 보냄
      app.showToast('회원가입이 완료되었어요. 로그인해주세요')
      nav('/login')
    } finally {
      setLoading(false)
    }
  }

  return (
      <div style={pageStyle}>
        <div className="form-box" style={cardStyle}>
          <h2 style={titleStyle}>회원가입</h2>

          <p style={descriptionStyle}>
            POPQ에서 새로운 팝업을 만나보세요.
          </p>

          <form onSubmit={handleSubmit} aria-busy={loading}>
            <div className="form-group" style={{ marginBottom: 22 }}>
              <label htmlFor="signup-email">이메일</label>
              <input
                  id="signup-email"
                  type="email"
                  value={form.email}
                  onChange={event => update('email', event.target.value)}
                  placeholder="example@gmail.com"
                  autoComplete="email"
                  disabled={loading}
                  style={inputStyle}
                  required
              />

              <small style={hintStyle}>
                구글 이메일(@gmail.com)만 가입할 수 있습니다.
              </small>
            </div>

            <div className="form-group" style={{ marginBottom: 22 }}>
              <label htmlFor="signup-password">비밀번호</label>
              <input
                  id="signup-password"
                  type="password"
                  value={form.password}
                  onChange={event => update('password', event.target.value)}
                  minLength={8}
                  maxLength={16}
                  autoComplete="new-password"
                  disabled={loading}
                  style={inputStyle}
                  required
              />

              <small style={hintStyle}>
                영문, 숫자, 특수문자 포함 8~16자
                <br />
                사용 가능 특수문자: @$!%*#?&
              </small>
            </div>

            <div className="form-group" style={{ marginBottom: 22 }}>
              <label htmlFor="signup-name">이름</label>
              <input
                  id="signup-name"
                  type="text"
                  value={form.name}
                  onChange={event => update('name', event.target.value)}
                  autoComplete="name"
                  disabled={loading}
                  style={inputStyle}
                  required
              />
            </div>

            <div className="form-group" style={{ marginBottom: 26 }}>
              <label htmlFor="signup-phone">연락처</label>
              <input
                  id="signup-phone"
                  type="tel"
                  inputMode="numeric"
                  maxLength={13}
                  value={form.phone}
                  onChange={event => update('phone', formatPhone(event.target.value))}
                  placeholder="010-1234-5678"
                  autoComplete="tel"
                  disabled={loading}
                  style={inputStyle}
                  required
              />
            </div>

            {error && (
                <div
                    className="form-error"
                    role="alert"
                    style={{ whiteSpace: 'pre-line' }}
                >
                  {error}
                </div>
            )}

            <button
                className="btn btn-primary btn-block"
                type="submit"
                disabled={loading}
                style={buttonStyle}
            >
              {loading ? '가입 중…' : '가입하기'}
            </button>
          </form>

          <div className="form-foot" style={{ marginTop: 28 }}>
            이미 계정이 있으신가요?{' '}
            <Link to="/login" style={{ color: '#465235' }}>
              로그인
            </Link>
          </div>
        </div>
      </div>
  )
}