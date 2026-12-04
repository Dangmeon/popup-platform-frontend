import axiosInstance from '../axiosInstance.js'

// 서버 쿠폰 → 화면에서 쓰는 모양
// 백엔드 AdminCouponResponse: { couponId, name, discountAmount, stock, expiredAt }
function toCoupon(raw) {
  return {
    id: raw.couponId,
    name: raw.name ?? '',
    discountAmount: Number(raw.discountAmount) || 0,
    remaining: Number(raw.stock) || 0,
    expiredAt: raw.expiredAt ?? null,
  }
}

// 관리자 쿠폰 목록 조회: GET /api/admin/coupons
export async function getCoupons() {
  const response = await axiosInstance.get('/api/admin/coupons')
  const list = Array.isArray(response.data) ? response.data : []
  return list.map(toCoupon)
}

// 전체 회원에게 쿠폰 일괄 지급: POST /api/admin/coupons/{couponId}/issue-all
export async function issueCouponToAll(couponId) {
  const response = await axiosInstance.post(
    `/api/admin/coupons/${encodeURIComponent(couponId)}/issue-all`
  )
  return response.data
}