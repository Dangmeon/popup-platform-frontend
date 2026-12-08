import {
  createContext,
  useContext,
  useEffect,
  useState,
} from 'react'
import { loginRequest, getMyInfo } from '../api/authApi'
import {
  getAccessToken,
  setAccessToken,
  clearAccessToken,
  restoreAccessToken,
} from '../api/authToken'

const AppContext = createContext(null)

// eslint-disable-next-line react-refresh/only-export-components
export const useApp = () => useContext(AppContext)

// 임시 데이터 조회
function loadLS(key, fallback) {
  try {
    const value = localStorage.getItem(key)
    return value ? JSON.parse(value) : fallback
  } catch {
    return fallback
  }
}

function readSavedUser() {
  const savedUser = loadLS('popQ_user', null)
  if (savedUser?.authMode === 'jwt' && !getAccessToken()) return null
  return savedUser
}

export function AppProvider({ children }) {
  // 사용자 표시 정보
  const [currentUser, setCurrentUser] = useState(readSavedUser)

  useEffect(() => {
    function restoreSession(event) {
      if (!event.persisted) return
      restoreAccessToken()
      setCurrentUser(readSavedUser())
    }
    window.addEventListener('pageshow', restoreSession)
    return () => window.removeEventListener('pageshow', restoreSession)
  }, [])

  // 예전 임시 데이터: 값을 바꾸는 함수는 지웠고, 읽기만 남겨 둠
  // 다른 화면이 읽지 않는 것이 확인되면 아래 5개도 지울 것
  const [likedPopups] = useState(() => loadLS('popQ_liked_popups', []))
  const [likedProducts] = useState(() => loadLS('popQ_liked_products', []))
  const [cart] = useState(() => loadLS('popQ_cart', []))
  const [reservations] = useState(() => loadLS('popQ_reservations', []))
  const [waitings] = useState(() => loadLS('popQ_waitings', []))

  // 화면 알림
  const [toasts, setToasts] = useState([])
  const [mascotVisible, setMascotVisible] = useState(false)

  // 토큰 보유 여부
  const isAuthenticated =
    currentUser?.authMode === 'jwt' &&
    Boolean(getAccessToken())

  // 사용자 표시 정보 저장
  useEffect(() => {
    localStorage.setItem('popQ_user', JSON.stringify(currentUser))
  }, [currentUser])

  // 알림
  function showToast(msg) {
    // http 주소(배포 서버)에서는 crypto.randomUUID 가 없어 에러가 나므로, 없으면 시간+난수로 대신한다
    const id = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`

    setToasts((previous) => [...previous, { id, msg }])

    setTimeout(() => {
      setToasts((previous) =>
        previous.filter((toast) => toast.id !== id)
      )
    }, 2500)
  }

  // 실제 로그인
  async function loginWithApi({ username, password }) {
    clearAccessToken()
    setCurrentUser(null)

    const token = await loginRequest({ username, password })
    setAccessToken(token)

    let user = {
      username: username.trim(),
      name: username.trim(),
      authMode: 'jwt',
    }

    // 회원 표시 정보 조회
    try {
      const me = await getMyInfo()

      // 나중에 확인할 부분: 최신 회원 정보 응답 필드
      user = {
        ...user,
        email: me?.email ?? user.email,
        name: me?.name ?? user.name,
        phone: me?.phone ?? user.phone,
        // 서버가 반환한 관리자 권한을 화면에서 사용
        role: me?.role ?? 'USER',
      }
    } catch (error) {
      if (
        error.response?.status === 401 ||
        error.response?.status === 403
      ) {
        clearAccessToken()
        throw new Error(
          '회원 인증을 확인하지 못했습니다. 다시 로그인해 주세요.',
          { cause: error }
        )
      }

      showToast(
        '회원 정보를 불러오지 못해 로그인 아이디로 표시합니다.'
      )
    }

    setCurrentUser(user)
    showToast('로그인되었습니다')

    return user
  }

  // 회원 표시 정보 수정
  function updateUser(patch) {
    setCurrentUser((previous) =>
      previous ? { ...previous, ...patch } : previous
    )
  }

  // 로그아웃
  function logout() {
    clearAccessToken()
    setCurrentUser(null)
    showToast('로그아웃되었습니다')
  }

  const value = {
    currentUser,
    isAuthenticated,
    loginWithApi,
    updateUser,
    logout,
    likedPopups,
    likedProducts,
    cart,
    reservations,
    waitings,
    toasts,
    showToast,
    mascotVisible,
    setMascotVisible,
  }

  return (
    <AppContext.Provider value={value}>
      {children}
    </AppContext.Provider>
  )
}