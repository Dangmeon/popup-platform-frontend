import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
    sendPasswordCodeRequest,
    resetPasswordRequest,
} from '../api/authApi.js'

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
    minHeight: 490,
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
    overflowWrap: 'anywhere',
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

const resendButtonStyle = {
    minHeight: 40,
    marginTop: 8,
    borderRadius: 9,
    border: '1px solid #465235',
    background: '#fff',
    color: '#465235',
    boxShadow: 'none',
}

const hintStyle = {
    display: 'block',
    marginTop: 6,
    color: '#777c73',
    fontSize: 12,
    lineHeight: 1.6,
}

function getResetError(error, step) {
    if (!error.response) {
        return '서버에 연결하지 못했습니다.'
    }

    const { status, data } = error.response

    if (status >= 500) {
        return '서버 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
    }

    if (typeof data === 'string' && data.trim()) {
        return data
    }

    if (typeof data?.message === 'string' && data.message.trim()) {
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

    return step === 1
        ? '가입된 이메일과 이름을 다시 확인해 주세요.'
        : '인증 코드와 비밀번호를 다시 확인해 주세요.'
}

export default function ResetPassword() {
    const [email, setEmail] = useState('')
    const [name, setName] = useState('')
    const [code, setCode] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')

    const [step, setStep] = useState(1)
    const [expiresAt, setExpiresAt] = useState(0)
    const [remaining, setRemaining] = useState(0)

    const [loading, setLoading] = useState(false)
    const [error, setError] = useState('')
    const [done, setDone] = useState(false)

    // 인증 코드 남은 시간 계산
    useEffect(() => {
        if (step !== 2 || done) return

        function updateTimer() {
            setRemaining(
                Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000))
            )
        }

        updateTimer()

        const timer = setInterval(updateTimer, 1000)

        return () => clearInterval(timer)
    }, [step, expiresAt, done])

    const minutes = Math.floor(remaining / 60)
    const seconds = remaining % 60

    // 인증 코드 발송 및 재발송
    async function handleSendCode(event) {
        event.preventDefault()

        if (loading) return

        setError('')

        if (!email.trim() || !name.trim()) {
            setError('이메일과 이름을 입력해 주세요.')
            return
        }

        if (!EMAIL_PATTERN.test(email.trim())) {
            setError('구글 이메일(@gmail.com)만 입력 가능합니다.')
            return
        }

        setLoading(true)

        try {
            const requestedAt = Date.now()

            await sendPasswordCodeRequest({ email, name })

            const deadline = requestedAt + 180000

            setCode('')
            setExpiresAt(deadline)
            setRemaining(
                Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
            )
            setStep(2)
        } catch (requestError) {
            setError(getResetError(requestError, 1))
        } finally {
            setLoading(false)
        }
    }

    // 비밀번호 재설정
    async function handleResetPassword(event) {
        event.preventDefault()

        if (loading) return

        setError('')

        if (Date.now() >= expiresAt) {
            setError('인증 시간이 만료되었습니다. 인증 코드를 다시 받아 주세요.')
            return
        }

        if (!/^\d{6}$/.test(code)) {
            setError('인증 코드 6자리를 입력해 주세요.')
            return
        }

        if (!PASSWORD_PATTERN.test(newPassword)) {
            setError('비밀번호는 8~16자의 영문, 숫자, 특수문자를 모두 포함해야 합니다.')
            return
        }

        if (newPassword !== confirmPassword) {
            setError('비밀번호가 일치하지 않습니다.')
            return
        }

        setLoading(true)

        try {
            await resetPasswordRequest({
                email,
                code,
                newPassword,
            })

            setNewPassword('')
            setConfirmPassword('')
            setCode('')
            setDone(true)
        } catch (requestError) {
            setError(getResetError(requestError, 2))
        } finally {
            setLoading(false)
        }
    }

    // 비밀번호 변경 완료
    if (done) {
        return (
            <div style={pageStyle}>
                <div className="form-box" style={cardStyle}>
                    <h2 style={titleStyle}>비밀번호 재설정 완료</h2>

                    <p style={{ color: '#465235', fontWeight: 700 }}>
                        비밀번호가 정상적으로 변경되었습니다.
                    </p>

                    <p style={descriptionStyle}>
                        새로운 비밀번호로 로그인해 주세요.
                    </p>

                    <Link
                        to="/login"
                        className="btn btn-primary btn-block"
                        style={{
                            ...buttonStyle,
                            marginTop: 16,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        로그인하러 가기
                    </Link>
                </div>
            </div>
        )
    }

    return (
        <div style={pageStyle}>
            <div className="form-box" style={cardStyle}>
                <h2 style={titleStyle}>비밀번호 찾기</h2>

                {step === 1 ? (
                    <>
                        <p style={descriptionStyle}>
                            가입한 이메일과 이름을 입력해 주세요.
                        </p>

                        <form onSubmit={handleSendCode} aria-busy={loading}>
                            <div className="form-group" style={{ marginBottom: 22 }}>
                                <label htmlFor="reset-email">이메일</label>
                                <input
                                    id="reset-email"
                                    type="email"
                                    value={email}
                                    onChange={event => {
                                        setEmail(event.target.value)
                                        setError('')
                                    }}
                                    placeholder="example@gmail.com"
                                    autoComplete="email"
                                    disabled={loading}
                                    style={inputStyle}
                                    required
                                />
                            </div>

                            <div className="form-group" style={{ marginBottom: 26 }}>
                                <label htmlFor="reset-name">이름</label>
                                <input
                                    id="reset-name"
                                    type="text"
                                    value={name}
                                    onChange={event => {
                                        setName(event.target.value)
                                        setError('')
                                    }}
                                    autoComplete="name"
                                    disabled={loading}
                                    style={inputStyle}
                                    required
                                />
                            </div>

                            {error && (
                                <p
                                    className="form-error"
                                    role="alert"
                                    style={{ whiteSpace: 'pre-line' }}
                                >
                                    {error}
                                </p>
                            )}

                            <button
                                className="btn btn-primary btn-block"
                                type="submit"
                                disabled={loading}
                                style={buttonStyle}
                            >
                                {loading ? '보내는 중…' : '인증 코드 받기'}
                            </button>
                        </form>
                    </>
                ) : (
                    <>
                        <p style={descriptionStyle}>
                            {email}로 발송된 인증 코드를 입력해 주세요.
                        </p>

                        <form onSubmit={handleResetPassword} aria-busy={loading}>
                            <div className="form-group" style={{ marginBottom: 22 }}>
                                <label htmlFor="reset-code">
                                    인증 코드
                                    <span style={{ color: '#dc2626', marginLeft: 12 }}>
                                        {String(minutes).padStart(2, '0')}:
                                        {String(seconds).padStart(2, '0')}
                                    </span>
                                </label>

                                <input
                                    id="reset-code"
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={6}
                                    value={code}
                                    onChange={event => {
                                        setCode(event.target.value.replace(/\D/g, ''))
                                        setError('')
                                    }}
                                    placeholder="인증 코드 6자리"
                                    autoComplete="one-time-code"
                                    disabled={loading || remaining === 0}
                                    style={inputStyle}
                                    required
                                />

                                <button
                                    type="button"
                                    className="btn btn-block"
                                    style={resendButtonStyle}
                                    onClick={handleSendCode}
                                    disabled={loading}
                                >
                                    인증 코드 재발송
                                </button>
                            </div>

                            <div className="form-group" style={{ marginBottom: 22 }}>
                                <label htmlFor="new-password">새 비밀번호</label>
                                <input
                                    id="new-password"
                                    type="password"
                                    value={newPassword}
                                    onChange={event => {
                                        setNewPassword(event.target.value)
                                        setError('')
                                    }}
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

                            <div className="form-group" style={{ marginBottom: 26 }}>
                                <label htmlFor="confirm-password">새 비밀번호 확인</label>
                                <input
                                    id="confirm-password"
                                    type="password"
                                    value={confirmPassword}
                                    onChange={event => {
                                        setConfirmPassword(event.target.value)
                                        setError('')
                                    }}
                                    maxLength={16}
                                    autoComplete="new-password"
                                    disabled={loading}
                                    style={inputStyle}
                                    required
                                />

                                {confirmPassword && (
                                    <small
                                        style={{
                                            ...hintStyle,
                                            color: newPassword === confirmPassword
                                                ? '#465235'
                                                : '#dc2626',
                                        }}
                                    >
                                        {newPassword === confirmPassword
                                            ? '비밀번호가 일치합니다.'
                                            : '비밀번호가 일치하지 않습니다.'}
                                    </small>
                                )}
                            </div>

                            {remaining === 0 && (
                                <p className="form-error">
                                    인증 시간이 만료되었습니다.
                                </p>
                            )}

                            {error && (
                                <p
                                    className="form-error"
                                    role="alert"
                                    style={{ whiteSpace: 'pre-line' }}
                                >
                                    {error}
                                </p>
                            )}

                            <button
                                className="btn btn-primary btn-block"
                                type="submit"
                                disabled={loading || remaining === 0}
                                style={buttonStyle}
                            >
                                {loading ? '변경 중…' : '비밀번호 변경'}
                            </button>
                        </form>
                    </>
                )}

                <div className="form-foot" style={{ marginTop: 28 }}>
                    <Link to="/login" style={{ color: '#465235' }}>
                        로그인으로 돌아가기
                    </Link>
                </div>
            </div>
        </div>
    )
}