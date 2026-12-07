import { useState, useEffect } from 'react'
import axiosInstance from '../api/axiosInstance.js'
import { getProduct } from '../api/popupApi.js'
import '../styles/MyOrders.css'

const won = (n) => `₩${Math.round(Number(n) || 0).toLocaleString()}`

const STATUS_LABELS = {
  PENDING: '결제 대기',
  PAID: '결제 완료',
  CANCELLED: '주문 취소',
  EXPIRED: '결제 시간 만료',
  FAILED: '결제 실패',
}

async function requestApi(url, options = {}) {
  try {
    const response = await axiosInstance.request({ url, method: options.method || 'GET' })
    return response.data
  } catch (error) {
    throw new Error(
      error.response?.data?.message || error.response?.data?.error || '주문 요청을 처리하지 못했습니다.',
      { cause: error }
    )
  }
}

// 주문에 사용한 쿠폰 정보 (서버 응답 필드 이름은 확인 전이라 여러 후보를 본다)
function pickCoupon(source) {
  const nested = source.coupon ?? source.userCoupon?.coupon ?? source.userCoupon ?? null
  const name =
    source.couponName ??
    (nested && typeof nested === 'object' ? nested.name ?? nested.couponName : null) ??
    null
  const discount = Number(
    source.couponDiscountAmount ??
      source.couponDiscount ??
      source.discountAmount ??
      (nested && typeof nested === 'object' ? nested.discountAmount : 0) ??
      0
  )

  const safeDiscount = Number.isFinite(discount) && discount > 0 ? discount : 0
  if (!name && safeDiscount === 0) return null
  return { name: name || '쿠폰', discountAmount: safeDiscount }
}

function normalizeOrder(raw = {}) {
  const source = raw.order && typeof raw.order === 'object' ? raw.order : raw
  const orderId =
    source.orderId ?? source.id ?? source.orderNumber ?? ''
  const rawStatus = String(
    source.status ?? source.orderStatus ?? source.paymentStatus ?? 'PAID'
  ).toUpperCase()

  const rawItems = Array.isArray(source.items)
    ? source.items
    : Array.isArray(source.orderItems)
      ? source.orderItems
      : source.item
        ? [source.item]
        : []

  const normalizedItems = rawItems.map((it, idx) => ({
    id: it.orderItemId ?? it.id ?? `${orderId}-${idx}`,
    name: it.productName ?? it.itemName ?? it.name ?? '상품',
    option:
      it.optionName ??
      it.option ??
      (it.quantity ? `수량 ${it.quantity}개` : ''),
    quantity: Number(it.quantity ?? 1),
    price: Number(it.price ?? it.unitPrice ?? it.amount ?? 0),
    image: it.imageUrl ?? it.thumbnailUrl ?? it.image ?? '',
  }))

  const primaryItem = normalizedItems[0] || {
    name: source.productName ?? source.title ?? '주문 상품',
    option: '',
    quantity: 1,
    price: Number(source.totalPrice ?? source.totalAmount ?? source.amount ?? 0),
    image: source.imageUrl ?? source.image ?? '',
  }

  const extraCount = normalizedItems.length > 1 ? ` 외 ${normalizedItems.length - 1}건` : ''
  const totalAmount = Number(
    source.totalPrice ??
      source.totalAmount ??
      source.amount ??
      normalizedItems.reduce((sum, it) => sum + it.price * (it.quantity || 1), 0)
  )

  return {
    id: orderId,
    orderNumber: source.orderNumber ?? orderId,
    date: source.orderedAt ?? source.createdAt ?? source.date ?? '',
    status: rawStatus,
    statusLabel: source.statusLabel ?? STATUS_LABELS[rawStatus] ?? rawStatus,
    expiresAt: source.expiresAt ?? null,
    totalAmount,
    coupon: pickCoupon(source),
    userCouponId: source.userCouponId ?? source.userCoupon?.userCouponId ?? source.userCoupon?.id ?? null,
    couponId: source.couponId ?? source.coupon?.couponId ?? null,
    items: normalizedItems,
    item: {
      ...primaryItem,
      name: `${primaryItem.name}${extraCount}`,
    },
    raw: source,
  }
}

