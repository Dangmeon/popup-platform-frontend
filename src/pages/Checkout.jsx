import React, { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import axiosInstance from '../api/axiosInstance.js'
import { createOrder, getApiError, getRecentDelivery } from '../api/orderApi.js'
import { requestTossPayment } from '../api/tossPayments.js'
import '../styles/Checkout.css'

// 장바구니에서 넘어온 상품이 없을 때 보여줄 임시 상품
const SAMPLE_ITEMS = [
  { id: 's1', name: 'KINETIC 러닝화', option: '270', price: 129000, qty: 1, image: '/kinetic/kinetic-shoe.png', isSoldOut: false },
  { id: 's2', name: 'KINETIC 볼캡', option: '차콜', price: 39000, qty: 1, image: '/kinetic/kinetic-cap.png', isSoldOut: true },
]

const MEMOS = [
  '배송 메모를 선택해 주세요',
  '문 앞에 놓아주세요.',
  '경비실에 맡겨 주세요.',
  '배송 전에 연락 주세요.',
  '직접 받을게요.',
]

const won = n => `₩${Math.round(n).toLocaleString()}`

function formatPhone(v) {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length < 4) return d
  if (d.length < 8) return `${d.slice(0, 3)}-${d.slice(3)}`
  return `${d.slice(0, 3)}-${d.slice(3, 7)}-${d.slice(7)}`
}

// "54650 전북특별자치도 익산시 동서로5길 94" 형태의 문자열에서 우편번호와 기본 주소를 분리
function splitZipAndAddress(fullAddress = '') {
  const trimmed = String(fullAddress || '').trim()
  const match = trimmed.match(/^(\d{5})\s+(.*)$/)
  if (match) {
    return { zip: match[1], address: match[2].trim() }
  }
  return { zip: '', address: trimmed }
}

function normalizeUserCoupons(rawData) {
  const list = Array.isArray(rawData)
    ? rawData
    : Array.isArray(rawData?.data)
    ? rawData.data
    : Array.isArray(rawData?.content)
    ? rawData.content
    : Array.isArray(rawData?.coupons)
    ? rawData.coupons
    : []

  const now = Date.now()

  return list
    .filter((item) => {
      if (!item) return false
      const isUsed = Boolean(item.isUsed ?? item.used ?? false)
      if (isUsed) return false

      const couponObj = item.coupon ?? item
      const expiredAtRaw = couponObj?.expiredAt ?? item?.expiredAt
      if (expiredAtRaw) {
        const expTime = new Date(expiredAtRaw).getTime()
        if (!Number.isNaN(expTime) && expTime < now) return false
      }
      return true
    })
    .map((item, idx) => {
      const couponObj = item.coupon ?? item
      const userCouponId = item.userCouponId ?? item.id ?? idx
      const name =
        couponObj?.name ??
        couponObj?.couponName ??
        couponObj?.title ??
        item?.couponName ??
        `할인 쿠폰 ${idx + 1}`
      const discountAmount = Number(
        couponObj?.discountAmount ?? item?.discountAmount ?? couponObj?.discountValue ?? 0
      )
      const expiredAt = couponObj?.expiredAt ?? item?.expiredAt ?? null

      return {
        key: String(userCouponId),
        userCouponId: Number.isFinite(Number(userCouponId)) ? Number(userCouponId) : null,
        name,
        discountAmount: Math.max(0, Math.round(discountAmount)),
        expiredAt,
      }
    })
    .filter((c) => c.userCouponId !== null && c.discountAmount > 0)
}

function loadPostcode() {
  return new Promise((resolve, reject) => {
    if (window.daum?.Postcode) return resolve()
    const s = document.createElement('script')
    s.src = 'https://t1.daumcdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js'
    s.onload = () => resolve()
    s.onerror = () => reject(new Error('주소 검색을 불러오지 못했어요.'))
    document.head.appendChild(s)
  })
}

