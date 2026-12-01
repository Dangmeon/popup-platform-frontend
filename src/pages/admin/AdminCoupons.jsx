import { useRef, useState } from 'react'
import http from '../../api/axiosInstance.js'

const fields = [
  { name: 'name', label: '쿠폰 이름', type: 'text' },
  { name: 'discountAmount', label: '할인 금액 (원)', type: 'number' },
  { name: 'stock', label: '발급 가능 수량', type: 'number' },
  { name: 'expiredAt', label: '만료 일시', type: 'datetime-local' },
]

// 관리자 쿠폰 관리
export default function AdminCoupons() {
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const submitting = useRef(false)

  async function createCoupon(event) {
    event.preventDefault()
    if (submitting.current) return

    const form = event.currentTarget
    const values = new FormData(form)
    const name = values.get('name').trim()
    const discountAmount = Number(values.get('discountAmount'))
    const stock = Number(values.get('stock'))
    const expiration = new Date(values.get('expiredAt'))
    setMessage('')
    setError('')
    if (!name || !Number.isSafeInteger(discountAmount) || discountAmount < 1 ||
        !Number.isSafeInteger(stock) || stock < 1 ||
        !Number.isFinite(expiration.getTime()) || expiration <= new Date()) {
      setError('쿠폰 이름, 할인 금액, 발급 수량과 미래의 만료 일시를 입력해 주세요.')
      return
    }

    submitting.current = true
    setBusy(true)
    try {
      await http.post('/api/admin/coupons', {
        name, discountAmount, stock, expiredAt: values.get('expiredAt') + ':00',
      })
      form.reset()
      setMessage('쿠폰을 생성했습니다.')
    } catch (requestError) {
      const detail = requestError.response?.data?.message
      setError(typeof detail === 'string' ? detail : '쿠폰 생성 요청에 실패했습니다.')
    } finally {
      submitting.current = false
      setBusy(false)
    }
  }

  return (
    <section>
      <header className="admin-page-heading"><h2>쿠폰 관리</h2></header>
      <section className="admin-panel">
        <div className="admin-panel-header"><h3>쿠폰 생성</h3></div>
        <form onSubmit={createCoupon}>
          <div className="popup-admin-filters">
            {fields.map(({ name, label, type }) => (
              <label key={name}>
                {label}
                <input name={name} type={type} required disabled={busy}
                  min={type === 'number' ? 1 : undefined}
                  max={type === 'number' ? 2147483647 : undefined}
                  maxLength={name === 'name' ? 100 : undefined} />
              </label>
            ))}
            <button className="popup-admin-button primary" type="submit" disabled={busy}>
              {busy ? '생성 중…' : '쿠폰 생성'}
            </button>
          </div>
        </form>
        {message && <p role="status">{message}</p>}
        {error && <p role="alert">{error}</p>}
      </section>
    </section>
  )
}
