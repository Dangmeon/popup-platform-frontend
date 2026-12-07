import { useEffect, useRef, useState } from 'react'
import axiosInstance from '../../api/axiosInstance.js'
import { getCoupons, issueCouponToAll } from '../../api/admin/couponApi'
import './AdminCoupons.css'

const EMPTY_FORM = { name: '', discountAmount: '', quantity: '', expiredAt: '' }

function formatWon(value) {
  return `${value.toLocaleString('ko-KR')}원`
}

function errorMessage(error, fallback) {
  return error.response?.data?.message || fallback
}

function AdminCoupons() {
  const [coupons, setCoupons] = useState([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const [form, setForm] = useState(EMPTY_FORM)
  const [formError, setFormError] = useState('')
  const [creating, setCreating] = useState(false)

  const [issuingId, setIssuingId] = useState(null)
  const [message, setMessage] = useState('')
  // 전체 지급 실패 메시지: 목록 불러오기 오류(listError)와 분리해서 목록을 유지합니다.
  const [issueError, setIssueError] = useState('')
  const lock = useRef(false)

  // 쿠폰 목록 조회
  useEffect(() => {
    let active = true

    getCoupons()
      .then((list) => {
        if (!active) return
        setCoupons(list)
        setListError('')
        setLoading(false)
      })
      .catch((error) => {
        if (!active) return
        // 목록 조회 실패일 때만 목록을 비웁니다.
        setCoupons([])
        setListError(errorMessage(error, '쿠폰 목록을 불러오지 못했습니다.'))
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [reloadKey])

  // 처음 조회 실패 후 "다시 불러오기" 버튼용 (로딩 문구를 보여 줍니다)
  function reload() {
    setLoading(true)
    setReloadKey((value) => value + 1)
  }

  // 지급·생성 뒤 최신 수량 반영용 (화면이 깜빡이지 않도록 로딩 문구를 켜지 않습니다)
  function refresh() {
    setReloadKey((value) => value + 1)
  }

  function setField(key, value) {
    setForm((previous) => ({ ...previous, [key]: value }))
  }

  // 쿠폰 생성
  async function handleCreate(event) {
    event.preventDefault()
    if (lock.current) return

    const name = form.name.trim()
    const discountAmount = Number(form.discountAmount)
    const quantity = Number(form.quantity)

    if (!name) return setFormError('쿠폰 이름을 입력해 주세요.')
    if (!Number.isSafeInteger(discountAmount) || discountAmount < 1) {
      return setFormError('할인 금액은 1원 이상의 정수로 입력해 주세요.')
    }
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      return setFormError('발급 가능 수량은 1개 이상의 정수로 입력해 주세요.')
    }
    if (!form.expiredAt || new Date(form.expiredAt) <= new Date()) {
      return setFormError('만료 일시는 지금보다 뒤로 선택해 주세요.')
    }

    lock.current = true
    setCreating(true)
    setFormError('')
    setMessage('')
    setIssueError('')

    try {
      // 기존 쿠폰 생성 API: 수량 필드 이름은 stock
      await axiosInstance.post('/api/admin/coupons', {
        name,
        discountAmount,
        stock: quantity,
        // 예: 2026-12-31T23:59 -> 2026-12-31T23:59:00
        expiredAt: `${form.expiredAt}:00`,
      })
      setForm(EMPTY_FORM)
      setMessage(`${name} 쿠폰이 생성되었습니다.`)
      refresh()
    } catch (error) {
      setFormError(errorMessage(error, '쿠폰을 생성하지 못했습니다.'))
    } finally {
      lock.current = false
      setCreating(false)
    }
  }

  // 전체 회원에게 지급
  async function handleIssueAll(coupon) {
    if (lock.current) return
    if (!window.confirm(`'${coupon.name}' 쿠폰을 전체 회원에게 지급할까요?`)) return

    lock.current = true
    setIssuingId(coupon.id)
    setMessage('')
    setIssueError('')

    try {
      await issueCouponToAll(coupon.id)
      setMessage(`${coupon.name} 쿠폰을 전체 지급했습니다.`)
    } catch (error) {
      setIssueError(errorMessage(error, '쿠폰을 전체 지급하지 못했습니다.'))
    } finally {
      // 성공·실패와 상관없이 서버의 최신 수량을 다시 가져옵니다.
      refresh()
      lock.current = false
      setIssuingId(null)
    }
  }

  // 소진된(잔여 수량 0 이하) 쿠폰은 목록에서 숨깁니다.
  const visibleCoupons = coupons.filter((coupon) => coupon.remaining > 0)

  return (
    <div className="admin-coupons">
      <div className="admin-page-heading">
        <div>
          <h2>쿠폰 관리</h2>
        </div>
      </div>

      {/* 쿠폰 생성 */}
      <section className="admin-panel" aria-label="쿠폰 생성">
        <div className="admin-panel-header">
          <h3>쿠폰 생성</h3>
        </div>

        <form className="coupon-admin-form" onSubmit={handleCreate}>
          <label>
            쿠폰 이름
            <input
              value={form.name}
              onChange={(event) => setField('name', event.target.value)}
              placeholder="쿠폰 이름"
              disabled={creating}
            />
          </label>

          <label>
            할인 금액 (원)
            <input
              type="number"
              min="1"
              step="1"
              value={form.discountAmount}
              onChange={(event) => setField('discountAmount', event.target.value)}
              placeholder="할인 금액 (원)"
              disabled={creating}
            />
          </label>

          <label>
            발급 가능 수량
            <input
              type="number"
              min="1"
              step="1"
              value={form.quantity}
              onChange={(event) => setField('quantity', event.target.value)}
              placeholder="발급 가능 수량"
              disabled={creating}
            />
          </label>

          <label>
            만료 일시
            <input
              type="datetime-local"
              value={form.expiredAt}
              onChange={(event) => setField('expiredAt', event.target.value)}
              disabled={creating}
            />
          </label>

          <div className="coupon-admin-form-actions">
            {formError && <p role="alert" className="coupon-admin-error">{formError}</p>}
            <button type="submit" className="coupon-admin-button primary" disabled={creating}>
              {creating ? '생성 중…' : '쿠폰 생성'}
            </button>
          </div>
        </form>
      </section>


      {/* 쿠폰 목록 */}
      <section className="admin-panel" aria-label="쿠폰 목록" aria-busy={loading}>
        <div className="admin-panel-header">
          <h3>쿠폰 목록</h3>
          {!loading && !listError && <span>전체 {visibleCoupons.length}개</span>}
        </div>

        {message && <p role="status" className="coupon-admin-notice">{message}</p>}
        {issueError && <p role="alert" className="coupon-admin-error">{issueError}</p>}

        {loading && <p role="status">쿠폰 목록을 불러오는 중입니다.</p>}

        {listError && (
          <div>
            <p role="alert" className="coupon-admin-error">{listError}</p>
            <button type="button" className="coupon-admin-button" onClick={reload}>
              다시 불러오기
            </button>
          </div>
        )}

        {!loading && !listError && (
          <div className="admin-table-wrapper">
            <table className="admin-table">
              <thead>
                <tr>
                  <th scope="col">쿠폰명</th>
                  <th scope="col">할인 금액</th>
                  <th scope="col">잔여 수량</th>
                  <th scope="col">관리</th>
                </tr>
              </thead>
              <tbody>
                {visibleCoupons.map((coupon) => (
                  <tr key={coupon.id}>
                    <td>{coupon.name}</td>
                    <td>{formatWon(coupon.discountAmount)}</td>
                    <td>{coupon.remaining.toLocaleString('ko-KR')}개</td>
                    <td>
                      <button
                        type="button"
                        className="coupon-admin-button"
                        disabled={issuingId !== null}
                        onClick={() => handleIssueAll(coupon)}
                      >
                        {issuingId === coupon.id ? '지급 중…' : '전체 지급'}
                      </button>
                    </td>
                  </tr>
                ))}

                {visibleCoupons.length === 0 && (
                  <tr>
                    <td colSpan={4}>지급 가능한 쿠폰이 없습니다.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

export default AdminCoupons