export default function Checkout() {
  const location = useLocation()

  const passed = location.state?.items
  const isSample = !Array.isArray(passed) || passed.length === 0

  const [orderItems] = useState(() => {
    const rawList = isSample ? SAMPLE_ITEMS : passed
    return rawList.map((it, i) => {
      const soldOut = it.purchasable === false || it.isSoldOut === true || it.soldOut === true
      return {
        id: it.prdId ?? it.id ?? i,
        name: it.name ?? it.productName ?? '상품',
        option: it.option ?? '',
        price: Number(it.price ?? 0),
        qty: Number(it.qty ?? it.quantity ?? 1),
        image: it.image ?? it.imageUrl ?? '',
        isSoldOut: soldOut,
        exclude: soldOut,
      }
    })
  })

  const [form, setForm] = useState({
    name: '', phone: '', zip: '', address: '', detail: '', memo: MEMOS[0],
  })
  const [paymentMethod, setPaymentMethod] = useState('toss')
<<<<<<< refs/remotes/origin/feature/2-main-page
  const [selectedCoupon, setSelectedCoupon] = useState('5000') 
=======
  const [coupons, setCoupons] = useState([])
  const [loadingCoupons, setLoadingCoupons] = useState(false)
  const [selectedCouponKey, setSelectedCouponKey] = useState('')
>>>>>>> local
  const [usePoint, setUsePoint] = useState('')
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState('')
  const [paying, setPaying] = useState(false)
<<<<<<< refs/remotes/origin/feature/2-main-page
  
=======
  const [loadingRecent, setLoadingRecent] = useState(false)

>>>>>>> local
  const orderRef = useRef(null)

  // 내 사용 가능 쿠폰 목록 조회
  useEffect(() => {
    let alive = true
    async function fetchMyCoupons() {
      setLoadingCoupons(true)
      const candidates = [
        '/api/coupons/my',
        '/api/coupons/me',
        '/api/user-coupons/my',
        '/api/user-coupons',
      ]
      for (const url of candidates) {
        try {
          const res = await axiosInstance.get(url)
          const parsed = normalizeUserCoupons(res.data)
          if (alive) {
            setCoupons(parsed)
          }
          break
        } catch {
          // 다른 경로 시도
        }
      }
      if (alive) setLoadingCoupons(false)
    }
    fetchMyCoupons()
    return () => {
      alive = false
    }
  }, [])

  const activeItems = useMemo(() => orderItems.filter(it => !it.exclude), [orderItems])

  const activeProductTotal = useMemo(() => {
    return activeItems.reduce((sum, it) => sum + it.price * it.qty, 0)
  }, [activeItems])

<<<<<<< refs/remotes/origin/feature/2-main-page
  const discount = Number(selectedCoupon) || 0 
  const pointUsed = Number(usePoint) || 0
  const finalTotal = Math.max(0, activeProductTotal - discount - pointUsed)
=======
  const selectedCoupon = useMemo(
    () => coupons.find(c => c.key === selectedCouponKey) || null,
    [coupons, selectedCouponKey]
  )

  const couponDiscount = useMemo(() => {
    if (!selectedCoupon || activeProductTotal <= 0) return 0
    return Math.min(activeProductTotal, selectedCoupon.discountAmount)
  }, [selectedCoupon, activeProductTotal])

  const pointUsed = useMemo(() => {
    const raw = Number(usePoint) || 0
    return Math.min(raw, Math.max(0, activeProductTotal - couponDiscount))
  }, [usePoint, activeProductTotal, couponDiscount])

  const finalTotal = Math.max(0, activeProductTotal - couponDiscount - pointUsed)
>>>>>>> local
  const count = activeItems.reduce((sum, it) => sum + it.qty, 0)

  function setField(key, value) {
    setForm(f => ({ ...f, [key]: value }))
    setErrors(e => ({ ...e, [key]: '' }))
  }

  async function handleLoadRecentDelivery() {
    if (loadingRecent || paying) return
    setNotice('')
    setLoadingRecent(true)
    try {
      const recent = await getRecentDelivery()
      if (!recent) {
        setNotice('불러올 최근 배송지 정보가 없어요.')
        return
      }

      const { zip, address } = splitZipAndAddress(recent.deliveryAddress)
      const matchedMemo = recent.deliveryMemo
        ? MEMOS.includes(recent.deliveryMemo)
          ? recent.deliveryMemo
          : recent.deliveryMemo
        : MEMOS[0]

      setForm(prev => ({
        ...prev,
        name: recent.receiverName ?? '',
        phone: formatPhone(recent.receiverPhone ?? ''),
        zip,
        address,
        detail: recent.deliveryAddressDetail ?? '',
        memo: matchedMemo,
      }))
      setErrors({})
    } catch (err) {
      if (err?.response?.status === 404) {
        setNotice('최근 주문 배송지가 아직 없어요.')
      } else {
        setNotice(getApiError(err, '최근 배송지를 불러오지 못했어요.'))
      }
    } finally {
      setLoadingRecent(false)
    }
  }

  async function searchAddress() {
    try {
      await loadPostcode()
      new window.daum.Postcode({
        oncomplete: data => {
          setForm(f => ({ ...f, zip: data.zonecode, address: data.roadAddress || data.address }))
          setErrors(e => ({ ...e, zip: '', address: '' }))
        },
      }).open()
    } catch (err) {
      setNotice(err.message)
    }
  }

  function validate() {
    const e = {}
    if (!form.name.trim()) e.name = '받는 사람을 입력해 주세요.'
    if (form.phone.replace(/\D/g, '').length < 10) e.phone = '휴대폰 번호를 확인해 주세요.'
    if (!form.address) e.address = '주소를 검색해 주세요.'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function handlePay() {
    if (paying) return
    setNotice('')
    if (!validate()) return
    if (isSample) {
      setNotice('장바구니에서 담은 상품이 없어요. 임시 상품은 결제할 수 없어요.')
      return
    }
    if (activeItems.length === 0) {
      setNotice('결제할 수 있는 유효한 상품이 없습니다. 상품을 확인해 주세요.')
      return
    }

    setPaying(true)
    try {
      const deliveryAddress = [form.zip.trim(), form.address.trim()].filter(Boolean).join(' ')
      const deliveryAddressDetail = form.detail.trim()
      const deliveryMemo = form.memo === MEMOS[0] ? '' : form.memo.trim()

      const payload = {
        items: activeItems.map(it => ({ prdId: it.id, quantity: it.qty })),
        receiverName: form.name.trim(),
        receiverPhone: form.phone.trim(),
        deliveryAddress,
        deliveryAddressDetail,
        deliveryMemo,
        userCouponId: selectedCoupon ? selectedCoupon.userCouponId : null,
      }
      const key = JSON.stringify(payload)
      const previousOrder = orderRef.current
      if (previousOrder && previousOrder.key !== key && (!previousOrder.order.expiresAt || new Date(previousOrder.order.expiresAt) > new Date())) {
        throw new Error('결제 대기 중인 주문이 있습니다. 내 주문·배송에서 해당 주문을 취소한 뒤 변경된 정보로 다시 주문해 주세요.')
      }
      let order = orderRef.current?.key === key ? orderRef.current.order : null
      if (order?.expiresAt && new Date(order.expiresAt) <= new Date()) order = null
      if (!order) {
        order = await createOrder(payload)
        orderRef.current = { key, order }
      }
      const { tossOrderId, totalPrice } = order
      if (!tossOrderId || !totalPrice) {
        throw new Error('주문 응답에 tossOrderId / totalPrice가 없어요.')
      }

      sessionStorage.setItem('popq_pending_order', JSON.stringify({ tossOrderId, totalPrice }))

      const first = activeItems[0].name
      await requestTossPayment({
        orderId: tossOrderId,
        orderName: activeItems.length > 1 ? `${first} 외 ${activeItems.length - 1}건` : first,
        amount: Number(finalTotal),
        customerName: form.name.trim(),
        customerPhone: form.phone,
      })
    } catch (err) {
      if (err?.code === 'USER_CANCEL') {
        setNotice('결제를 취소했어요. 다시 시도하려면 결제하기를 눌러 주세요.')
      } else {
        setNotice(getApiError(err, '결제를 시작하지 못했어요. 잠시 후 다시 시도해 주세요.'))
      }
      setPaying(false)
    }
  }

  return (
    <div className="co-page">
      <div className="container">
        <div className="co-breadcrumb">
          <Link to="/">홈</Link> › <span>주문/결제</span>
        </div>
        <h1 className="co-title">주문/결제</h1>

        <div className="co-grid">
          <div className="co-main">
            {/* 배송 정보 */}
            <section className="co-card">
              <div className="co-card-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2>배송 정보</h2>
                <button
                  type="button"
                  className="co-sub-btn"
                  onClick={handleLoadRecentDelivery}
                  disabled={loadingRecent || paying}
                  style={{
                    backgroundColor: '#eef2ea',
                    color: '#293323',
                    border: '1px solid #68754B',
                    borderRadius: '10px',
                    padding: '8px 14px',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: loadingRecent || paying ? 'not-allowed' : 'pointer',
                  }}
                >
                  {loadingRecent ? '불러오는 중…' : '최근 배송지 불러오기'}
                </button>
              </div>

              <div className="co-row">
                <label>받는 사람 *</label>
                <div className="co-field">
                  <input value={form.name} onChange={e => setField('name', e.target.value)} placeholder="이름" />
                  {errors.name && <p className="co-error">{errors.name}</p>}
                </div>
              </div>

              <div className="co-row">
                <label>휴대폰 번호 *</label>
                <div className="co-field">
                  <input
                    value={form.phone}
                    onChange={e => setField('phone', formatPhone(e.target.value))}
                    placeholder="010-0000-0000"
                    inputMode="numeric"
                  />
                  {errors.phone && <p className="co-error">{errors.phone}</p>}
                </div>
              </div>

              <div className="co-row">
                <label>배송지 주소 *</label>
                <div className="co-field">
                  <div className="co-zip">
                    <input value={form.zip} readOnly placeholder="우편번호" />
<<<<<<< refs/remotes/origin/feature/2-main-page
                    {/* 💡 주소 검색 버튼을 초록 톤으로 맞춤 */}
                    <button 
                      type="button" 
                      className="co-sub-btn" 
=======
                    <button
                      type="button"
                      className="co-sub-btn"
>>>>>>> local
                      onClick={searchAddress}
                      style={{ backgroundColor: '#68754B', color: '#fff', border: 'none' }}
                    >
                      주소 검색
                    </button>
                  </div>
                  <input value={form.address} readOnly placeholder="주소 검색을 눌러 주세요" />
                  <input
                    value={form.detail}
                    onChange={e => setField('detail', e.target.value)}
                    placeholder="상세주소를 입력하세요. (예: 101동 1203호)"
                  />
                  {errors.address && <p className="co-error">{errors.address}</p>}
                </div>
              </div>

              <div className="co-row">
                <label>배송 메모</label>
                <div className="co-field">
                  <select value={form.memo} onChange={e => setField('memo', e.target.value)}>
                    {MEMOS.map(m => <option key={m} value={m}>{m}</option>)}
                    {form.memo && !MEMOS.includes(form.memo) && (
                      <option value={form.memo}>{form.memo}</option>
                    )}
                  </select>
                </div>
              </div>
            </section>

            {/* 주문 상품 */}
            <section className="co-card">
              <div className="co-card-head">
                <h2>주문 상품</h2>
                <span className="co-req">총 {orderItems.length}개 상품 중 결제 대상 {activeItems.length}개</span>
              </div>
              {isSample && (
                <p className="co-sample">장바구니에서 담은 상품이 없어요. 임시 상품을 보여 주고 있어요.</p>
              )}
              <ul className="co-items">
                {orderItems.map(it => (
                  <li 
                    key={it.id} 
                    className="co-item" 
                    style={{ opacity: it.exclude ? 0.5 : 1, background: it.isSoldOut ? '#fffaf6' : '#fff' }}
                  >
                    <div className="co-item-img">
                      {it.image && <img src={it.image} alt={it.name} />}
                    </div>
                    <div className="co-item-info">
                      <div className="co-item-name" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span>{it.name}</span>
                        {it.isSoldOut && (
                          <span style={{ background: '#fee2e2', color: '#dc2626', fontSize: '11px', padding: '2px 6px', borderRadius: '4px', fontWeight: '700' }}>
                            품절
                          </span>
                        )}
                      </div>
                      {it.option && <div className="co-item-opt">옵션 {it.option}</div>}
                      {it.isSoldOut && (
                        <div style={{ fontSize: '12px', color: '#dc2626', marginTop: '4px', fontWeight: '500' }}>
                          ⚠️ 결제 진행 중 재고가 소진되어 자동으로 결제에서 제외되었습니다.
                        </div>
                      )}
                    </div>
                    <div className="co-item-qty">수량 {it.qty}개</div>
                    <div className="co-item-price" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
                      <span style={{ textDecoration: it.exclude ? 'line-through' : 'none', color: it.exclude ? '#9ca3af' : 'inherit' }}>
                        {won(it.price * it.qty)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            {/* 쿠폰 / 포인트 영역 */}
            <section className="co-card">
              <div className="co-card-head">
                <h2>쿠폰 / 포인트</h2>
              </div>
              <div className="co-row">
                <label>쿠폰 사용</label>
<<<<<<< refs/remotes/origin/feature/2-main-page
                <div className="co-field" style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <select 
                    style={{ flex: 1 }} 
                    value={selectedCoupon} 
                    onChange={e => setSelectedCoupon(e.target.value)}
=======
                <div className="co-field" style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <select
                    value={selectedCouponKey}
                    onChange={e => setSelectedCouponKey(e.target.value)}
                    disabled={loadingCoupons}
>>>>>>> local
                  >
                    <option value="">
                      {loadingCoupons
                        ? '쿠폰 불러오는 중…'
                        : coupons.length > 0
                        ? '사용안함'
                        : '사용 가능한 쿠폰이 없어요'}
                    </option>
                    {coupons.map(c => (
                      <option key={c.key} value={c.key}>
                        {c.name} (-{won(c.discountAmount)})
                      </option>
                    ))}
                  </select>
                  {selectedCoupon && (
                    <span style={{ fontSize: '12px', color: '#68754B', fontWeight: 600 }}>
                      선택된 쿠폰 할인: -{won(couponDiscount)}
                    </span>
                  )}
                </div>
              </div>
              <div className="co-row">
                <label>포인트 사용</label>
                <div className="co-field">
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                    <input
                      value={usePoint}
                      onChange={e => setUsePoint(e.target.value.replace(/\D/g, ''))}
                      placeholder="0"
                      style={{ flex: 1 }}
                    />
                    <span style={{ fontSize: '13px', color: '#6b7684' }}>P</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px' }}>
                    <span style={{ fontSize: '11px', color: '#8b95a1' }}>보유 포인트 2,500P</span>
                    <button
                      type="button"
                      className="co-sub-btn"
                      onClick={() => setUsePoint('2500')}
                      style={{
                        whiteSpace: 'nowrap',
                        padding: '6px 12px',
                        fontSize: '12px',
                        fontWeight: 700,
                        borderRadius: '8px',
                        backgroundColor: '#eef2ea',
                        color: '#293323',
                        border: '1px solid #68754B',
                        cursor: 'pointer',
                      }}
                    >
                      전액 사용
                    </button>
                  </div>
                </div>
              </div>
            </section>

            {/* 결제 수단 선택 UI */}
            <section className="co-card">
              <div className="co-card-head">
                <h2>결제 수단</h2>
              </div>
              <div className="co-payment-methods" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
                <label 
                  className={`co-pay-method-card ${paymentMethod === 'toss' ? 'active' : ''}`}
                  style={{
                    border: paymentMethod === 'toss' ? '2px solid #68754B' : '1px solid #e5e8eb',
                    borderRadius: '12px',
                    padding: '16px',
                    cursor: 'pointer',
                    background: paymentMethod === 'toss' ? '#f4f6f2' : '#fff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input 
                      type="radio" 
                      name="paymentMethod" 
                      checked={paymentMethod === 'toss'} 
                      onChange={() => setPaymentMethod('toss')} 
                    />
                    <strong style={{ fontSize: '15px' }}>Toss Payments</strong>
                    <span style={{ background: '#68754B', color: '#fff', fontSize: '10px', padding: '2px 6px', borderRadius: '4px' }}>추천</span>
                  </div>
                  <span style={{ fontSize: '12px', color: '#6b7684', paddingLeft: '22px' }}>토스페이먼츠로 안전하고 간편한 결제</span>
                </label>

                <label 
                  className={`co-pay-method-card ${paymentMethod === 'card' ? 'active' : ''}`}
                  style={{
                    border: paymentMethod === 'card' ? '2px solid #68754B' : '1px solid #e5e8eb',
                    borderRadius: '12px',
                    padding: '16px',
                    cursor: 'pointer',
                    background: paymentMethod === 'card' ? '#f4f6f2' : '#fff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input 
                      type="radio" 
                      name="paymentMethod" 
                      checked={paymentMethod === 'card'} 
                      onChange={() => setPaymentMethod('card')} 
                    />
                    <strong style={{ fontSize: '15px' }}>신용·체크카드</strong>
                  </div>
                  <span style={{ fontSize: '12px', color: '#6b7684', paddingLeft: '22px' }}>모든 카드로 결제</span>
                </label>

                <label 
                  className={`co-pay-method-card ${paymentMethod === 'easy' ? 'active' : ''}`}
                  style={{
                    border: paymentMethod === 'easy' ? '2px solid #68754B' : '1px solid #e5e8eb',
                    borderRadius: '12px',
                    padding: '16px',
                    cursor: 'pointer',
                    background: paymentMethod === 'easy' ? '#f4f6f2' : '#fff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '6px'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <input 
                      type="radio" 
                      name="paymentMethod" 
                      checked={paymentMethod === 'easy'} 
                      onChange={() => setPaymentMethod('easy')} 
                    />
                    <strong style={{ fontSize: '15px' }}>간편결제</strong>
                  </div>
                  <span style={{ fontSize: '12px', color: '#6b7684', paddingLeft: '22px' }}>네이버페이 · 카카오페이 등</span>
                </label>
              </div>
            </section>
          </div>

          {/* 최종 결제 정보 */}
          <aside className="co-summary">
            <h2>최종 결제 정보</h2>
            <div className="co-sum-row">
              <span>상품 금액 ({count}개)</span>
              <span>{won(activeProductTotal)}</span>
            </div>
            <div className="co-sum-row">
              <span>할인 금액</span>
              <span style={{ color: '#e11d48' }}>-{won(couponDiscount + pointUsed)}</span>
            </div>
            <div className="co-sum-total">
              <span>총 결제 금액</span>
              <strong style={{ color: '#68754B' }}>{won(finalTotal)}</strong>
            </div>

            {notice && <p className="co-notice">{notice}</p>}

            <button 
              type="button" 
              className="co-pay" 
              onClick={handlePay} 
              disabled={paying || activeItems.length === 0}
              style={{ backgroundColor: '#68754B', opacity: activeItems.length === 0 ? 0.5 : 1 }}
            >
              {paying ? '결제창 여는 중…' : <>결제하기 &nbsp;›</>}
            </button>
            <p className="co-secure">결제는 토스페이먼츠(Toss Payments)로 안전하게 진행돼요.</p>
          </aside>
        </div>
      </div>
    </div>
  )
}