async function hydrateOrder(raw) {
  let detail
  try { detail = await requestApi(`/api/orders/${encodeURIComponent(raw.orderId ?? raw.id)}`) }
  catch { return {...normalizeOrder(raw), item:{...normalizeOrder(raw).item,name:'상품 정보를 불러오지 못했어요'}} }
  const items = await Promise.all((detail.items || []).map(async item => {
    if (!item.prdId) return item
    try {
      const product = await getProduct(item.prdId)
      return {...item, productName:item.productName || product.name, image:product.image}
    } catch { return item }
  }))
  return normalizeOrder({...detail,items})
}

// 주문·배송 화면
export default function MyOrders() {
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [selectedOrder, setSelectedOrder] = useState(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [cancelingId, setCancelingId] = useState(null)
  const [myCoupons, setMyCoupons] = useState([])

  // GET /api/orders - 로그인한 사용자의 주문 목록 조회
  useEffect(() => {
    let active = true

    async function fetchOrders() {
      try {
        const data = await requestApi('/api/orders', { method: 'GET' })
        const list = Array.isArray(data)
          ? data
          : Array.isArray(data?.orders)
            ? data.orders
            : Array.isArray(data?.content)
              ? data.content
              : Array.isArray(data?.data)
                ? data.data
                : []

        const hydrated = await Promise.all(list.map(hydrateOrder))
        if (active) setOrders(hydrated)
      } catch (err) {
        if (active) {
          setError(err.message || '주문 내역을 불러오지 못했습니다.')
          setOrders([])
        }
      } finally {
        if (active) setLoading(false)
      }
    }

    fetchOrders()

    return () => {
      active = false
    }
  }, [])

  // GET /api/coupons/my - 내 쿠폰 목록 (사용한 쿠폰도 used: true 로 함께 옴)
  useEffect(() => {
    let active = true
    requestApi('/api/coupons/my')
      .then((data) => {
        if (active) setMyCoupons(Array.isArray(data) ? data : [])
      })
      .catch(() => {
        // 쿠폰 목록을 못 받아도 주문 화면은 그대로 보여 준다
      })
    return () => {
      active = false
    }
  }, [])

  // GET /api/orders/{orderId} - 주문 상세 조회
  const handleOpenDetail = async (order) => {
    setSelectedOrder(order)
    if (!order?.id) return

    setDetailLoading(true)
    try {
      const detail = await requestApi(`/api/orders/${encodeURIComponent(order.id)}`, {
        method: 'GET',
      })
      if (detail) {
        setSelectedOrder(await hydrateOrder(detail))
      }
    } catch {
      // 목록 데이터로 우선 표시 유지
    } finally {
      setDetailLoading(false)
    }
  }

  // PATCH /api/orders/{orderId}/cancel - 주문 취소
  const handleCancelOrder = async (orderId) => {
    if (!orderId) return
    if (!window.confirm('정말 주문을 취소하시겠습니까?')) return

    setCancelingId(orderId)
    try {
      await requestApi(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: 'PATCH',
      })

      setOrders((prev) =>
        prev.map((order) =>
          order.id === orderId
            ? { ...order, status: 'CANCELLED', statusLabel: STATUS_LABELS.CANCELLED }
            : order
        )
      )

      setSelectedOrder((prev) =>
        prev && prev.id === orderId
          ? { ...prev, status: 'CANCELLED', statusLabel: STATUS_LABELS.CANCELLED }
          : prev
      )

      alert('주문이 취소되었습니다.')
    } catch (err) {
      alert(err.message || '주문 취소에 실패했습니다.')
    } finally {
      setCancelingId(null)
    }
  }

  const canCancel = (status) => ['PENDING', 'PAID'].includes(status)

  // 주문에 쓴 쿠폰 찾기: 주문 응답에 쿠폰 정보가 있으면 그대로, 없으면 내 쿠폰 목록에서 id로 찾는다
  const findCoupon = (order) => {
    if (!order) return null
    if (order.coupon) return order.coupon
    const found =
      myCoupons.find(
        (c) => order.userCouponId != null && String(c.userCouponId) === String(order.userCouponId)
      ) ??
      myCoupons.find(
        (c) => c.used && order.couponId != null && String(c.couponId) === String(order.couponId)
      )
    if (!found) return null
    return { name: found.name || '쿠폰', discountAmount: Number(found.discountAmount) || 0 }
  }
  const selectedCoupon = findCoupon(selectedOrder)

  return (
    <div className="my-orders-container">

      {loading ? (
        <div className="empty-orders" style={{ padding: '40px 0', textAlign: 'center', color: '#6b7280' }}>
          주문 내역을 불러오는 중입니다...
        </div>
      ) : error ? (
        <div className="empty-orders" style={{ padding: '40px 0', textAlign: 'center', color: '#dc2626' }}>
          {error}
        </div>
      ) : orders.length === 0 ? (
        <div className="empty-orders" style={{ padding: '40px 0', textAlign: 'center', color: '#6b7280' }}>
          주문 내역이 없습니다.
        </div>
      ) : (
        <div className="orders-list">
          {orders.map((order, idx) => (
            <div key={order.id || idx} className="order-card">
              <div className="order-card-top">
                <span className="order-date">{String(order.date).slice(0,16).replace('T',' ')}</span>
                <span className="order-number">주문번호 {order.orderNumber}</span>
                <span className={`status-badge status-${order.status}`}>
                  {order.statusLabel}
                </span>
              </div>

              {/* 결제 대기 주문은 마감 시각을 보여 준다 */}
              {order.status === 'PENDING' && order.expiresAt && (
                <small className="order-expire">
                  {String(order.expiresAt).slice(11, 16)}까지 결제하지 않으면 자동 취소돼요
                </small>
              )}

              <div className="order-card-body">
                <div className="item-info-area">
                  <div className="item-thumb">
                    {order.item.image && (
                      <img src={order.item.image} alt={order.item.name} />
                    )}
                  </div>
                  <div className="item-details">
                    <strong className="item-name">{order.item.name}</strong>
                    {order.item.option && (
                      <span className="item-option">{order.item.option}</span>
                    )}
                  </div>
                </div>

                <div className="order-price-area">
                  <span className="price-label">결제 금액</span>
                  <strong className="price-value">{won(order.totalAmount)}</strong>
                </div>

                <div className="order-action-area">
                  <button
                    type="button"
                    className="action-btn detail-btn"
                    onClick={() => handleOpenDetail(order)}
                  >
                    주문 상세
                  </button>

                  {canCancel(order.status) ? (
                    <button
                      type="button"
                      className="action-btn cancel-btn"
                      disabled={cancelingId === order.id}
                      onClick={() => handleCancelOrder(order.id)}
                    >
                      {cancelingId === order.id ? '취소 처리 중...' : '취소 요청'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="action-btn repurchase-btn"
                      onClick={() => window.location.assign('/goods')}
                    >
                      굿즈 둘러보기
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 주문 상세 모달 */}
      {selectedOrder && (
        <div className="modal-overlay" onClick={() => setSelectedOrder(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>주문 상세 정보</h3>
            {detailLoading ? (
              <p>상세 정보를 불러오는 중입니다...</p>
            ) : (
              <div className="modal-rows">
                <p><strong>주문번호:</strong> {selectedOrder.orderNumber}</p>
                {selectedOrder.date && (
                  <p><strong>주문일시:</strong> {selectedOrder.date}</p>
                )}
                <p><strong>주문상태:</strong> {selectedOrder.statusLabel}</p>
                <hr />
                {selectedOrder.items?.length > 0 ? (
                  selectedOrder.items.map((it) => (
                    <div key={it.id} style={{ marginBottom: '8px' }}>
                      <p><strong>상품명:</strong> {it.name}</p>
                      {it.option && <p><strong>옵션:</strong> {it.option}</p>}
                      <p><strong>수량/금액:</strong> {it.quantity}개 · {won(it.price * (it.quantity || 1))}</p>
                    </div>
                  ))
                ) : (
                  <>
                    <p><strong>상품명:</strong> {selectedOrder.item.name}</p>
                    {selectedOrder.item.option && (
                      <p><strong>옵션:</strong> {selectedOrder.item.option}</p>
                    )}
                  </>
                )}
                <hr />
                {/* 쿠폰을 쓴 주문에만 보여 준다 */}
                {selectedCoupon && (
                  <p>
                    <strong>사용 쿠폰:</strong> {selectedCoupon.name}
                    {selectedCoupon.discountAmount > 0 &&
                      ` (-${won(selectedCoupon.discountAmount)})`}
                  </p>
                )}
                <p><strong>총 결제금액:</strong> {won(selectedOrder.totalAmount)}</p>
              </div>
            )}
            <button
              type="button"
              className="modal-close-btn"
              onClick={() => setSelectedOrder(null)}
            >
              닫기
            </button>
          </div>
        </div>
      )}
    </div>
  )
}